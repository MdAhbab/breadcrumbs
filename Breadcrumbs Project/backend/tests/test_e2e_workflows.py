"""
End-to-end backend, ledger, security boundary, and 7-schema lifecycle tests.

Covers:
1. Exhaustive OpenAPI route capability audit (every protected route calls
   `require_capability`).
2. Exhaustive regulator zero-leak boundary audit across all endpoints
   (including `/api/ledger/blocks`, `/api/anchor/anchored/{prime}`, and
   `/api/enterprise/*`).
3. Cross-record grant confusion (IDOR) defense on `POST /api/verify`.
4. Full 7-record-type parity across `doccustody.VALID_TYPES`, `redaction.py`,
   `/api/record-fields`, `/api/enterprise/templates`, and CPU `detector.py`.
5. Passwordless 1-click quick-login alongside strict `/api/auth/verify`
   code validation.
6. Complete end-to-end operational lifecycle for `esg_utility_log` and
   `production_output`: CSV template -> upload -> CPU screening -> buyer
   request -> factory grant -> redacted preview -> Merkle row verification ->
   public receipt -> seal -> completeness -> reopen -> late upload -> amend ->
   shortfall detection -> role-scoped `/api/enterprise/sync/slice` & SHA-256
   `/sync/export`.
"""

from __future__ import annotations

import csv
import hashlib
import inspect
import io
import json
import math
import os
import re
from typing import Any

import pytest
from app import detector, redaction
from app.routers.enterprise import TEMPLATES_BY_TYPE
from fastapi.testclient import TestClient

from model.chaincode.doccustody import VALID_TYPES as DOCCUSTODY_VALID_TYPES

ALL_ROLES = ("factory", "buyer", "auditor", "consortium", "regulator")
ALL_SEVEN_TYPES = {
    "payroll_register",
    "safety_inspection",
    "chemical_inventory",
    "machine_maintenance",
    "production_output",
    "esg_utility_log",
    "compliance_certificate",
}


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    tmp = tmp_path_factory.mktemp("breadcrumbs-e2e")
    os.environ["BREADCRUMBS_LEDGER_PATH"] = str(tmp / "ledger.db")
    os.environ["BREADCRUMBS_DATABASE_URL"] = f"sqlite:///{tmp / 'app.db'}"

    from app import world
    from app.main import app

    with TestClient(app) as c:
        world.wait()
        yield c


def quick_auth(client: TestClient, role: str) -> dict[str, str]:
    resp = client.post("/api/auth/quick-login", json={"role": role})
    assert resp.status_code == 200, f"quick-login failed for {role}: {resp.text}"
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def _parse_csv_rows(csv_text: str) -> list[dict[str, Any]]:
    """Parse a CSV export the same way the browser upload flow coerces numbers."""
    rows: list[dict[str, Any]] = []
    for raw in csv.DictReader(io.StringIO(csv_text)):
        parsed: dict[str, Any] = {}
        for key, val in raw.items():
            text = (val or "").strip()
            if text == "":
                parsed[key] = ""
                continue
            try:
                num = float(text)
                parsed[key] = int(num) if num.is_integer() and "." not in text else num
            except ValueError:
                parsed[key] = text
        rows.append(parsed)
    return rows


def _find_unsampled_record_id(
    client: TestClient,
    factory_headers: dict[str, str],
    record_type: str,
    prefix: str,
) -> str:
    """Find a deterministic record_id not drawn for witness counter-signing."""
    for idx in range(1, 200):
        candidate = f"{prefix}-{idx:03d}"
        req = client.get(
            "/api/witness/requirement",
            params={"record_id": candidate, "record_type": record_type},
            headers=factory_headers,
        )
        assert req.status_code == 200
        if not req.json().get("required"):
            return candidate
    raise AssertionError(f"could not find an unsampled record_id for {record_type}")


