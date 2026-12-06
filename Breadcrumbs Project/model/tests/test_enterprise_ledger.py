"""
Enterprise ledger hardening tests:
  1. SQLite persistence of blocks, validation outcomes, and replay protection
     (`committed_tx_ids`) across process restarts (`build(db_path=...)`).
  2. Native schema support for `production_output` and `esg_utility_log`.
  3. Immutable `witnessed_under_round` governance metadata on committed records.
  4. Channel-policy `minimum_iterations` floor enforcement in `publish_beacon`.
  5. Batch epoch inspection helpers (`list_anchored_primes`, `list_unanchored`).
"""

from __future__ import annotations

import json
import sqlite3

import pytest

from model.accumulator import Accumulator, run_ceremony, vdf
from model.anchoring import anchor_epoch, install_group
from model.chaincode.anchor import list_unanchored as anchor_list_unanchored
from model.chaincode.anchor import record_element
from model.chaincode.doccustody import VALID_TYPES, bucket_key
from model.chaincode.witness import attestation_payload, share_commitment
from model.consortium import DOCUMENT_CHANNEL, MODEL_CHANNEL, build
from model.ledger import (
    AND,
    ChaincodeError,
    Context,
    Network,
    OrderingService,
    Transaction,
    WorldState,
)
from model.ledger.crypto import sign
from model.merkle import MerkleTree

TS = "2026-08-05T09:14:00Z"
TS2 = "2026-09-10T11:30:00Z"
BITS = 1024


@pytest.fixture(scope="module")
def ceremony():
    """Shared RSA group ceremony for fast anchor/beacon tests."""
    return run_ceremony(
        "BGMEAConsortiumMSP",
        {"ApexTextileMSP": b"1" * 32, "BVCertificationMSP": b"2" * 32},
        bits=BITS,
        keep_factors=False,
    )


def _commit_record(
    consortium,
    record_id: str,
    record_type: str = "payroll_register",
    period: str = "2026-07",
    site: str = "Gazipur",
    channel: str = DOCUMENT_CHANNEL,
    rows: list[dict] | None = None,
    attestations: list[dict] | None = None,
    ts: str = TS,
    merkle_root: str | None = None,
):
    body = rows or [{"row_ref": f"{record_id}-{i}", "value": 100 + i} for i in range(4)]
    args: dict = {
        "record_id": record_id,
        "merkle_root": merkle_root or MerkleTree(body).root,
        "record_type": record_type,
        "period": period,
        "site": site,
        "row_count": len(body),
        "schema_version": "v2.2.0",
        "timestamp": ts,
    }
    if attestations is not None:
        args["attestations"] = attestations
    return consortium.network.invoke(
        channel,
        "doccustody",
        "commit_record",
        args,
        submitter=consortium.who("fatema.begum"),
        endorsers=consortium.endorsers(["ApexTextileMSP", "BVCertificationMSP"]),
        timestamp=ts,
    )


