# Enterprise Deployment, Operations, and Cost Guide

**Platform:** Breadcrumbs | Enterprise Compliance & Record Verification Platform  
**Target Environment:** United Group Garment (RMG) and Textile Manufacturing Operations

---

## 1. Architectural Premise: Zero GPUs and Zero Public-Chain Gas Fees

Enterprise compliance platforms often fail on cost due to graphics processing unit (GPU) inference clusters and public blockchain transaction fees. Breadcrumbs eliminates both cost drivers by design.

### 1.1 CPU-Resident Anomaly Triage (Zero GPUs)

The anomaly triage model (`model/artefacts/detector-replay.pt`) is a compact multi-layer perceptron over 25 engineered tabular document features. It executes inside the FastAPI worker process on standard server central processing units (CPUs).

| Property | Measured Value | Operational Consequence |
|---|---|---|
| Trainable parameters | **3,796** | Fits inside CPU L1/L2 cache |
| Artefact size on disk | **18 KB** | Ships inside the standard container image |
| Single-document inference latency | **~1 ms on CPU** | PCIe transfer to a GPU would increase latency |
| Full 5-seed continual training (15 rounds) | **~25 s on CPU** | No external model server or CUDA driver payload |
| GPU hardware / cloud budget | **$0** | Avoids $3,600 to $14,400 per node annually in GPU hosting |

The production `Dockerfile` installs CPU-only PyTorch wheels (`https://download.pytorch.org/whl/cpu`), avoiding approximately 2 GB of unused CUDA runtime libraries. Every anomaly score includes its measured false-positive and recall rates so compliance officers treat scores as review triage rather than cryptographic proof.

### 1.2 Permissioned Consortium Blockchain (Zero Gas Fees)

Breadcrumbs anchors cryptographic commitments on a permissioned `Execute-Order-Validate` consortium ledger governed by X.509 RSA-3072 Membership Service Provider (MSP) certificates.

* **Zero token exposure:** No cryptocurrency wallets, token treasury risk, or public L1/L2 gas fees exist.
* **Constant-size state:** An RSA-3072 accumulator compresses historical set commitments into a 384-byte verifier state (`12.6x` per-record storage reduction, from 6,777 bytes to 537 bytes per document).
* **Sub-10 ms batch verification:** Proof-of-Exponentiation (PoE) verifies a 500-document epoch in **9.05 ms** (`403x` faster than sequential recomputation).

---

## 2. Hybrid Production Topology for United Group

Breadcrumbs separates confidential factory records from shared cryptographic proofs across two infrastructure tiers. Site prioritization and workflow policies are configured directly with **United Group Executive and Plant Operations Leadership**.

### 2.1 Tier A: Per-Factory Edge / Private Vault Node (On-Premises LAN or Isolated VPC)

One node operates inside each manufacturing unit: for example, **Gunze United Ltd.** (DEPZ Extension, Savar), **LEED Platinum RMG Export Operations**, **Comilla Spinning Mills Ltd.**, and **United Rotospin Ltd.**

| Resource | Specification | Purpose |
|---|---|---|
| Compute | **4 vCPU** (x86_64 Xeon/EPYC >= 2.6 GHz) | FastAPI worker, salted Merkle hashing, ~1 ms CPU scoring |
| Memory | **8 GB ECC RAM** | OS, Uvicorn workers, SQLite/PostgreSQL page cache, CPU PyTorch |
| Primary Storage | **100 GB NVMe SSD (RAID-1 mirrored)** | Encrypted Factory Private Vault (`<5 GB/year` growth per plant) |
| Backup Storage | **Nightly AES-256 encrypted offsite archive** | 30 daily snapshots plus 12 monthly Period Seal archives |
| Power Protection | **Existing factory Online UPS + backup generator** | `<65 W` draw on dedicated mini-server (or `0 W` extra on existing VMware/Proxmox cluster) |
| Network | **10 to 50 Mbps broadband + 4G LTE failover** | `<50 MB/day` outbound TLS 1.3 sync traffic; raw CSVs never leave the plant LAN |

**Bangladesh Data Sovereignty Compliance:** Keeping raw wage registers, worker national identifiers, and per-row cryptographic salts inside the factory LAN satisfies in-country data residency and erasure mandates under the **Bangladesh Personal Data Protection Ordinance No. 23 of 2026**.