# --------------------------------------------------------------------------
# 1. Exhaustive OpenAPI Route Capability Audit
# --------------------------------------------------------------------------
def test_every_api_route_enforces_capability_checks():
    from app.main import app

    allowed_without_capability = {
        ("GET", "/api/health"),
        ("GET", "/api/about"),
        ("GET", "/api/auth/roles"),
        ("POST", "/api/auth/quick-login"),
        ("POST", "/api/auth/verify"),
        ("GET", "/api/auth/me"),  # authenticated via CurrentUser JWT
        ("GET", "/api/receipts/{receipt_id}"),  # public third-party receipt check
    }

    inspected: list[tuple[str, str]] = []

    def walk(routes, prefix: str = "") -> None:
        for route in routes:
            if hasattr(route, "original_router"):
                next_prefix = prefix + getattr(route.include_context, "prefix", "")
                walk(route.original_router.routes, next_prefix)
            elif hasattr(route, "path"):
                full_path = prefix + route.path
                if not full_path.startswith("/api"):
                    continue
                endpoint = getattr(route, "endpoint", None)
                assert endpoint is not None
                src = inspect.getsource(endpoint)
                caps = re.findall(r'require_capability\([^,]+,\s*"([^"]+)"\)', src)
                for method in sorted(getattr(route, "methods", set())):
                    inspected.append((method, full_path))
                    if (method, full_path) in allowed_without_capability:
                        if full_path == "/api/auth/me":
                            assert "CurrentUser" in src
                        continue
                    assert "CurrentUser" in src, f"{method} {full_path} missing CurrentUser"
                    assert caps, f"{method} {full_path} missing require_capability(...)"

    walk(app.routes)
    assert len(inspected) >= 75, f"expected >= 75 API operations, found {len(inspected)}"


# --------------------------------------------------------------------------
# 2. Exhaustive Regulator Zero-Leak Security Boundary Audit
# --------------------------------------------------------------------------
def test_regulator_receives_zero_factory_doc_ids_or_rows_across_all_endpoints(client):
    factory_headers = quick_auth(client, "factory")
    regulator_headers = quick_auth(client, "regulator")

    factory_records = client.get("/api/records", headers=factory_headers).json()
    assert factory_records
    factory_doc_ids = [r["record_id"] for r in factory_records]
    sample_record = factory_records[0]

    # Sample private worker references from a payroll document.
    payroll_rec = next(r for r in factory_records if r["record_type"] == "payroll_register")
    payroll_preview = client.get(
        f"/api/records/{payroll_rec['record_id']}/preview?limit=5",
        headers=factory_headers,
    ).json()
    worker_refs = [
        str(row["worker_ref"]) for row in payroll_preview["rows"] if row.get("worker_ref")
    ]
    assert worker_refs

    # All factory-scoped endpoints MUST return 403 CAPABILITY_DENIED for regulator.
    forbidden_gets = [
        "/api/records",
        f"/api/records/{sample_record['record_id']}",
        f"/api/records/{sample_record['record_id']}/preview",
        f"/api/records/{sample_record['record_id']}/reviews",
        f"/api/records/{sample_record['record_id']}/witness-requirement",
        "/api/record-fields",
        "/api/reviews",
        "/api/grants",
        "/api/seals",
        "/api/requests",
        "/api/receipts",
        "/api/activity",
        "/api/audit/queue",
        "/api/witness/requirement?record_id=doc-probe&record_type=payroll_register",
        "/api/seed-rounds/sr-001",
    ]
    for path in forbidden_gets:
        resp = client.get(path, headers=regulator_headers)
        assert resp.status_code == 403, f"regulator should be denied {path}, got {resp.status_code}"

    # Obtain a real anchored prime_hex from a factory verification to test regulator redaction.
    ver = client.post(
        f"/api/records/{sample_record['record_id']}/verify",
        json={},
        headers=factory_headers,
    ).json()
    anchored_prime_hex = ver["witness"]["prime_hex"]

    # Every allowed observer endpoint MUST return 200 and leak ZERO factory doc IDs or PII.
    allowed_gets = [
        "/api/regulator/overview",
        "/api/governance/proposals",
        "/api/governance/members",
        "/api/ops/sla",
        "/api/orgs",
        "/api/notifications",
        "/api/ledger/channels",
        "/api/ledger/verify",
        "/api/ledger/blocks?channel=documents-apex-primark&limit=60",
        "/api/ledger/blocks?channel=model-channel&limit=60",
        "/api/ledger/blocks/1?channel=documents-apex-primark",
        "/api/anchor/state",
        "/api/anchor/group",
        "/api/anchor/epochs",
        f"/api/anchor/anchored/{anchored_prime_hex}",
        "/api/model/current",
        "/api/model/registry",
        "/api/model/rounds",
        "/api/model/benchmarks",
        "/api/model/high-water",
        "/api/model/detector",
        "/api/model/memory-bank",
        "/api/enterprise/architecture",
        "/api/enterprise/sync/slice?cursor=0&limit=200",
        "/api/enterprise/sync/export",
        "/api/enterprise/templates",
        "/api/enterprise/readiness",
        "/api/enterprise/audit-log?limit=100",
    ]

    for path in allowed_gets:
        resp = client.get(path, headers=regulator_headers)
        assert resp.status_code == 200, f"regulator failed {path}: {resp.status_code} {resp.text}"
        text = resp.text
        for doc_id in factory_doc_ids:
            assert doc_id not in text, f"regulator endpoint {path} leaked factory doc_id {doc_id}"
        for wref in worker_refs:
            assert wref not in text, f"regulator endpoint {path} leaked worker_ref {wref}"

    # Explicitly check that document-channel block reads/writes are scrubbed for regulator.
    doc_blocks = client.get(
        "/api/ledger/blocks?channel=documents-apex-primark&limit=20",
        headers=regulator_headers,
    ).json()
    assert doc_blocks
    for blk in doc_blocks:
        for tx in blk["transactions"]:
            assert tx["reads"] == []
            assert tx["writes"] == []
            assert "::" not in tx["submitter"]

    # Explicitly check that /api/anchor/anchored/{prime_hex} scrubs factory key for regulator.
    anchored_reg = client.get(
        f"/api/anchor/anchored/{anchored_prime_hex}",
        headers=regulator_headers,
    ).json()
    assert anchored_reg["anchored"] is True
    assert "key" not in anchored_reg["entry"]