# --------------------------------------------------------------------------
# 1. Persistent block log, validation outcomes, and replay protection
# --------------------------------------------------------------------------
def test_blocks_height_validation_and_verify_chain_survive_sqlite_restart(tmp_path):
    """
    A file-backed ledger must restore its full block history, validation results
    (both VALID and rejected transactions), and chain integrity across restarts
    without clobbering block 0 or re-seeding founding members.
    """
    db_file = tmp_path / "enterprise_ledger.db"
    c1 = build(db_path=str(db_file), timestamp="2026-03-01T00:00:00Z")

    b1, res1, _ = _commit_record(c1, "rc-p-001", record_type="payroll_register")
    assert res1.valid and b1 is not None
    b2, res2, _ = _commit_record(c1, "rc-p-002", record_type="production_output")
    assert res2.valid and b2 is not None

    # Seal the payroll bucket.
    _, seal_res, _ = c1.network.invoke(
        DOCUMENT_CHANNEL,
        "doccustody",
        "seal_period",
        {
            "site": "Gazipur",
            "record_type": "payroll_register",
            "period": "2026-07",
            "record_ids": ["rc-p-001"],
            "timestamp": TS,
        },
        submitter=c1.who("fatema.begum"),
        endorsers=c1.endorsers(["ApexTextileMSP", "BVCertificationMSP"]),
        timestamp=TS,
    )
    assert seal_res.valid

    # Commit an intentionally invalid transaction (missing BV endorsement).
    bad_tx = c1.network.propose(
        DOCUMENT_CHANNEL,
        "doccustody",
        "grant_access",
        {
            "grant_id": "g-bad-persist",
            "record_id": "rc-p-001",
            "requester_msp": "PrimarkSourcingMSP",
            "purpose_code": "ETH-WAGE-VERIFY",
            "field_name": "value",
            "expires_at": "2027-01-01T00:00:00Z",
            "timestamp": TS,
        },
        submitter=c1.who("fatema.begum"),
        endorsers=c1.endorsers(["ApexTextileMSP"]),
        timestamp=TS,
    )
    c1.network.submit(bad_tx)
    c1.network.commit(TS, DOCUMENT_CHANNEL)
    assert c1.network.channels[DOCUMENT_CHANNEL].validation[bad_tx.tx_id].code == (
        "ENDORSEMENT_POLICY_FAILURE"
    )

    doc_ch_1 = c1.network.channels[DOCUMENT_CHANNEL]
    mod_ch_1 = c1.network.channels[MODEL_CHANNEL]
    orig_doc_height = doc_ch_1.height
    orig_doc_hashes = [b.block_hash for b in doc_ch_1.blocks]
    orig_mod_height = mod_ch_1.height
    orig_mod_hashes = [b.block_hash for b in mod_ch_1.blocks]
    assert orig_doc_height == 5  # genesis + 2 records + seal + invalid grant
    assert doc_ch_1.verify_chain() == (True, "")
    assert mod_ch_1.verify_chain() == (True, "")
    c1.network.state.close()

    # Restart with a different boot timestamp — genesis block 0 must remain intact.
    c2 = build(db_path=str(db_file), timestamp="2026-12-01T00:00:00Z")
    doc_ch_2 = c2.network.channels[DOCUMENT_CHANNEL]
    mod_ch_2 = c2.network.channels[MODEL_CHANNEL]

    assert doc_ch_2.height == orig_doc_height
    assert [b.block_hash for b in doc_ch_2.blocks] == orig_doc_hashes
    assert mod_ch_2.height == orig_mod_height
    assert [b.block_hash for b in mod_ch_2.blocks] == orig_mod_hashes

    ok_doc, why_doc = doc_ch_2.verify_chain()
    ok_mod, why_mod = mod_ch_2.verify_chain()
    assert ok_doc, why_doc
    assert ok_mod, why_mod

    # Validation outcomes for both valid and rejected transactions survived.
    assert doc_ch_2.validation[res1.tx_id].valid is True
    assert doc_ch_2.validation[res1.tx_id].code == "VALID"
    assert doc_ch_2.validation[bad_tx.tx_id].valid is False
    assert doc_ch_2.validation[bad_tx.tx_id].code == "ENDORSEMENT_POLICY_FAILURE"
    assert doc_ch_2.validation[bad_tx.tx_id].reason

    # World state and chain queries match pre-restart records.
    reloaded_rec = c2.network.query(
        DOCUMENT_CHANNEL, "doccustody", "get_record", {"record_id": "rc-p-002"}, c2.who("fatema.begum")
    )
    assert reloaded_rec["record_type"] == "production_output"

    # Appending new blocks after reload chains cleanly onto the restored head.
    b_new, res_new, _ = _commit_record(c2, "rc-p-003", record_type="esg_utility_log", ts=TS2)
    assert res_new.valid and b_new is not None
    assert b_new.number == orig_doc_height
    assert b_new.previous_hash == orig_doc_hashes[-1]
    assert doc_ch_2.height == orig_doc_height + 1
    assert doc_ch_2.verify_chain() == (True, "")
    c2.network.state.close()

    # A third restart restores both pre-restart and post-restart blocks.
    c3 = build(db_path=str(db_file), timestamp="2027-01-01T00:00:00Z")
    assert c3.network.channels[DOCUMENT_CHANNEL].height == orig_doc_height + 1
    assert c3.network.channels[DOCUMENT_CHANNEL].verify_chain() == (True, "")
    c3.network.state.close()