### 2.2 Tier B: Consortium Orderer and Stakeholder Sync Gateway Cluster (Cloud HA)

A shared high-availability (HA) gateway cluster serves United Group plants, international apparel buyers, accredited auditors (Bureau Veritas, SGS, RSC), the BGMEA consortium node, and government observers (DIFE and Department of Labour).

| Component | Quantity & Placement | Per-Node Specification |
|---|---|---|
| Primary & Standby Orderer / Sync Gateways | **2 nodes across 2 availability zones** (Singapore `ap-southeast-1`, Mumbai `ap-south-1`, or Tier-III Bangladesh cloud) | **4 vCPU, 8 GB RAM, 100 GB NVMe SSD**, Ubuntu 24.04 LTS |
| Consortium & Auditor Peer Gateways | **2 lightweight peer endpoints** (BGMEA Consortium + Accredited Auditor hub) | **4 vCPU, 8 GB RAM, 100 GB NVMe SSD**, Docker Engine |
| Edge Ingress & Transport | **Nginx 1.27 Reverse Proxy** (`ops/nginx.enterprise.conf`) | Strict **TLS 1.3**, HSTS, IP rate limiting, automated `/api/health` readiness probes |

### 2.3 Four-Tier Channel Isolation

1. **`doc-ug-<unit>-<buyer>`:** Bilateral channels per United Group plant and buyer. Rival brands receive zero bytes of another buyer's channel blocks.
2. **`ug-internal-tier2-rmg`:** Internal vertical traceability linking Comilla Spinning, United Rotospin, and Gunze United yarn/thread lot roots to garment export batches without exposing transfer prices.
3. **`model-channel`:** Consortium membership registry, asymmetric witness reputation ledger, and 3-of-5 Continuity Gate AI model promotions.
4. **`anchor-observer-channel`:** Zero-PII RSA-3072 accumulator roots, VDF delay beacons, and signed `EpochDigest` records observable by BGMEA and DIFE regulators.

---

## 3. Production Deployment Procedure

All enterprise orchestration assets reside in `docker-compose.enterprise.yml` and `ops/`.

### Step 1: Generate Cryptographic Secrets and Certificates

Run the provisioning script on the target Linux host (Ubuntu 24.04 LTS with Docker Engine 26+):

```bash
cd "Breadcrumbs Project"
SITE_IDENTIFIER="ug-depz-gunze-01" ./ops/generate_secrets.sh > .env.enterprise
chmod 600 .env.enterprise
```

For internal factory LAN testing without a public domain, generate an RSA-3072 SAN certificate:

```bash
./ops/generate_secrets.sh --init-certs ./ops/certs "breadcrumbs.united.local"
```

For internet-facing Stakeholder Sync Gateways, place Let's Encrypt or United Group corporate PKI certificates (`fullchain.pem` and `privkey.pem`) inside `./ops/certs/`.

### Step 2: Launch the Enterprise Stack

```bash
docker compose --env-file .env.enterprise -f docker-compose.enterprise.yml up -d --build
```

This command launches three hardened services connected over an isolated internal bridge network (`breadcrumbs_internal`):

1. **`breadcrumbs-api`:** FastAPI application, persistent consortium block and world-state engine (`/var/lib/breadcrumbs/ledger/ledger.db`), encrypted off-chain Factory Vault (`/var/lib/breadcrumbs/vault/breadcrumbs.db`), and embedded 18 KB CPU detector.
2. **`nginx-gateway`:** TLS 1.3 termination on port `443`, HTTP-to-HTTPS redirection on port `80`, auth brute-force rate limiting (`10 req/min` on `/api/auth/`), sync burst throttling (`30 req/s` on `/api/`), and defense-in-depth security headers.
3. **`vault-backup`:** Automated background sidecar running `ops/backup_vault.sh --daemon` to produce nightly AES-256-CBC PBKDF2 encrypted snapshots with SHA-256 manifests.

*(Optional PostgreSQL Vault Backend)*: High-concurrency multi-plant hubs can enable dedicated PostgreSQL 16 storage by setting `BREADCRUMBS_DATABASE_URL` in `.env.enterprise` and adding `--profile postgres`:

