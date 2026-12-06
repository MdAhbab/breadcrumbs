# Breadcrumbs 30-Minute A-to-Z Guide: Chapters, Everyday Glossary, Verified Sources, and Backup Plans

**Platform:** Breadcrumbs | Internal Record Verification & Digital Product Passport System  
**Team Context:** Built as a collaborative step-by-step guide for our United Group team (management, plant compliance officers, merchandising, and CSE/IT engineers), starting on 1 Pilot Factory PC + 1 Head Office PC and scaling to 4 plants in 3 to 6 months.

---

## 1. 30-Minute Video Guide Structure (10 Chapters at 1080p 60 FPS)

- **Bangla + Everyday English Edition (`30:42` / `1,841.8s`):** `deliverables/videos/Video3_Breadcrumbs_Full_30Min_Masterclass_BN.mp4` (+ `.srt`, `630` cues)  
- **English Edition (`29:50` / `1,790.0s`):** `deliverables/videos/Video3_Breadcrumbs_Full_30Min_Masterclass_EN.mp4` (+ `.srt`, `521` cues)  
- **Individual Chapters:** `deliverables/videos/masterclass_parts/Part_01.mp4 .. Part_10.mp4` and `deliverables/videos/masterclass_parts_en/Part_01_EN.mp4 .. Part_10_EN.mp4`

| Chapter | BN Window (`30:42`) | EN Window (`29:50`) | Chapter Topic (Bangla + Everyday English) | Plain-English Summary of What Each Chapter Covers |
|---|---|---|---|---|
| **Part 01** | `00:00 - 03:05` | `00:00 - 02:55` | সমস্যা পরিচিতি, Garments বাস্তবতা ও আমাদের Team লক্ষ্য | Bangladesh `$38.70B` garment exports and `300+` LEED Green Factories; why wall plaques and emailed Excel sheets trigger `5 to 12` repeat audits; the `4 shown vs. 5 made` Missing Sheet problem; how we start together inside United Group. |
| **Part 02** | `03:05 - 06:11` | `02:55 - 05:51` | Software Guide (A): Factory PC Panel | Launching `python3 run.py`, switching `বাংলা \| EN` in 1 click, testing roles in 1 click, all 7 CSV templates (Salary, Fire Safety, Chemical, Machine, Output, Solar/Steam Utility Log, Certificate), running the 1 ms CPU Quick Math Checker, approving 1-column Buyer requests, Month-End File Count Lock, and 3-step `Reopen -> Upload -> Version 2` late fix. |
| **Part 03** | `06:11 - 09:07` | `05:51 - 08:50` | Software Guide (B): Buyer, Auditor, BGMEA ও Inspector | How Foreign Buyers check 1 approved column with worker names hidden and catch missing sheets (`23 != 24` or `4 != 5`), how Lottery-picked Independent Auditors sign Batch Checks, how BGMEA runs 3-of-5 Team Votes, and how Government Inspectors check chain health while private files return `HTTP 403 Blocked`. |
| **Part 04** | `09:07 - 12:16` | `08:50 - 11:43` | ভেতরের Engine: Secret PIN, Digital Receipt ও 9 ms Batch Check | Step-by-step visual walkthrough of (1) CSV date/space cleaner and 25 name-free math numbers, (2) why every Row gets a random Secret PIN before creating the Digital Receipt Code, (3) how the `18 KB` (`3,796`-number) CPU Quick Math Checker runs in `1 ms` with `$0 GPU` (~75-78% single-sheet catch rate, ~5-12% false alerts), and (4) how 500 Receipt Codes fold into a `384-byte Summary Code` verified in `9 ms` plus the Time-Step Lock. |
| **Part 05** | `12:16 - 15:19` | `11:43 - 14:46` | Local Database Share না করে Kilobyte Sync ও Privacy | Directly answers *"How do Buyers check records without downloading our Gigabyte Database?"* Multi-year databases stay strictly on our Factory PC; separate private channels keep Buyer A hidden from Buyer B; `/api/enterprise/sync/slice` sends `< 1 KB` for a 1-row check and `< 50 KB` for a full monthly EU Digital Product Passport JSON (`/api/enterprise/sync/export`). |
| **Part 06** | `15:19 - 18:26` | `14:46 - 17:54` | A-to-Z বাস্তব Setup Guide: 1টি Factory PC থেকে Cloud Relay | Practical A-to-Z deployment guide for our CSE/IT team: (1) basic Ubuntu + Docker Compose + HTTPS + backup scripts in `ops/`, (2) Stage A: 1 PC at Pilot Plant #1, (3) Stage B: connecting 1 PC at United Group Head Office over Internet, (4) Stage C: production passwords, 2-step phone login codes, local DB password key, and nightly backups, (5) Stage D: adding a small 24/7 Cloud Relay VM and 3 more Plant PCs. |
| **Part 07** | `18:26 - 21:27` | `17:54 - 20:49` | Team Proposal বিশ্লেষণ ও প্রতিটি সংখ্যার Verified Source | Page-by-page walkthrough of our 10-page Team Plan PDF and the exact public or measured source behind every export, LEED Green Factory, audit, privacy law, United Group plant, and speed number. |
| **Part 08** | `21:27 - 24:33` | `20:49 - 23:49` | Budget ও Time-Saving হিসাব: প্রতিটি সংখ্যা কীভাবে এল | Step-by-step pocket-calculator math for the `~$8,000` (`BDT 9.6L`) 4-week Pilot (or near `$0` Hardware on existing PCs), `~$38,000` (`BDT 45.6L`) Year-1 4-Plant rollout, `~$16,000/yr` (`$333/mo/plant`) Years 2-3 ongoing ops, and `~$38k-$48k/yr` illustrative repeat binder effort saved. |
| **Part 09** | `24:33 - 27:39` | `23:49 - 26:52` | 3 থেকে 6 মাসের Roadmap, Management সমন্বয়, BGMEA ও SDG | Flexible 16-week (3 to 6 month) schedule guided by Management's field advice; working beside BGMEA's fiber-tracking pilots as our local Factory record locker; zero-install Buyer links; UN SDGs 8, 9, 12, and 13. |
| **Part 10** | `27:39 - 30:42` | `26:52 - 29:50` | 6টি বাস্তব Risk, মাঠপর্যায়ের সমস্যা ও Engineering সমাধান | Six real-world ways a factory rollout can stumble (numbers mistyped before upload, single pilot server, shared login or friendly auditor, synthetic checker shift, buyer portal fatigue, and Wi-Fi cuts or clerk workload) paired with concrete built-in solutions. |

