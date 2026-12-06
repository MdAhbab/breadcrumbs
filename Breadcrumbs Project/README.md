# Breadcrumbs Project

**Platform:** Breadcrumbs | Enterprise Compliance & Record Verification Platform

The core software implementation of Breadcrumbs: a permissioned compliance ledger, AES-Fernet encrypted Factory Private Vault, RSA accumulator and Verifiable Delay Function (VDF) anchoring engine, and Continuity-Gated 18 KB CPU anomaly triage model.

## Core capabilities

- **Anti-Withholding Period Seals**: Locks exact record counts and sorted Merkle roots per `(owner, site, record_type, period)` bucket so withholding any committed register triggers an arithmetic mismatch (`disclosed != sealed`). Supports an auditable 3-step `reopen -> commit -> amend` flow for late filings.
- **Selective Cell Disclosure & PII Redaction**: Per-row salted Merkle proofs let international buyers verify one authorized operational cell while worker, inspector, and technician identity columns stay strictly inside the local factory vault.
- **7 Supported Register Schemas**: `payroll_register`, `safety_inspection`, `chemical_inventory`, `machine_maintenance`, `production_output`, `esg_utility_log`, and `compliance_certificate`.
- **RSA-3072 Accumulator & VDF**: Constant-size verifier state (384 bytes), ~9 ms batch epoch verification, Bezout non-membership proofs, and channel-enforced VDF time-delay bounds.
- **Commit-Reveal Assigned Witnesses**: Unpredictable peer counter-signing with evidentiary check codes and asymmetric reputation slashing.
- **Continuity-Gated CPU Anomaly Triage**: 3,796-parameter (18 KB) CPU anomaly model (~1 ms/doc, $0 GPU) governed by multi-organization signed per-round and cumulative high-water bounds.
- **Enterprise Sync & Security**: 5-role capability RBAC (strict zero-PII regulator boundary), cursor-paginated `/api/enterprise/sync/slice`, SHA-256 stamped JSON passports, hash-chained `audit_events`, optional AES-Fernet off-chain encryption, and 1-click evaluation login switching to RFC-6238 TOTP in production.

## Directory layout

```
Breadcrumbs Project/
├── model/            Ledger, chaincode (doccustody, anchor, fedmodel, membership, reputation), Merkle, RSA accumulator/VDF, AI
├── backend/          FastAPI + SQLite off-chain vault wrapping model/ without duplicating contract rules
├── frontend/         Bilingual (বাংলা | EN) React + TypeScript interface
├── data/             Synthetic 20,000-document RMG corpus generator and 25-feature extractor
├── ARCHITECTURE.md   Hybrid Vault vs. Blockchain enterprise architecture
├── AUDIT.md          Security audit: confirmed findings, fixes, and documented system limits
├── DEPLOY.md         Container, VM, and enterprise environment guide
├── ENTERPRISE_DEPLOYMENT.md  Multi-plant operations and backup runbook
└── SETUP.md          Fresh machine setup
```

## Quick start

```bash
make setup    # venv + Python dependencies + frontend node_modules
make demo     # 12-act end-to-end ledger demonstration
make test     # run full pytest suite (model + backend)
make attacks  # run security attack tests
make api      # FastAPI on :8000 (Swagger docs at /docs)
make web      # Vite dev server on :5173
```

## Ledger runtimes

- `model/ledger/` is a **Fabric-modelled** Python permissioned blockchain with X.509 MSP identities, endorsement policies, ordering quorum, deterministic chaincode, hash-chained SQLite block persistence, and `DUPLICATE_TXID` replay protection. No Docker required.
- `model/fabric/` holds parity Hyperledger Fabric chaincodes (`doccustody.js`, `fedmodel.js`) and network scaffolding for production Fabric clusters. Every measured benchmark in this repository comes from the Python chain and is labeled accordingly.
