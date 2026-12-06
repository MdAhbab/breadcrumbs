# United Group Team Pilot, Briefing, and Stakeholder FAQ Guide

**Platform:** Breadcrumbs | Internal Record Verification & Digital Product Passport System  
**Working Team:** United Group Management, Plant General Managers, Compliance Staff, Merchandising, and IT Team  
**Scope:** Starting on 1 Pilot Factory PC + 1 Head Office PC, scaling across 4 United Group Plants (Gunze United Ltd. at DEPZ Savar, 1 LEED Platinum RMG Unit, Comilla Spinning Mills Ltd., and United Rotospin Ltd.) over a flexible 3-to-6 month (16-week) schedule | Planning Rate: 1 USD = 120 BDT

---

## Plain-English Guide to Core Everyday Terms

| Term Used in Breadcrumbs | Simple Everyday Meaning |
|---|---|
| **Password-Locked Factory PC** | One dedicated office PC (or virtual machine) inside our factory LAN in Bangladesh holding all raw Excel spreadsheets, worker names, National IDs, salaries, and unit prices. Outsiders never receive this database. |
| **Secret Row Code** | A unique random secret code attached to each spreadsheet row on our Factory PC before creating a receipt, stopping outsiders from guessing common salary amounts like 14,500 BDT. |
| **Digital Receipt Number** | A short 64-character receipt code calculated from a spreadsheet. Changing even 1 Taka inside the sheet creates a totally different receipt code, and nobody can rebuild the original spreadsheet from the receipt. |
| **Shared Receipt Sync Log** | A small, permissioned verification log connecting our Factory PC, Head Office PC, 24/7 Cloud Relay, buyers, auditors, BGMEA, and read-only inspectors. It stores only tiny kilobyte receipt codes and counts, never worker names or wages. |
| **Month-End File-Count Lock** | The month-end lock button (*Monthly Period Seal* in the app) that freezes the exact count of sheets submitted for a plant and month. If 5 sheets were locked in March and only 4 are shown later, the browser flags `4 != 5` immediately. |
| **1-Column Browser Check** | When our plant approves a buyer request for one specific column (such as `Net Salary`), the Factory PC automatically removes worker names and IDs and sends under 1 kilobyte (`< 1 KB`) so the buyer's browser verifies the math in 1 second. |
| **Lottery-Picked Auditor** | An independent outside auditing organization chosen through a shared random lottery draw (*Assigned Witness*) so no factory can hand-pick a friendly reviewer for wage and safety sheets. |
| **Fast Batch Check (9 ms)** | A tiny 384-byte summary code that folds 500 monthly file receipts together so a buyer or auditor checks all 500 files in about 9 milliseconds in a normal web browser. |
| **Sequential Time-Step Lock** | A step-by-step math calculation taking about 11 seconds to create and under 10 milliseconds to check, preventing anyone from faking months of backdated records overnight. |
| **18 KB Quick Math Checker** | A tiny 18 KB helper (`3,796` numbers) running in about 1 millisecond on a regular office PC processor (`$0 GPU`) to warn clerks about unusual totals before locking. It is a human review helper, never final legal proof. |

---

## 1. Why Our Team Inside United Group Is Building This Together

Bangladesh exported roughly $38.70 billion in ready-made garments during FY 2025-26, representing over 80% of national merchandise exports (EPB and BGMEA). Across the country, manufacturers have built more than 300 USGBC LEED-certified green garment plants, including over 130 LEED Platinum facilities (USGBC and BGMEA). Inside United Group, our teams already run LEED Platinum garment operations, Gunze United Ltd.'s 424 kWp (722-panel) rooftop solar array and UPGDCL zero-boiler waste-heat steam at Dhaka EPZ in Savar, Central ETP water treatment, and our own yarn mills at Comilla Spinning Mills Ltd. and United Rotospin Ltd.

Even with world-class green plants, export factories face three practical headaches every month:

