# Breadcrumbs

**Enterprise Compliance and Record Verification Platform: a permissioned compliance ledger that proves nothing is missing.**

---

## The idea in plain English

Bangladesh exports roughly $38.7 billion of apparel each year (EPB and BGMEA FY 2025-26), representing over 80% of national exports. Every shipment rests on internal factory records that buyers struggle to trust: payroll registers, safety inspections, chemical inventories, production output, and LEED/ESG utility logs. Because exported spreadsheets can be edited after the fact, brands send repeated auditors and factories absorb heavy overlapping audit costs.

Breadcrumbs makes internal factory records cryptographically verifiable without publishing raw files. Raw rows and worker personal information (PII) stay inside the factory's local private database (**Factory Private Vault**, encrypted at rest with AES-Fernet and erasable under Bangladesh Personal Data Protection Ordinance 2026). Only salted **Merkle roots** (compact mathematical fingerprints summarizing all rows in a file), **monthly period seals** (digital locks recording the exact count and fingerprint of all files filed in a month), single-field permissions, and verification receipts are anchored on the shared **permissioned ledger** (an access-controlled shared log held by authorized organizations). Standard notarization checks *"is this document authentic?"*. Breadcrumbs also answers *"is this every document for the month, and was anything withheld?"*.

## How completeness seals work

Suppose a factory gives a buyer four genuine payroll registers out of five produced that month. Every hash check passes on standard document-notarization tools because all four files are real.

Breadcrumbs closes each reporting month with a **period seal**: the smart contract enumerates every record committed for that `(owner, site, record_type, period)` bucket and locks both the exact file count and a Merkle root over the sorted record IDs. If a single register is withheld, the buyer's recomputed count and root fail by direct arithmetic (`4 != 5`), without relying on a central operator. Legitimate late filings follow a visible, auditable three-step flow: **reopen -> commit -> amend**.

```bash
cd "Breadcrumbs Project" && make setup && make demo   # watch Act 6
```

## Four cryptographic capabilities, one RSA group

| Mechanism | Plain-English Function |
|---|---|
| **Membership witnesses** | Compresses the full set of committed records into a single 384-byte **RSA accumulator** (a compact mathematical summary of many items), keeping verifier state constant in size. |
| **Non-membership witnesses** | Proves a contested certificate or reference was never committed up to the current epoch using Bezout mathematical proofs. |
| **Constant-time batch epochs** | Verifies an epoch of any size in ~9 ms (**403x faster** at 500 records than sequential recomputation). |
| **Verifiable Delay Function (VDF)** | Enforces sequential, non-parallelizable computation between epochs so an operator cannot rapidly backdate months of compliance history. |

To narrow first-mile data-entry risk, high-stakes registers (`payroll_register`, `safety_inspection`) and a random sample of routine records require counter-signatures from an **assigned witness** (an independent peer selected via shared **commit-reveal randomness** so no factory can pick a preferred signer), paired with asymmetric reputation penalties if a record is later found falsified.

## Enterprise capabilities

- **7 RMG & Textile Register Schemas**: `payroll_register`, `safety_inspection`, `chemical_inventory`, `machine_maintenance`, `production_output`, `esg_utility_log`, and `compliance_certificate` (with 1-click CSV templates and ERP export mapping notes).
- **Hybrid Vault + Blockchain Architecture**: Off-chain AES-Fernet encrypted Factory Private Vault (`documents.rows` and per-row 128-bit cryptographic salts) paired with persistent SQLite block storage, validation codes, and replay protection (`DUPLICATE_TXID`) on-chain.
- **5-Role Capability RBAC & Stakeholder Sync**: Strict role boundaries across Factory Compliance Officer, International Buyer, Accredited Auditor, Industry Consortium Administrator, and Regulatory Observer (zero factory document IDs or worker PII), with cursor-paginated `/api/enterprise/sync/slice`, SHA-256 stamped `/api/enterprise/sync/export`, and hash-chained operational `audit_events`.
- **18 KB CPU Anomaly Triage Model & Continuity Gate**: Runs in ~1 ms per document on standard CPUs with zero GPU cost to prioritize human review, governed by a multi-organization signed **Continuity Gate** (a 3-of-5 voting check that blocks updates whose accuracy drops on prior compliance tasks).
- **Bilingual (`বাংলা | EN`) UI & Configurable Authentication**: 1-click evaluation sign-in (`/api/auth/quick-login`) with optional production RFC-6238 TOTP multi-factor authentication (`BREADCRUMBS_ENFORCE_TOTP=true`).

## Operational security boundaries and constraints

Three attack scenarios in `make attacks` test explicit system boundaries and documented mitigations:

- **Colluding assigned witness**: Not prevented by cryptography alone; converted from unilateral alteration into attributable two-organization collusion with >4x reputation penalty (`-800` vs. `+180` valid attestation).
- **Trusted-dealer trapdoor**: Holding the RSA modulus factorization can forge check 2 (accumulator witness) in isolation, so acceptance requires agreement across all three independent checks: ledger root, accumulator witness, and anchored epoch index.
- **Slow-drift model poisoning**: A candidate update within a single-round tolerance may pass once, while persistent cumulative high-water marks bound repeated degradation across rounds.

## Repository

```
├── Breadcrumbs Project/      Working system
│   ├── model/                Permissioned ledger, chaincode, Merkle, RSA accumulator/VDF, Continuity Gate
│   ├── backend/              FastAPI + SQLite vault + AES-Fernet + RFC-6238 TOTP + /api/enterprise/*
│   ├── frontend/             Bilingual (বাংলা | EN) React + TypeScript client
│   ├── data/                 Synthetic RMG corpus generator and 25-feature extractor
│   ├── ARCHITECTURE.md       Hybrid Vault vs. Blockchain enterprise architecture
│   ├── AUDIT.md              Security review: findings, fixes, and open limits
│   ├── DEPLOY.md             Production & Docker deployment guide
│   ├── ENTERPRISE_DEPLOYMENT.md  United Group multi-plant deployment runbook
│   └── SETUP.md              Fresh machine setup
├── run.py                    One-command launcher (API + web app)
└── results/                  Measured benchmark outputs
```

## Running the platform

```bash
python3 run.py    # starts API (:8000) and web app (:5173); Ctrl-C stops both
```

Or run components directly:

```bash
cd "Breadcrumbs Project"
make setup      # Python venv, dependencies, frontend node modules
make demo       # 12-act end-to-end ledger walkthrough
make test       # full model + backend test suite
make attacks    # security attack tests
make api        # backend on :8000
make web        # frontend on :5173
```

---

**Breadcrumbs | Enterprise Compliance & Record Verification Platform**