def test_duplicate_txid_replay_protection_survives_sqlite_restart(tmp_path):
    """
    A blind-write transaction (empty read set, so MVCC cannot catch a replay)
    must still be rejected as DUPLICATE_TXID after a full process restart.
    """
    db_file = tmp_path / "replay_persist.db"

    def blind_write(ctx, function, args):
        ctx.put(f"invoice:{args['id']}", {"amount": args["amount"], "run": args["run"]})
        return "ok"

    c1 = build(db_path=str(db_file))
    c1.network.install(
        "blind",
        blind_write,
        AND("ApexTextileMSP", "BVCertificationMSP"),
        ["ApexTextileMSP", "BVCertificationMSP"],
    )
    tx = c1.network.propose(
        MODEL_CHANNEL,
        "blind",
        "pay",
        {"id": "INV-900", "amount": 75000, "run": 1},
        c1.who("fatema.begum"),
        c1.endorsers(["ApexTextileMSP", "BVCertificationMSP"]),
        TS,
    )
    assert tx.read_set == []
    c1.network.submit(tx)
    c1.network.commit(TS, MODEL_CHANNEL)
    assert c1.network.channels[MODEL_CHANNEL].validation[tx.tx_id].valid
    saved_tx = tx.to_dict()
    c1.network.state.close()

    # Restart on the same SQLite database and replay the exact serialized tx.
    c2 = build(db_path=str(db_file))
    c2.network.install(
        "blind",
        blind_write,
        AND("ApexTextileMSP", "BVCertificationMSP"),
        ["ApexTextileMSP", "BVCertificationMSP"],
    )
    replayed = Transaction.from_dict(saved_tx)
    assert replayed.tx_id == tx.tx_id
    assert replayed.tx_id in c2.network.channels[MODEL_CHANNEL].committed_tx_ids

    c2.network.submit(replayed)
    c2.network.commit(TS2, MODEL_CHANNEL)
    res = c2.network.channels[MODEL_CHANNEL].validation[replayed.tx_id]
    assert not res.valid
    assert res.code == "DUPLICATE_TXID"
    assert c2.network.channels[MODEL_CHANNEL].verify_chain() == (True, "")
    c2.network.state.close()

    # Verify the DUPLICATE_TXID outcome also persists across another restart.
    c3 = build(db_path=str(db_file))
    res3 = c3.network.channels[MODEL_CHANNEL].validation[replayed.tx_id]
    assert not res3.valid
    assert res3.code == "DUPLICATE_TXID"
    c3.network.state.close()


def test_tampering_with_persisted_sqlite_block_is_caught_after_restart(tmp_path):
    """Direct on-disk SQLite tampering must fail verify_chain() on reload."""
    db_file = tmp_path / "tamper.db"
    c1 = build(db_path=str(db_file))
    _commit_record(c1, "rc-tamper-1")
    c1.network.state.close()

    # Edit block 1 body JSON directly in SQLite without updating block_hash.
    conn = sqlite3.connect(str(db_file))
    row = conn.execute(
        "SELECT body FROM blocks WHERE channel=? AND number=1", (DOCUMENT_CHANNEL,)
    ).fetchone()
    body = json.loads(row[0])
    body["transactions"][0]["args"]["merkle_root"] = "f" * 64
    conn.execute(
        "UPDATE blocks SET body=? WHERE channel=? AND number=1",
        (json.dumps(body, sort_keys=True), DOCUMENT_CHANNEL),
    )
    conn.commit()
    conn.close()

    c2 = build(db_path=str(db_file))
    ok, why = c2.network.channels[DOCUMENT_CHANNEL].verify_chain()
    assert not ok
    assert "does not match its committed hash" in why
    c2.network.state.close()


