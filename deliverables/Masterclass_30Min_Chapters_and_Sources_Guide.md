# Breadcrumbs 30-Minute Masterclass Guide: Chapters, Glossary, Data Sources, and Engineering Roadmap

## 1. Masterclass Video Structure (`30:19` Total Runtime, 10 Parts at 1080p 60 FPS)

Master file: `deliverables/videos/Video3_Breadcrumbs_Full_30Min_Masterclass_BN.mp4`  
Synced Bengali subtitles: `deliverables/videos/Video3_Breadcrumbs_Full_30Min_Masterclass_BN.srt`  
Individual chapter files: `deliverables/videos/masterclass_parts/Part_01.mp4` through `Part_10.mp4`

| Timestamp | Part | Bengali Chapter Title | Core Operational Topics Covered |
|---|---|---|---|
| `00:00` | Part 01 | সমস্যা পরিচিতি, পোশাক খাতের বাস্তবতা ও মূল শব্দার্থ | Export scale, audit repetition, omitted-register problem, plain-Bangla core glossary |
| `02:54` | Part 02 | সফটওয়্যার ব্যবহার নির্দেশিকা (ক): ফ্যাক্টরি প্যানেল | Launching app, `বাংলা \| EN` switch, 1-click evaluation login, 7 CSV templates, upload, triage, permissions, Period Seal, 3-step late amendment |
| `05:50` | Part 03 | সফটওয়্যার ব্যবহার নির্দেশিকা (খ): বায়ার, অডিটর, কনসোর্টিয়াম ও রেগুলেটর | Single-column buyer checks, completeness gap check, batch attestations vs. review confirmations, consortium voting, regulator zero-PII view, Sync Passports |
| `08:48` | Part 04 | ভেতরের ইঞ্জিন: হ্যাশিং, এআই ট্রায়াজ ও ব্যাচ অ্যাকিউমুলেটর | Per-row 128-bit salts, SHA-256 Merkle proofs, 18 KB CPU anomaly triage model, 3-of-5 Continuity Gate, RSA-3072 batch accumulator, time-delay proofs |
| `11:56` | Part 05 | ডেটাবেজ শেয়ারিং ও আংশিক সিঙ্ক: বড় ডেটাবেজ না পাঠিয়ে যাচাই | Why gigabyte factory databases remain local, bilateral channels, cursor-paginated `/api/enterprise/sync/slice`, kilobyte proof bundles (`< 1 KB` row proof, `< 50 KB` monthly passport) |
| `14:57` | Part 06 | প্রোডাকশন ডিপ্লয়মেন্ট গাইড: সার্ভার, ডকার, নিরাপত্তা ও ব্যাকআপ | Edge VM & Cloud HA sizing, Docker Compose volumes, secret generation, enabling AES-Fernet vault encryption & TOTP/SSO auth, encrypted backups, Hyperledger Fabric scaling |
| `17:53` | Part 07 | এক্সিকিউটিভ প্রপোজাল বিশ্লেষণ ও তথ্যের প্রামাণ্য সূত্রসমূহ | Page-by-page breakdown of the 10-page Executive Proposal and official public sources behind every export, LEED, and regulatory figure |
| `21:02` | Part 08 | বাজেট ও আর্থিক হিসাব: প্রতিটি সংখ্যা কীভাবে প্রাক্কলন করা হয়েছে | Step-by-step cost estimation (`~$8k` 4-week pilot, `~$38k` Year 1 across 4 units, `~$16k/yr` hosting & support) and illustrative operational savings math |
| `24:06` | Part 09 | বাস্তবায়ন কৌশল: ৪ মাসের রোডম্যাপ, BGMEA ও আন্তর্জাতিক বায়ার সমন্বয় | 16-week phased rollout, positioning alongside BGMEA's AWARE DPP initiative as the factory-controlled evidentiary layer, buyer/auditor onboarding, UN SDGs 8, 9, 12, 13 |
| `27:13` | Part 10 | বাস্তব সীমাবদ্ধতা, সম্ভাব্য সমালোচনা, ভবিষ্যৎ সমাধান ও উপসংহার | Six real-world deployment criticisms (pre-upload manipulation, pilot topology, key custody, synthetic AI shift, portal fatigue, floor friction) paired with concrete engineering solutions |

