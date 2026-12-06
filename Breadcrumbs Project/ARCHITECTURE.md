# Breadcrumbs: Enterprise Hybrid Architecture Specification

**Production RMG and Textile Compliance Infrastructure for United Group**

| Field | Detail |
|---|---|
| **Platform** | Breadcrumbs \| Enterprise Compliance & Record Verification Platform |
| **Target Deployment** | United Group Manufacturing and RMG Division (LEED Platinum RMG Units, Gunze United Ltd. at DEPZ Savar, Comilla Spinning Mills Ltd., United Rotospin Ltd.) |
| **Rollout Horizon** | 4 Months (16 Weeks) across 3 Phased Milestones configured with United Group Executive and Plant Leadership |
| **Architectural Pattern** | Two-Plane Hybrid Enterprise Architecture (Centralized Factory Private Vault + Permissioned Consortium Blockchain) |
| **Ledger Engine** | Pilot: Fabric-Modelled Python Engine (`model/ledger/`) with Persistent SQLite Block/State Store. Production Target: Multi-Org Hyperledger Fabric 2.5+ Raft (`model/fabric/`, byte-identical SHA-256 canonical hashing) |
| **AI Plane** | Continuity-Gated 18 KB (3,796-param) CPU Anomaly Triage MLP (~1 ms/doc inference, zero GPUs) |
| **Interface and Access** | Bilingual Bangla/English (`বাংলা \| EN`) UI; passwordless 1-click evaluation sign-in with configurable production RFC-6238 TOTP MFA |

---

## Plain-English Glossary of Core Terms

| Term | Everyday Meaning |
|---|---|
| **Cryptographic Hash (SHA-256)** | A compact digital fingerprint generated from a file's contents. Changing even a single digit produces a completely different fingerprint, while the original file cannot be reconstructed from the fingerprint alone. |
| **Row Salt (128-bit)** | A unique random secret code combined with each row before hashing so external parties cannot guess standard wage values by testing common numbers. |
| **Merkle Root** | One master 64-character fingerprint summarizing all rows in a compliance register, allowing a buyer to verify one authorized cell without downloading the rest of the spreadsheet. |
| **Monthly Period Seal** | A month-end digital lock recording the exact number of registers filed and a master fingerprint of their IDs, catching any withheld register by simple count comparison (`4 != 5`). |
| **Assigned Witness (Commit-Reveal)** | An independent peer organization selected through shared randomness to counter-sign high-stakes registers so a factory cannot hand-pick a preferred verifier. |
| **RSA-3072 Batch Accumulator** | A compact 384-byte mathematical summary covering hundreds of committed registers, letting external buyers verify an entire batch in ~9 milliseconds. |
| **Verifiable Delay Function (VDF)** | A sequential mathematical clock requiring fixed step-by-step computation between epochs, preventing rapid backdating of historical compliance records. |
| **Continuity Gate (3-of-5)** | A multi-organization voting check that approves shared AI model updates only when accuracy improves on new tasks without degrading performance on prior compliance checks. |

---

## 1. Architectural Mandate and Design Thesis

Bangladesh's Ready-Made Garment (RMG) and textile manufacturers (~$38.7B in FY 2025-26 apparel exports, >80% of national exports, EPB & BGMEA; 300+ LEED factories and 130+ LEED Platinum, USGBC & BGMEA) operate under intense dual pressure. International brands and regulatory frameworks (EU ESPR Reg. 2024/1781 Digital Product Passport 2027-2028, EU CSDDD Dir. 2024/1760, German LkSG, US UFLPA, RSC/Accord, ZDHC MRSL) demand verifiable line-level proof of wages, safety, chemical management, and ESG utility performance. At the same time, factories must protect worker personally identifiable information (PII), payroll structures, supplier pricing, and unit production costs from competitors and irreversible public exposure.

Conventional compliance systems fail in two opposite directions:

1. **Pure Centralized Databases and Vendor SaaS Portals** provide sub-10 ms speed and operational privacy, but cannot prevent silent post-audit editing or selective withholding (disclosing four valid payroll registers while hiding a fifth).
2. **Naive On-Chain Document Storage** violates Bangladesh Personal Data Protection Ordinance 2026 and EU GDPR right-to-erasure mandates (immutable personal data cannot be deleted), leaks commercial cost structures to peer nodes, inflates storage and egress costs, and introduces latency or public-chain gas fees.

**Breadcrumbs resolves this conflict structurally through a Two-Plane Hybrid Enterprise Architecture.** Every operational byte is placed on the plane whose mathematical and legal properties match its requirements:

- **Plane 1 (Centralized Plane: Factory Private Vault):** Keeps raw compliance registers, worker PII, per-row cryptographic salts, buyer disclosure negotiations, named human review statements, and high-frequency security logs inside United Group's encrypted on-premises or private-VPC storage within Bangladesh.
- **Plane 2 (Decentralized Plane: Permissioned Consortium Blockchain):** Anchors only salted Merkle roots, Monthly Period Seals (detecting withheld monthly registers by exact count and ID root), non-repudiable single-field grants and revocations, verification receipts, commit-reveal witness counter-signatures, RSA-3072 accumulator epochs with VDF time-delay proofs, and multi-org Continuity-Gated AI governance.