def test_network_reload_discovers_custom_channels_and_backfills_legacy_tx_ids(tmp_path):
    """
    Opening a WorldState directly discovers custom channels automatically, and
    pre-upgrade databases lacking committed_tx_ids rows still block replays.
    """
    db_file = tmp_path / "custom_and_legacy.db"
    c1 = build(db_path=str(db_file))
    c1.network.create_channel(
        "ug-gunze-depz",
        ["ApexTextileMSP", "BVCertificationMSP", "BGMEAConsortiumMSP"],
        TS,
    )
    _, res, _ = _commit_record(c1, "rc-custom-1", channel="ug-gunze-depz")
    assert res.valid
    c1.network.state.close()

    # Simulate a pre-upgrade DB that has `blocks` rows but empty `committed_tx_ids`.
    conn = sqlite3.connect(str(db_file))
    conn.execute("DELETE FROM committed_tx_ids")
    conn.commit()
    conn.close()

    c2 = build(db_path=str(db_file))
    assert "ug-gunze-depz" in c2.network.channels
    ch = c2.network.channels["ug-gunze-depz"]
    assert ch.height == 2
    assert ch.verify_chain() == (True, "")
    assert res.tx_id in ch.committed_tx_ids

    # Also verify raw Network(msp, orderer, WorldState(db_file)) reloads channels.
    raw_net = Network(c2.msp, OrderingService(["o0", "o1", "o2"]), WorldState(db_file))
    assert "ug-gunze-depz" in raw_net.channels
    assert raw_net.channels["ug-gunze-depz"].height == 2
    raw_net.state.close()
    c2.network.state.close()


# --------------------------------------------------------------------------
# 2. Schema hardening: production_output & esg_utility_log
# --------------------------------------------------------------------------
def test_production_output_and_esg_utility_log_commit_and_seal_natively():
    assert "production_output" in VALID_TYPES
    assert "esg_utility_log" in VALID_TYPES

    c = build()
    caller = c.who("fatema.begum")
    endorsers = c.endorsers(["ApexTextileMSP", "BVCertificationMSP"])

    prod_rows = [
        {"line_id": "L-04", "style_code": "UG-KNIT-2026", "units_ok": 1420, "reject_pct": 1},
        {"line_id": "L-05", "style_code": "UG-KNIT-2026", "units_ok": 1380, "reject_pct": 2},
    ]
    esg_rows = [
        {"meter_id": "SOLAR-424KWP", "solar_kwh": 1680, "etp_cod_mg_l": 42, "whrb_steam_kg": 910},
        {"meter_id": "GRID-DEPZ-01", "grid_kwh": 3210, "water_m3": 118, "leed_tier": "platinum"},
    ]

    _, res_prod, _ = _commit_record(
        c, "rc-prod-001", record_type="production_output", period="2026-08", site="Savar", rows=prod_rows
    )
    _, res_esg, _ = _commit_record(
        c, "rc-esg-001", record_type="esg_utility_log", period="2026-08", site="Savar", rows=esg_rows
    )
    assert res_prod.valid and res_esg.valid

    # Both record types can be sealed and completeness-checked cleanly.
    for rtype, rid in (("production_output", "rc-prod-001"), ("esg_utility_log", "rc-esg-001")):
        _, s_res, s_resp = c.network.invoke(
            DOCUMENT_CHANNEL,
            "doccustody",
            "seal_period",
            {
                "site": "Savar",
                "record_type": rtype,
                "period": "2026-08",
                "record_ids": [rid],
                "timestamp": TS,
            },
            submitter=caller,
            endorsers=endorsers,
            timestamp=TS,
        )
        assert s_res.valid and s_resp["record_count"] == 1

        check = c.network.query(
            DOCUMENT_CHANNEL,
            "doccustody",
            "check_completeness",
            {
                "owner_msp": "ApexTextileMSP",
                "site": "Savar",
                "record_type": rtype,
                "period": "2026-08",
                "disclosed_record_ids": [rid],
            },
            caller=c.who("james.holloway"),
        )
        assert check["sealed"] is True and check["complete"] is True

    # Unknown types are still refused.
    with pytest.raises(ChaincodeError, match="unknown record type"):
        _commit_record(c, "rc-bad-type", record_type="unregistered_schema")