1. **Repeat Audit Fatigue:** Because anyone can edit an Excel file before emailing it, foreign buyers repeat 5 to 12 overlapping social, safety, chemical, and environmental audits per factory every year, costing $15,000 to $50,000 per plant in direct fees and 40 to 120 staff hours per visit (ITC, SLCP, and BGMEA benchmarks).
2. **The Missing-Sheet Problem:** Basic single-file receipt checks only test whether a *shown* file was edited. If 5 salary and overtime sheets were created in March and 4 clean sheets are shown while a 5th night-shift sheet is left out, normal checks pass all 4 files. Our **Month-End File-Count Lock** records the exact count (`5`) at month-end so showing `4` triggers an immediate `4 != 5` alert.
3. **Keeping Our Database Private Inside Bangladesh:** Under the Bangladesh Personal Data Protection Ordinance 2026 (and commercial common sense), we should never upload raw worker National IDs, salaries, or factory unit prices to foreign cloud portals or public blockchains. Breadcrumbs keeps our entire multi-year database locked on our own Factory PC in Bangladesh while syncing only tiny kilobyte receipt codes.

---

## 2. Physical PC-to-HQ-to-Cloud Setup (5 Simple Steps from Day 1)

Instead of a heavy IT overhaul, we build and test Breadcrumbs step by step inside United Group, guided at every stage by management's practical field experience over a flexible **3 to 6 month (16-week baseline)** rollout:

- **Step 1 (1 PC at Pilot Factory #1):** Install Breadcrumbs via Docker on one office PC inside our first pilot plant (Gunze United Ltd. at DEPZ Savar or one LEED Platinum RMG unit). All 6 monthly Excel/CSV sheet types (salary and overtime, fire and electrical safety, chemical and ETP water logs, machine maintenance, yarn or garment output, and solar/steam power logs) stay inside this password-locked local database.
- **Step 2 (1 PC at United Group Head Office over Internet):** Connect one PC at Head Office to the Pilot Factory PC over regular office internet (`HTTPS`, under 50 MB/day traffic). Only tiny kilobyte receipt codes and monthly lock counts sync across, letting management monitor on-time monthly closing across plants without moving raw payroll spreadsheets.
- **Step 3 (Zero-Install Web Links for 1 Buyer & 1 Auditor):** Share a simple browser link or a downloadable signed `.json` receipt pack (`< 1 KB` for a 1-row check, `< 50 KB` for a full monthly compliance passport). Buyers and auditors check proofs in seconds with zero software installation.
- **Step 4 (Small 24/7 Cloud Relay VM):** Add a lightweight two-zone 24/7 Cloud Relay server that holds *only* non-personal receipt codes and monthly locks (zero raw Excel files and zero worker names). Foreign buyers in Europe, Japan, or the US can then verify links anytime, even when the Factory PC is turned off at night.
- **Step 5 (Connect 3 More United Group Plants):** After our Week 4 Team and Management Review, install one local PC at each of the remaining three plants and link yarn and thread batch receipt codes from Comilla Spinning, United Rotospin, and Gunze United directly into finished garment passports without revealing inter-company transfer prices.

### Who Sees What Across All 5 Stakeholders

| Stakeholder | Factory PC Local Database Access | Shared Receipt Sync View | How They Interact |
|---|---|---|---|
| **1. Our Factory Team** (`Plant Clerks & GM`) | Full read/write to that plant's local PC database (all 6 sheet types, row codes, logs) | Own plant receipt codes, Month-End Locks, Version 2 late fixes, buyer 1-column approvals | Bangla or English web screen on Plant LAN; 30-min training; `< 15 min/week` CSV upload |
| **2. United Group Head Office** (`HQ Sync PC`) | Zero raw worker payroll copied out of the plant; views plant closing status | Live Month-End Locks across all 4 plants + internal yarn-to-garment batch links | Syncs kilobyte receipt codes over office HTTPS to oversee multi-plant compliance |
| **3. Foreign Buyers** (`EU / Japan / US Brands`) | **1 approved column only** (such as `Net Salary`); worker names and NIDs stripped automatically | Receipt codes and Month-End Locks for their own private channel (`4 != 5` check) | Zero-install web link (`< 1 KB` row check) + 1-click `< 50 KB` EU Digital Product Passport JSON |
| **4. Independent Auditors** (`BV, SGS, RSC`) | Scoped audit numbers and row codes (worker names stripped); signed review notes | Channel receipts, Month-End Locks, lottery-picked auditor sign-offs, batch certificates | Picked by shared lottery draw; checks 500 files at once in ~9 ms in browser |
| **5. BGMEA & Govt. Inspectors** (`BGMEA, DIFE, BEPZA`) | **Strict Zero** (`HTTP 403 Blocked` on all private factory files and worker rows) | BGMEA: 3-of-5 team votes and passport readiness; Inspectors: block health and time locks only | Read-only governance and health feed confirming timely monthly locks without personal data |

---

## 3. Spoken 60-Second Team Briefing (English & Bangla)

### Plain-English Team Summary (~140 Words)

> "Across United Group, we have already built LEED Platinum garment plants, spinning mills, and Gunze United's 424 kWp rooftop solar and waste-heat steam plant at Savar DEPZ. Yet our compliance teams still face 5 to 12 repeat audits every year because emailed Excel sheets cannot prove that every monthly sheet was shown and unaltered.
>
> With Breadcrumbs, we start small as one team on 1 PC at our pilot factory and 1 PC at Head Office. All worker names, salaries, and unit prices stay locked inside our Factory PC in Bangladesh under the 2026 Data Protection Law. Only tiny kilobyte receipt codes and Month-End File-Count Locks sync out, catching any missing sheet in milliseconds ahead of 2027-2029 EU Digital Product Passports and 30-day US yarn checks.
>
> Our 4-week pilot is capped at ~$8,000 (BDT 9.6 Lakh, or near $0 hardware cost if tested on an existing PC first), with Week 4 management review before scaling to 4 plants."

### Natural Bangla Team Opener (20 Seconds)

> "আমাদের United Group-এ LEED Platinum Green Factory, Spinning Mill এবং সাভার DEPZ-এ 424 kilowatt Solar ও Waste-Heat Steam থাকা সত্ত্বেও প্রতি বছর 5 থেকে 12 বার একই Audit File নতুন করে সাজাতে হয়। Breadcrumbs দিয়ে আমরা নিজেদের Team-এ মাত্র 1টি Factory PC ও 1টি Head Office PC যুক্ত করে ছোট পরিসরে শুরু করতে পারি, যেখানে কর্মীদের নাম ও Salary-র Local Database আমাদের Factory PC-তেই তালাবদ্ধ থাকে এবং বাইরে শুধু Kilobyte আকারের Digital Receipt Code ও Month-End File Count Lock Sync হয়।"

---

## 4. How Our Merchandising Team Positions Breadcrumbs Externally

### Ready-to-Paste Buyer Note for RFQs and Compliance Packs

> **Monthly Record Verification and EU Digital Product Passport Readiness (United Group Manufacturing):**  
> Alongside annual third-party audits, our spinning, sewing thread, and LEED Platinum garment plants lock monthly salary, workplace safety, chemical, production batch, and clean-energy utility sheets on-premises at each month-end close. Without installing any software or viewing worker personal details, your compliance desk can click one verification link to confirm in under 10 milliseconds that (1) every approved figure matches our locked monthly plant record, (2) our Month-End File-Count Lock confirms zero monthly registers were left out (`4 != 5` check), and (3) a signed `< 50 KB` JSON Compliance Passport downloads directly into your EU Digital Product Passport (Reg. 2024/1781) or 30-day US yarn traceability workflow.

### Positioning Across Three External Groups
- **European, Japanese, and US Buyers:** Gives European buyers machine-readable JSON Passports ahead of 2027-2028 EU Digital Product Passport and corporate due diligence rules, gives Gunze Ltd. (Japan) instant quarterly proof of 424 kWp solar and waste-heat steam at Savar DEPZ, and links Comilla Spinning and United Rotospin yarn batch receipts into 30-day US customs packages in minutes.
- **BGMEA and Industry Pilots:** Fiber-tracing tools such as BGMEA's AWARE and DigiProd Pass initiatives track physical cotton and yarn movement across tiers. Breadcrumbs sits right beside them as our factory's own local record locker proving the internal wage, safety, chemical, and power logs behind each shipment are complete and unaltered.
- **Government Inspectors (DIFE, Dept. of Labour, BEPZA):** Keeps worker names and NIDs inside Bangladesh (erasable anytime by deleting a retired record's local password key under the 2026 Data Protection Ordinance) while providing a zero-personal-data health feed.

---

## 5. Step-by-Step Budget and Time-Saving Calculations (1 USD = 120 BDT)

### 5.1 How Every Budget Dollar Is Calculated

1. **~$8,000 (BDT 9.6 Lakh) 4-Week Pilot (1 Pilot Plant PC + 1 Head Office PC):**
   - **$1,500 (BDT 1.8 Lakh):** 1 dedicated factory mini-server PC (`4-core CPU, 8 GB RAM, dual RAID-1 mirror SSDs` on existing UPS). *Note: If we test Month 1 on an existing United Group plant PC and HQ PC first, hardware outlay drops near $0.*
   - **$500 (BDT 0.6 Lakh):** Initial cloud sync gateway, HTTPS domain certificate, and encrypted offsite backup space.
   - **$6,000 (BDT 7.2 Lakh):** 4 weeks of custom CSV/ERP mapping (`$5,200`) plus Bangla/English clerk and manager training (`$800`) and live Month-1 closing support (`$1,500 + $500 + $6,000 = $8,000`).
2. **~$38,000 (BDT 45.6 Lakh) Year-1 Full 4-Plant Rollout (Months 1 to 12):**
   - **$8,000 (BDT 9.6 Lakh):** Month 1 pilot above (spent first; expansion waits for Week 4 management sign-off).
   - **+$4,500 (BDT 5.4 Lakh):** 3 more dedicated plant mini-server PCs (`$1,500 x 3` for the remaining 3 plants).
   - **+$3,500 (BDT 4.2 Lakh):** Two-zone 24/7 Cloud Relay VMs and encrypted offsite backups for Months 2 to 12.
   - **+$22,000 (BDT 26.4 Lakh):** 4-plant ERP/CSV integration, internal yarn-to-garment channel setup, external buyer/auditor links (`$7,400`), floor training (`$2,100`), and full Year-1 engineering SLA (`$12,500`; `$7,400 + $12,500 = $19,900` engineering total; grouped in Video 1 as `$14k` 3-plant PCs/setup + `$16k` full-year cloud/support = `$30k`).
   - **Check:** `$8,000 + $4,500 + $3,500 + $22,000 = $38,000` (`BDT 45.6 Lakh`).
3. **~$16,000/Year (BDT 19.2 Lakh/Yr = $333/Month or BDT 40,000/Month per Plant) in Years 2 & 3:**
   - **$6,000/yr** (`$500/mo` 24/7 Cloud Relay VMs & daily offsite backups) + **$8,400/yr** (`$700/mo` updates, key rotation & 99.9% support across 4 plants) + **$1,600/yr** (refresher training & new buyer links) = **$16,000/year** (`$16,000 / 4 plants / 12 months = $333/month per plant`).
   - **3-Year Total (4 Plants):** `$38,000 (Yr 1) + $16,000 (Yr 2) + $16,000 (Yr 3) = $70,000` (`BDT 84.0 Lakh`). Adding a 5th plant later adds `+$5,100` one-time (`+$3,600` on an existing PC) and `+$1,800/year` (`~$150/month`).

### 5.2 How Every Time-Saving & Margin Check Number Is Calculated (Illustrative Planning Estimates)

Actual financial results depend on each plant's audit calendar, shipment schedule, and buyer mix. Every estimate below uses simple, transparent arithmetic rather than guaranteed profit promises:

| Planning Lever | Step-by-Step Calculation | 3-Year Illustrative Range |
|---|---|---|
| **1. Less Repeat Audit-Binder Work (40% to 50% Cut)** | Public ITC/SLCP/BGMEA benchmark is `$15k-$50k/yr` per plant across `5-12` audits. Taking a conservative `$24,000/plant` midpoint `x 4 plants = $96,000/yr` baseline. Cutting repeat manual prep by `40% to 50%` = **`$38,400 to $48,000/yr`** (`~$38k-$48k/yr`). | **`~$95k to $120k`** *(with 50% ramp in Yr 1; exceeds ~$70k 3-yr cost on its own)* |
| **2. Avoiding 1 to 2 Paperwork Shipment Delays** | One customs or buyer paperwork hold typically costs `$15,000 to $30,000` in port storage or rush air-freight fees. Avoiding `1 to 2` delays/year across 4 plants = **`+$15,000 to $30,000/yr`** (`$53k-$78k/yr` combined ops floor). | **`~$133k to $195k`** *(combined with audit-prep time saved)* |
| **3. Keeping 0.5% of Export Orders (Margin Check)** | On an illustrative `$50,000,000` 4-plant export book, keeping `0.5%` of orders (`$50M x 0.5% = $250,000/yr` in orders) at a `10%` net margin = **`+$25,000/yr`** (`$250k x 10%`). | **`+$75k`** over 3 years *(0.5% retention alone covers the entire ~$70k 3-yr budget)* |

---

## 6. What If Something Goes Wrong? Eight Practical Questions and Direct Team Answers

### Q1 (Finance & Management): *"We already use HR and accounting software and pass audits. Why spend ~$8,000 on a pilot or ~$38,000 across 4 plants?"*
**Answer:** *"Internal HR and ERP software helps us run our plants, yet foreign buyers still repeat 5 to 12 audits a year because exported Excel files can be edited after export. Breadcrumbs runs lightly beside our existing software with zero replacement cost. We cap Month 1 at ~$8,000 (or near $0 hardware cost if we test on an existing plant PC + HQ PC first) and check real time savings at Week 4 before spending the remaining $30,000 across 4 plants."*

### Q2 (Plant General Manager): *"Will this slow down sewing or spinning lines, or confuse clerks who work in Bangla and Excel?"*
**Answer:** *"Zero machines pause and floor routines stay the same. Clerks switch between Bangla and English (`বাংলা | EN`) in one click, download ready-made CSV templates, and finish weekly uploads in under 15 minutes after one 30-minute training session. We can also enable an automatic folder watcher so ERP exports upload with near-zero manual clicks."*

### Q3 (Plant IT Engineer): *"What happens when factory internet drops during a storm or fiber cut?"*
**Answer:** *"Because our full database runs locally on the Factory PC inside the plant office LAN, clerks keep uploading, running the 1 ms math check, and viewing sheets offline with zero interruption. Tiny kilobyte receipt codes wait in a local queue and sync automatically to Head Office and the 24/7 Cloud Relay as soon as internet returns."*

### Q4 (Commercial & Compliance Lead): *"What happens if a late electricity bill, lab test, or overtime correction arrives after we lock March?"*
**Answer:** *"Late bills happen in every real factory. Instead of secretly overwriting March's Excel file, our plant manager uses the built-in 3-Step Late Correction: (1) Reopen the lock with a written business reason, (2) Upload the late or corrected sheet, and (3) Re-lock as Version 2. Version 1 and the correction count remain visible so buyers and auditors see a clean, normal business update."*

### Q5 (Internal Audit Advisor): *"What if someone types inaccurate numbers into Excel before uploading ('garbage in, garbage out')?"*
**Answer:** *"No digital receipt alone can spot an unrecorded floor event before upload, so we combine four practical checks: (1) the 18 KB CPU Quick Math Checker flags unusual salary or overtime ratios in ~1 ms before locking, (2) locking production output, overtime, and solar/power sheets together exposes mismatches if output jumps without matching power or hours, (3) high-stakes logs require a lottery-picked outside auditor sign-off (`-1,200` plant / `-800` auditor trust-score point penalty on the system's reputation scale if falsified, vs. `+180` points for a valid review), and (4) read-only links can pull directly from attendance clocks, bank/bKash wage logs, and power meters."*

### Q6 (Legal & HR): *"Do buyers ever download our whole database, or can rival buyers see each other's order volumes?"*
**Answer:** *"Nobody ever downloads our database. Multi-year gigabyte files, worker names, NIDs, and unit prices stay strictly on our Factory PC in Bangladesh, and deleting a retired record's local password key erases personal data under the 2026 Data Protection Law. Buyer A and Buyer B run on separate one-to-one private channels so neither sees a single byte of the other's records. Even an approved 1-column check transfers under 1 KB with worker names automatically removed."*

### Q7 (Merchandising Team): *"Foreign buyers already use AWARE, Sedex, BSCI, and SLCP. Will they refuse another login?"*
**Answer:** *"Buyers install zero software and need no new daily portal. We attach a 1-click browser verification URL or a `< 50 KB` signed JSON Passport directly to our normal RFQ and audit emails so buyers verify in seconds or drop the JSON file straight into their existing portal."*

### Q8 (Government Liaison): *"What do DIFE or BEPZA inspectors see if private factory files are blocked?"*
**Answer:** *"Inspectors get a clean, read-only health view confirming that our plants lock monthly records on time and that sequential time-step locks are intact, while private factory spreadsheets return `HTTP 403 Blocked`. Whenever an official inspection legally requires viewing a specific site register, our plant issues a time-limited, logged permission."*

---

## 7. UN Sustainable Development Goals (SDGs 8, 9, 12, and 13)

- **SDG 8 (Decent Work and Economic Growth):** Proves timely wages, overtime pay, and fire/electrical safety checks while keeping worker names and NIDs private inside Bangladesh.
- **SDG 9 (Industry, Innovation, and Infrastructure):** Runs across Bangladeshi plants on standard `< 65W` office PCs (`18 KB` CPU math checker in `~1 ms`, `384-byte` batch summaries) with `$0` GPU waste and `$0` blockchain token fees.
- **SDG 12 (Responsible Consumption and Production):** Connects chemical stock logs, Central ETP water records, and spinning-to-garment batch receipts into `< 50 KB` EU Digital Product Passports, cutting repeat paper audit binders.
- **SDG 13 (Climate Action):** Turns Gunze United's 424 kWp rooftop solar array, UPGDCL zero-boiler waste-heat steam, and LEED Platinum utility meters into 12 verifiable monthly clean-energy proofs per year.

---

## 8. Our Week-1 Team Kickoff Checklist

1. **Choose Pilot Plant #1 Together with Management:** Select **Gunze United Ltd. (DEPZ Savar)** or **1 LEED Platinum RMG Unit** based on management's practical field priority.
2. **Connect 1 Plant PC + 1 Head Office PC:** Pair one Plant Compliance Officer and one IT Engineer to set up the password-locked local database on the Plant PC and connect the Head Office PC over office HTTPS.
3. **Run Our 4-Week Parallel Pilot (~$8,000 Cap, or Near $0 Hardware on Existing PCs):** Complete one 30-minute `বাংলা | EN` clerk session, lock our first live monthly batch with zero line stoppage, and review time savings together at **Week 4** before expanding to all 4 plants.