---

## 2. Plain-Language Glossary for Non-Technical Reviewers

| Term | Plain-English Definition | সহজ বাংলা অর্থ |
|---|---|---|
| **Cryptographic Hash (SHA-256)** | A fixed 64-character digital fingerprint computed from data; changing one character produces a completely different fingerprint. | তথ্যের একটি সংক্ষিপ্ত ডিজিটাল ছাপ; ফাইলের একটি সংখ্যা বদলালেও এই কোডটি পুরোপুরি বদলে যায়। |
| **Row Salt (128-bit)** | A unique random secret code attached to each table row before hashing so outsiders cannot guess hidden numbers such as wages. | প্রতিটি সারির সাথে যুক্ত আলাদা গোপন র‍্যান্ডম কোড, যাতে কেউ অনুমান করে গোপন বেতন বা তথ্য বের করতে না পারে। |
| **Merkle Root** | A single master fingerprint summarizing all salted row fingerprints in a file, allowing one specific cell to be verified without revealing other rows. | সব সারির ডিজিটাল ছাপ মিলিয়ে তৈরি একটি মূল কোড, যার মাধ্যমে পুরো ফাইল না দেখিয়েও একটি নির্দিষ্ট ঘর যাচাই করা যায়। |
| **Private Factory Vault** | The local on-premises database (`SQLite` or `PostgreSQL` with optional `AES-Fernet` encryption) holding actual spreadsheets, worker IDs, and salts inside the factory. | কারখানার নিজস্ব সার্ভারে থাকা গোপন ডেটাবেজ, যেখানে মূল ফাইল ও কর্মীদের তথ্য সংরক্ষিত থাকে এবং প্রয়োজনে মুছে ফেলা যায়। |
| **Monthly Period Seal** | A month-end ledger lock recording the exact count and combined root of all files submitted for a factory site, category, and month to detect omitted registers. | মাস শেষে জমা দেওয়া মোট ফাইল সংখ্যার ডিজিটাল লক, যাতে পরে কোনো ফাইল লুকানো হলে গণনাতেই তা ধরা পড়ে। |
| **Assigned Witness (`Commit-Reveal`)** | A two-step shared random selection protocol that assigns an independent auditor organization to counter-sign records so factories cannot hand-pick reviewers. | যৌথ লটারির মতো নিরপেক্ষ পদ্ধতিতে স্বাধীন অডিটর নির্বাচন, যাতে কোনো প্রতিষ্ঠান নিজের পছন্দমতো সাক্ষী বেছে নিতে না পারে। |
| **Anomaly Triage Model (18 KB CPU)** | A compact statistical neural model (`3,796` parameters) running in ~1 millisecond on a standard CPU to flag unusual patterns for human audit review, never used as standalone proof. | সাধারণ সিপিইউতে প্রায় ১ মিলিসেকেন্ডে চলা ১৮ কিলোবাইটের একটি ছোট গাণিতিক ছাঁকনি, যা অডিট অগ্রাধিকার ঠিক করতে সাহায্য করে। |
| **Continuity Gate (3-of-5)** | An on-chain voting check verifying that a proposed AI update improves new detection without losing accuracy on previously learned compliance checks. | নতুন এআই মডেল অনুমোদনের আগে পুরনো অসঙ্গতি ধরার সক্ষমতা বজায় আছে কি না তা যাচাই করার ৩-অব-৫ ভোটিং ছাঁকনি। |
| **RSA-3072 Batch Accumulator** | A mathematical compressor folding hundreds of document proofs into a single 384-byte state so 500 records verify together in under 10 milliseconds. | শত শত ফাইলের প্রমাণ একটি মাত্র ৩৮৪ বাইটের মানে সংকুচিত করে প্রায় ৯ মিলিসেকেন্ডে একসাথে যাচাই করার গাণিতিক কৌশল। |
| **Time-Delay Proof (VDF)** | A sequential mathematical calculation taking seconds to compute and ~2 milliseconds to verify, deterring rapid backdating of months of historical blocks. | ধারাবাহিক গাণিতিক হিসাব যা তৈরি করতে নির্দিষ্ট সময় লাগে কিন্তু মিলিসেকেন্ডে যাচাই করা যায়, ফলে পুরনো তারিখে একসাথে ভুয়া ইতিহাস বানানো কঠিন হয়। |
| **Stakeholder Sync Slice** | A role-scoped delta API (`/api/enterprise/sync/slice`) and signed JSON bundle (`/api/enterprise/sync/export`) delivering only the kilobyte-sized proofs authorized for one external party. | পুরো ডেটাবেজ না পাঠিয়ে কোনো ক্রেতা বা অডিটরের জন্য অনুমোদিত অংশটুকু কিলোবাইট আকারের প্রমাণে পাঠানোর পদ্ধতি। |