# --------------------------------------------------------------------------
# 3. Immutable witnessed_under_round tracking
# --------------------------------------------------------------------------
def test_witnessed_under_round_tracks_historical_regime_immutably():
    """
    Records committed before any witness round closes carry
    `witnessed_under_round = None`; records committed while a round is active
    carry that exact `round_id` even after later rounds supersede it.
    """
    c = build()
    ch = "records-witness-regime"
    members = ["ApexTextileMSP", "NoorGarmentsMSP", "CrescentFashionMSP", "BVCertificationMSP"]
    who = {
        "ApexTextileMSP": "fatema.begum",
        "NoorGarmentsMSP": "noor.operator",
        "CrescentFashionMSP": "crescent.operator",
        "BVCertificationMSP": "meera.nair",
    }
    c.network.create_channel(ch, [*members, "BGMEAConsortiumMSP"], TS)
    endorsers = c.endorsers(["ApexTextileMSP", "BVCertificationMSP"])

    def _run_round(round_id: str, salt_prefix: str, sample_percent: int = 0):
        c.network.invoke(
            ch,
            "doccustody",
            "open_seed_round",
            {
                "round_id": round_id,
                "members": members,
                "sample_percent": sample_percent,
                "quorum": 1,
                "timestamp": TS,
            },
            submitter=c.who("rafiqul.islam"),
            endorsers=endorsers,
            timestamp=TS,
        )
        shares = {m: f"{salt_prefix}{idx:02x}" * 8 for idx, m in enumerate(members, start=1)}
        for m in members:
            c.network.invoke(
                ch,
                "doccustody",
                "commit_seed_share",
                {"round_id": round_id, "commitment": share_commitment(shares[m]), "timestamp": TS},
                submitter=c.who(who[m]),
                endorsers=endorsers,
                timestamp=TS,
            )
        for m in members:
            c.network.invoke(
                ch,
                "doccustody",
                "reveal_seed_share",
                {"round_id": round_id, "share": shares[m], "timestamp": TS},
                submitter=c.who(who[m]),
                endorsers=endorsers,
                timestamp=TS,
            )

    # 1. Before any round exists -> witnessed_under_round is None.
    _, r_pre, resp_pre = _commit_record(c, "rc-pre-rule", channel=ch)
    assert r_pre.valid and resp_pre["witnessed_under_round"] is None
    rec_pre = c.network.query(
        ch, "doccustody", "get_record", {"record_id": "rc-pre-rule"}, c.who("fatema.begum")
    )
    assert rec_pre["witnessed_under_round"] is None

    # 2. While a round is open (committing) but NOT closed -> still None.
    c.network.invoke(
        ch,
        "doccustody",
        "open_seed_round",
        {
            "round_id": "round-open-only",
            "members": members,
            "sample_percent": 0,
            "quorum": 1,
            "timestamp": TS,
        },
        submitter=c.who("rafiqul.islam"),
        endorsers=endorsers,
        timestamp=TS,
    )
    _, r_open, _ = _commit_record(c, "rc-during-open", channel=ch)
    assert r_open.valid
    rec_open = c.network.query(
        ch, "doccustody", "get_record", {"record_id": "rc-during-open"}, c.who("fatema.begum")
    )
    assert rec_open["witnessed_under_round"] is None

    # 3. Close round-1 and commit both a witnessed payroll record and an unsampled production_output.
    _run_round("round-1", "a1", sample_percent=0)

    req1 = c.network.query(
        ch,
        "doccustody",
        "witness_requirement",
        {"record_id": "rc-r1-pay", "record_type": "payroll_register"},
        caller=c.who("fatema.begum"),
    )
    assert req1["in_force"] and req1["round_id"] == "round-1" and req1["required"]

    rows = [{"row_ref": "r1-0", "value": 15000}]
    root = MerkleTree(rows).root
    att_record = {
        "record_id": "rc-r1-pay",
        "merkle_root": root,
        "bucket": bucket_key("ApexTextileMSP", "Gazipur", "payroll_register", "2026-07"),
        "owner_msp": "ApexTextileMSP",
    }
    atts1 = []
    for w_msp in req1["witnesses"]:
        ident = c.org_identity(w_msp)
        atts1.append(
            {
                "witness_msp": w_msp,
                "check_code": "source_system_readback",
                "attested_at": TS,
                "certificate_pem": ident.certificate_pem(),
                "signature": sign(
                    ident.private_key, attestation_payload(att_record, "source_system_readback", TS)
                ),
            }
        )
    _, r_r1_pay, resp_r1_pay = _commit_record(
        c,
        "rc-r1-pay",
        record_type="payroll_register",
        channel=ch,
        rows=rows,
        attestations=atts1,
        merkle_root=root,
    )
    assert r_r1_pay.valid and resp_r1_pay["witnessed_under_round"] == "round-1"
    rec_r1_pay = c.network.query(
        ch, "doccustody", "get_record", {"record_id": "rc-r1-pay"}, c.who("fatema.begum")
    )
    assert rec_r1_pay["witnessed_under_round"] == "round-1"

    # Unsampled record under active round-1 still records round-1 as its governing regime.
    _, r_r1_prod, _ = _commit_record(c, "rc-r1-prod", record_type="production_output", channel=ch)
    assert r_r1_prod.valid
    rec_r1_prod = c.network.query(
        ch, "doccustody", "get_record", {"record_id": "rc-r1-prod"}, c.who("fatema.begum")
    )
    assert rec_r1_prod["witnessed_under_round"] == "round-1"
    assert rec_r1_prod["witnesses"] == []

    # 4. Close round-2; historical records keep their original witnessed_under_round!
    _run_round("round-2", "b2", sample_percent=0)
    _, r_r2_esg, _ = _commit_record(c, "rc-r2-esg", record_type="esg_utility_log", channel=ch)
    assert r_r2_esg.valid

    assert (
        c.network.query(ch, "doccustody", "get_record", {"record_id": "rc-r2-esg"}, c.who("fatema.begum"))[
            "witnessed_under_round"
        ]
        == "round-2"
    )
    assert (
        c.network.query(ch, "doccustody", "get_record", {"record_id": "rc-r1-pay"}, c.who("fatema.begum"))[
            "witnessed_under_round"
        ]
        == "round-1"
    )
    assert (
        c.network.query(ch, "doccustody", "get_record", {"record_id": "rc-pre-rule"}, c.who("fatema.begum"))[
            "witnessed_under_round"
        ]
        is None
    )

    # Historical round_id lookup on witness_requirement matches round-1 assignment.
    hist_req = c.network.query(
        ch,
        "doccustody",
        "witness_requirement",
        {"record_id": "rc-r1-pay", "record_type": "payroll_register", "round_id": "round-1"},
        caller=c.who("fatema.begum"),
    )
    assert hist_req["round_id"] == "round-1"
    assert hist_req["witnesses"] == req1["witnesses"]


