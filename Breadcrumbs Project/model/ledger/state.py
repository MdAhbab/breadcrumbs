"""
World state: the current value of every key, plus its version.

The blockchain is the history; the world state is the answer to "what is true
now". Keeping both is not redundancy. Replaying 14,000 blocks to answer one
query would be absurd, and throwing the blocks away would leave nothing to audit.

Versions are what make concurrent commits safe. Every write bumps the key's
version. A transaction that read version 3 of a key and arrives after someone
else wrote version 4 is rejected at validation, not silently applied on top.

SQLite backs this because it is in the standard library, gives real durability,
and gives the backend something to query directly.
"""

from __future__ import annotations

import json
import sqlite3
import threading
from collections.abc import Iterator
from pathlib import Path
from typing import Any

_SCHEMA = """
CREATE TABLE IF NOT EXISTS world_state (
    channel  TEXT NOT NULL,
    key      TEXT NOT NULL,
    value    TEXT,
    version  INTEGER NOT NULL,
    PRIMARY KEY (channel, key)
);
CREATE TABLE IF NOT EXISTS blocks (
    channel  TEXT NOT NULL,
    number   INTEGER NOT NULL,
    hash     TEXT NOT NULL,
    body     TEXT NOT NULL,
    PRIMARY KEY (channel, number)
);
CREATE INDEX IF NOT EXISTS idx_blocks_hash ON blocks(hash);
CREATE TABLE IF NOT EXISTS tx_validation (
    channel      TEXT NOT NULL,
    tx_id        TEXT NOT NULL,
    block_number INTEGER NOT NULL,
    valid        INTEGER NOT NULL,
    code         TEXT NOT NULL,
    reason       TEXT NOT NULL,
    PRIMARY KEY (channel, tx_id)
);
CREATE TABLE IF NOT EXISTS committed_tx_ids (
    channel      TEXT NOT NULL,
    tx_id        TEXT NOT NULL,
    block_number INTEGER NOT NULL,
    PRIMARY KEY (channel, tx_id)
);
"""