---

## 3. Primary-Source Reference Index Behind Numbers in the Proposal and Videos

| Metric / Regulatory Fact | Value Used | Primary Public / Measured Source |
|---|---|---|
| Bangladesh RMG export volume & share | `~$38.70 Billion` in FY 2025-26 (`80.63%` of `$48.00B` total national exports) | Export Promotion Bureau (EPB) Bangladesh & BGMEA Trade Statistics (2026) |
| Certified green garment factories | `300+` LEED-certified factories (`302` as of Nov 2026, including `134` LEED Platinum; over half of global top 100) | U.S. Green Building Council (USGBC) & BGMEA Green Factory Directory (Nov 2026) |
| Static certification vs. FOB pricing | Green factories often miss automatic FOB price premiums without verifiable ongoing operational records | *Textile Today* Industry Analysis (April 2026) |
| Repeated factory compliance audits | `5 to 12` overlapping audits per plant annually; `$15,000 to $50,000` annual direct fees & staff preparation hours | International Trade Centre (ITC) Audit Benchmark, Social & Labor Convergence Program (SLCP, Nov 2026), & BD DPP Cost Study (`taeen.com.bd`, July 2026) |
| EU Digital Product Passport (DPP) | Central DPP Registry Reg. `(EU) 2026/1778` (July 2026); Textile passports phasing in `2027-2028` | European Union Ecodesign for Sustainable Products Regulation (ESPR) `(EU) 2024/1781` |
| EU Corporate Due Diligence | Mandatory supply-chain human-rights & environmental due diligence for large EU buyers (`>€1.5B` turnover) | EU Directive `(EU) 2024/1760` (CSDDD) as amended by Omnibus I Directive `(EU) 2026/470` |
| US Forced-Labor Traceability | `30-day` documentary admissibility window on detained textile/apparel imports | U.S. Uyghur Forced Labor Prevention Act (`19 U.S.C. § 1307`) & U.S. CBP Enforcement Statistics (2026) |
| Bangladesh Data Residency & Erasure | Mandates local personal-data protection and statutory erasure rights | Bangladesh Personal Data Protection Ordinance No. 23 of 2026 |
| Bangladesh Labour Inspection Updates | Expanded DIFE inspection authority and digital labor records | Bangladesh Labour (Amendment) Act No. 43 of 2026 |
| LDC Graduation Timeline | Graduation transition deferred 3 years to `November 24, 2029` (EU EBA window to late 2032) | United Nations General Assembly Resolution (October 29, 2026) & EU GSP Reg. `(EU) 2026/1395` |
| BGMEA Digital Passport Direction | Industry MoU establishing factory data ownership for textile DPP pilots | BGMEA & AWARE Partnership MoU (May 2026) |
| United Group Industrial Facilities | `Gunze United Ltd.` (DEPZ Savar, 2012 JV with Gunze Japan, `105,000 sq. ft.`, `424 kWp` solar PV commissioned Aug 2026, `UPGD` steam), `Comilla Spinning Mills Ltd.`, `United Rotospin Ltd.` | United Group Official Publications (`united.com.bd`) & Bangladesh Business Press (*The Business Standard*, *New Age*, *bdnews24*, Aug 2026) |
| Batch Proof & CPU Triage Timings | `9.05 ms` 500-document batch verification (`384 B` state); `~1 ms` CPU anomaly screening (`18 KB` / `3,796` parameters; `77.3%` recall at `10.4%` FPR; `84.7%` balanced accuracy at `5.1%` FPR) | Reproducible software benchmarks in `results/bench_accumulator.json`, `results.tex`, and `Breadcrumbs Project/model/artefacts/training.json` |
| Implementation Cost Estimates | `~$8,000` (BDT 9.6L) 4-week single-plant pilot; `~$38,000` (BDT 45.6L) Year 1 4-plant rollout; `~$16,000/yr` (`~$333/mo/plant`) ongoing hosting & support (`1 USD = 120 BDT`) | Standard commercial mini-server RAID-1 hardware pricing (`4 vCPU / 8 GB RAM / 100 GB NVMe`) + standard AWS/DigitalOcean cloud VM & S3 rates + local enterprise engineering/SLA rates |