```bash
docker compose --profile postgres --env-file .env.enterprise -f docker-compose.enterprise.yml up -d
```

### Step 3: Verify Readiness and Security Boundaries

Run the automated readiness verifier:

```bash
set -a && source .env.enterprise && set +a
./ops/verify_readiness.sh https://localhost --insecure --timeout 120
```

During the initial boot (~40 to 75 seconds with a 3072-bit RSA accumulator ceremony), `/api/health` immediately returns HTTP `200` with `"status": "building"` while seeding on a background thread. Subsequent container restarts reload committed blocks and validation states directly from persistent SQLite storage in under 2 seconds.

---

## 4. Enterprise Environment Variables

| Variable | Production Setting | Operational Purpose |
|---|---|---|
| `BREADCRUMBS_SECRET_KEY` | 64-hex random string | Signs HS256 bearer session tokens; startup fails if left at default when `DEBUG=false` |
| `BREADCRUMBS_DEBUG` | `false` | Enforces strict secret validation and production error handling |
| `BREADCRUMBS_FIELD_ENCRYPTION_KEY` | 32-byte URL-safe Base64 Fernet key | Encrypts off-chain Factory Vault rows and salts at rest (AES-128-CBC + HMAC-SHA256) |
| `BREADCRUMBS_ENFORCE_TOTP` | `false` (pilot) / `true` (external gateway) | Keeps role sign-in frictionless during factory evaluation; enforces RFC-6238 TOTP when `true` |
| `BREADCRUMBS_TOTP_SECRET` | Base32 160-bit secret | Shared secret for Google/Microsoft Authenticator 6-digit TOTP codes |
| `BREADCRUMBS_DATABASE_URL` | `sqlite:////var/lib/breadcrumbs/vault/breadcrumbs.db` | Persistent off-chain Factory Vault URI (supports `postgresql+psycopg://...`) |
| `BREADCRUMBS_LEDGER_PATH` | `/var/lib/breadcrumbs/ledger/ledger.db` | Persists world state, committed blocks, validation codes, and `DUPLICATE_TXID` replay set |
| `BREADCRUMBS_ANCHOR_MODULUS_BITS` | `3072` | Production RSA accumulator bit length (`1024` used only in fast unit tests) |
| `BREADCRUMBS_ANCHOR_MINIMUM_ITERATIONS` | `262144` | Channel-enforced floor ($2^{18}$ sequential squarings) for VDF anti-backdating proofs |
| `BREADCRUMBS_CORS_ORIGINS` | JSON list of HTTPS origins | Restricts browser cross-origin access to authorized United Group domains |
| `BACKUP_PASSPHRASE` | High-entropy passphrase | Encrypts nightly vault and ledger archives via OpenSSL PBKDF2 (210,000 iterations) |

---

## 5. Security Hardening, Privacy Erasure, and Disaster Recovery

### 5.1 Cryptographic Erasure (Right to Erasure vs. Immutable Ledger)

Apparel compliance requires immutable historical integrity alongside legal erasability of personal worker records. Breadcrumbs resolves both requirements cleanly:

* **Off-chain ciphertext:** Worker names, national IDs, wage figures, and named review confirmations reside exclusively in the off-chain Factory Vault encrypted under `BREADCRUMBS_FIELD_ENCRYPTION_KEY`. Deleting a retired register or rotating/destroying its envelope key permanently erases personal data.
* **On-chain commitments:** Only salted SHA-256 Merkle roots, Period Seal counts, grants, and verification receipts sit on the ledger. No personal data is ever written to a block, and historical Period Seals remain mathematically verifiable after off-chain row erasure.

### 5.2 Backup, Retention, and Restore Verification (`ops/backup_vault.sh`)

* **Zero-downtime snapshots:** Uses SQLite's C Online Backup API (`sqlite3.Connection.backup`) to capture consistent snapshots while `uvicorn` serves live factory traffic.
* **Retention schedule:** Retains **30 daily** archives and **12 monthly** seal archives locally, with optional automated sync to offsite S3-compatible object storage (`BACKUP_OFFSITE_S3_URI`).
* **Recovery objectives:** Recovery Point Objective (**RPO**) <= 24 hours (or immediate post-seal manual trigger via `docker exec breadcrumbs-vault-backup /usr/local/bin/backup_vault.sh`); Recovery Time Objective (**RTO**) < 15 minutes.
* **Verify an encrypted archive at any time:**

