# Executive Pitch and Stakeholder FAQ Guide

**Platform:** Breadcrumbs | Enterprise Compliance & Record Verification Platform  
**Prepared For:** United Group Executive Leadership, Board Directors, Factory General Managers, International Buyers, BGMEA, and Regulators  
**Baseline Scope:** 4 United Group Facilities (Gunze United Ltd. at DEPZ Savar, 1 LEED Platinum RMG Unit, Comilla Spinning Mills Ltd., and United Rotospin Ltd.) | 4-Month (16-Week) Phased Rollout | Exchange Basis: 1 USD = 120 BDT

---

## Plain-English Glossary of Core Terms

| Term | Everyday Meaning |
|---|---|
| **Cryptographic Hash (SHA-256)** | A short mathematical fingerprint created from a file. Changing one number in a spreadsheet changes the fingerprint completely, and the original file cannot be rebuilt from the fingerprint. |
| **Row Salt (128-bit)** | A random secret code mixed into each spreadsheet row before hashing so outsiders cannot guess wage figures by testing common salary amounts. |
| **Factory Private Vault** | An encrypted local database inside the factory server room (or private Bangladesh VPC) holding raw spreadsheets, worker personal data, and salts. |
| **Permissioned Ledger** | A shared, access-controlled verification log held by authorized organizations (factories, buyers, auditors, industry association, and read-only regulators) containing only fingerprints, seals, and permissions. |
| **Monthly Period Seal** | A month-end digital lock fixing the exact count of registers filed for a factory and month. If 5 registers were sealed and only 4 are shown, the count mismatch flags the missing file immediately. |
| **Assigned Witness** | An external peer selected through shared commit-reveal randomness to counter-sign high-stakes registers, preventing a factory from hand-picking a preferred signer. |
| **RSA-3072 Batch Accumulator** | A compact 384-byte mathematical summary of hundreds of sealed records, allowing buyers to verify an entire batch in ~9 milliseconds. |
| **Anomaly Triage Model (18 KB CPU)** | A compact statistical filter running on standard server CPUs in ~1 millisecond per file to flag unusual numbers for human review. It prioritizes checks and never serves as legal proof. |

---

## 1. Strategic Context: Turning Green Infrastructure into Verifiable Export Proof

Bangladesh exported approximately $38.7 billion in ready-made garments during FY 2025-26, accounting for over 80% of national exports (EPB & BGMEA FY 2025-26). The country leads globally with more than 300 USGBC LEED-certified green factories, including over 130 LEED Platinum facilities (USGBC & BGMEA). Yet certified facilities often struggle to convert environmental investments into faster audit clearance or stronger buyer preference because static plaques do not prove that last month's overtime sheets, safety inspections, chemical inventories, effluent logs, and solar records are complete and unaltered.

Breadcrumbs addresses two structural gaps in spreadsheets and standard compliance portals:

1. **The Withheld-Register Blind Spot:** If a factory creates 5 monthly wage or utility registers and shares 4 clean files while holding back the 5th, standard hash tools pass all 4 files because each file is genuine. Breadcrumbs records a **Monthly Period Seal** (`record_count` + `records_root`) on the permissioned ledger. Withholding 1 register triggers a direct arithmetic mismatch (`4 != 5`, or `23 != 24` in an example monthly test batch).
2. **Data Sovereignty Without Raw-File Leakage:** Raw rows, worker national IDs, wage structures, and unit pricing remain inside United Group's local AES-Fernet encrypted Factory Private Vault in Bangladesh, aligning with Bangladesh Personal Data Protection Ordinance 2026 in-country residency and erasure rules. Under an active single-column permission, an external buyer verifies one authorized field (such as `net_pay_bdt` or `cas_number`) and receives only that authorized value and its cryptographic proof, without seeing worker identity columns or unrelated rows.