---

## 4. Six Real-World Deployment Vulnerabilities and Concrete Engineering Pathways

1. **Pre-Upload ("First-Mile") Data Manipulation**:
   - *Vulnerability*: Cryptographic hashes verify that a record was not altered *after* commitment, whereas false figures typed into a spreadsheet *before* upload would still hash cleanly.
   - *Engineering Pathway*: Connect the Edge Vault directly in read-only mode to biometric attendance clocks, bank/mobile-financial-service (`BEFTN` / `bKash` / `Rocket`) wage payout logs, and automated solar/steam/ETP utility meters; pair with cross-register plausibility checks (comparing output units against electricity kWh and labor hours) and unpredictable `Commit-Reveal` physical witness audits.
2. **Single-Cluster Pilot Ledger vs. Multi-Organization Consensus**:
   - *Vulnerability*: Phase 1 runs the Python permissioned ledger inside one managed cluster, meaning a privileged infrastructure administrator could pause ordering.
   - *Engineering Pathway*: Promote Phase 2/3 production channels to the included `model/fabric/` **Hyperledger Fabric 2.5+ Raft** contracts distributed across independent peer nodes operated by the manufacturer, accredited auditors, and the industry consortium while preserving identical SHA-256 roots.
3. **Shared Organizational Keys and Potential Two-Party Collusion**:
   - *Vulnerability*: Evaluation roles share organization-level identities, and an assigned external witness could collude with a factory at filing time.
   - *Engineering Pathway*: Enforce per-employee hardware/KMS signing keys, corporate SSO, RFC-6238 TOTP MFA, and two-person (`HR + Plant GM`) sign-off before closing a Monthly Period Seal; on-chain dual signatures make collusion permanently attributable to both named organizations with asymmetric reputation penalties (`-1,200` / `-800`).
4. **Synthetic Training Corpus vs. Live Factory Data Shift**:
   - *Vulnerability*: The shipped `18 KB` triage network was trained on synthetic benchmark records (`data/corpus`), which differ from individual factory ERP schemas.
   - *Engineering Pathway*: Use Weeks 1 to 4 of the shadow pilot to calibrate feature scaling and retrain locally on CPU (~25 seconds) at a `5%` false-alarm budget (`84.7%` balanced accuracy), gated by 3-of-5 Continuity Gate approval.
5. **External Buyer Portal Fatigue**:
   - *Vulnerability*: International buyers already manage Sedex, amfori BSCI, SLCP, Higg, and AWARE accounts and resist adopting separate vendor logins.
   - *Engineering Pathway*: Require zero software installation from buyers; attach self-verifying QR/URL Verification Receipts (`/verify/:id`) and signed `.json` Sync Passports (`/api/enterprise/sync/export`) directly to standard RFQ and audit packs, supplemented by REST/webhook connectors.
6. **Factory Floor Workload and Connectivity Interruptions**:
   - *Vulnerability*: Compliance clerks resist duplicate manual uploads, and industrial zones experience occasional internet outages.
   - *Engineering Pathway*: Automate ingestion via a scheduled local ERP/CSV folder watcher (reducing daily manual effort to near zero) and buffer uploads inside the local LAN Edge Vault so ledger commits queue automatically when internet connectivity resumes.