# --------------------------------------------------------------------------
# 3. Cross-Record Grant Confusion (Horizontal IDOR) Defense
# --------------------------------------------------------------------------
def test_cross_record_grant_confusion_is_blocked_on_verify(client):
    factory_headers = quick_auth(client, "factory")
    buyer_headers = quick_auth(client, "buyer")

    buyer_grants = [
        g for g in client.get("/api/grants", headers=buyer_headers).json()
        if g["status"] == "active" and g["field_name"] == "net_pay_bdt"
    ]
    assert buyer_grants
    grant = buyer_grants[0]

    buyer_visible = {
        r["record_id"] for r in client.get("/api/records", headers=buyer_headers).json()
    }
    ungranted_payroll = next(
        r["record_id"]
        for r in client.get("/api/records", headers=factory_headers).json()
        if r["record_type"] == "payroll_register" and r["record_id"] not in buyer_visible
    )

    attempt = client.post(
        "/api/verify",
        headers=buyer_headers,
        json={
            "grant_id": grant["grant_id"],
            "record_id": ungranted_payroll,
            "row_index": 0,
            "field_name": "net_pay_bdt",
            "receipt_id": "vr-idor-attempt",
        },
    )
    assert attempt.status_code == 403, attempt.text
    assert "grant covers" in attempt.json()["detail"]["message"]
    assert "disclosed" not in attempt.text