# --------------------------------------------------------------------------
# 4. publish_beacon channel-policy minimum_iterations floor enforcement
# --------------------------------------------------------------------------
def test_publish_beacon_enforces_channel_config_floor(ceremony):
    """
    When channel genesis config sets `anchor_params.minimum_iterations`, a
    beacon publisher cannot undercut it by supplying a smaller argument.
    """
    group, transcript, _ = ceremony
    c = build(anchor_minimum_iterations=1500)
    install_group(c, DOCUMENT_CHANNEL, group, transcript, TS)
    _commit_record(c, "rc-beacon-1")
    anchor_epoch(c, DOCUMENT_CHANNEL, [("record", "rc-beacon-1")], TS)

    caller = c.who("fatema.begum")
    endorsers = c.endorsers(["ApexTextileMSP", "BVCertificationMSP"])
    digest = c.network.query(DOCUMENT_CHANNEL, "anchor", "get_digest", {"epoch": 1}, caller=caller)
    x = group.element_from({"beacon_seed": digest["parameters_hash"], "epoch": 1})

    # Proof with 500 squarings is refused even if caller claims minimum_iterations=100.
    y_short, proof_short = vdf.evaluate(group, x, 500)
    with pytest.raises(ChaincodeError, match="less work than the consortium requires"):
        c.network.invoke(
            DOCUMENT_CHANNEL,
            "anchor",
            "publish_beacon",
            {
                "epoch": 1,
                "output_hex": format(y_short, "x"),
                "proof": proof_short,
                "minimum_iterations": 100,
                "timestamp": TS,
            },
            submitter=caller,
            endorsers=endorsers,
            timestamp=TS,
        )

    # Omitting minimum_iterations still enforces the channel floor of 1500.
    with pytest.raises(ChaincodeError, match="less work than the consortium requires"):
        c.network.invoke(
            DOCUMENT_CHANNEL,
            "anchor",
            "publish_beacon",
            {
                "epoch": 1,
                "output_hex": format(y_short, "x"),
                "proof": proof_short,
                "timestamp": TS,
            },
            submitter=caller,
            endorsers=endorsers,
            timestamp=TS,
        )

    # Meeting the channel floor succeeds and records the enforced floor.
    y_ok, proof_ok = vdf.evaluate(group, x, 1500)
    _, result, resp = c.network.invoke(
        DOCUMENT_CHANNEL,
        "anchor",
        "publish_beacon",
        {
            "epoch": 1,
            "output_hex": format(y_ok, "x"),
            "proof": proof_ok,
            "minimum_iterations": 100,
            "timestamp": TS,
        },
        submitter=caller,
        endorsers=endorsers,
        timestamp=TS,
    )
    assert result.valid and resp["verified"] is True
    assert resp["minimum_iterations_enforced"] == 1500


