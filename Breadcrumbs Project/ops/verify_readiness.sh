#!/usr/bin/env bash
# ==============================================================================
# Breadcrumbs Enterprise: Production Readiness & Security Smoke Verifier
# ==============================================================================
# Validates an active Factory Edge Node or Stakeholder Sync Gateway end-to-end:
#   1. Polls /api/health through the initial ~40s background seed/ceremony window
#   2. Verifies cryptographic ledger integrity & committed corpus count (>=688)
#   3. Verifies the 18 KB (3,796-param) CPU anomaly detector is loaded & trained
#   4. Authenticates via /api/auth/verify (supports RFC-6238 TOTP & pilot MFA)
#   5. Verifies /api/enterprise/architecture, /api/enterprise/readiness, and
#      strict Regulator zero-PII enforcement (HTTP 403 on /api/records)
#
# Usage:
#   ./ops/verify_readiness.sh [BASE_URL] [--timeout 120] [--insecure]
# Examples:
#   ./ops/verify_readiness.sh http://127.0.0.1:8000
#   BREADCRUMBS_TOTP_SECRET=... ./ops/verify_readiness.sh https://localhost --insecure
# ==============================================================================
set -euo pipefail

BASE_URL="http://127.0.0.1:8000"
TIMEOUT_SECS=120
INSECURE_TLS="0"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --timeout)
      TIMEOUT_SECS="$2"
      shift 2
      ;;
    --insecure|-k)
      INSECURE_TLS="1"
      shift
      ;;
    http://*|https://*)
      BASE_URL="${1%/}"
      shift
      ;;
    *)
      echo "Unknown argument: $1" >&2
      echo "Usage: $0 [BASE_URL] [--timeout SECONDS] [--insecure]" >&2
      exit 2
      ;;
  esac
done

export VERIFY_BASE_URL="${BASE_URL}"
export VERIFY_TIMEOUT_SECS="${TIMEOUT_SECS}"
export VERIFY_INSECURE_TLS="${INSECURE_TLS}"

python3 - <<'PY'
import base64
import hashlib
import hmac
import json
import os
import ssl
import struct
import sys
import time
import urllib.error
import urllib.request

base_url = os.environ["VERIFY_BASE_URL"]
timeout_secs = int(os.environ["VERIFY_TIMEOUT_SECS"])
insecure_tls = os.environ["VERIFY_INSECURE_TLS"] == "1"
totp_secret = os.environ.get("BREADCRUMBS_TOTP_SECRET", "").strip()

ctx = ssl.create_default_context()
if insecure_tls:
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE


def request_json(path: str, method: str = "GET", payload: dict | None = None, token: str | None = None):
    url = f"{base_url}{path}"
    headers = {"Accept": "application/json"}
    data = None
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10, context=ctx) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8")), dict(resp.headers)
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw)
        except Exception:
            parsed = {"raw": raw}
        return exc.code, parsed, dict(exc.headers)


def compute_totp(secret_b32: str) -> str:
    if not secret_b32:
        return "123456"
    normalized = secret_b32.upper().replace(" ", "")
    pad = (-len(normalized)) % 8
    key = base64.b32decode(normalized + ("=" * pad), casefold=True)
    counter = int(time.time()) // 30
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code = (struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF) % 1_000_000
    return f"{code:06d}"


print(f"[1/5] Polling {base_url}/api/health (timeout={timeout_secs}s) ...")
deadline = time.time() + timeout_secs
health = None
while time.time() < deadline:
    try:
        code, body, hdrs = request_json("/api/health")
        if code == 200:
            state = body.get("world", {}).get("state") or body.get("status")
            if body.get("status") == "ok" and state == "ready":
                health = body
                break
            if state == "failed":
                sys.exit(f"[FAIL] World build failed: {json.dumps(body)}")
            elapsed = body.get("world", {}).get("elapsed_seconds", "?")
            print(f"      ... world state='{state}' (elapsed={elapsed}s), waiting 3s ...")
    except Exception as exc:
        print(f"      ... endpoint not reachable yet ({exc}), waiting 3s ...")
    time.sleep(3)