# --------------------------------------------------------------------------
# 4. All 7 Record Types: Schema, Redaction, Record-Fields & CPU Screening Parity
# --------------------------------------------------------------------------
def test_all_seven_record_types_schema_redaction_and_screening_parity(client):
    assert DOCCUSTODY_VALID_TYPES == ALL_SEVEN_TYPES
    assert set(TEMPLATES_BY_TYPE) == ALL_SEVEN_TYPES

    buyer_headers = quick_auth(client, "buyer")
    record_fields = client.get("/api/record-fields", headers=buyer_headers).json()
    assert ALL_SEVEN_TYPES.issubset(set(record_fields))

    # Every column across all 7 templates matches redaction.classify() with zero mismatches.
    for rtype, tpl in TEMPLATES_BY_TYPE.items():
        for col in tpl["columns"]:
            assert redaction.classify(col["name"]) == col["kind"], (
                f"{rtype}.{col['name']}: template={col['kind']} != "
                f"redaction={redaction.classify(col['name'])}"
            )

        # Screening never raises and returns finite valid scores for every schema.
        screened = detector.screen(rtype, tpl["sample_rows"], period="2027-02")
        assert screened["scored"] is True
        assert screened["record_type"] == rtype
        assert 0.0 <= screened["score"] <= 1.0
        assert math.isfinite(screened["score"])
        assert abs(sum(screened["per_class"].values()) - 1.0) < 0.01
        assert screened["verdict"]
        assert screened["caveat"]
        expected_in_train = rtype not in {"esg_utility_log", "compliance_certificate"}
        assert screened["schema_in_training_set"] is expected_in_train

    # Compliance certificate standard_name is open (NOT misclassified as a person).
    cert_fields = {f["name"]: f for f in record_fields["compliance_certificate"]}
    assert cert_fields["standard_name"]["kind"] == "open"
    assert cert_fields["standard_name"]["requestable"] is True

    # Personal fields remain strictly identity and unrequestable.
    assert redaction.classify("worker_ref") == "identity"
    assert redaction.classify("inspector_ref") == "identity"
    assert redaction.classify("technician_ref") == "identity"
    assert redaction.classify("supervisor_name") == "identity"
    assert redaction.classify("worker_national_id") == "identity"

    # Readiness reports live integer modulus_bits and all 7 valid schemas.
    readiness = client.get("/api/enterprise/readiness", headers=buyer_headers).json()
    assert readiness["schema_readiness"]["production_output_supported"] is True
    assert readiness["schema_readiness"]["esg_utility_log_supported"] is True
    assert set(readiness["schema_readiness"]["chaincode_valid_types"]) == ALL_SEVEN_TYPES
    assert isinstance(readiness["anchor_readiness"]["modulus_bits"], int)
    assert readiness["anchor_readiness"]["modulus_bits"] >= 1024


# --------------------------------------------------------------------------
# 5. Passwordless Quick-Login & /api/auth/verify Validation Coexistence
# --------------------------------------------------------------------------
def test_passwordless_quick_login_for_all_roles_while_verify_validation_holds(client):
    for role in ALL_ROLES:
        headers = quick_auth(client, role)
        me = client.get("/api/auth/me", headers=headers)
        assert me.status_code == 200
        assert me.json()["role"] == role

    # Unknown role refused cleanly.
    assert client.post("/api/auth/quick-login", json={"role": "unknown_role"}).status_code == 400

    # Existing /api/auth/verify strict 6-digit validation stays intact.
    for bad_code in ("", "123", "abcdef"):
        assert (
            client.post("/api/auth/verify", json={"role": "factory", "code": bad_code}).status_code
            == 400
        )


