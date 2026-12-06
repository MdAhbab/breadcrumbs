"""
Enterprise backend, security, encryption, TOTP, audit chain, and stakeholder
sync tests.

Verifies all 6 `/api/enterprise/*` endpoints across all 5 roles with strict
zero-leak assertions for `regulator` and `buyer`, plus RFC-6238 TOTP,
AES-Fernet off-chain encryption and crypto-shredding, HTTP security headers,
and hash-chained audit trail tamper detection.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import os

import pytest
from app import audit, security
from app.db import Base, SessionLocal
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

ALL_ROLES = ("factory", "buyer", "auditor", "consortium", "regulator")
CORPUS_SITES = ("Chattogram", "Gazipur", "Ashulia", "Savar", "Narayanganj", "Mirpur")


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    tmp = tmp_path_factory.mktemp("breadcrumbs-enterprise")
    os.environ["BREADCRUMBS_LEDGER_PATH"] = str(tmp / "ledger.db")
    os.environ["BREADCRUMBS_DATABASE_URL"] = f"sqlite:///{tmp / 'app.db'}"

    from app import world
    from app.main import app

    with TestClient(app) as c:
        world.wait()
        yield c


def auth(client: TestClient, role: str) -> dict[str, str]:
    body = client.post("/api/auth/verify", json={"role": role, "code": "123456"}).json()
    return {"Authorization": f"Bearer {body['access_token']}"}


# --------------------------------------------------------------------------
# 1. Cryptographic & Security Unit Tests (TOTP, Fernet, Audit Chain)
# --------------------------------------------------------------------------
def test_rfc6238_totp_matches_official_sha1_vectors():
    """RFC-6238 Appendix B test vectors for SHA1 (secret = '12345678901234567890')."""
    secret_b32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
    assert security.totp_code(secret_b32, for_time=59) == "287082"
    assert security.totp_code(secret_b32, for_time=1111111109) == "081804"
    assert security.totp_code(secret_b32, for_time=1234567890) == "005924"

    # ±1 step (30s) clock-skew window accepted; ±3 steps rejected.
    t = 1_700_000_000.0
    code_prev = security.totp_code(secret_b32, for_time=t - 30)
    code_now = security.totp_code(secret_b32, for_time=t)
    code_next = security.totp_code(secret_b32, for_time=t + 30)
    code_stale = security.totp_code(secret_b32, for_time=t - 90)

    assert security.verify_totp(code_prev, secret_b32, for_time=t) is True
    assert security.verify_totp(code_now, secret_b32, for_time=t) is True
    assert security.verify_totp(code_next, secret_b32, for_time=t) is True
    assert security.verify_totp(code_stale, secret_b32, for_time=t) is False
    assert security.verify_totp("abcdef", secret_b32, for_time=t) is False


def test_fernet_field_envelope_encryption_and_crypto_shredding():
    key_a = security.generate_encryption_key()
    key_b = security.generate_encryption_key()
    rows = [{"worker_ref": "W-9001", "net_pay_bdt": 18450.00}]

    # Transparent passthrough when key is empty.
    assert security.encrypt_json_field(rows, key="") == rows
    assert security.decrypt_json_field(rows, key="") == rows

    # Authenticated Fernet envelope when key is configured.
    envelope = security.encrypt_json_field(rows, key=key_a)
    assert security.is_encrypted_envelope(envelope)
    serialized = json.dumps(envelope)
    assert "W-9001" not in serialized
    assert "18450" not in serialized
    assert security.decrypt_json_field(envelope, key=key_a) == rows

    # Passphrase stretching also round-trips cleanly.
    pass_env = security.encrypt_json_field(rows, key="united-group-vault-passphrase")
    assert security.decrypt_json_field(pass_env, key="united-group-vault-passphrase") == rows

    # Crypto-shredding: wrong key, missing key, tampered ct, or tombstone all fail.
    with pytest.raises(security.EncryptionError):
        security.decrypt_json_field(envelope, key=key_b)
    with pytest.raises(security.EncryptionError):
        security.decrypt_json_field(envelope, key="")
    tampered = {**envelope, "ct": envelope["ct"][:-4] + "AAAA"}
    with pytest.raises(security.EncryptionError):
        security.decrypt_json_field(tampered, key=key_a)
    with pytest.raises(security.EncryptionError):
        security.decrypt_json_field(security.crypto_shred_marker("GDPR erasure"), key=key_a)


def test_hash_chained_audit_log_detects_tampering_and_deletion():
    eng = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(eng)
    LocalSession = sessionmaker(bind=eng, autoflush=False, future=True)

    with LocalSession() as db:
        e1 = audit.record_event(
            db, actor_role="factory", actor_msp="ApexTextileMSP",
            action="auth.verify", resource_kind="auth", resource_id="role:factory",
            detail="first login",
        )
        e2 = audit.record_event(
            db, actor_role="buyer", actor_msp="PrimarkSourcingMSP",
            action="sync.slice", resource_kind="sync_slice", resource_id="role:buyer",
            detail="slice read",
        )
        e3 = audit.record_event(
            db, actor_role="consortium", actor_msp="BGMEAConsortiumMSP",
            action="sync.export", resource_kind="sync_export", resource_id="role:consortium",
            detail="passport exported",
        )
        assert e1.prev_hash == audit.GENESIS_HASH
        assert e2.prev_hash == e1.entry_hash
        assert e3.prev_hash == e2.entry_hash

        ok, detail, count = audit.verify_audit_chain(db)
        assert ok is True
        assert count == 3
        assert "3" in detail

        # Tampering a field breaks entry_hash immediately.
        e2.detail = "quietly rewritten"
        db.commit()
        ok, why, _ = audit.verify_audit_chain(db)
        assert ok is False
        assert "entry_hash mismatch" in why

        # Restore field and test deleting middle row -> sequence gap detected.
        e2.detail = "slice read"
        db.commit()
        assert audit.audit_chain_ok(db) is True

        db.delete(e2)
        db.commit()
        ok, why, _ = audit.verify_audit_chain(db)
        assert ok is False
        assert "sequence gap" in why


# --------------------------------------------------------------------------
# 2. HTTP Security Headers & TOTP / Quick-Login Flows
# --------------------------------------------------------------------------
def test_enterprise_http_security_headers_attached(client):
    for path in ("/api/health", "/api/auth/roles"):
        resp = client.get(path)
        assert resp.status_code == 200
        assert resp.headers.get("x-content-type-options") == "nosniff"
        assert resp.headers.get("x-frame-options") == "DENY"
        assert resp.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
        assert "camera=()" in resp.headers.get("permissions-policy", "")


def test_passwordless_quick_login_and_enforced_totp_flow(client):
    from app.config import settings

    # Default evaluation mode: passwordless quick-login works and mfa_mode is reported.
    roles = client.get("/api/auth/roles").json()
    assert all(r["mfa_mode"] == "totp_or_pilot_6digit" for r in roles)
    assert all(r["quick_login_enabled"] is True for r in roles)

    ql = client.post("/api/auth/quick-login", json={"role": "factory"})
    assert ql.status_code == 200
    assert ql.json()["access_token"]
    assert ql.json()["role"] == "factory"

    # Toggle production RFC-6238 TOTP enforcement temporarily.
    orig_enforce, orig_secret = settings.enforce_totp, settings.totp_secret
    secret = security.generate_totp_secret()
    try:
        settings.enforce_totp = True
        settings.totp_secret = secret

        enforced_roles = client.get("/api/auth/roles").json()
        assert all(r["mfa_mode"] == "totp_enforced" for r in enforced_roles)
        assert all(r["quick_login_enabled"] is False for r in enforced_roles)

        # Quick-login is refused when TOTP is enforced.
        assert client.post("/api/auth/quick-login", json={"role": "factory"}).status_code == 403

        # Wrong 6-digit code is refused with 401.
        live_code = security.totp_code(secret)
        wrong_code = "000000" if live_code != "000000" else "999999"
        bad = client.post("/api/auth/verify", json={"role": "factory", "code": wrong_code})
        assert bad.status_code == 401

        # Live RFC-6238 code succeeds and returns JWT.
        good = client.post("/api/auth/verify", json={"role": "factory", "code": live_code})
        assert good.status_code == 200
        assert good.json()["access_token"]
        assert good.json()["mfa_mode"] == "totp_enforced"
    finally:
        settings.enforce_totp = orig_enforce
        settings.totp_secret = orig_secret


def test_off_chain_fernet_encryption_at_rest_end_to_end(client):
    """
    When BREADCRUMBS_FIELD_ENCRYPTION_KEY is set, StoredDocument.rows and salts
    are stored as AES-Fernet ciphertext in SQLite, decrypted transparently by
    the API, and become unrecoverable once the key is removed.
    """
    from app.config import settings

    factory = auth(client, "factory")
    orig_key = settings.field_encryption_key
    test_key = security.generate_encryption_key()
    rec_id = "doc-enc-e2e-001"

    try:
        settings.field_encryption_key = test_key

        arch = client.get("/api/enterprise/architecture", headers=factory).json()
        assert arch["centralized_plane"]["encryption_at_rest"] is True
        assert arch["security_posture"]["field_encryption_enabled"] is True

        commit = client.post(
            "/api/records",
            headers=factory,
            json={
                "record_id": rec_id,
                "record_type": "compliance_certificate",
                "period": "2027-03",
                "site": "Gazipur",
                "schema_version": "v2.1.0",
                "rows": [
                    {
                        "certificate_id": "LEED-SECRET-7788",
                        "worker_ref": "W-TOPSECRET-42",
                        "status": "active",
                    }
                ],
            },
        )
        assert commit.status_code == 201, commit.text

        # Raw SQLite bytes must contain ONLY Fernet ciphertext envelope, never plaintext!
        with SessionLocal() as db:
            raw_row = db.execute(
                text("SELECT rows, salts FROM documents WHERE record_id = :rid"),
                {"rid": rec_id},
            ).fetchone()
            assert raw_row is not None
            raw_rows_str, raw_salts_str = str(raw_row[0]), str(raw_row[1])
            assert "__enc__" in raw_rows_str and "fernet-v1" in raw_rows_str
            assert "__enc__" in raw_salts_str and "fernet-v1" in raw_salts_str
            assert "W-TOPSECRET-42" not in raw_rows_str
            assert "LEED-SECRET-7788" not in raw_rows_str
            raw_envelope = json.loads(raw_rows_str)

        # Transparent decryption via API preview works for the factory owner.
        preview = client.get(f"/api/records/{rec_id}/preview", headers=factory)
        assert preview.status_code == 200, preview.text
        assert preview.json()["rows"][0]["worker_ref"] == "W-TOPSECRET-42"

        # Removing the key simulates crypto-shredding: ciphertext cannot be opened.
        settings.field_encryption_key = ""
        with pytest.raises(security.EncryptionError):
            security.decrypt_json_field(raw_envelope)
    finally:
        settings.field_encryption_key = orig_key
        # Clean up synthetic encrypted row so subsequent tests reading all StoredDocuments
        # under default plaintext mode stay clean.
        with SessionLocal() as db:
            db.execute(text("DELETE FROM documents WHERE record_id = :rid"), {"rid": rec_id})
            db.commit()


# --------------------------------------------------------------------------
# 3. GET /api/enterprise/architecture
# --------------------------------------------------------------------------
def test_architecture_endpoint_contract_for_all_roles(client):
    assert client.get("/api/enterprise/architecture").status_code == 401

    for role in ALL_ROLES:
        resp = client.get("/api/enterprise/architecture", headers=auth(client, role))
        assert resp.status_code == 200, f"{role} failed: {resp.text}"
        body = resp.json()

        cp = body["centralized_plane"]
        assert cp["name"] == "Factory Private Vault (Off-Chain)"
        assert cp["erasable_for_privacy"] is True
        assert len(cp["stored_entities"]) == 5
        assert all(isinstance(e["count"], int) and e["count"] >= 0 for e in cp["stored_entities"])

        dp = body["decentralized_plane"]
        assert dp["name"] == "Permissioned Consortium Blockchain (On-Chain)"
        assert len(dp["anchored_entities"]) == 7
        assert all(isinstance(e["count"], int) and e["count"] >= 0 for e in dp["anchored_entities"])

        sp = body["security_posture"]
        assert sp["capability_rbac_roles"] == 5
        assert sp["audit_chain_ok"] is True
        assert sp["mfa_mode"] in ("totp_or_pilot_6digit", "totp_enforced")

        matrix = body["stakeholder_matrix"]
        assert [row["role"] for row in matrix] == list(ALL_ROLES)


# --------------------------------------------------------------------------
# 4. GET /api/enterprise/sync/slice & /sync/export (Role Isolation Proofs)
# --------------------------------------------------------------------------
def test_regulator_sync_slice_and_export_leak_zero_factory_data(client):
    factory_headers = auth(client, "factory")
    regulator_headers = auth(client, "regulator")

    all_factory_records = client.get("/api/records", headers=factory_headers).json()
    factory_doc_ids = {r["record_id"] for r in all_factory_records}
    assert factory_doc_ids, "expected seeded factory records"

    slice_resp = client.get(
        "/api/enterprise/sync/slice?cursor=0&limit=200", headers=regulator_headers
    )
    assert slice_resp.status_code == 200
    data = slice_resp.json()
    assert data["role"] == "regulator"
    assert data["items"], "regulator should see governance, epoch, and block header items"
    assert data["integrity_anchor"]["head_block"] >= 1

    forbidden_kinds = {"commitment", "seal", "grant", "receipt", "request", "attestation", "witness"}
    for item in data["items"]:
        assert item["kind"] not in forbidden_kinds
        assert item["site"] is None
        assert item["period"] is None
        assert item["record_type"] is None

    serialized_slice = json.dumps(data)
    for doc_id in factory_doc_ids:
        assert doc_id not in serialized_slice, f"regulator slice leaked doc_id {doc_id}"
    for site in CORPUS_SITES:
        assert site not in serialized_slice, f"regulator slice leaked private site {site}"

    # Verify export passport carries identical isolation + valid SHA-256 stamp.
    exp_resp = client.get("/api/enterprise/sync/export", headers=regulator_headers)
    assert exp_resp.status_code == 200
    assert "breadcrumbs-sync-passport-regulator.json" in exp_resp.headers["content-disposition"]
    passport = exp_resp.json()
    serialized_exp = json.dumps(passport)
    for doc_id in factory_doc_ids:
        assert doc_id not in serialized_exp
    for site in CORPUS_SITES:
        assert site not in serialized_exp


def test_buyer_sync_slice_and_export_contain_only_granted_data(client):
    factory_headers = auth(client, "factory")
    buyer_headers = auth(client, "buyer")

    all_factory_ids = {
        r["record_id"] for r in client.get("/api/records", headers=factory_headers).json()
    }
    granted_ids = {
        r["record_id"] for r in client.get("/api/records", headers=buyer_headers).json()
    }
    ungranted_ids = all_factory_ids - granted_ids
    assert granted_ids and ungranted_ids

    visible_seal_buckets = {
        s["bucket"] for s in client.get("/api/seals", headers=buyer_headers).json()
    }

    # Walk full cursor pagination for buyer.
    collected = []
    cursor: int | None = 0
    while cursor is not None:
        page = client.get(
            f"/api/enterprise/sync/slice?cursor={cursor}&limit=50", headers=buyer_headers
        ).json()
        collected.extend(page["items"])
        cursor = page["next_cursor"]

    assert collected
    assert len(collected) == page["total_events"]
    assert [it["seq"] for it in collected] == list(range(1, len(collected) + 1))

    allowed_kinds = {"commitment", "seal", "receipt"}
    for item in collected:
        assert item["kind"] in allowed_kinds
        if item["kind"] == "commitment":
            assert item["id"] in granted_ids
        if item["kind"] == "seal":
            assert item["id"] in visible_seal_buckets

    serialized_slice = json.dumps(collected)
    for secret_id in ungranted_ids:
        assert secret_id not in serialized_slice, f"buyer slice leaked ungranted doc {secret_id}"

    exp_resp = client.get("/api/enterprise/sync/export", headers=buyer_headers)
    assert exp_resp.status_code == 200
    serialized_exp = json.dumps(exp_resp.json())
    for secret_id in ungranted_ids:
        assert secret_id not in serialized_exp, f"buyer export leaked ungranted doc {secret_id}"


def test_factory_auditor_consortium_slices_and_sha256_passports(client):
    # Factory: own records, seals, grants, requests, receipts + cursor pagination.
    factory_headers = auth(client, "factory")
    p1 = client.get(
        "/api/enterprise/sync/slice?cursor=0&limit=10", headers=factory_headers
    ).json()
    p2 = client.get(
        f"/api/enterprise/sync/slice?cursor={p1['next_cursor']}&limit=10",
        headers=factory_headers,
    ).json()
    assert len(p1["items"]) == 10
    assert [i["seq"] for i in p1["items"]] == list(range(1, 11))
    assert [i["seq"] for i in p2["items"]] == list(range(11, 21))

    # Auditor: includes commitments, seals, attestations, and witness items.
    auditor_exp = client.get("/api/enterprise/sync/export", headers=auth(client, "auditor")).json()
    auditor_kinds = {i["kind"] for i in auditor_exp["items"]}
    assert {"commitment", "seal", "attestation", "witness"}.issubset(auditor_kinds)

    # Consortium: includes governance and epoch items.
    cons_exp = client.get("/api/enterprise/sync/export", headers=auth(client, "consortium")).json()
    cons_kinds = {i["kind"] for i in cons_exp["items"]}
    assert {"governance", "epoch"}.issubset(cons_kinds)

    # SHA-256 passport integrity verified across ALL 5 roles.
    for role in ALL_ROLES:
        resp = client.get("/api/enterprise/sync/export", headers=auth(client, role))
        assert resp.status_code == 200
        passport = resp.json()
        claimed = passport["bundle_sha256"]
        assert resp.headers.get("x-breadcrumbs-bundle-sha256") == claimed

        body_for_hash = {
            k: v
            for k, v in passport.items()
            if k not in ("bundle_sha256", "verification_note")
        }
        canonical = json.dumps(body_for_hash, sort_keys=True, separators=(",", ":")).encode("utf-8")
        assert hashlib.sha256(canonical).hexdigest() == claimed


# --------------------------------------------------------------------------
# 5. GET /api/enterprise/templates & /templates/{record_type}
# --------------------------------------------------------------------------
def test_csv_templates_metadata_and_downloads(client):
    headers = auth(client, "factory")
    listing = client.get("/api/enterprise/templates", headers=headers)
    assert listing.status_code == 200
    body = listing.json()

    expected_types = {
        "payroll_register",
        "safety_inspection",
        "chemical_inventory",
        "machine_maintenance",
        "production_output",
        "esg_utility_log",
        "compliance_certificate",
    }
    assert expected_types.issubset(set(body["supported_record_types"]))

    for rtype in expected_types:
        detail = client.get(f"/api/enterprise/templates/{rtype}", headers=headers)
        assert detail.status_code == 200
        tpl = detail.json()
        assert tpl["record_type"] == rtype
        assert tpl["erp_mapping_note"]
        assert tpl["columns"]
        assert tpl["sample_rows"]
        # Validate CSV parses cleanly with matching column headers.
        reader = csv.DictReader(io.StringIO(tpl["sample_csv"]))
        assert reader.fieldnames == [c["name"] for c in tpl["columns"]]
        parsed_rows = list(reader)
        assert len(parsed_rows) == len(tpl["sample_rows"])

    csv_resp = client.get(
        "/api/enterprise/templates/esg_utility_log?format=csv", headers=headers
    )
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "rooftop_solar_kwh" in csv_resp.text

    missing = client.get("/api/enterprise/templates/nonexistent_schema", headers=headers)
    assert missing.status_code == 404


# --------------------------------------------------------------------------
# 6. GET /api/enterprise/readiness
# --------------------------------------------------------------------------
def test_readiness_endpoint_for_all_roles_and_regulator_privacy(client):
    factory_ids = {
        r["record_id"] for r in client.get("/api/records", headers=auth(client, "factory")).json()
    }

    for role in ALL_ROLES:
        resp = client.get("/api/enterprise/readiness", headers=auth(client, role))
        assert resp.status_code == 200
        data = resp.json()
        assert data["role"] == role
        assert 0.0 <= data["readiness_score_pct"] <= 100.0
        assert data["period_sealing"]["total_periods"] >= 0
        assert data["detector"]["cpu_only"] is True
        assert data["security"]["audit_chain_ok"] is True
        assert len(data["checklist"]) >= 5

        if role == "regulator":
            assert data["scope"] == "aggregate_observer"
            raw = json.dumps(data)
            for doc_id in factory_ids:
                assert doc_id not in raw
            for site in CORPUS_SITES:
                assert site not in raw


# --------------------------------------------------------------------------
# 7. GET /api/enterprise/audit-log
# --------------------------------------------------------------------------
def test_audit_log_capability_rbac_and_scoping(client):
    # Buyer does NOT have read_audit -> 403 CAPABILITY_DENIED.
    buyer_denied = client.get("/api/enterprise/audit-log", headers=auth(client, "buyer"))
    assert buyer_denied.status_code == 403

    # Trigger an explicit regulator refusal on /api/records to confirm 403 audit logging.
    reg_headers = auth(client, "regulator")
    assert client.get("/api/records", headers=reg_headers).status_code == 403

    factory_ids = {
        r["record_id"] for r in client.get("/api/records", headers=auth(client, "factory")).json()
    }

    for role in ("factory", "auditor", "consortium", "regulator"):
        resp = client.get("/api/enterprise/audit-log?limit=50", headers=auth(client, role))
        assert resp.status_code == 200, f"{role} failed audit-log: {resp.text}"
        body = resp.json()
        assert body["chain_ok"] is True
        assert body["total_chain_events"] >= 4
        assert body["events"]
        # Newest-first sequence ordering.
        seqs = [e["seq"] for e in body["events"]]
        assert seqs == sorted(seqs, reverse=True)

        if role == "regulator":
            raw = json.dumps(body)
            for doc_id in factory_ids:
                assert doc_id not in raw
            # Regulator sees its own denied access check & observer events.
            assert any(e["action"] == "access.denied" for e in body["events"])