```bash
BACKUP_PASSPHRASE="your-passphrase" ./ops/backup_vault.sh --verify /path/to/archive.tar.gz.enc
```

---

## 6. Accelerated 4-Month (16-Week) Zero-Disruption Onboarding Plan

The deployment follows a 16-week (4-month) rollout configured with United Group executive and factory management so sewing, knitting, dyeing, and spinning lines experience **zero production downtime**.

| Phase & Timeline | Operational Scope | Staff & System Activities |
|---|---|---|
| **Phase 1: Weeks 1 to 4 (Month 1)** | **Single-Factory Shadow Pilot** (1 flagship unit: Gunze United Ltd. at DEPZ Savar or LEED Platinum RMG plant) | Deploy Edge Vault on LAN; ingest existing CSV/Excel registers in parallel with current HR/ERP workflows; switch UI between **Bangla and English (`বাংলা \| EN`)**; zero line disruption. |
| **Phase 2: Weeks 5 to 10 (Months 2 to 3)** | **4-Plant Group Rollout & Monthly Period Seals** (Gunze United, LEED Platinum RMG, Comilla Spinning, United Rotospin) | Connect automated CSV/ERP export folders across all 4 plants; enforce Month-End Period Seals (`reopen -> upload -> amend` workflow for late filings) and Assigned Witness counter-signatures. |
| **Phase 3: Weeks 11 to 16 (Month 4) + Months 5 to 12 Ops** | **Live Buyer, Auditor & BGMEA DPP Stakeholder Sync** | Enable scoped Stakeholder Sync slices (`/api/enterprise/sync/slice`) and signed JSON Compliance Passports (`/api/enterprise/sync/export`) for EU/Japanese/US buyers, RSC/BV/SGS auditors, BGMEA, and DIFE observers. |

### Ultra-Low Learning Curve Training Requirements

* **Factory Compliance, HR, and Store Clerks (30 minutes):** Bilingual (`বাংলা | EN`) walkthrough of 1-click CSV template download (`/api/enterprise/templates`) for all 6 schemas (`payroll_register`, `safety_inspection`, `chemical_inventory`, `machine_maintenance`, `production_output`, `esg_utility_log`), local row fingerprinting, and commitment filing.
* **Compliance Managers and Internal QA (45 minutes):** Month-end Period Seal verification, late-filing amendment procedure, and narrow-scope single-column Buyer Grant approval.
* **External Buyers, Auditors, and Regulators (0 minutes / zero install):** Browser portal with frictionless evaluation sign-in (or TOTP MFA on public gateways) and 1-click JSON Compliance Passport verification.

---

## 7. Estimated Infrastructure and Operations Budget (USD & BDT)

All figures below are transparent cloud, server, and implementation estimates using **1 USD = 120 BDT** for a baseline deployment across **4 United Group RMG and textile facilities**, with linear marginal unit costs shown below.

### 7.1 Estimated 3-Year Budget and Total Cost of Ownership (TCO)

*(Note: Year 1 Full Total combines the Weeks 1 to 4 Phase 1 Pilot [~$8,000] plus Weeks 5 to 16 Multi-Plant Rollout and Months 2 to 12 Production Operations [~$30,000] = ~$38,000 estimated total).*