# --------------------------------------------------------------------------
# 6. Full End-to-End Lifecycle for `esg_utility_log` & `production_output`
# --------------------------------------------------------------------------
@pytest.mark.parametrize(
    "record_type,period,site,request_field,purpose_code,open_field,hidden_sensitive_field",
    [
        (
            "esg_utility_log",
            "2027-08",
            "Savar-DEPZ",
            "rooftop_solar_kwh",
            "ESG-LEED-VERIFY",
            "meter_ref",
            "grid_electricity_kwh",
        ),
        (
            "production_output",
            "2027-09",
            "Savar-DEPZ",
            "units_produced",
            "PROD-CAPACITY-VERIFY",
            "line_ref",
            "electricity_kwh",
        ),
    ],
)
def test_full_e2e_lifecycle_new_record_types(
    client,
    record_type: str,
    period: str,
    site: str,
    request_field: str,
    purpose_code: str,
    open_field: str,
    hidden_sensitive_field: str,
):
    factory_headers = quick_auth(client, "factory")
    buyer_headers = quick_auth(client, "buyer")

    # Step 1: Download live CSV template and parse rows like the upload UI.
    csv_resp = client.get(
        f"/api/enterprise/templates/{record_type}?format=csv",
        headers=factory_headers,
    )
    assert csv_resp.status_code == 200
    rows = _parse_csv_rows(csv_resp.text)
    assert len(rows) >= 2

    # Step 2: Upload record #1 into a fresh bucket.
    rec1_id = _find_unsampled_record_id(
        client, factory_headers, record_type, f"doc-e2e-{record_type[:4]}-a"
    )
    commit1 = client.post(
        "/api/records",
        headers=factory_headers,
        json={
            "record_id": rec1_id,
            "record_type": record_type,
            "period": period,
            "site": site,
            "schema_version": "v2.1.0",
            "rows": rows,
        },
    )
    assert commit1.status_code == 201, commit1.text
    assert commit1.json()["row_count"] == len(rows)

    # Step 3: Screen with CPU anomaly detector (must not raise KeyError/ValueError).
    screened = client.post(f"/api/records/{rec1_id}/screen", headers=factory_headers)
    assert screened.status_code == 200, screened.text
    sbody = screened.json()
    assert sbody["scored"] is True
    assert 0.0 <= sbody["score"] <= 1.0
    assert sbody["verdict"]
    assert sbody["caveat"]

    # Step 4: Buyer requests one operational column -> Factory grants it.
    req_resp = client.post(
        "/api/requests",
        headers=buyer_headers,
        json={
            "supplier_msp": "ApexTextileMSP",
            "record_type": record_type,
            "period": period,
            "purpose_code": purpose_code,
            "field_names": [request_field],
            "expires_at": "2029-12-31T00:00:00Z",
        },
    )
    assert req_resp.status_code == 201, req_resp.text
    req_id = req_resp.json()["id"]

    grant_resp = client.post(
        f"/api/requests/{req_id}/grant",
        headers=factory_headers,
        json={"record_id": rec1_id},
    )
    assert grant_resp.status_code == 200, grant_resp.text
    grant_id = grant_resp.json()["grant_id"]

    # Step 5: Buyer redacted preview shows open + granted columns, hides ungranted sensitive cols.
    preview = client.get(f"/api/records/{rec1_id}/preview", headers=buyer_headers)
    assert preview.status_code == 200, preview.text
    pbody = preview.json()
    assert pbody["access"] == "granted"
    assert request_field in pbody["granted_fields"]
    for row in pbody["rows"]:
        assert request_field in row
        assert open_field in row
        assert hidden_sensitive_field not in row

    # Step 6: Buyer proves row 0 via Merkle proof and verifies public receipt without auth.
    receipt_id = f"vr-e2e-{record_type[:4]}-001"
    proved = client.post(
        "/api/verify",
        headers=buyer_headers,
        json={
            "grant_id": grant_id,
            "record_id": rec1_id,
            "row_index": 0,
            "field_name": request_field,
            "receipt_id": receipt_id,
        },
    )
    assert proved.status_code == 200, proved.text
    vbody = proved.json()
    assert vbody["verified"] is True
    assert vbody["proof"]["match"] is True
    assert vbody["disclosed"]["field_name"] == request_field
    disclosed_val = str(vbody["disclosed"]["value"])

    pub_receipt = client.get(f"/api/receipts/{receipt_id}")
    assert pub_receipt.status_code == 200
    assert pub_receipt.json()["root_matches"] is True
    assert disclosed_val not in pub_receipt.text

    # Step 7: Factory seals the period -> Buyer completeness passes (1 of 1).
    seal_resp = client.post(
        "/api/seals",
        headers=factory_headers,
        json={
            "site": site,
            "record_type": record_type,
            "period": period,
            "record_ids": [rec1_id],
        },
    )
    assert seal_resp.status_code == 201, seal_resp.text
    bucket = f"ApexTextileMSP|{site}|{record_type}|{period}"

    comp_ok = client.post(
        "/api/completeness",
        headers=buyer_headers,
        json={
            "owner_msp": "ApexTextileMSP",
            "site": site,
            "record_type": record_type,
            "period": period,
            "disclosed_record_ids": [rec1_id],
        },
    ).json()
    assert comp_ok["sealed"] is True
    assert comp_ok["complete"] is True
    assert comp_ok["sealed_count"] == 1

    # Step 8: 3-step late-record amendment: reopen -> commit late record -> amend seal.
    reopen_resp = client.post(
        f"/api/seals/{bucket}/reopen",
        headers=factory_headers,
        json={"reason": "Late sub-meter shift sheet reconciled after month close"},
    )
    assert reopen_resp.status_code == 200, reopen_resp.text

    comp_mid = client.post(
        "/api/completeness",
        headers=buyer_headers,
        json={
            "owner_msp": "ApexTextileMSP",
            "site": site,
            "record_type": record_type,
            "period": period,
            "disclosed_record_ids": [rec1_id],
        },
    ).json()
    assert comp_mid["sealed"] is False
    assert comp_mid["status"] == "reopened"

    rec2_id = _find_unsampled_record_id(
        client, factory_headers, record_type, f"doc-e2e-{record_type[:4]}-b"
    )
    commit2 = client.post(
        "/api/records",
        headers=factory_headers,
        json={
            "record_id": rec2_id,
            "record_type": record_type,
            "period": period,
            "site": site,
            "schema_version": "v2.1.0",
            "rows": rows,
        },
    )
    assert commit2.status_code == 201, commit2.text

    amend_resp = client.post(
        f"/api/seals/{bucket}/amend",
        headers=factory_headers,
        json={
            "added_record_ids": [rec2_id],
            "reason": "Added reconciled late shift register",
        },
    )
    assert amend_resp.status_code == 200, amend_resp.text
    amended = amend_resp.json()["response"]
    assert amended["version"] == 2
    assert amended["record_count"] == 2
    assert amended["amendment_count"] == 1

    # Step 9: Buyer completeness now detects the 1 undisclosed late record by arithmetic!
    comp_short = client.post(
        "/api/completeness",
        headers=buyer_headers,
        json={
            "owner_msp": "ApexTextileMSP",
            "site": site,
            "record_type": record_type,
            "period": period,
            "disclosed_record_ids": [rec1_id],
        },
    ).json()
    assert comp_short["sealed"] is True
    assert comp_short["complete"] is False
    assert comp_short["sealed_count"] == 2
    assert comp_short["disclosed_count"] == 1
    assert comp_short["amendment_count"] == 1

    # Step 10: Enterprise sync slice & SHA-256 export reflect new artifacts with strict scoping.
    for role, hdrs in (("factory", factory_headers), ("buyer", buyer_headers)):
        slice_resp = client.get("/api/enterprise/sync/slice?cursor=0&limit=200", headers=hdrs)
        assert slice_resp.status_code == 200
        exp_resp = client.get("/api/enterprise/sync/export", headers=hdrs)
        assert exp_resp.status_code == 200
        passport = exp_resp.json()

        # Verify canonical SHA-256 bundle hash.
        body_for_hash = {
            k: v
            for k, v in passport.items()
            if k not in ("bundle_sha256", "verification_note")
        }
        canonical = json.dumps(body_for_hash, sort_keys=True, separators=(",", ":")).encode("utf-8")
        assert hashlib.sha256(canonical).hexdigest() == passport["bundle_sha256"]
        assert exp_resp.headers["x-breadcrumbs-bundle-sha256"] == passport["bundle_sha256"]

        exp_ids = {(item["kind"], item["id"]) for item in passport["items"]}
        assert ("commitment", rec1_id) in exp_ids
        assert ("seal", bucket) in exp_ids
        assert ("receipt", receipt_id) in exp_ids

        if role == "factory":
            assert ("commitment", rec2_id) in exp_ids
            assert ("grant", grant_id) in exp_ids
        else:
            # Buyer was NEVER granted rec2_id -> must NOT appear anywhere in buyer export!
            assert rec2_id not in json.dumps(passport)