def test_publish_beacon_enforces_anchor_params_and_higher_caller_bar(ceremony):
    """
    Consortium can configure `anchor_params.minimum_iterations` via `init_group`
    or `set_anchor_params`, non-consortium orgs cannot lower it, and `publish_beacon`
    enforces max(config_min, arg_min).
    """
    group, transcript, _ = ceremony
    c = build()
    install_group(c, DOCUMENT_CHANNEL, group, transcript, TS, minimum_iterations=1000)
    _commit_record(c, "rc-beacon-2")
    anchor_epoch(c, DOCUMENT_CHANNEL, [("record", "rc-beacon-2")], TS)

    caller = c.who("fatema.begum")
    consortium_admin = c.who("rafiqul.islam")
    endorsers = c.endorsers(["ApexTextileMSP", "BVCertificationMSP"])

    params = c.network.query(DOCUMENT_CHANNEL, "anchor", "get_anchor_params", {}, caller=caller)
    assert params["minimum_iterations"] == 1000

    # A factory cannot modify channel anchor parameters.
    with pytest.raises(ChaincodeError, match="only the consortium"):
        c.network.invoke(
            DOCUMENT_CHANNEL,
            "anchor",
            "set_anchor_params",
            {"minimum_iterations": 1, "timestamp": TS},
            submitter=caller,
            endorsers=endorsers,
            timestamp=TS,
        )

    # Consortium raises the floor to 1800.
    _, set_res, _ = c.network.invoke(
        DOCUMENT_CHANNEL,
        "anchor",
        "set_anchor_params",
        {"minimum_iterations": 1800, "timestamp": TS},
        submitter=consortium_admin,
        endorsers=endorsers,
        timestamp=TS,
    )
    assert set_res.valid

    digest = c.network.query(DOCUMENT_CHANNEL, "anchor", "get_digest", {"epoch": 1}, caller=caller)
    x = group.element_from({"beacon_seed": digest["parameters_hash"], "epoch": 1})

    # Proof with 1800 meets config_min (1800) but fails when caller demands 2500.
    y_1800, proof_1800 = vdf.evaluate(group, x, 1800)
    with pytest.raises(ChaincodeError, match="less work than the consortium requires"):
        c.network.invoke(
            DOCUMENT_CHANNEL,
            "anchor",
            "publish_beacon",
            {
                "epoch": 1,
                "output_hex": format(y_1800, "x"),
                "proof": proof_1800,
                "minimum_iterations": 2500,
                "timestamp": TS,
            },
            submitter=caller,
            endorsers=endorsers,
            timestamp=TS,
        )

    # Proof with 1800 succeeds when caller requests <= 1800.
    _, ok_res, ok_resp = c.network.invoke(
        DOCUMENT_CHANNEL,
        "anchor",
        "publish_beacon",
        {
            "epoch": 1,
            "output_hex": format(y_1800, "x"),
            "proof": proof_1800,
            "minimum_iterations": 10,
            "timestamp": TS,
        },
        submitter=caller,
        endorsers=endorsers,
        timestamp=TS,
    )
    assert ok_res.valid and ok_resp["minimum_iterations_enforced"] == 1800