```mermaid
flowchart LR
    subgraph UG["Centralized Plane: United Group Factory Private Vault (On-Prem LAN / Isolated VPC)"]
        direction TB
        ERP["ERP / HRIS / SCADA / LEED BMS<br/>(Bangla/EN CSV Templates & REST Connectors)"]
        VAULT["Encrypted Vault DB<br/>(SQLite Pilot / PostgreSQL Prod)<br/>AES-Fernet Envelope Encryption"]
        ROWS["documents.rows (Worker PII, Wages, ZDHC, ESG)<br/>documents.salts (128-bit Per-Row Salts)"]
        WORKFLOW["buyer_requests · review_confirmations<br/>attestations · hash-chained audit_events"]
        AI["Embedded 18 KB CPU Detector<br/>(3,796 params · ~1 ms · Zero GPU)"]
        ERP --> VAULT
        VAULT --- ROWS
        VAULT --- WORKFLOW
        VAULT --> AI
    end

    subgraph CHAIN["Decentralized Plane: Permissioned Consortium Blockchain (Execute-Order-Validate)"]
        direction TB
        DC["doccustody Chaincode<br/>Merkle Roots · Period Seals<br/>Field Grants · Receipts · Witness Seeds"]
        ANC["anchor Chaincode<br/>RSA-3072 Accumulator (384 B state)<br/>VDF Delay Proofs · Epoch Digests"]
        FM["fedmodel + reputation + membership<br/>3-of-5 Continuity Gate · Asymmetric Scoring<br/>X.509 RSA-3072 MSP Identities"]
        ORD["5-Node Raft Ordering Service<br/>(3-of-5 Quorum · Isolated Channel Queues)"]
        DC --- ORD
        ANC --- ORD
        FM --- ORD
    end

    subgraph STAKE["Authorized Stakeholder Sync Slices (Role & MSP Scoped)"]
        direction TB
        S_FAC["United Group Factory Staff<br/>Own Vault R/W + Period Sealing"]
        S_BUY["International Buyers / Brands<br/>Granted Cell Proofs + Seals + EU DPP JSON"]
        S_AUD["3rd-Party Auditors (BV, SGS, RSC)<br/>Channel Audit Scope + Witness Signatures"]
        S_CON["BGMEA / BKMEA Consortium<br/>Governance · Gate Votes · DPP Index"]
        S_REG["Gov Regulators (DIFE / DoL)<br/>Read-Only Block Headers & Anchors (ZERO PII)"]
    end

    VAULT -- "Commit 64-char Merkle Roots,<br/>Period Seals & Grants ONLY<br/>(Zero Raw Rows / Zero PII)" --> DC
    DC -- "Batch Epoch Folding<br/>(12 writes/factory/yr)" --> ANC
    AI -- "Signed Off-Chain Evaluations<br/>(3-of-5 Gate)" --> FM
    VAULT -. "Scoped Redacted Proofs<br/>(Single Cell + Salt + Path)" .-> S_BUY
    VAULT -. "Redacted Audit Scope<br/>(No Worker Identity Columns)" .-> S_AUD
    VAULT <--> S_FAC
    CHAIN --> S_BUY
    CHAIN --> S_AUD
    CHAIN --> S_CON
    CHAIN --> S_REG
```

---

## 2. Plane 1: Centralized Plane (Factory Private Vault)

The Centralized Plane operates inside each United Group facility's security perimeter (on-premises factory server room or isolated United Group private VPC). It is implemented across `backend/app/db.py`, `backend/app/security.py`, `backend/app/redaction.py`, `backend/app/audit.py`, and `backend/app/detector.py`.

### 2.1 Data Retained Strictly Off-Chain

| Storage Table | Contents | Retention and Erasure Policy | Architectural Rationale |
|---|---|---|---|
| `documents` (`rows`) | Structured rows across all 6 enterprise compliance schemas (wages, overtime, safety, ZDHC chemicals, maintenance, production output, LEED utility logs) | Erasable and crypto-shreddable per statutory retention rules | Sub-10 ms local query speed; zero cloud egress bloat; protects worker PII and unit costs; enforces Bangladesh PDPA 2026 in-country data residency |
| `documents` (`salts`) | One fresh 128-bit random salt per row (`new_salt()` in `model/ledger/crypto.py`) | Encrypted under envelope key; erasable and crypto-shreddable | Low-entropy wage cells would otherwise be vulnerable to sibling brute-forcing; deleting the key or salt crypto-shreds the row |
| `buyer_requests` | Narrow-scope buyer requests (`requester_msp`, `supplier_msp`, `field_name`, `purpose_code`, `expires_at`, `batch_id`, `decline_reason`) | Mutable workflow state; erasable | Commercial negotiation before factory approval; rejected or expired requests never enter consensus blocks |
| `review_confirmations` and `attestations` | Named human reviewer statements (`reviewer_name`, `auditor_name`, `statement`, `outcome`, `checks_cited`) | Erasable | Contains personal names and professional opinions; cites immutable on-chain receipt IDs (`checks_cited`) so cryptographic proof survives PII erasure |
| `audit_events` | Tamper-evident operational security log (`seq`, `actor_role`, `actor_msp`, `action`, `resource_kind`, `resource_id`, `outcome`, `prev_hash`, `entry_hash`) | Hash-chained off-chain with configurable archival | Records high-frequency logins, sync-slice queries, passport exports, and `403 CAPABILITY_DENIED` events without consuming ledger throughput |
| `proposals`, `incidents`, `sla_points`, `notifications` | Governance motion prose, operational alerts, and UI notification pointers | Operational lifecycle | Thin pointers and draft text; carried governance motions invoke immutable state changes via `membership` or `fedmodel` chaincode |

### 2.2 Encryption at Rest and Legal Crypto-Shredding
- **Pilot Mode vs. Production Mode:** During local evaluation (`BREADCRUMBS_FIELD_ENCRYPTION_KEY=""`), `StoredDocument` rows and salts are stored in local SQLite for direct inspection, and `GET /api/enterprise/architecture` reports `"encryption_at_rest": false`.
- **Production Encryption:** When `BREADCRUMBS_FIELD_ENCRYPTION_KEY` is configured via KMS, HSM, or Docker secret, `backend/app/security.py` encrypts `documents.rows` and `documents.salts` with authenticated symmetric envelope encryption (Fernet AES-128-CBC + HMAC-SHA256 or AES-256-GCM).
- **Legal Erasure Without Ledger Mutation:** On-chain entries contain only salted SHA-256 Merkle roots (`H(TAG_LEAF || canonical(row) || salt)`). Deleting a worker's row and 128-bit salt, or destroying the tenant/period envelope key (**crypto-shredding**), renders personal data mathematically unrecoverable while leaving block hashes and Period Seals intact.

### 2.3 Server-Side Column Redaction Boundary (`backend/app/redaction.py`)
Data minimization executes inside the API serializer before bytes leave the server, never through browser CSS hiding:

1. **`identity` columns** (`worker_ref`, `worker_name`, `employee_id`, `employee_ref`, `technician_ref`, `inspector_ref`, `operator_ref`, `supervisor_ref`, plus pattern hints: `national_id`, `nid`, `passport`, `phone`, `mobile`, `email`, `address`, `account_no`, `bank_account`, `*_name`): Withheld from every non-owner, including buyers holding active grants and accredited auditors. A disclosure proves a figure at a row index without exposing the worker's identity.
2. **`open` columns** (`category`, `machine_ref`, `checkpoint_ref`, `substance_ref`, `cas_number`, `msds_on_file`, `zdhc_listed`, `result`, `paid_on`, `inspected_on`, `period`, `site`): Structural context returned to roles authorized to open the record so non-PII figures remain interpretable.
3. **`sensitive` columns** (`basic_bdt`, `ot_hours`, `net_pay_bdt`, `closing_kg`, unit output metrics): Returned to the owning factory, to an accredited auditor on the channel, or to a buyer strictly under an active, non-expired, single-field on-chain grant.

