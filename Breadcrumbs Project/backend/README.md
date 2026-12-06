# Breadcrumbs API

FastAPI service over the permissioned ledger in `../model`. It wraps the chaincode without duplicating contract rules: access grant scope, monthly period seal completeness, witness signatures, RSA accumulator proofs, and Continuity Gate model promotions are all enforced on-chain.

```bash
cd "Breadcrumbs Project"
python3.12 -m venv .venv && source .venv/bin/activate
pip install -e ".[ml,api,dev]"
cd backend && uvicorn app.main:app --reload --port 8000
```

Interactive Swagger docs live at `http://localhost:8000/docs`.

On boot, the API seeds the demo world from `data/corpus/` on a background thread while `/api/health` responds immediately.

## Module layout

| Path | Responsibility |
|---|---|
| `app/main.py` | FastAPI app, CORS, security headers, 403 audit middleware, SPA mounting |
| `app/auth.py` | JWT tokens, 5-role capability RBAC, read-only regulator guard |
| `app/security.py` | AES-Fernet off-chain field envelope encryption and RFC-6238 TOTP MFA |
| `app/audit.py` | SHA-256 hash-chained operational security audit log (`audit_events`) |
| `app/redaction.py` | Server-side column PII classification and redaction across all 7 schemas |
| `app/detector.py` | In-process 18 KB CPU anomaly detector (`~1 ms/doc`, zero GPU) |
| `app/ledger_service.py` | Bridge to `model/` (the only module that invokes or queries the chain) |
| `app/db.py` | Off-chain Factory Private Vault (`documents`, `salts`, requests, reviews, audit log) |
| `app/routers/` | `auth`, `records`, `seals`, `witness`, `anchor`, `models`, `governance`, `ledger`, `workspace`, `enterprise` |

## Key endpoints

- `POST /api/auth/quick-login`: 1-click passwordless evaluation sign-in (disabled automatically when `BREADCRUMBS_ENFORCE_TOTP=true`).
- `POST /api/records` & `POST /api/records/{id}/screen`: Commit salted Merkle roots for all 7 register types and score off-chain rows with the 18 KB CPU detector.
- `POST /api/verify`: Prove one row of a granted column against the committed Merkle root with chaincode-enforced grant-to-record and field binding.
- `POST /api/seals`, `/reopen`, `/amend`, and `/completeness`: Anti-withholding period seal lifecycle and arithmetic gap checks.
- `GET /api/enterprise/*`: Live hybrid Vault vs. Blockchain inventory, role-scoped `/sync/slice`, SHA-256 stamped `/sync/export`, 7 CSV templates, readiness index, and hash-chained `/audit-log`.