### Alignment with United Group Clean Industrial Operations
United Group's vertically integrated manufacturing base provides immediate fit across Tier-1 and Tier-2 traceability:
- **Gunze United Ltd. (DEPZ Savar):** 424 kWp (722-panel) rooftop solar PV array, UPGD 200 MW waste-heat recovery boiler (WHRB) zero-boiler steam supply, and DEPZ Central ETP.
- **LEED Platinum RMG Operations:** Tier-1 cutting, sewing, washing, and finishing subject to EU ESPR Reg. 2024/1781 Digital Product Passport (2027-2028), EU CSDDD Dir. 2024/1760, and RSC safety reviews.
- **Comilla Spinning Mills Ltd. & United Rotospin Ltd.:** Tier-2 ring and rotor spinning units supporting cotton-to-yarn lot lineage required under US UFLPA 30-day customs admissibility checks.

Every operational choice, including pilot facility selection, month-end cut-off dates, witness rules, and buyer onboarding order, is configured by United Group executive and plant management with zero disruption to production lines.

---

## 2. Executive Board Summary (60-Second Overview)

### Spoken English Brief (~150 Words)

> "Bangladesh leads the world with over 300 LEED green factories, and United Group has invested heavily in LEED Platinum garment operations, spinning mills, and Gunze United's 424 kWp solar and waste-heat steam infrastructure at DEPZ. Yet international buyers still subject export units to overlapping annual audits, costing significant fees and staff hours per factory because exported spreadsheets cannot prove that every monthly register was disclosed.
>
> Ahead of EU Digital Product Passports under Regulation 2024/1781 in 2027-2028, EU CSDDD, and US UFLPA scrutiny, Breadcrumbs keeps raw payroll, worker identity, and pricing data inside our local encrypted Bangladesh servers under 2026 data-protection law. Only mathematical fingerprints and monthly completeness seals go to the shared ledger, verifiable by buyers in under 10 milliseconds.
>
> Initial exposure is capped at an estimated $8,000 (BDT 9.6 Lakh) for a 4-week single-factory shadow pilot with zero line stoppage. Full Year 1 rollout across 4 plants is estimated at $38,000 (BDT 45.6 Lakh), with ~$16,000/year ongoing hosting and support."

### Optional Bangla-English Board Opener (20 Seconds)

> "আমাদের LEED Platinum factory এবং Gunze United-এর 424 kWp solar ও steam প্ল্যান্ট থাকা সত্ত্বেও প্রতি বছর বারবার manual audit আর Excel যাচাইয়ে বিপুল কর্মঘণ্টা ও খরচ ব্যয় হয়। Breadcrumbs কোনো প্রোডাকশন লাইন না থামিয়েই মূল ডেটা আমাদের নিজস্ব সার্ভারে রাখে এবং মাসিক ডিজিটাল সিলের মাধ্যমে প্রমাণ করে যে কোনো রেজিস্টার গোপন বা পরিবর্তন করা হয়নি। আনুমানিক $8,000 (৯.৬ লাখ টাকা) বাজেটে ৪ সপ্তাহের এক-কারখানা শ্যাডো পাইলট দিয়ে শুরু করে ফলাফল দেখে পরবর্তী ধাপ অনুমোদন করা যায়।"

### Three Practical Decision Guardrails
- **Stage-Gated Pilot Cap:** Authorize an estimated $8,000 (BDT 9.6 Lakh) for a 4-week single-unit shadow pilot first; release the remaining $30,000 4-plant rollout budget only after Week 4 confirms measurable manual audit-prep time reductions (40%-50% target) and <=15 minutes/week clerical upload effort.
- **Transparent Cloud and Server Budget:** Zero GPU hardware costs (the 18 KB anomaly triage model runs on standard CPUs in ~1 ms) and zero public-blockchain token or gas fees.
- **No Proprietary Vendor Lock-In:** Runs on standard 4-vCPU / 8-GB RAM servers with portable JSON Compliance Passport exports and parity Hyperledger Fabric 2.5+ chaincodes.