---

## 2. Plain-Language Bilingual Glossary (12th-Standard Clarity)

| Term | Plain US English Meaning | সহজ বাংলা + Everyday English অর্থ |
|---|---|---|
| **Digital Receipt Code** | A fixed 64-character receipt code computed from a file; changing even 1 Taka creates a completely different code. | File-এর একটি সংক্ষিপ্ত Digital Receipt Code; ভেতরের 1 টাকা বদলালেও এই Code পুরোপুরি বদলে যায়। |
| **Secret Row Code / PIN** | A unique random secret PIN attached to each row on the Factory PC so outsiders cannot guess hidden wages like 14,500 BDT. | প্রতিটি Row-এর সাথে যুক্ত আলাদা Secret PIN, যাতে কেউ অনুমান করে Worker-দের Salary বের করতে না পারে। |
| **Master File Receipt** | One combined receipt summarizing all row codes in a sheet so one approved column can be checked without showing other rows. | সব Row-এর Code মিলিয়ে তৈরি একটি মূল Digital Receipt, যার মাধ্যমে পুরো File না দেখিয়েও শুধু 1টি Column verify করা যায়। |
| **Password-Locked Factory PC** | Our local database inside the plant office LAN holding raw Excel sheets, worker IDs, and salaries inside Bangladesh (erasable anytime). | আমাদের Factory PC-তে থাকা Password-Locked Local Database, যেখানে মূল Excel Sheet ও Worker-দের তথ্য নিরাপদে থাকে। |
| **Month-End File Count Lock** | A month-end lock (*Monthly Period Seal* button) saving the exact number of sheets filed that month so hidden sheets trigger `4 != 5`. | মাস শেষে জমা দেওয়া মোট File সংখ্যার Monthly Lock, যাতে পরে কোনো Sheet লুকানো হলে গণনাতেই (`4 != 5`) ধরা পড়ে। |
| **Lottery-Picked Auditor** | A fair two-step shared lottery draw that picks an independent auditor organization so no plant can hand-pick a friendly reviewer. | Fair Lottery পদ্ধতিতে Independent Auditor নির্বাচন, যাতে কেউ নিজের পছন্দমতো পরিচিত Auditor বেছে নিতে না পারে। |
| **18 KB Quick Math Checker** | A tiny `3,796`-number CPU helper running in ~1 millisecond (`$0 GPU`) to warn clerks about unusual totals before closing; never used as legal proof. | সাধারণ অফিস CPU-তে 1 millisecond-এ চলা 18 KB Quick Math Checker, যা File lock করার আগে ভুল সংখ্যা ধরতে সাহায্য করে। |
| **3-of-5 Team Vote** | A voting rule checking that any update to the Quick Math Checker improves accuracy without forgetting older error patterns. | Quick Math Checker update করার আগে পুরনো ভুল ধরার সক্ষমতা ঠিক আছে কি না তা নিশ্চিত করার 3-of-5 Team Vote। |
| **Fast Batch Check (384 Bytes)** | Folds 500 monthly file receipts into one tiny 384-byte summary code so all 500 check together in ~9 milliseconds. | 500টি File-এর Receipt Code-কে মাত্র 384-byte Summary Code-এ এনে 9 millisecond-এ একসাথে Batch Check করার পদ্ধতি। |
| **Sequential Time-Step Lock** | A step-by-step calculation taking ~11 seconds to create and ~9.7 milliseconds to verify, stopping overnight backdating of old months. | ধারাবাহিক গাণিতিক Time-Step Lock যা তৈরি করতে কয়েক সেকেন্ড সময় লাগে কিন্তু millisecond-এ verify হয়, ফলে রাতারাতি ভুয়া Backdated হিসাব বানানো যায় না। |
| **Kilobyte Sync Slice** | Sends only the tiny proof authorized for one role (`< 1 KB` for 1 row, `< 50 KB` for a monthly EU Passport JSON) instead of copying gigabyte databases. | পুরো Gigabyte Database না পাঠিয়ে অনুমোদিত অংশটুকু মাত্র কয়েক Kilobyte-এর Proof হিসেবে Sync করার পদ্ধতি। |