# --------------------------------------------------------------------------
# 7. Witness Enforcement & Immutable witnessed_under_round Tracking
# --------------------------------------------------------------------------
def test_witness_enforcement_and_witnessed_under_round_metadata(client):
    factory_headers = quick_auth(client, "factory")

    # Payroll is ALWAYS witnessed once sr-001 is active -> uploading without attestations fails.
    refused = client.post(
        "/api/records",
        headers=factory_headers,
        json={
            "record_id": "doc-e2e-payroll-unwitnessed",
            "record_type": "payroll_register",
            "period": "2027-10",
            "site": "Savar-DEPZ",
            "schema_version": "v2.1.0",
            "rows": TEMPLATES_BY_TYPE["payroll_register"]["sample_rows"],
        },
    )
    assert refused.status_code == 400
    assert "counter-signed" in refused.json()["detail"]["message"]

    # Seeded post-rule witnessed records expose immutable witnessed_under_round = "sr-001".
    records = client.get("/api/records", headers=factory_headers).json()
    post_rule = next(r for r in records if r.get("witnesses"))
    wreq = client.get(
        f"/api/records/{post_rule['record_id']}/witness-requirement",
        headers=factory_headers,
    ).json()
    assert wreq["witnessed_under_round"] == "sr-001"
    assert wreq["round_id"] == "sr-001"
    assert wreq["predates_rule"] is False
    assert wreq["attestations"]
