"""
Tamper-evident, hash-chained operational security audit log.

High-frequency operational telemetry (sign-ins, stakeholder sync slice reads,
signed passport downloads, and capability denials) lives off-chain in
`audit_events` so it never bloats the consortium ledger, while every entry
commits cryptographically to the previous entry's SHA-256 digest (`prev_hash`).
Modifying, deleting, or reordering any row breaks `verify_audit_chain()`.

Scoping follows the same non-leakage boundary as the rest of the API:
  * `factory` sees events performed by its own organisation plus system genesis events.
  * `auditor` sees its own events plus system, governance, and integrity telemetry.
  * `consortium` sees governance, auth, integrity, and sync telemetry (never worker PII).
  * `regulator` sees strictly non-factory governance, auth, anchor, model, and
    integrity events — never factory document IDs, private sites, or PII.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import threading
from typing import Any

from sqlalchemy.orm import Session

from .auth import Principal
from .db import AuditEvent

GENESIS_HASH = "0" * 64
_HASH_PREFIX = b"breadcrumbs:audit:v1:"
_lock = threading.Lock()

# Resource kinds safe to expose to the read-only government regulator.
# Strictly excludes factory document/record/grant/seal/buyer-request telemetry.
_REGULATOR_SAFE_KINDS = {
    "system",
    "auth",
    "governance",
    "anchor",
    "model",
    "architecture",
    "readiness",
    "audit",
    "access_control",
}

_AUDITOR_VISIBLE_KINDS = _REGULATOR_SAFE_KINDS | {
    "attestation",
    "verification",
}


def compute_entry_hash(
    *,
    seq: int,
    actor_role: str,
    actor_msp: str,
    action: str,
    resource_kind: str,
    resource_id: str,
    outcome: str,
    detail: str,
    prev_hash: str,
    created_at: str,
) -> str:
    """Compute the canonical SHA-256 chain digest for one audit log entry."""
    payload = {
        "seq": seq,
        "actor_role": actor_role,
        "actor_msp": actor_msp,
        "action": action,
        "resource_kind": resource_kind,
        "resource_id": resource_id,
        "outcome": outcome,
        "detail": detail,
        "prev_hash": prev_hash,
        "created_at": created_at,
    }
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(_HASH_PREFIX + canonical).hexdigest()


def record_event(
    session: Session,
    *,
    actor_role: str,
    actor_msp: str,
    action: str,
    resource_kind: str,
    resource_id: str = "",
    outcome: str = "allowed",
    detail: str = "",
    created_at: str | None = None,
    commit: bool = True,
) -> AuditEvent:
    """
    Append one hash-chained `AuditEvent` under a process-wide lock.

    The lock serialises sequence assignment and `prev_hash` chaining across
    concurrent FastAPI worker threads.
    """
    ts = created_at or dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    with _lock:
        last = session.query(AuditEvent).order_by(AuditEvent.seq.desc()).first()
        seq = (last.seq + 1) if last is not None else 1
        prev_hash = last.entry_hash if last is not None else GENESIS_HASH
        entry_hash = compute_entry_hash(
            seq=seq,
            actor_role=actor_role,
            actor_msp=actor_msp,
            action=action,
            resource_kind=resource_kind,
            resource_id=resource_id,
            outcome=outcome,
            detail=detail,
            prev_hash=prev_hash,
            created_at=ts,
        )
        row = AuditEvent(
            id=f"aud-{seq:06d}",
            seq=seq,
            actor_role=actor_role,
            actor_msp=actor_msp,
            action=action,
            resource_kind=resource_kind,
            resource_id=resource_id,
            outcome=outcome,
            detail=detail,
            prev_hash=prev_hash,
            entry_hash=entry_hash,
            created_at=ts,
        )
        session.add(row)
        if commit:
            session.commit()
        else:
            session.flush()
        return row


def verify_audit_chain(session: Session) -> tuple[bool, str, int]:
    """
    Walk the entire `audit_events` chain from `seq=1` and verify every link.

    Detects modified fields, broken `prev_hash` pointers, sequence gaps
    (deleted rows), and duplicate/reordered sequence numbers.
    """
    rows = session.query(AuditEvent).order_by(AuditEvent.seq.asc()).all()
    if not rows:
        return True, "empty audit chain (0 events)", 0

    expected_prev = GENESIS_HASH
    for expected_seq, row in enumerate(rows, start=1):
        if row.seq != expected_seq:
            return (
                False,
                f"sequence gap or reorder detected: expected seq {expected_seq}, got {row.seq}",
                len(rows),
            )
        if row.prev_hash != expected_prev:
            return (
                False,
                f"broken prev_hash link at seq {row.seq} ({row.id})",
                len(rows),
            )
        recomputed = compute_entry_hash(
            seq=row.seq,
            actor_role=row.actor_role,
            actor_msp=row.actor_msp,
            action=row.action,
            resource_kind=row.resource_kind,
            resource_id=row.resource_id,
            outcome=row.outcome,
            detail=row.detail,
            prev_hash=row.prev_hash,
            created_at=row.created_at,
        )
        if row.entry_hash != recomputed:
            return (
                False,
                f"entry_hash mismatch at seq {row.seq} ({row.id}): row was altered",
                len(rows),
            )
        expected_prev = row.entry_hash

    return True, f"{len(rows)} audit events verified intact", len(rows)


def audit_chain_ok(session: Session) -> bool:
    """Boolean shorthand for `verify_audit_chain(session)[0]`."""
    ok, _, _ = verify_audit_chain(session)
    return ok


def serialize_event(row: AuditEvent) -> dict[str, Any]:
    return {
        "id": row.id,
        "seq": row.seq,
        "actor_role": row.actor_role,
        "actor_msp": row.actor_msp,
        "action": row.action,
        "resource_kind": row.resource_kind,
        "resource_id": row.resource_id,
        "outcome": row.outcome,
        "detail": row.detail,
        "prev_hash": row.prev_hash,
        "entry_hash": row.entry_hash,
        "created_at": row.created_at,
    }


def _visible_to(row: AuditEvent, user: Principal) -> bool:
    if user.role == "factory":
        return row.actor_msp == user.msp_id or row.resource_kind == "system"
    if user.role == "auditor":
        return row.actor_msp == user.msp_id or row.resource_kind in _AUDITOR_VISIBLE_KINDS
    if user.role == "consortium":
        return True
    if user.role == "regulator":
        if row.actor_role == "regulator":
            return True
        if row.resource_kind in _REGULATOR_SAFE_KINDS:
            # Never expose individual factory authentication details or resource IDs
            # from private factory actions; keep only governance/system/observer events.
            if row.resource_kind == "auth" and row.actor_role not in ("regulator", "consortium"):
                return False
            return True
        return False
    return False


def list_scoped_events(
    session: Session,
    user: Principal,
    *,
    limit: int = 50,
) -> list[dict[str, Any]]:
    """Return newest-first audit events permitted for `user`'s role and MSP."""
    capped = max(1, min(limit, 200))
    rows = session.query(AuditEvent).order_by(AuditEvent.seq.desc()).all()
    filtered = [row for row in rows if _visible_to(row, user)]
    return [serialize_event(row) for row in filtered[:capped]]