### 2.4 Embedded CPU Anomaly Triage Detector (`backend/app/detector.py`)
- **Model Topology:** 25-feature extractor (`data/features.py`) feeding two hidden layers of 48 tanh units and a 4-class output (`no anomaly`, `arithmetic or overtime`, `checksum or back-dating`, `chemical or outlier`). Total footprint: **3,796 parameters (~18 KB on disk)**.
- **Execution Profile:** Runs in-process on CPU inside the Factory Vault API in **~1 millisecond per document**, requiring zero GPUs, zero separate model servers, and zero raw-data egress.
- **Measured Performance (5 seeds, `model/artefacts/training.json`):** ROC-AUC `89.04% +/- 1.14%`. At the 5% false-positive budget, the model detects `74.51%` of single-document anomalies at `5.64%` FP (`84.43%` balanced accuracy). At the 10% budget, it detects `78.48%` at `12.46%` FP (`83.01%` balanced accuracy).
- **Separation from Cryptographic Proof:** Every scoring payload carries the measured error rates and an explicit `blind_to: cross_inconsistency` notice (`2.86%` detection, which is at chance by construction because two internally valid documents that contradict each other require cross-document ledger inspection). Scores prioritize human audit queues and are never written on-chain as proof.

---

## 3. Plane 2: Decentralized Plane (Permissioned Consortium Blockchain)

The Decentralized Plane implements Hyperledger Fabric's **Execute-Order-Validate** lifecycle (`model/ledger/network.py`, `orderer.py`, `block.py`, `state.py`, `identity.py`, `endorsement.py`, `digest.py`) alongside five deterministic chaincodes (`model/chaincode/`).

### 3.1 Consensus, Identity, and Durability

1. **Five-Stage Transaction Lifecycle:**
   - **Propose and Simulate:** Endorsing peers execute deterministic chaincode against local `WorldState` without mutating it, recording a `read_set` (key versions), `range_set` (prefix scan digests blocking phantom reads), and `write_set`. Canonical write sets are compared across endorsers; any divergence aborts immediately (`ENDORSEMENT_MISMATCH`).
   - **Endorse:** Endorsing peers sign `Transaction.payload()` using MSP-issued X.509 certificates (`rsa3072-pss-sha256-v1`).
   - **Order:** A **5-node Raft Ordering Service** (3-of-5 strict majority quorum; halts writes safely rather than forking on quorum loss) orders endorsed transactions into **channel-isolated queues** (`_pending[channel]`), ensuring blocks never mix transactions across channels (Audit finding F-4).
   - **Validate and Commit:** Every peer enforces four independent checks before applying state updates:
     1. `DUPLICATE_TXID` replay check against persisted `committed_tx_ids` (Audit F-3);
     2. `ENDORSEMENT_POLICY_FAILURE` via full X.509 CA chain, OU-to-MSP match, live revocation generation, and UTC validity check (Audit F-1, F-6);
     3. `MVCC_READ_CONFLICT` comparing `read_set` versions against current `WorldState`;
     4. `PHANTOM_READ_CONFLICT` replaying every `RangeRead` prefix digest (Audit §3.3, preventing concurrent commits from invalidating a `seal_period` scan).
   - Rejected transactions remain inside the block with their validation code so auditors can inspect attempted policy violations.
2. **X.509 MSP Identity and Split Certificate Cache (`model/ledger/identity.py`, `suites.py`):**
   - Each participating organization operates a Certificate Authority (`CertificateAuthority`) issuing role-tagged X.509 certificates (`ROLE_OID = 1.3.6.1.4.1.57264.1.1`).
   - Validation splits immutable checks (PEM parsing and RSA CA signature verification, cached by `(msp_id, ca.generation, pem)`) from time-varying checks (revocation list and UTC expiry window, never cached). Measured speedup: **18.5x** (`0.140 ms` -> `0.008 ms`, 99.5% cache hit rate) with immediate revocation enforcement.
   - **Cryptographic Agility (`suites.py`):** Keys and commitments carry explicit suite identifiers (`rsa3072-pss-sha256-v1`, NIST IR 8547 horizon `2035-12-31`), enabling future post-quantum signature suites to re-anchor hash chains and Merkle roots without invalidating historical evidence.
3. **Enterprise Block and Validation Persistence (`model/ledger/state.py`, `network.py`):**
   - Closing `docs/future_works.md` §2.3 item 2, the ledger persists `blocks`, transaction `validation` outcomes, and `committed_tx_ids` in SQLite when `db_path != ":memory:"`. Restarting a node reloads block height, hash links (`verify_chain()`), and replay defense automatically without a 40-second rebuild.

### 3.2 Five Deterministic Chaincodes

Every contract forbids wall-clock reads (timestamps arrive as client arguments), randomness, and floating-point arithmetic (using integer basis points `0..10,000` and canonical sorted-key JSON with domain-separated SHA-256 tags: `TAG_LEAF`, `TAG_NODE`, `TAG_PUBLIC_LEAF`, `TAG_TX`, `TAG_BLOCK`, `TAG_SEAL`, `TAG_BENCH`).

#### 1. `doccustody` (`model/chaincode/doccustody.py`): Record Custody, Period Seals, and Witnessing
- **Document Commitments (`commit_record`, `supersede_record`):** Records `record_id`, `owner_msp`, 64-char `merkle_root`, `record_type` (all 6 enterprise schemas: `payroll_register`, `safety_inspection`, `chemical_inventory`, `machine_maintenance`, `production_output`, `esg_utility_log`, plus legacy `compliance_certificate`), `period`, `site`, `row_count`, `bucket`, `schema_version`, `committed_at`, immutable `witnessed_under_round`, `witnesses`, and `attestations`. Superseding a record preserves the prior root permanently.
- **Monthly Period Seals (`seal_period`, `reopen_seal`, `amend_seal`, `check_completeness`):**
  - Bucket key: `{owner_msp}|{site}|{record_type}|{period}` (owner-namespaced to prevent multi-tenant collisions, Audit A-1).
  - `seal_period` scans `record:` under `RangeRead` protection, rejects closure unless the declared list matches 100% of on-ledger records for that bucket, and writes `record_count` plus `records_root = public_root(sorted_ids)`.
  - Silent post-close commits are refused. Late records require a visible **3-step amendment flow**: (1) `reopen_seal` with written reason (permanently incrementing `reopenings` and flagging `check_completeness` as mid-revision), (2) `commit_record` into the reopened bucket, and (3) `amend_seal` closing at `version + 1` while keeping all prior roots and counts in `amendments`.
  - **Completeness Guarantee:** A buyer handed 39 of 40 registers recomputes `public_root` locally and catches the withheld register by arithmetic alone, even when all 39 disclosed files verify cleanly.
