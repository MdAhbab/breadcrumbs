# Deploying Breadcrumbs

**Platform:** Breadcrumbs | Enterprise Compliance & Record Verification Platform

Everything required to deploy Breadcrumbs in a container, VM, or factory edge server. For local machine setup, see `SETUP.md`. For multi-plant enterprise operations, see `ENTERPRISE_DEPLOYMENT.md`.

---

## 1. Two components, one container

| Process | Role | Port |
|---|---|---|
| FastAPI API | Serves REST API, permissioned ledger, and 18 KB CPU triage model in-process | `8000` |
| Static Web App | Built React/TypeScript (`বাংলা \| EN`) bundle served directly by FastAPI | `5173` (dev only) |

```bash
docker build -t breadcrumbs .
docker run -p 8000:8000 \
  -e BREADCRUMBS_DEBUG=false \
  -e BREADCRUMBS_SECRET_KEY="$(openssl rand -hex 32)" \
  -e BREADCRUMBS_FIELD_ENCRYPTION_KEY="$(python3 -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())')" \
  breadcrumbs
```

---

## 2. Deploying the 18 KB CPU anomaly triage model

No separate model server or GPU is needed. `backend/app/detector.py` loads `model/artefacts/` once per process and scores documents in ~1 ms on CPU.

| Property | Value |
|---|---|
| Parameters | **3,796** |
| Disk footprint | **18 KB** (`model/artefacts/detector-replay.pt`) |
| Input vector | 25 relative, non-identifying features (`data/features.py`) |
| Required files | `detector-replay.pt`, `scale-replay.npz`, `operating-point-replay.json`, `training.json` |

If artefacts are absent, the API stays online and reports `"trained": false`. To regenerate them (~25 seconds on CPU):

```bash
cd "Breadcrumbs Project"
python -m model.run train
```

**Operational boundary:** A model score is triage only, never cryptographic evidence. On `cross_inconsistency` anomalies (two individually valid documents contradicting each other), single-document detection is near chance by design; catching those requires period seals and ledger cross-checks.

---

## 3. Environment variables

All settings use the `BREADCRUMBS_` prefix:

| Variable | Default | Purpose |
|---|---|---|
| `BREADCRUMBS_SECRET_KEY` | dev placeholder | **Required when `DEBUG=false`.** JWT signing key. |
| `BREADCRUMBS_DEBUG` | `true` | Set `false` in production to enforce non-default secret key. |
| `BREADCRUMBS_CORS_ORIGINS` | `localhost:5173,3000` | JSON array of allowed browser origins when frontend is split. |
| `BREADCRUMBS_DATABASE_URL` | `sqlite:///.../breadcrumbs.db` | Off-chain Factory Private Vault (rows, salts, requests, reviews, hash-chained `audit_events`). |
| `BREADCRUMBS_LEDGER_PATH` | `:memory:` | Set to a SQLite path (e.g. `/data/ledger.db`) to persist world state, full block history, validation codes, and `DUPLICATE_TXID` replay log across restarts. |
| `BREADCRUMBS_FIELD_ENCRYPTION_KEY` | empty (dev plaintext) | Fernet key or passphrase encrypting `StoredDocument.rows` and `salts` at rest; deleting/rotating the key enables crypto-shredding erasure under BD PDPA 2026 / GDPR. |
| `BREADCRUMBS_ENFORCE_TOTP` | `false` | `false` keeps 1-click passwordless pilot login (`/api/auth/quick-login`); set `true` with `BREADCRUMBS_TOTP_SECRET` for RFC-6238 HMAC-SHA1 TOTP MFA. |
| `BREADCRUMBS_TOTP_SECRET` | empty | Base32 shared secret for RFC-6238 TOTP verification (±1 30-second step). |
| `BREADCRUMBS_ANCHOR_MODULUS_BITS` | `1024` | Set `3072` in production for full RSA-3072 security (~1 min ceremony once at initialization). |
| `BREADCRUMBS_ANCHOR_MINIMUM_ITERATIONS` | `262144` | Minimum VDF sequential squarings per epoch beacon. |

---

## 4. Cold start & health checks

On an empty ledger, startup runs ~40 seconds of initialization on a background thread (688 corpus documents committed, accumulator ceremony, 3 epochs, 2 VDF beacons, 4 Continuity Gate decisions). The HTTP socket opens immediately: `/api/health` returns `{"status": "building"}` while seeding, and data routes return HTTP `503` with `Retry-After: 5` rather than serving empty lists.

Treat `"status": "building"` as alive in container health probes, then wait for `"status": "ok"`.

## 5. Post-deploy verification

```bash
curl -s https://YOUR-URL/api/health | grep '"state"'
curl -s https://YOUR-URL/api/health | grep '"ledger_integrity"'    # expect true
curl -s https://YOUR-URL/api/model/detector | grep '"trained"'     # expect true
```

## 6. Operational scope notes

- The default runtime uses our Fabric-modelled Python permissioned ledger with SQLite block persistence (`model/ledger/`). Parity Fabric chaincodes (`model/fabric/`) are provided for full Hyperledger Fabric 2.5+ clusters.
- Uptime and request latency monitoring are handled by external infrastructure (Prometheus/Nginx); `/api/ops/sla` counts live on-chain receipts and reports unmeasured telemetry explicitly as `null`.
- The bundled seed corpus is synthetic (`seed 7`). No real factory or worker data ships in the repository.