---

## 3. Verified Source Index Behind Every Number in Our Team Plan and Videos

| Fact or Metric | Exact Value Used | Verified Public or Measured Source |
|---|---|---|
| Bangladesh garment export volume & share | `~$38.70 Billion` in FY 2025-26 (`80.63%` of `$48.00B` national merchandise exports) | Export Promotion Bureau (EPB) Bangladesh & BGMEA Trade Statistics (2026) |
| LEED green garment factories in Bangladesh | `300+` LEED-certified plants (`302` as of Nov 2026, including `134` LEED Platinum; over half of global top 100) | U.S. Green Building Council (USGBC) & BGMEA Green Factory Directory (Nov 2026) |
| Why static plaques miss pricing edge | Green plaques alone rarely earn stronger buyer pricing without ongoing monthly operational proof | *Textile Today* Industry Analysis (April 2026) |
| Repeat factory compliance audits & friction | `5 to 12` overlapping audits/plant/year; `$15,000 to $50,000` annual direct fees & staff prep hours (`$24,000/plant` midpoint) | International Trade Centre (ITC) Audit Benchmark, Social & Labor Convergence Program (SLCP, Nov 2026), & BD DPP Study (`taeen.com.bd`, July 2026) |
| EU Digital Product Passport (DPP) | Central DPP Registry Reg. `(EU) 2026/1778` (July 2026); textile product passports phasing in `2027-2028` | European Union Ecodesign for Sustainable Products Regulation (ESPR) `(EU) 2024/1781` |
| EU Corporate Due Diligence Rules | Large European retail groups must verify ongoing labor and environmental checks across supplier chains (`2027-2029`) | European Union Corporate Due Diligence Directive `(EU) 2024/1760` & 2026 updates |
| German Supply Chain Law | Active wage and workplace safety verification for German apparel buyers | German Supply Chain Due Diligence Act (BAFA enforcement reports) |
| US 30-Day Yarn-to-Garment Customs Rule | `30-day` customs proof deadline to document clean cotton-to-yarn-to-garment batch lineage on detained shipments | U.S. Customs and Border Protection (CBP) Apparel Traceability Enforcement Rules (2026) |
| Bangladesh Data Protection & Erasure Law | Requires keeping personal worker data protected inside Bangladesh with statutory legal deletion rights | Bangladesh Personal Data Protection Ordinance No. 23 of 2026 |
| Bangladesh Labour Inspection Updates | Expanded DIFE digital labor inspection rules and workplace safety reporting | Bangladesh Labour (Amendment) Act No. 43 of 2026 |
| LDC Graduation Timeline | Graduation transition set for `November 24, 2029` (EU tariff transition window to late 2032) | United Nations General Assembly Resolution (Oct 29, 2026) & EU GSP Reg. `(EU) 2026/1395` |
| BGMEA Digital Passport Partnership | Industry MoU affirming factory ownership of compliance data in textile passport pilots | BGMEA & AWARE Partnership MoU (May 2026) |
| Our 4 Target United Group Facilities | `Gunze United Ltd.` (DEPZ Savar, JV with Gunze Japan, `105,000 sq. ft.`, `424 kWp` rooftop solar commissioned Aug 2026, `UPGDCL` waste-heat steam), `1 LEED Platinum RMG Unit`, `Comilla Spinning Mills Ltd.`, `United Rotospin Ltd.` | United Group Official Publications (`united.com.bd`) & Bangladesh Business Press (*The Business Standard*, *New Age*, *bdnews24*, Aug 2026) |
| Software Speed, Size & Test Counts | `294` passing automated tests; `9.05 ms` 500-file batch check (`384 B` summary, `403x` faster); `~1 ms` CPU math check (`18 KB` / `3,796` numbers; `89.04%` ROC-AUC; `74.5%-78.5%` catch rate at `5%-12%` false alerts) | Reproducible software logs in `results/bench_accumulator.json`, `results.tex`, and `Breadcrumbs Project/model/artefacts/training.json` |
| Step-by-Step Budget & Savings Math | `~$8,000` (`BDT 9.6L`) 4-week pilot (`$1.5k` PC + `$0.5k` cloud + `$6k` setup/training; near `$0` PC on existing machine); `~$38,000` (`BDT 45.6L`) Year-1 4-plant rollout; `~$16,000/yr` (`$333/mo/plant`) Years 2-3 (`1 USD = 120 BDT`) | Commercial 4-core / 8-GB RAM RAID-1 mini-server pricing + standard 2-zone cloud VM & offsite backup rates + local engineering SLA rates |