- **Single-Field Grants and Receipts (`grant_access`, `revoke_access`, `record_verification`):**
  - Grants bind `(record_id, requester_msp, field_name, purpose_code, expires_at)` on-chain, enforcing single-field scope in contract logic.
  - `record_verification` validates grant status, ownership, field match, and expiry before storing `receipt:<id>`.
  - `report_disclosure_mismatch` recomputes the Merkle disclosure on-chain and records deterministic falsification if served content contradicts the root. `report_falsification` records an attributable auditor finding that penalizes the owner and every attesting witness.
- **Commit-Reveal Witness Assignments (`open_seed_round`, `commit_seed_share`, `reveal_seed_share`, `witness_requirement`):**
  - Members submit 64-char SHA-256 commitments before revealing shares, blocking last-revealer grinding.
  - High-stakes types (`payroll_register`, `safety_inspection`) are always witnessed; routine types are sampled unpredictably from the shared seed. Assigned witnesses sign an explicit `check_code` (`format_only`, `sample_recomputed`, `source_readback`, `physical_presence`) validated via `ctx.msp.public_key_for()`.

#### 2. `anchor` (`model/chaincode/anchor.py`): RSA-3072 Accumulator and VDF Time-Delay Proof
- **Constant-Size Accumulator (`init_group`, `advance_epoch`):** Maps canonical immutable projections (`record_element`, versioned `seal_element`) via deterministic hash-to-prime (`model/accumulator/hashprime.py`) and folds an epoch into one **384-byte** RSA-3072 group element. The contract re-derives each element from `WorldState` and verifies a Wesolowski Proof of Exponentiation (`verify_batch_update`), preventing prime smuggling.
- **Three Capabilities Beyond Merkle Trees:**
  1. **Constant verifier state (`384 B`):** Buyers and EU DPP gateways verify record membership without hosting a peer or storing thousands of roots.
  2. **Provable absence (non-membership witnesses):** Bezout witnesses prove a contested compliance certificate was never committed.
  3. **Constant-time batch verification:** Verifying 500 accumulated records takes `9.05 ms` (403x faster than `3,646 ms` recomputation), compressing 150 record commits into 1 epoch write (12.6x storage reduction: `6,777 B/doc` -> `537 B/doc`).
- **Trapdoor Containment (Three-Check Rule):** Because a party holding the RSA modulus factors could forge a witness against the accumulator alone, **the accumulator serves strictly as an accelerator and never as sole authority**. Acceptance requires three independent agreements: (1) on-chain `doccustody` commitment, (2) valid accumulator witness, and (3) entry in `anchored:<prime_hex>`.
- **VDF Time-Delay Proof and Signed Epoch Digests (`publish_beacon`, `model/ledger/digest.py`):**
  - Bounds minimum elapsed sequential time between epochs via non-parallelizable squarings ($y = x^{2^T} \bmod N$). The contract enforces a channel-configured `minimum_iterations` floor (`max(config_min, args_min)`) so a publisher cannot lower its own work bar.
  - Paired with ~100-byte cross-organization signed `EpochDigest` attestations (`channel`, `epoch`, `accumulator_hex`, `block_number`, `block_hash`, `parameters_hash`) exchanged across peers, enabling deterministic fork and equivocation detection (`DigestRegistry.forks()`).

#### 3. `fedmodel` (`model/chaincode/fedmodel.py`): Continuity Gate AI Governance
- Enforces Algorithm 1 deterministically in integer basis points:
  1. Sealed-before-round benchmarks (`commit_benchmark` -> `reveal_benchmark` post-decision);
  2. At least `k` (3 of 5) distinct MSP-certified organizations submit signed off-chain evaluations (`ctx.msp.public_key_for()`, Audit F-2);
  3. Inter-endorser disagreement spread `<= delta`;
  4. New-task median gain `>= gamma`;
  5. Per-round accuracy loss on every prior task `<= tau`;
  6. **Cumulative drift bound:** Loss below each task's persisted high-water mark (`highwater:<task>`) `<= sigma` (default `2 * tau`), capping repeated sub-`tau` poisoning.
- Writes both promotions and rejections permanently alongside the prototype `memory_bank_hash`.

#### 4. `reputation` (`model/chaincode/reputation.py`) and 5. `membership` (`model/chaincode/membership.py`)
- `reputation` maintains basis-point scores (`0..10,000`, start `5,000`) with asymmetric incentives: `witness_attested (+180)` vs. `witness_of_falsified_record (-800)`, `record_falsified (-1200)`, `disclosure_mismatch (-900)`, and `seal_amended (-120)`. Endorsed by `AND(BGMEAConsortiumMSP, OR(FactoryMSP, AuditorMSP))` so BGMEA cannot slash unilaterally and an accused factory cannot block its own penalty.
- `membership` maintains the consortium directory under 3-of-5 endorsement; suspensions update status with preserved history rather than deleting records.

---

## 4. Multi-Factory Topology for United Group

Single-facility evaluation configurations use one document channel (`documents-apex-primark`) mapped to one factory MSP (`docs/future_works.md` §2.3 item 5). Production deployment across **United Group** adopts a **Four-Tier Multi-Channel Topology** tailored to vertically integrated RMG and spinning operations, allowing United Group executive and plant leadership to configure site ordering and local operating rules.

### 4.1 United Group Baseline Facility Mapping

| United Group Facility | Operational Role | Primary Breadcrumbs Schemas | Target Channels |
|---|---|---|---|
| **Gunze United Ltd. (Dhaka EPZ Extension, Savar)** | 105,000 sq. ft. industrial sewing thread JV (with Gunze Ltd., Japan); zero fossil-fuel boilers (UPGD 200 MW WHRB steam + electricity), 424 kWp (722-panel) rooftop solar, DEPZ Central ETP | `esg_utility_log`, `chemical_inventory` (ZDHC), `payroll_register`, `safety_inspection`, `production_output` | `doc-ug-gunze-<buyer>` + `ug-internal-tier2-rmg` + `model-channel` |
| **United Group LEED Platinum RMG Units** (Savar / Ashulia / Gazipur) | Tier-1 garment manufacturing, cutting, sewing, washing, and finishing | `payroll_register`, `safety_inspection`, `chemical_inventory`, `machine_maintenance`, `production_output`, `esg_utility_log` | Bilateral Buyer Channels (`doc-ug-rmg*-<buyer>`) + `ug-internal-tier2-rmg` + `model-channel` |
| **Comilla Spinning Mills Ltd.** | Tier-2 ring-yarn spinning (US UFLPA 30-day lot admissibility and EU DPP Tier-2 linkage) | `production_output` (fiber-to-yarn lots), `machine_maintenance`, `esg_utility_log`, `payroll_register`, `safety_inspection` | `ug-internal-tier2-rmg` + `doc-ug-comilla-<buyer>` + `model-channel` |
| **United Rotospin Ltd.** | Tier-2 open-end rotor and blended/recycled yarn spinning | `production_output` (recycled batch provenance), `machine_maintenance`, `esg_utility_log`, `payroll_register` | `ug-internal-tier2-rmg` + `model-channel` |