| Budget Category | Phase 1 Pilot (Weeks 1 to 4, 1 Plant) | Phases 2 to 3 Rollout + Yr 1 Ops (Weeks 5 to 16 + Mo 5 to 12, 4 Plants) | **Year 1 Full Total (Mo 1 to 12, 4 Plants)** | **Year 2 Annual OpEx (4 Plants)** | **Year 3 Annual OpEx (4 Plants)** | **3-Year TCO (4 Plants)** |
|---|---:|---:|---:|---:|---:|---:|
| **1. Deployment Setup, ERP/CSV Integration & Security Hardening** | $4,500 (BDT 540,000) | $13,500 (BDT 1,620,000) | **$18,000** (BDT 2,160,000) | $0 (BDT 0) | $0 (BDT 0) | **$18,000** (BDT 2,160,000) |
| **2. Cloud HA Cluster & On-Premises Edge Infrastructure** | $900 (BDT 108,000) | $8,100 (BDT 972,000) | **$9,000** (BDT 1,080,000) | $6,000 (BDT 720,000) | $6,000 (BDT 720,000) | **$21,000** (BDT 2,520,000) |
| **3. Maintenance, 99.9% SLA Support, Cert Rotation & Audits** | $1,800 (BDT 216,000) | $6,300 (BDT 756,000) | **$8,100** (BDT 972,000) | $8,400 (BDT 1,008,000) | $8,400 (BDT 1,008,000) | **$24,900** (BDT 2,988,000) |
| **4. Bilingual (`বাংলা \| EN`) Staff Training & Buyer Onboarding** | $800 (BDT 96,000) | $2,100 (BDT 252,000) | **$2,900** (BDT 348,000) | $1,600 (BDT 192,000) | $1,600 (BDT 192,000) | **$6,100** (BDT 732,000) |
| **TOTAL USD (BDT @ 120)** | **$8,000 (BDT 960,000)** | **$30,000 (BDT 3,600,000)** | **$38,000 (BDT 4,560,000)** | **$16,000 (BDT 1,920,000)** | **$16,000 (BDT 1,920,000)** | **$70,000 (BDT 8,400,000)** |

### 7.2 Underlying Hardware and Cloud SKU Breakdown

* **On-Premises Factory Edge Appliances (Year 1 Infra CapEx: $3,600 / BDT 432,000):** Four industrial mini-servers or dedicated server blades (4-core Xeon/EPYC, 8 GB ECC RAM, 2x100 GB NVMe RAID-1) at **$900 (BDT 108,000)** per plant. *(If United Group provisions VMs on existing factory VMware ESXi or Proxmox hosts, Year 1 CapEx drops by $3,600 to **$34,400 / BDT 4,128,000**).*
* **Cloud HA Cluster & Offsite Encrypted Storage ($500/month = $6,000/year / BDT 720,000/year steady-state):**
  * 2x Cloud HA Orderer & Sync Gateway VMs (4 vCPU, 8 GB RAM, 100 GB SSD across 2 zones @ $95/mo each): **$190/month**
  * 2x Consortium / Accredited Auditor Peer VMs ($75/mo each): **$150/month**
  * Managed Load Balancer, WAF, DNS, TLS monitoring, and telemetry: **$80/month**
  * Encrypted S3-compatible offsite vault and ledger archive storage across 4 plants: **$80/month**
* **Steady-State Factory Unit Economics:** **$4,000/year ($333/month or BDT 40,000/month) per factory** in Years 2 and 3.
* **Linear Scaling per Additional Plant (e.g., 3rd or 5th+ Facility):**
  * **One-Time Plant Onboarding:** **+$5,100 (BDT 612,000)** including ERP/CSV mapping ($3,500), RAID-1 edge appliance ($900), and bilingual on-site training ($700), or **+$4,200 (BDT 504,000)** using an existing VM host.
  * **Recurring Annual OpEx:** **+$1,800/year (BDT 216,000/year, or $150/month)** for offsite backup storage, SLA support, and annual staff refresher training, because the 2-zone Cloud HA Orderer cluster is shared across the group.

---

## 8. Multi-Org Hyperledger Fabric Promotion Path

The Phase 1 to Phase 3 deployment runs the persistent Python `Execute-Order-Validate` ledger (`model/ledger/`), which stores world state, blocks, validation bitmasks, and `DUPLICATE_TXID` replay protection in SQLite (`BREADCRUMBS_LEDGER_PATH`). When external consortium peers (such as BGMEA or international audit bodies) host independent physical peer nodes, `model/fabric/` provides drop-in Hyperledger Fabric 2.5+ JavaScript chaincode (`doccustody.js` and `fedmodel.js`). Both engines enforce byte-identical sorted-key canonical JSON and domain-separated SHA-256 hashing, allowing promotion to multi-org Raft ordering without modifying `/api/enterprise/*` or factory CSV workflows.