# --------------------------------------------------------------------------
# 5. Batch epoch inspection helpers: list_anchored_primes & list_unanchored
# --------------------------------------------------------------------------
def test_list_anchored_primes_and_list_unanchored_helpers(ceremony):
    group, transcript, _ = ceremony
    c = build()
    install_group(c, DOCUMENT_CHANNEL, group, transcript, TS)
    caller = c.who("fatema.begum")
    endorsers = c.endorsers(["ApexTextileMSP", "BVCertificationMSP"])

    _commit_record(c, "rc-u-1", record_type="production_output")
    _commit_record(c, "rc-u-2", record_type="production_output")
    _commit_record(c, "rc-u-3", record_type="esg_utility_log")
    _, seal_res, _ = c.network.invoke(
        DOCUMENT_CHANNEL,
        "doccustody",
        "seal_period",
        {
            "site": "Gazipur",
            "record_type": "production_output",
            "period": "2026-07",
            "record_ids": ["rc-u-1", "rc-u-2"],
            "timestamp": TS,
        },
        submitter=caller,
        endorsers=endorsers,
        timestamp=TS,
    )
    assert seal_res.valid
    bucket = bucket_key("ApexTextileMSP", "Gazipur", "production_output", "2026-07")

    # Initially nothing is anchored; all 3 records and 1 seal appear unanchored.
    assert c.network.query(DOCUMENT_CHANNEL, "anchor", "list_anchored_primes", {}, caller=caller) == []
    unanchored_0 = c.network.query(DOCUMENT_CHANNEL, "anchor", "list_unanchored", {}, caller=caller)
    assert {(u["kind"], u["key"]) for u in unanchored_0} == {
        ("record", "rc-u-1"),
        ("record", "rc-u-2"),
        ("record", "rc-u-3"),
        ("seal", bucket),
    }

    # Anchor rc-u-1 and rc-u-2 in epoch 1.
    anchor_epoch(c, DOCUMENT_CHANNEL, [("record", "rc-u-1"), ("record", "rc-u-2")], TS)

    anchored_1 = c.network.query(DOCUMENT_CHANNEL, "anchor", "list_anchored_primes", {}, caller=caller)
    assert len(anchored_1) == 2
    assert {e["key"] for e in anchored_1} == {"rc-u-1", "rc-u-2"}
    assert all(e["epoch"] == 1 for e in anchored_1)

    # Channel discovery now reports only rc-u-3 and the unanchored seal.
    unanchored_1 = c.network.query(DOCUMENT_CHANNEL, "anchor", "list_unanchored", {}, caller=caller)
    assert {(u["kind"], u["key"]) for u in unanchored_1} == {
        ("record", "rc-u-3"),
        ("seal", bucket),
    }

    # Bulk prime-list filtering works both through chaincode query and direct helper call.
    rec3 = c.network.query(DOCUMENT_CHANNEL, "doccustody", "get_record", {"record_id": "rc-u-3"}, caller=caller)
    prime3, _ = Accumulator(group=group).element(record_element(rec3))
    prime3_hex = format(prime3, "x")
    candidate_primes = [anchored_1[0]["prime_hex"], prime3_hex, anchored_1[1]["prime_hex"]]

    missing_via_query = c.network.query(
        DOCUMENT_CHANNEL, "anchor", "list_unanchored", {"primes": candidate_primes}, caller=caller
    )
    assert missing_via_query == [prime3_hex]

    ctx = Context(c.network.state, DOCUMENT_CHANNEL, caller, c.msp)
    assert anchor_list_unanchored(ctx, candidate_primes) == [prime3_hex]

    # Anchor seal v1 -> no unanchored seals remain; amend seal to v2 -> seal v2 is unanchored!
    anchor_epoch(c, DOCUMENT_CHANNEL, [("seal", bucket)], TS)
    assert (
        c.network.query(DOCUMENT_CHANNEL, "anchor", "list_unanchored", {"kind": "seal"}, caller=caller)
        == []
    )

    c.network.invoke(
        DOCUMENT_CHANNEL,
        "doccustody",
        "reopen_seal",
        {
            "site": "Gazipur",
            "record_type": "production_output",
            "period": "2026-07",
            "reason": "late shift production log arrived",
            "timestamp": TS2,
        },
        submitter=caller,
        endorsers=endorsers,
        timestamp=TS2,
    )
    _commit_record(c, "rc-u-4", record_type="production_output", ts=TS2)
    c.network.invoke(
        DOCUMENT_CHANNEL,
        "doccustody",
        "amend_seal",
        {
            "site": "Gazipur",
            "record_type": "production_output",
            "period": "2026-07",
            "added_record_ids": ["rc-u-4"],
            "reason": "added late shift production log",
            "timestamp": TS2,
        },
        submitter=caller,
        endorsers=endorsers,
        timestamp=TS2,
    )
    unanchored_seals_v2 = c.network.query(
        DOCUMENT_CHANNEL, "anchor", "list_unanchored", {"kind": "seal"}, caller=caller
    )
    assert len(unanchored_seals_v2) == 1
    assert unanchored_seals_v2[0]["key"] == bucket
    assert unanchored_seals_v2[0]["version"] == 2