> **Complementary Positioning with BGMEA DPP Platforms and Bangladesh Law:** Material-tracking platforms (such as BGMEA's **AWARE** and **DigiProd Pass** initiatives or TextileGenesis) trace physical fiber flow. Breadcrumbs operates underneath them as United Group's sovereign internal evidentiary vault, proving that the wage, RSC safety, ZDHC chemical, and LEED utility registers backing each EU DPP or US UFLPA 30-day admissibility claim are authentic and complete. Worker PII remains inside Bangladesh, satisfying the **Bangladesh Personal Data Protection Ordinance 2026** (in-country residency and erasure) and **Bangladesh Labour Act (Amendment) Act No. 43 of 2026**.

### 4.2 Four-Tier Channel Isolation Model

```mermaid
flowchart TB
    subgraph L1["Tier 1: Bilateral Factory-Buyer Compliance Channels (Strict Commercial Isolation)"]
        CH1["Channel: doc-ug-rmg1-eu-buyerA<br/>Members: UG-RMG1 · EU-BuyerA · BV · BGMEA(anchor)<br/>Endorsement: AND(UG-RMG1, BV)"]
        CH2["Channel: doc-ug-gunze-jp-buyerB<br/>Members: GunzeUnited · JP-BuyerB · SGS · BGMEA(anchor)<br/>Endorsement: AND(GunzeUnited, SGS)"]
    end

    subgraph L2["Tier 2: United Group Vertical Supply-Chain Channel (Tier-2 to Tier-1 DPP Linkage)"]
        CH3["Channel: ug-internal-tier2-rmg<br/>Members: ComillaSpinning · UnitedRotospin · GunzeUnited · UG-RMG Units · UG-HQ<br/>Purpose: Anchor Yarn/Thread Lot Roots into Garment EU DPP Trees (Zero External Pricing Exposure)"]
    end

    subgraph L3["Tier 3: Consortium Governance and Federated AI Channel"]
        CH4["Channel: model-channel<br/>Members: All Admitted Factories · Buyers · Auditors · BGMEA/BKMEA · DIFE/DoL<br/>Chaincodes: membership (3-of-5) · fedmodel (3-of-5 Continuity Gate) · reputation"]
    end

    subgraph L4["Tier 4: Consortium Anchor and Regulatory Observer Channel (Zero PII)"]
        CH5["Channel: anchor-observer-channel<br/>Members: All Consortium MSPs + DIFE / Dept. of Labour / Customs (Read-Only)<br/>Content: RSA-3072 Accumulator Roots (384 B) · VDF Delay Proofs · Signed EpochDigests"]
    end

    CH3 -. "Roll-up Lot Root References" .-> CH1
    CH3 -. "Roll-up Thread Root References" .-> CH2
    CH1 -- "Epoch Anchoring" --> CH5
    CH2 -- "Epoch Anchoring" --> CH5
    CH4 --- CH5
```

**Why Structural Channel Isolation Outperforms Shared Encrypted Ledgers:** On bilateral channel `doc-ug-rmg1-eu-buyerA`, Rival Buyer B's peer holds zero bytes of Buyer A's commitments, order volume, or period seals. Metadata that is never replicated cannot be analyzed or decrypted even under future cryptanalytic advances.

### 4.3 Edge, Consortium, and Cloud Infrastructure Footprint

Aligned with `ENTERPRISE_DEPLOYMENT.md`:

- **Per-Factory Edge / Private Vault Node (1 per facility, on-prem LAN inside DEPZ Savar, Gazipur, Ashulia, or Comilla, or isolated United Group VPC):**
  - **Hardware:** `4 vCPU (x86_64 >= 2.6 GHz)`, `8 GB ECC RAM`, `100 GB NVMe SSD (RAID-1)`, Online UPS + generator (`<65W` mini-server or VM on existing VMware/Proxmox host), and nightly AES-256 encrypted offsite S3 backup (`ops/backup_vault.sh`, 30-day daily + 12-month seal retention; raw vault growth `<5 GB/yr/plant`).
  - **Services:** Encrypted Factory Vault DB (SQLite WAL in Month-1 pilot, PostgreSQL 16 in multi-factory production), FastAPI Enterprise Gateway (`backend/`), embedded 18 KB CPU anomaly detector (~1 ms/doc), local Factory Peer, and Nginx TLS 1.3 ingress.
  - **Connectivity:** Operates over standard `10-50 Mbps` factory broadband plus 4G failover with `<50 MB/day` sync egress (`~537 B/doc` epoch-batched; raw files and PII never leave the factory LAN).
- **Shared Consortium Ordering and Buyer Sync Cluster:**
  - **Physical Cloud and Partner Nodes:** `2x Cloud HA Nodes` across 2 availability zones plus `2x Lightweight Peer/Observer Gateways` (BGMEA Consortium + Accredited Auditors), each `4 vCPU`, `8 GB RAM`, `100 GB NVMe SSD` (Ubuntu 24.04 LTS, Docker Compose, Nginx TLS 1.3 + HSTS + rate limiting).
  - **Consensus Quorum:** Logical 5-node Raft ordering group spanning the 2 Cloud HA zones, United Group HQ, BGMEA, and Auditor nodes (3-of-5 strict majority quorum; survives up to 2 simultaneous node or zone failures without forking).
  - **Zero-Install External Access:** External Buyers, Auditors, and Regulators connect via browser or REST/JSON over HTTPS with zero client installation. Raw Vault ports are never exposed publicly.
  - **Linear Multi-Plant Scaling:** Adding a 5th or subsequent United Group facility adds only one Edge Vault node (`+$5,100` one-time appliance/integration, or `+$4,200` on an existing VM host, plus `+$1,800/yr` marginal OpEx) because the Cloud HA Orderer/Gateway cluster is shared across the group.

### 4.4 Measured Performance and Multi-Factory Scalability

All metrics below come directly from `model/bench/` (`results.tex`, 3072-bit RSA group):

| Operation / Resource Metric | Measured Value | Multi-Factory Scalability Impact (4 to 10 United Group Plants) |
|---|---|---|
| Single document commit (`doccustody`) | `5.34 ms/doc` (`187 docs/s`) | 4 plants x 400 docs/month = 1,600 docs/month; commits complete in ~9 seconds total/month |
| On-chain storage (unbatched vs. epoch-batched) | `6,777 B/doc` -> `537 B/doc` (12.6x reduction) | 12 epoch anchor writes/factory/year; minimal disk and WAN growth over 10-year archival |
| RSA-3072 Accumulator verifier state | `384 bytes` (constant, vs. `16,000 B` for 500 roots) | Buyers and EU DPP registries verify thousands of United Group records without running a peer |
| Batch epoch verification (500 docs via PoE) | `9.05 ms` (403x faster than `3,646 ms` recompute) | Flat O(1) verification cost as United Group expands from 1 pilot plant to 20+ units |
| Aggregate witness verification (500 docs) | `8.99 ms` (405x faster than `3,645 ms` unproved) | Sub-second quarterly and annual brand audit clearance |
| RSA-3072 verify + split cert cache | `0.048 ms` verify (3.9x faster than Ed25519); `0.008 ms` cached cert (18.5x speedup) | Endorsement validation completes in `0.135 ms/tx` with live revocation checks |
| VDF delay proof (200,000 squarings) | `10,950 ms` compute / `9.68 ms` verify (`1,132x` ratio) | Fast audit verification; tunable iteration floor for multi-hour production epoch anchoring |
| Embedded CPU AI anomaly screening | `~1 ms/doc` (`3,796` params, `18 KB` weights) | Zero GPU capital expenditure; runs alongside FastAPI on standard 4-vCPU factory servers |

---

## 5. Stakeholder Access Governance and Sync Protocols

### 5.1 Four-Layer Defense-in-Depth Authorization
Access control is enforced across four independent layers so no UI bug or misconfigured endpoint can leak factory data:

1. **Channel Topology (Network Layer):** Peers replicate blocks only for channels in which their MSP holds membership.
2. **Chaincode MSP and Role Checks (Ledger Layer):** Every mutating contract validates `ctx.msp.org_kind(ctx.caller_msp)`, `ctx.caller_role`, record ownership, and active grant scope.
3. **Positive Capability Table (API Layer, `backend/app/config.py`):** Every handler calls `require_capability(user, "<cap>")` and `deny_read_only(user)` on writes; roles hold zero implicit permissions.
4. **Row Scoping and Column Redaction (Data Layer, `scoping.py` and `redaction.py`):** Records and buckets filter by MSP/grant ownership, and `identity` columns are stripped server-side before JSON serialization.

### 5.2 Complete 5-Stakeholder Access and Sync Matrix

| Role | Organization Archetype | Off-Chain Vault Access | On-Chain Cryptographic Slice | Capabilities (`CAPABILITIES`) | Sync and Integration Protocol |
|---|---|---|---|---|---|
| `factory` | **United Group Factory Staff** (Compliance Officer, Payroll Clerk, LEED Plant Engineer) | Full R/W on own unit's Factory Private Vault (`documents`, `salts`, `buyer_requests`, own `audit_events`) | Own `doccustody` commitments, Period Seals (close/reopen/amend), issued field grants and revocations, witness assignments, accumulator verification | `read_records`, `write_records`, `read_grants`, `write_grants`, `read_seals`, `write_seals`, `read_witness`, `contribute_seed`, `read_anchor`, `verify_anchor`, `read_model`, `read_ledger`, `read_directory`, `read_activity`, `read_requests`, `read_sync`, `read_audit` | ERP/HRIS/SCADA CSV and REST push: 1-click Bangla/English CSV templates (`/api/enterprise/templates`) or nightly ERP connector -> edge Merkle hashing -> `POST /api/records` -> month-end `POST /api/seals` |
| `buyer` | **International Apparel Brands / Buyers** (EU, UK, US, Japanese Buyers) | Scoped Read: Disclosed cell value + single-row salt + Merkle path ONLY for active, non-expired single-field grants. Zero `identity` PII columns | Granted commitments, Period Seals in granted buckets (completeness check), own Verification Receipts, 384-byte RSA Accumulator proofs, signed `ReviewConfirmation`s | `read_records`, `read_grants`, `write_requests`, `verify_records`, `write_reviews`, `read_seals`, `read_witness`, `read_anchor`, `verify_anchor`, `read_model`, `read_ledger`, `read_directory`, `read_activity`, `read_queue`, `read_requests`, `read_sync` | Cursor Delta Sync (`GET /api/enterprise/sync/slice?cursor=N`) into buyer PLM (Centric, SAP, TrusTrace); SHA-256-stamped EU DPP JSON Passport export (`GET /api/enterprise/sync/export`) |
| `auditor` | **Accredited Third-Party Auditors** (Bureau Veritas, SGS, RSC, Intertek) | Audit-Scope Figures: Channel records and salts for independent recomputation (`identity` PII stripped by `redaction.py`); writes signed `Attestation` and `ReviewConfirmation` bundles | Full channel commitments, Period Seals and amendment histories, assigned Commit-Reveal Witness counter-signatures, Receipts, `report_falsification` and `report_disclosure_mismatch` findings, Gate votes | `read_records`, `read_grants`, `verify_records`, `write_attestations`, `write_reviews`, `read_seals`, `read_witness`, `contribute_seed`, `read_anchor`, `verify_anchor`, `read_model`, `read_ledger`, `read_directory`, `read_activity`, `read_queue`, `read_requests`, `read_sync`, `read_audit` | Batch Audit Sync per audit window; constant-time aggregate accumulator verification (~9 ms / 500 docs); signed witness attestations and confirmation bundle export |
| `consortium` | **Industry Association** (BGMEA / BKMEA Consortium Node) | Governance motion prose, SLA and readiness metrics, audit-log health (zero worker PII; production channels exclude raw factory docs) | `membership` registry, `fedmodel` Continuity Gate votes and benchmark custody, `reputation` scores, `anchor` epochs and VDF delay proofs, witness seed rounds | `read_records` (metadata/pilot), `read_grants`, `read_model`, `write_model`, `read_governance`, `write_governance`, `read_sla`, `read_ledger`, `read_directory`, `read_activity`, `read_seals`, `read_witness`, `write_seed_rounds`, `contribute_seed`, `read_anchor`, `write_anchor`, `verify_anchor`, `read_sync`, `read_audit` | Consortium Peer Replication: dedicated Raft orderer and anchor custodian peer; aggregates national EU DPP readiness metrics (`/api/enterprise/readiness`) and Continuity Gate updates |
| `regulator` | **Government Regulators** (DIFE, Dept. of Labour, Bangladesh Customs) | STRICT ZERO factory documents, zero row values, zero worker PII, zero factory-identifying record IDs (`READ_ONLY_ROLES` enforced) | Aggregate block headers, `verify_chain()` integrity status, `membership` directory, `anchor` Accumulator roots and VDF proofs, `fedmodel` Gate outcomes, aggregate readiness totals, non-PII governance/integrity `AuditEvent`s | `read_governance`, `read_sla`, `read_ledger`, `read_model`, `read_directory`, `read_anchor`, `read_sync`, `read_audit` *(omits `read_records`, `read_grants`, `read_seals`, `read_witness`, `read_activity`)* | Read-Only Observer Feed: consumes `GET /api/enterprise/sync/slice` (`epoch` and `governance` items only + `integrity_anchor`) and `EpochDigest` gossip for tamper and anti-backdating verification. Factory-level inspection requires an out-of-band lawful-basis grant |

### 5.3 Selective Disclosure and Completeness Verification Flow

```mermaid
sequenceDiagram
    autonumber
    participant ERP as United Group ERP / Clerk (Bangla/EN)
    participant V as Factory Private Vault (LAN)
    participant L as Permissioned Ledger (doccustody + anchor)
    participant B as International Buyer / EU DPP Portal

    ERP->>V: Upload monthly payroll/safety/ZDHC/ESG CSV
    V->>V: Generate 128-bit salt per row; build domain-separated Merkle tree
    V->>V: AES-Fernet encrypt rows & salts locally; run 1 ms CPU AI triage
    V->>L: commit_record(merkle_root, metadata, witness_attestations) [Zero PII]
    L-->>V: Block #N committed + tx_id (Endorsed by Factory + Auditor)

    Note over V,L: Month-End Completeness Closure
    V->>L: seal_period(owner, site, type, period, all_record_ids)
    L->>L: RangeRead scan verifies 100% match; locks record_count & records_root
    L-->>V: Period Seal v1 committed (folded into 384 B RSA Accumulator + VDF Proof)

    Note over B,V: Scoped Buyer Verification and Sync
    B->>V: POST /buyer-requests (1 field: ot_hours, purpose: EU_CSDDD, expiry)
    V->>L: grant_access(record_id, buyer_msp, field="ot_hours", expires_at)
    B->>V: GET /api/enterprise/sync/slice + Request Merkle Proof for row i
    V->>V: Strip identity columns; release ONLY cell value + salt[i] + log2(R) sibling hashes
    V-->>B: Disclosure payload (remaining rows & all worker names never transmitted)
    B->>L: Recompute root vs. committed merkle_root + check_completeness(seal) + 384 B Accumulator check
    B->>L: record_verification(grant_id, field="ot_hours", result="match")
    B->>V: GET /api/enterprise/sync/export -> SHA-256-Stamped EU DPP Compliance Passport (.json)
```

### 5.4 Canonical Enterprise API Surface (`/api/enterprise/*`)

Every ERP connector, buyer PLM integration, EU DPP gateway, and the React `EnterpriseSync.tsx` screen consumes six canonical endpoints:

1. **`GET /api/enterprise/architecture`** (`read_sync`): Live counts of Centralized Vault tables vs. Decentralized Chaincode anchors, live `security_posture` (`mfa_mode`, `totp_enforced`, `field_encryption_enabled`, `ledger_persistence_mode`, `capability_rbac_roles`, `audit_chain_ok`), and the 5-role `stakeholder_matrix`.
2. **`GET /api/enterprise/sync/slice?cursor=0&limit=25`** (`read_sync`): Cursor-paginated, role/MSP-scoped delta feed anchored by `integrity_anchor` (`channel`, `head_block`, `head_hash`, `accumulator_epoch`), preventing cross-tenant or regulator PII leakage.
3. **`GET /api/enterprise/sync/export`** (`read_sync`): Downloadable, SHA-256-digest-stamped JSON **Compliance and Stakeholder Sync Passport** scoped to the caller's authorized slice for EU DPP, PLM, or audit dossiers.
4. **`GET /api/enterprise/templates` and `/templates/{record_type}`** (`read_records` or `read_sync`): Ready-to-download CSV templates, column descriptions, and ERP export mapping notes for all 6 enterprise record types, supporting 30-minute clerk onboarding.
5. **`GET /api/enterprise/readiness`** (`read_sync`): Period sealing rate, witness attestation coverage, 6-schema readiness, detector status, and EU DPP / LEED checklist (strictly aggregate totals for `regulator`).
6. **`GET /api/enterprise/audit-log?limit=50`** (`read_audit`): Role-scoped view of the hash-chained `AuditEvent` security log (`prev_hash` -> `entry_hash`) with live `verify_audit_chain()` status.

---

## 6. Enterprise Security Controls, Trade-Offs, and Threat Boundaries

### 6.1 Production Security and Usability Controls

| Security / UX Domain | Evaluation / Pilot Mode | Production Enterprise Deployment |
|---|---|---|
| **Authentication and MFA** | Passwordless 1-click role sign-in (`BREADCRUMBS_ENFORCE_TOTP=false`) for zero-friction evaluation | Configurable RFC-6238 HMAC-SHA1 TOTP MFA (`BREADCRUMBS_ENFORCE_TOTP=true`, `BREADCRUMBS_TOTP_SECRET`) + United Group AD / Entra ID OIDC federation |
| **Interface Accessibility** | Bilingual **Bangla and English (`বাংলা | EN`)** switch, 1-click CSV templates, guided 3-step upload and month-end seal | Same zero-bloat bilingual workflow + laminated Bengali/English SOP cards (30-min clerk training; 45-min manager/QA training) |
| **Vault Data at Rest** | Local SQLite (inspectable in pilot) | AES-Fernet / AES-GCM field-envelope encryption (`BREADCRUMBS_FIELD_ENCRYPTION_KEY`) enabling Bangladesh PDPA 2026 & GDPR crypto-shredding |
| **Transport and HTTP Headers** | Local HTTP / Uvicorn | Nginx TLS 1.3 (`ops/nginx.enterprise.conf`), HSTS, rate limiting, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` |
| **Operational Auditability** | Ledger transaction log + `AuditEvent` chain | Hash-chained `AuditEvent` log (`backend/app/audit.py`) verified via `verify_audit_chain()` |
| **Ledger Durability** | Persistent SQLite `blocks`, `validation`, and `committed_tx_ids` (`model/ledger/`) | Multi-org Hyperledger Fabric 2.5+ Raft (`model/fabric/`) with HSM/PKCS#11 CAs, live CRL/OCSP, orderer block signing, and client proposal signing |
| **VDF and Witness Hardening** | Channel-enforced VDF `minimum_iterations` floor; immutable `witnessed_under_round` on commit | Multi-hour production VDF iteration floor + automated cross-org `EpochDigest` gossip |

### 6.2 Operational Benefits, Threat Controls, and Residual Constraints

Consistent with `AUDIT.md` and `README.md`, the table below maps mitigated attack classes alongside structural constraints and operational mitigations:

| Attack / Risk Scenario | Status | Architectural Mechanism and Residual Boundary |
|---|---|---|
| Forged endorsement or unilateral Continuity Gate promotion | **Defeated** | MSP-bound X.509 certificate resolution (`public_key_for`) + 3-of-5 endorsement policy (Audit F-1, F-2) |
| Transaction replay, cross-channel bleed, or seal phantom read | **Defeated** | Persisted `DUPLICATE_TXID` set (F-3), channel-isolated orderer queues (F-4), `RangeRead` prefix digest validation (§3.3) |
| Silent withholding of 1 of N monthly registers during buyer audit | **Defeated** | Monthly Period Seal fixes `record_count` and `records_root`; withholding produces an arithmetic contradiction |
| Unauthorized regulator or rival buyer reading factory PII | **Defeated** | Channel isolation + positive `CAPABILITIES` omission + `scoping.py` + server-side `redaction.py` (F-5) |
| Silent history rewrite by compromised single-node operator | **Detected (Fork Proven)** | Cross-org signed ~100-byte `EpochDigest` gossip (`model/ledger/digest.py`) proves equivocation; resolved by quorum or external anchor |
| Rapid backdating of months of compliance history | **Bounded (Time Cost)** | Wesolowski VDF enforces sequential squarings; calendar anchoring relies on cross-org signed `EpochDigest` exchange |
| Repeated sub-`tau` AI model poisoning across rounds | **Bounded** | Cumulative drift check against per-task high-water mark (`<= sigma`) caps total lifetime degradation (`fedmodel.py`) |
| Trapdoor holder forging an RSA Accumulator membership witness | **Contained (3-Check Rule)** | Succeeds against accumulator math alone; fails end-to-end verification because acceptance requires ledger record + anchored index agreement |
| Colluding assigned witness signing an unchecked/false record | **Attributed and Penalized (Not Prevented)** | Converts unilateral fraud into 2-org collusion; commit-reveal stops witness shopping; auditor finding slashes witness reputation by `-800 bp` (4.4x valid credit) |
| First-mile omission (shadow register never entered into any system) | **Narrowed (Not Solved by Crypto Alone)** | Mitigated by assigned witness counter-signatures, cross-checks against `production_output` and `esg_utility_log` (power/steam/ETP), and peer amendment-rate monitoring |

---

## 7. Four-Month (16-Week) Pilot-to-Production Migration Path and UN SDG Alignment

Breadcrumbs uses a **two-stage ledger migration path** so United Group completes live multi-factory rollout inside **4 months (16 weeks)** without infrastructure lock-in or production downtime, configured with United Group executive and plant leadership:

1. **Phase 1: Flagship Single-Plant Shadow Pilot (Weeks 1-4 / Month 1, estimated `$8,000` / BDT 9.6 Lakh)**
   - Deploys one Factory Edge Vault VM (e.g., Gunze United Ltd. DEPZ Savar or a flagship LEED Platinum RMG unit) running the hardened Fabric-modelled Python ledger (`model/ledger/`) with persistent SQLite block/state storage, AES-Fernet envelope encryption, hash-chained `AuditEvent` logging, bilingual **Bangla/English (`বাংলা | EN`)** UI, and passwordless evaluation sign-in.
   - Factory clerks onboard in 30 minutes using 1-click CSV templates while parallel-logging payroll, safety, ZDHC chemical, production output, and LEED utility records with zero disruption to sewing or spinning lines.
2. **Phase 2: 4-Plant United Group Rollout and Period Sealing (Weeks 5-10 / Months 2-3)**
   - Expands Factory Edge Vault nodes across all 4 baseline facilities (Gunze United DEPZ, LEED Platinum RMG Unit, Comilla Spinning Mills Ltd., United Rotospin Ltd.) with PostgreSQL + KMS envelope encryption and the internal vertical channel (`ug-internal-tier2-rmg`).
   - Enforces Monthly Period Seals, 3-step late-record amendments, assigned witness counter-signatures, and nightly `EpochDigest` exchanges.
3. **Phase 3: Live Buyer, Auditor, and BGMEA DPP Sync + Fabric Production Promotion (Weeks 11-16 / Month 4, Operating through Month 12)**
   - Activates external TLS 1.3 Buyer/Auditor/BGMEA Sync Gateways (`/api/enterprise/sync/slice` and `/sync/export` EU DPP JSON Passports) with zero software installation required by buyers, auditors, or DIFE/DoL regulators.
   - Enables drop-in promotion to multi-org **Hyperledger Fabric 2.5+ Raft** (`model/fabric/`). Because `model/fabric/chaincode/doccustody.js` and `fedmodel.js` already implement **byte-identical canonical sorted-key JSON and domain-separated SHA-256 hashing** verified against Python (`model/fabric/README.md`), promoting to full multi-org Fabric requires porting `anchor`, `reputation`, and `membership` to Fabric chaincode, provisioning HSM-backed Fabric CAs, enabling native orderer block-header and client proposal signatures (Audit §3.2 and §3.4), and swapping the `backend/app/ledger_service.py` adapter to the Fabric Gateway SDK. The `/api/enterprise/*` API contract, Vault encryption layer, bilingual React frontend, and buyer EU DPP integrations remain unchanged.

### Architectural Alignment with UN Sustainable Development Goals (SDGs)
- **SDG 8 (Decent Work and Economic Growth):** Salted Merkle wage proofs and Period Seals verify legal overtime and minimum-wage compliance without exposing worker PII.
- **SDG 9 (Industry, Innovation, and Infrastructure):** Enterprise-grade compliance software deployed across United Group factories at an estimated `$4,000/yr` steady-state OpEx per plant (`$16,000/yr` across 4 units) with zero GPU overhead.
- **SDG 12 (Responsible Consumption and Production):** ZDHC chemical logs and Tier-2 spinning-to-garment Merkle provenance (`ug-internal-tier2-rmg`) establish verifiable supply-chain accountability for EU DPP and US UFLPA.
- **SDG 13 (Climate Action):** `esg_utility_log` commitments convert static LEED Platinum plaques, 424 kWp rooftop solar output, UPGD WHRB steam integration, and Central ETP metrics into continuous, auditable climate evidence.