---

## 3. International Buyer and Brand RFQ Positioning (EU, Japan, and US)

### A. Copy-Paste RFQ Compliance Insert (For Buyer Sourcing and Sustainability Desks)

> **Cryptographic Compliance and EU DPP Readiness (United Group Manufacturing Division):**  
> Beyond annual third-party social and environmental audits, United Group operates an on-premises selective-disclosure and monthly period-sealing system across our spinning, sewing thread, and LEED Platinum garment facilities. At each month-end close, our payroll, RSC safety, ZDHC MRSL chemical, production lot, and clean-energy utility registers are sealed with salted SHA-256 Merkle roots and RSA-3072 batch proofs. Without installing client software or viewing worker personal identifiers, your compliance team can verify in under 10 milliseconds that (1) every authorized figure matches our original floor record, (2) no sealed monthly register was withheld from your review scope, and (3) SHA-256-stamped JSON Compliance Passports export directly into your EU ESPR Digital Product Passport, CSDDD, LkSG, or US UFLPA 30-day workflows.

### B. Tailored Buyer Positioning by Export Market

| Buyer Segment | Regulatory Pressure (2026 to 2029) | Positioning Statement for Merchandising & Compliance Teams |
| :--- | :--- | :--- |
| **European Anchor Brands**<br>(EU ESPR Reg. 2024/1781 DPP 2027-2028, EU CSDDD Dir. 2024/1760, German LkSG) | Mandatory textile Digital Product Passports and supply-chain due diligence; ITC and SLCP multi-audit benchmarks show repeated audit duplication driven by distrust of editable spreadsheets. | *"Instead of relying solely on once-a-year PDFs, United Group provides a 1-click SHA-256-stamped JSON Compliance Passport backed by Monthly Period Seals that verify no monthly overtime or ZDHC chemical register was withheld."* |
| **Japanese Partners & Trading Houses**<br>(Gunze Ltd. Japan JV, METI HRDD Guidelines) | Parent-company Scope 3 utility verification and quarterly EPZ labor compliance governance across overseas joint ventures. | *"At Gunze United in DEPZ Savar, monthly 424 kWp rooftop solar generation, UPGD waste-heat steam data, and EPZ payroll registers can be verified remotely in ~9 milliseconds per batch without waiting for manual binders."* |
| **US Apparel Importers**<br>(US UFLPA 19 U.S.C. § 1307) | Importers face strict 30-day customs admissibility windows to document cotton-to-yarn-to-garment lineage when shipments are detained. | *"Our internal vertical channel links yarn lot commitments from Comilla Spinning and United Rotospin into finished garment records, turning a multi-week UFLPA evidence scramble into a fast, structured export package without exposing internal transfer prices."* |

---

## 4. BGMEA Industry Consortium and Government Regulator Positioning