class WorldState:
    """Versioned key-value store, one namespace per channel."""

    def __init__(self, path: str | Path = ":memory:"):
        self.path = str(path)
        if self.path != ":memory:":
            Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        # A web server answers requests on a pool of threads, and sqlite3
        # refuses by default to let a connection cross one. Sharing a single
        # connection guarded by a lock is the right trade here: the ledger is
        # append-only and low-throughput, and serialising access also gives the
        # commit path the mutual exclusion it needs anyway — two blocks must
        # never interleave their writes.
        self.conn = sqlite3.connect(self.path, check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        self._lock = threading.RLock()
        with self._lock:
            self.conn.executescript(_SCHEMA)
            self.conn.commit()

    @property
    def is_persistent(self) -> bool:
        return self.path != ":memory:"

    # -- reads ------------------------------------------------------------
    def get(self, channel: str, key: str) -> tuple[Any, int]:
        """Returns (value, version). A missing key is (None, 0), not an error."""
        with self._lock:
            row = self.conn.execute(
                "SELECT value, version FROM world_state WHERE channel=? AND key=?",
                (channel, key),
            ).fetchone()
        if row is None:
            return None, 0
        value = json.loads(row["value"]) if row["value"] is not None else None
        return value, row["version"]

    def version(self, channel: str, key: str) -> int:
        return self.get(channel, key)[1]

    def range(self, channel: str, prefix: str) -> Iterator[tuple[str, Any]]:
        """Every key under a prefix, in key order. The chaincode 'query' path."""
        with self._lock:
            rows = self.conn.execute(
                "SELECT key, value FROM world_state "
                "WHERE channel=? AND key LIKE ? AND value IS NOT NULL ORDER BY key",
                (channel, prefix + "%"),
            ).fetchall()
        for row in rows:
            yield row["key"], json.loads(row["value"])

    # -- writes -----------------------------------------------------------
    def apply(self, channel: str, key: str, value: Any) -> int:
        """Set a key and bump its version. Returns the new version."""
        _, current = self.get(channel, key)
        new_version = current + 1
        encoded = None if value is None else json.dumps(value, sort_keys=True)
        with self._lock:
            self.conn.execute(
                "INSERT INTO world_state(channel,key,value,version) VALUES(?,?,?,?) "
                "ON CONFLICT(channel,key) DO UPDATE SET value=excluded.value, "
                "version=excluded.version",
                (channel, key, encoded, new_version),
            )
        return new_version

    def commit(self) -> None:
        with self._lock:
            self.conn.commit()

    # -- block storage ----------------------------------------------------
    def store_block(self, channel: str, number: int, block_hash: str, body: dict) -> None:
        with self._lock:
            self.conn.execute(
                "INSERT OR REPLACE INTO blocks(channel,number,hash,body) VALUES(?,?,?,?)",
                (channel, number, block_hash, json.dumps(body, sort_keys=True)),
            )

    def load_block(self, channel: str, number: int) -> dict | None:
        with self._lock:
            row = self.conn.execute(
                "SELECT body FROM blocks WHERE channel=? AND number=?", (channel, number)
            ).fetchone()
        return json.loads(row["body"]) if row else None

    def load_block_hash(self, channel: str, number: int) -> str | None:
        with self._lock:
            row = self.conn.execute(
                "SELECT hash FROM blocks WHERE channel=? AND number=?", (channel, number)
            ).fetchone()
        return row["hash"] if row else None

    def load_blocks(self, channel: str) -> list[dict[str, Any]]:
        """Load every persisted block on a channel in block-number order."""
        with self._lock:
            rows = self.conn.execute(
                "SELECT body FROM blocks WHERE channel=? ORDER BY number ASC", (channel,)
            ).fetchall()
        return [json.loads(row["body"]) for row in rows]

    def has_channel(self, channel: str) -> bool:
        with self._lock:
            row = self.conn.execute(
                "SELECT 1 FROM blocks WHERE channel=? LIMIT 1", (channel,)
            ).fetchone()
        return row is not None

    def list_channels(self) -> list[str]:
        with self._lock:
            rows = self.conn.execute(
                "SELECT DISTINCT channel FROM blocks ORDER BY channel"
            ).fetchall()
        return [row["channel"] for row in rows]

    def height(self, channel: str) -> int:
        with self._lock:
            row = self.conn.execute(
                "SELECT MAX(number) AS n FROM blocks WHERE channel=?", (channel,)
            ).fetchone()
        return -1 if row["n"] is None else row["n"]

    # -- validation & replay protection storage ---------------------------
    def store_validation(
        self,
        channel: str,
        tx_id: str,
        block_number: int,
        valid: bool,
        code: str,
        reason: str = "",
    ) -> None:
        with self._lock:
            self.conn.execute(
                "INSERT OR REPLACE INTO tx_validation"
                "(channel,tx_id,block_number,valid,code,reason) VALUES(?,?,?,?,?,?)",
                (channel, tx_id, block_number, 1 if valid else 0, code, reason),
            )

    def load_validations(self, channel: str) -> dict[str, dict[str, Any]]:
        with self._lock:
            rows = self.conn.execute(
                "SELECT tx_id, valid, code, reason FROM tx_validation WHERE channel=?",
                (channel,),
            ).fetchall()
        return {
            row["tx_id"]: {
                "tx_id": row["tx_id"],
                "valid": bool(row["valid"]),
                "code": row["code"],
                "reason": row["reason"],
            }
            for row in rows
        }

    def store_committed_tx_id(self, channel: str, tx_id: str, block_number: int) -> None:
        with self._lock:
            self.conn.execute(
                "INSERT OR IGNORE INTO committed_tx_ids(channel,tx_id,block_number) VALUES(?,?,?)",
                (channel, tx_id, block_number),
            )

    def load_committed_tx_ids(self, channel: str) -> set[str]:
        with self._lock:
            rows = self.conn.execute(
                "SELECT tx_id FROM committed_tx_ids WHERE channel=?", (channel,)
            ).fetchall()
        return {row["tx_id"] for row in rows}

    def close(self) -> None:
        with self._lock:
            self.conn.commit()
            self.conn.close()