---

## 4. Six Real-World Risks and Our Team's Concrete Engineering Solutions

1. **Wrong Numbers Typed into Excel Before Upload ("First-Mile Input"):**
   - *Risk:* Digital receipt numbers prove a sheet was not edited *after* upload, yet mistyped or false numbers entered into Excel *before* upload would still produce a valid receipt.
   - *Our Solution:* Combine (a) the `1 ms` CPU Quick Math Checker before locking, (b) cross-sheet plausibility checks comparing garment output against power/steam kWh and overtime hours, (c) lottery-picked outside auditor spot checks, and (d) direct read-only feeds from biometric attendance clocks, bank/bKash wage payout logs, and solar/steam utility meters.
2. **Single Pilot Server vs. Multi-Organization Nodes:**
   - *Risk:* Month 1 starts cleanly on 1 Factory PC + 1 Head Office PC, where a system admin controls server uptime.
   - *Our Solution:* Add the 2-zone 24/7 Cloud Relay in Phase 2, and upgrade smoothly in Phase 3 to the included `model/fabric/doccustody.js` **Hyperledger Fabric 2.5+** smart contracts across separate nodes run by United Group, accredited auditors, and BGMEA with zero changes to clerk screens or receipt numbers.
3. **Shared Office Passwords or Friendly Auditor Sign-Off:**
   - *Risk:* Staff might share a desktop login, or a factory and outside reviewer could agree to sign an inaccurate sheet.
   - *Our Solution:* Turn on individual 2-step phone authenticator codes (`BREADCRUMBS_ENFORCE_TOTP=true`), require two-person (`HR + Plant GM`) approval to close a Month-End Lock, and record both organizations' digital IDs permanently so any falsified review triggers steep trust penalties (`-1,200` plant / `-800` reviewer).
4. **Synthetic Test Sheets vs. Real Factory Spreadsheet Formats:**
   - *Risk:* The shipped `18 KB` Quick Math Checker was pre-trained on benchmark sheets (`data/corpus`), which can differ from a specific plant's Tally or SAP columns.
   - *Our Solution:* Calibrate column scaling during Weeks 1 to 4 of our pilot and retrain locally on the office PC CPU in ~25 seconds, guarded by the 3-of-5 team vote so prior error checks are preserved.
5. **Foreign Buyers Refusing Extra Software Portals:**
   - *Risk:* Global buyers already log into Sedex, BSCI, SLCP, Higg, and AWARE and dislike creating extra vendor accounts.
   - *Our Solution:* Require zero software installation; attach 1-click self-verifying web links (`/verify/:id`) and `< 50 KB` signed JSON Compliance Passports (`/api/enterprise/sync/export`) directly to standard RFQ and shipment emails so buyers verify in browser or upload the JSON into their existing portal.
6. **Factory Internet Cuts and Clerk Extra Workload:**
   - *Risk:* Industrial internet lines drop during storms, and floor clerks dislike double data entry.
   - *Our Solution:* Save uploads and run checks offline on the Factory PC LAN so kilobyte receipt codes sync automatically when Wi-Fi returns, and turn on a local folder watcher so nightly ERP CSV exports upload automatically in the background.