### A. Industry Association Alignment (BGMEA and BKMEA)
- **Context:** Physical material-tracking platforms (such as BGMEA's AWARE and DigiProd Pass initiatives or TextileGenesis) trace fiber flow across supply tiers while respecting factory ownership.
- **Positioning:** *"Material-tracking platforms trace physical fiber movement from mill to buyer. Breadcrumbs complements them as each factory's sovereign internal evidentiary vault, proving that the wage, RSC safety, ZDHC chemical, and LEED utility registers backing each passport claim are unaltered and complete while keeping raw factory records inside Bangladesh."*

### B. Regulatory Alignment (DIFE, Department of Labour, BEPZA)
- **Context:** Bangladesh Personal Data Protection Ordinance 2026 mandates in-country data residency and erasability for personal worker records, alongside strengthened labor safety oversight.
- **Positioning:** *"Raw worker national IDs, names, and wage rows remain encrypted inside Bangladesh and are never written to an external blockchain. Through the read-only Regulator Observer slice, DIFE and BEPZA can inspect chain integrity (`verify_chain()`), VDF sequential time-delay proofs, and aggregate seal discipline with zero exposure of commercial pricing or worker PII. Whenever a statutory inspection requires specific registers, time-bounded access is issued explicitly with a permanent audit record."*

---

## 5. Operational Benefits, System Constraints, and Mitigations

| Evaluation Dimension | Measured Business & Technical Benefit | Documented Structural Constraint | Built-In Operational & Engineering Mitigation |
| :--- | :--- | :--- | :--- |
| **1. Record Integrity & Completeness** | Salted SHA-256 Merkle roots flag post-filing edits; Monthly Period Seals (`record_count` + `records_root`) catch withheld monthly registers by count and root mismatch (`4 != 5`). | **First-mile omission ("garbage-in"):** Cryptography alone does not detect an off-ledger floor event that was never entered into the CSV before upload. | Unpredictable Commit-Reveal Assigned Witness counter-signatures (`-800` reputation penalty if falsified), ~1 ms CPU anomaly triage, and cross-checks comparing `production_output` against `payroll_register` and `esg_utility_log` power/steam logs. |
| **2. Data Privacy & Residency Law** | Raw row data and worker PII stay inside the local encrypted Factory Private Vault in Bangladesh; rotating or deleting the AES-Fernet key or row salt crypto-shreds PII cleanly under PDPA 2026. | **Local vault availability responsibility:** Because raw rows are not replicated onto external peers, local disk loss without backups would interrupt row-level buyer proofs. | Hardware RAID-1 NVMe SSDs on each Factory Edge Vault plus automated nightly AES-256-CBC encrypted offsite S3 backups (`ops/backup_vault.sh`, 30-day daily + 12-month seal retention) with restore verification. |
| **3. Second-Party Witnessing** | Commit-Reveal shared randomness prevents factories from selecting preferred external witnesses. | **Two-party collusion:** If a factory and its assigned external witness actively collude before commitment, the ledger records rather than blocks the submission. | Converts unilateral edits into permanent, attributable two-organization signatures on-chain; later audit discovery triggers asymmetric slashing (`-1200` factory, `-800` witness vs. `+180` valid attestation) under joint endorsement. |
| **4. CPU AI Anomaly Triage** | Embedded 3,796-parameter (18 KB) CPU model screens a register in ~1 ms with $0 GPU cost (89.04% ROC-AUC; 74.51% single-document anomaly catch rate at 5% false-positive budget). | **False alarms & cross-document blindness:** Flags ~5% to 10% of clean registers for review and performs near chance (2.86%) on contradictions split across two individually valid files. | Strictly separated from compliance proof: the interface displays measured error rates and `blind_to: cross_inconsistency` so scores only prioritize human pre-seal review, while Period Seals govern cross-record completeness. |
| **5. Pilot Runtime vs. Multi-Host Fabric** | Launches in Week 1 on a 4-vCPU / 8-GB RAM container with persistent SQLite blocks, `verify_chain()`, and `DUPLICATE_TXID` replay protection. | **Single-engine Phase 1 pilot:** Month 1 operates a Fabric-modelled Python execute-order-validate engine prior to distributed multi-org peer hosting. | Byte-identical canonical sorted-key SHA-256 hashing and matching `model/fabric/` chaincode enable Phase 3 promotion to multi-org Hyperledger Fabric 2.5+ Raft without changing REST APIs or factory workflows. |
| **6. Buyer Portal Fragmentation** | Zero client software install for buyers, auditors, BGMEA, and regulators; browser verification takes ~9 ms using 384 bytes of verifier state. | **Buyer IT integration lead time:** Global retail brands use varied PLM platforms (AWARE, Sedex, TrusTrace) and may take 2 to 4 months to automate direct REST pulls. | Exports 1-click SHA-256-stamped JSON Compliance Passports for immediate manual upload today, while internal audit-prep savings operate independently of buyer IT schedules. |

---

## 6. Estimated Implementation Budget and Illustrative Operational Sensitivity

### 6.1 Transparent Cloud & Server Cost Estimates (1 USD = 120 BDT)

| Scope | Estimated Budget (USD) | Estimated Budget (BDT) | Included Components |
| :--- | ---: | ---: | :--- |
| **Phase 1: 4-Week Single-Factory Shadow Pilot (1 Unit)** | ~$8,000 | ~9.6 Lakh | 1 Factory Edge Vault VM/appliance, AES-Fernet encryption setup, CSV template mapping, Cloud Pilot Gateway, bilingual clerk training. |
| **Year 1 Full Rollout & Operations (4 Units, Months 1 to 12)** | ~$38,000 | ~45.6 Lakh | Includes the $8,000 pilot plus 3 additional plant Edge Vaults, 2-zone Cloud HA cluster, ERP/CSV onboarding, and Year 1 hosting & support. |
| **Ongoing Annual Hosting & Support (Years 2+, 4 Units)** | ~$16,000/yr | ~19.2 Lakh/yr | ~$333/month (BDT 40,000/month) per factory for Cloud HA cluster, encrypted offsite S3 backups, certificate rotation, and 99.9% SLA support. |
| **3-Year Estimated Total Cost of Ownership (4 Units)** | ~$70,000 | ~84.0 Lakh | Year 1 rollout ($38,000) + Year 2 ($16,000) + Year 3 ($16,000). Adding a 5th+ unit adds ~$4,200-$5,100 one-time and ~$1,800/yr recurring. |

### 6.2 Illustrative Operational Savings & Sensitivity Scenarios (Not Guaranteed Projections)

Actual financial outcomes depend on each facility's audit volume, shipment value, and buyer adoption speed. The table below illustrates directional sensitivity levers based on ITC and SLCP multi-audit industry benchmarks:

| Operational Lever | Illustrative Sensitivity Basis | Operational Mechanism |
| :--- | :--- | :--- |
| **Manual Audit-Preparation Staff Hours** | Illustrative **40% to 50% reduction** in recurring binder compilation and spreadsheet reconciliation hours across 4 units. | Monthly CSV sealing and 1-click JSON Compliance Passport exports replace repeated ad-hoc document assembly for overlapping buyer audits. |
| **Document-Related Shipment Holds & Re-Checks** | Fewer customs/buyer document queries and faster response times (hours instead of multi-week paper retrieval). | Pre-sealed Tier-2 to Tier-1 lot links (`ug-internal-tier2-rmg`) and verified single-column proofs accelerate EU DPP and US UFLPA admissibility packages. |
| **Export Order Retention Sensitivity (Illustrative)** | On a hypothetical $50M annual export volume at an illustrative 8% to 10% net margin, retaining even **0.5% to 1.0%** of export orders equals **$20,000 to $50,000/year** in preserved contribution margin. | Demonstrates that avoiding a single compliance-driven order loss or customs detention outweighs the ~$16,000/year steady-state operating cost across 4 plants. |

---

## 7. UN Sustainable Development Goals (SDG) Alignment

| UN SDG & Priority Targets | United Group Asset Scope | Breadcrumbs Verification Mechanism | Auditable Operational Indicator |
| :--- | :--- | :--- | :--- |
| **SDG 8: Decent Work and Economic Growth**<br>*(Targets 8.5, 8.7, 8.8)* | LEED Platinum RMG Units, Gunze United (DEPZ), Comilla Spinning, United Rotospin | Always-witnessed `payroll_register` (`net_pay_bdt`) and `safety_inspection` (RSC/DIFE checkpoints) with server-side `identity` PII redaction. | Monthly wage, overtime, and safety registers sealed on schedule with zero worker NIDs or names exposed externally. |
| **SDG 9: Industry, Innovation and Infrastructure**<br>*(Targets 9.2, 9.4, 9.5)* | 4 United Group manufacturing plants | 18 KB CPU-native anomaly triage model (~1 ms inference, 0 GPUs) + RSA-3072 Accumulator (12.6x on-chain storage reduction to 537 B/doc; <65W edge node). | Enterprise compliance infrastructure running on standard low-power CPUs with $0 GPU overhead and $0 public-chain gas fees. |
| **SDG 12: Responsible Consumption and Production**<br>*(Targets 12.4, 12.6)* | Gunze United thread dyeing/finishing, RMG chemical stores, Tier-2 yarn mills | `chemical_inventory` (ZDHC MRSL CAS tracking), `production_output` (`ug-internal-tier2-rmg` lot lineage), and `/api/enterprise/sync/export` EU DPP Passports. | Reduced duplicate paper audit binders and structured lot-level readiness for EU ESPR Digital Product Passports and US UFLPA checks. |
| **SDG 13: Climate Action**<br>*(Targets 13.2, 13.3)* | Gunze United 424 kWp rooftop solar + UPGD 200 MW WHRB zero-boiler steam + DEPZ Central ETP + LEED Platinum BMS | Monthly sealed `esg_utility_log` commitments + Wesolowski VDF time-delay proofs + 5-stakeholder governance. | Converts static green building certificates into 12 verifiable monthly utility and emissions epochs per year (~9.05 ms batch verification per 500 records). |

---

## 8. Top 8 Stakeholder Questions and Direct Executive Answers

### Q1 (CFO / Finance Committee): *"We already run ERP and HR software and pass SMETA and RSC audits. Why fund an estimated $38,000 Year 1 rollout?"*
**Answer:** *"ERP software manages internal operations, not external buyer skepticism. Because exported spreadsheets can be modified after export, export units still absorb multiple overlapping audits per year and heavy staff hours per visit (ITC and SLCP benchmarks). Breadcrumbs sits lightly beside existing ERP systems with no replacement cost. Initial exposure is capped at ~$8,000 (BDT 9.6 Lakh) for a 4-week single-factory pilot. Full 4-plant Year 1 rollout is estimated at $38,000 with ~$16,000/year (~$333/month per unit) ongoing hosting. Cutting manual audit-prep hours by 40%-50% and preventing even minor document-related shipment delays or order attrition provides a clear operational business case."*

### Q2 (Factory GM / Production Director): *"Will this disrupt sewing or spinning lines, or burden floor clerks who work in Bangla and Excel?"*
**Answer:** *"No production machines or floor schedules are modified. Clerks retain their monthly Excel or ERP routines and upload via 1-click CSV templates in under 15 minutes per week. The interface switches instantly between Bangla and English (`বাংলা | EN`), clerk onboarding takes one 30-minute session, and pilot evaluation supports 1-click sign-in while production gateways support RFC-6238 TOTP MFA."*

### Q3 (Group Legal Counsel / HR Head): *"Does a blockchain ledger conflict with Bangladesh Personal Data Protection Ordinance 2026 or expose our wages and FOB costs to rival buyers?"*
**Answer:** *"Two structural controls prevent that conflict. First, raw rows, worker names, NIDs, bank accounts, and unit prices remain inside the local AES-Fernet encrypted Factory Private Vault in Bangladesh and are never written to the ledger; rotating or deleting the key or row salt crypto-shreds personal records while leaving on-chain fingerprints intact. Second, rival buyers operate on isolated bilateral channels (`doc-ug-<unit>-<buyer>`), so Buyer B does not receive block headers or seal counts from Buyer A's channel."*

### Q4 (Board Audit Advisor / External Auditor): *"What stops a factory clerk from entering inaccurate numbers into a CSV before uploading ('garbage in, garbage out')?"*
**Answer:** *"No cryptographic ledger alone prevents unrecorded floor events prior to upload, so Breadcrumbs layers three operational controls on top of hashing. First, high-stakes payroll and safety registers require counter-signatures from an unpredictably assigned external witness selected via commit-reveal randomness, carrying an asymmetric `-800` reputation penalty if falsified. Second, the 18 KB CPU triage model screens arithmetic, overtime, and checksum anomalies in ~1 millisecond before month-end sealing. Third, sealing `production_output`, `payroll_register`, and `esg_utility_log` together surfaces inconsistencies when output rises without matching overtime or utility load."*

### Q5 (Merchandising Head / BGMEA Peer): *"Buyers already request AWARE, TextileGenesis, Sedex, or Higg FEM. Are we forcing buyers onto another portal?"*
**Answer:** *"Buyers install no software. Fiber-tracing platforms like AWARE or TextileGenesis track physical material movement between supply tiers, whereas Breadcrumbs serves as the factory's internal evidentiary vault proving the payroll, safety, chemical, and solar records behind facility claims are unaltered and complete. Buyers verify via browser link or import the SHA-256-stamped JSON Compliance Passport (`/api/enterprise/sync/export`) into their existing PLM or EU DPP portal."*

### Q6 (Head of IT / Infrastructure): *"Does this require expensive GPUs, heavy cloud bandwidth, crypto gas fees, or a rewrite when moving to multi-org Hyperledger Fabric?"*
**Answer:** *"No GPUs and no cryptocurrency tokens are used. The anomaly triage model has 3,796 parameters (18 KB) running on CPU in ~1 millisecond. Each plant requires only a 4-vCPU, 8-GB RAM, 100-GB RAID-1 NVMe edge VM or mini-server (<65W on UPS) using under 50 MB/day of sync bandwidth. Phase 1 runs the persistent SQLite Fabric-modelled engine, and Phase 3 promotes cleanly to `model/fabric/` Hyperledger Fabric 2.5+ Raft using byte-identical canonical SHA-256 hashing with zero API changes."*

### Q7 (Commercial Director): *"What happens if a late lab report or overtime adjustment arrives after the month-end Period Seal closes?"*
**Answer:** *"Legitimate late adjustments happen in every factory. Rather than silently overwriting an old spreadsheet, the factory uses a transparent 3-step amendment flow: `reopen_seal` with a logged business reason, `commit_record` for the late file, and `amend_seal` to close version + 1. Prior roots and amendment counts stay permanently auditable, documenting legitimate corrections transparently."*

### Q8 (DIFE / BEPZA Regulatory Liaison): *"If the Regulator Observer view blocks factory documents and worker PII, what practical oversight does an inspector gain?"*
**Answer:** *"Regulators receive continuous integrity oversight without taking on unnecessary personal-data liability. The Observer slice (`epoch` and `governance` records only) lets inspectors verify chain integrity (`verify_chain()`), VDF sequential time-delay proofs preventing backdated records, and consortium governance status. When a statutory inspection requires specific site registers, the factory issues a time-bounded, audited grant through lawful channels."*

---

## 9. Immediate 4-Week Pilot Authorization Checklist

1. **Select Pilot Facility #1 (Week 1):** Choose either **Gunze United Ltd. (DEPZ Savar)** (highlighting 424 kWp rooftop solar, UPGD waste-heat steam, and Japanese JV governance) or **1 LEED Platinum RMG Unit**.
2. **Authorize Stage-Gated Pilot Cap (~$8,000 / BDT 9.6 Lakh):** Provision 1 on-premises Edge Vault VM (`4 vCPU / 8 GB RAM`, AES-Fernet enabled) and Cloud Pilot Gateway with zero production line downtime.
3. **Run Parallel Shadow Cycle (Weeks 2 to 3):** Complete one 30-minute `বাংলা | EN` clerk session for 4 to 6 compliance, HR, and utility staff; ingest monthly CSV templates alongside existing routines.
4. **Week 4 Go/No-Go Executive Review:** Verify live Monthly Period Seal, withheld-register completeness detection, ~1 ms CPU triage screening, and mock-audit preparation time savings (40%-50% target) before releasing the remaining $30,000 Phase 2/3 4-plant rollout allocation.