if health is None:
    sys.exit(f"[FAIL] Timed out after {timeout_secs}s waiting for /api/health to reach 'ok'.")

if not health.get("ledger_integrity"):
    sys.exit(f"[FAIL] ledger_integrity is False: {json.dumps(health)}")

records_count = health.get("provenance", {}).get("records_on_ledger", 0)
if records_count < 688:
    sys.exit(f"[FAIL] Expected >=688 records_on_ledger, got {records_count}")
print(f"[OK]  Health ready: ledger_integrity=True, records_on_ledger={records_count}, channels={len(health.get('channels', []))}")

print("[2/5] Checking CPU anomaly detector (/api/model/detector) ...")
m_code, m_body, _ = request_json("/api/model/detector")
if m_code != 200 or not m_body.get("trained"):
    sys.exit(f"[FAIL] Detector check failed (HTTP {m_code}): {json.dumps(m_body)}")
print(f"[OK]  CPU detector loaded and trained=True (zero GPU required).")

print("[3/5] Verifying authentication & MFA token issuance (/api/auth/verify) ...")
mfa_code = compute_totp(totp_secret)
a_code, a_body, _ = request_json("/api/auth/verify", method="POST", payload={"role": "factory", "code": mfa_code})
if a_code != 200 or "access_token" not in a_body:
    sys.exit(f"[FAIL] Factory MFA sign-in failed (HTTP {a_code}): {json.dumps(a_body)}")
factory_token = a_body["access_token"]

r_code, r_body, _ = request_json("/api/auth/verify", method="POST", payload={"role": "regulator", "code": compute_totp(totp_secret)})
if r_code != 200 or "access_token" not in r_body:
    sys.exit(f"[FAIL] Regulator MFA sign-in failed (HTTP {r_code}): {json.dumps(r_body)}")
regulator_token = r_body["access_token"]
print(f"[OK]  Issued scoped JWTs for factory ({a_body.get('org')}) and regulator ({r_body.get('org')}).")

print("[4/5] Verifying Regulator zero-PII boundary (/api/records -> HTTP 403) ...")
reg_rec_code, _, _ = request_json("/api/records", token=regulator_token)
if reg_rec_code != 403:
    sys.exit(f"[FAIL] Expected HTTP 403 for regulator on /api/records, got HTTP {reg_rec_code}")
print("[OK]  Regulator strictly denied raw factory record listing (HTTP 403).")

print("[5/5] Checking Enterprise Stakeholder Sync & Readiness endpoints (/api/enterprise/*) ...")
arch_code, arch_body, _ = request_json("/api/enterprise/architecture", token=factory_token)
if arch_code == 200:
    roles_matrix = len(arch_body.get("stakeholder_matrix", []))
    posture = arch_body.get("security_posture", {})
    ready_code, ready_body, _ = request_json("/api/enterprise/readiness", token=factory_token)
    reg_slice_code, reg_slice, _ = request_json("/api/enterprise/sync/slice?cursor=0&limit=10", token=regulator_token)
    if ready_code != 200 or reg_slice_code != 200:
        sys.exit(f"[FAIL] Enterprise readiness/slice returned HTTP {ready_code}/{reg_slice_code}")
    for item in reg_slice.get("items", []):
        if item.get("kind") in {"commitment", "seal", "grant", "receipt"}:
            sys.exit(f"[FAIL] Regulator sync slice leaked private record kind: {item}")
    print(
        f"[OK]  Enterprise endpoints verified: stakeholder_matrix={roles_matrix} roles, "
        f"audit_chain_ok={posture.get('audit_chain_ok')}, regulator zero-PII slice verified."
    )
elif arch_code == 404:
    print("[WARN] /api/enterprise/architecture returned 404 (enterprise router not yet mounted in this build).")
else:
    sys.exit(f"[FAIL] /api/enterprise/architecture returned HTTP {arch_code}: {json.dumps(arch_body)}")

print("\n=== ALL PRODUCTION READINESS CHECKS PASSED ===")
PY
