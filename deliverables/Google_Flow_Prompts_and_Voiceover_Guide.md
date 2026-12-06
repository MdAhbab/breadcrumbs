# Google Flow (Veo) Cinema Prompts and Bilingual (`বাংলা + English`) Voiceover Production Guide

**Platform:** Breadcrumbs | Enterprise Compliance & Record Verification Platform  
**Audience:** United Group Executive Leadership, Factory General Managers, International Buyers, Auditors, and Industry Stakeholders  
**Deliverable Scope:**  
1. Exact 3 Google Flow (Veo) AI Cinema B-Roll Prompts (`16:9`, `1920x1080`, `8.0s` each) + Tested 1-Line FFmpeg Splice Command  
2. Complete Time-Coded ~5-Minute (`4:50` / `290s`) Accessible Bilingual (`বাংলা + English`) Scripts for **Video 1** (Executive Pitch & Bilingual Software Overview) and **Video 2** (Plain-Bengali System & Data Flow Walkthrough)  
3. Step-by-Step Presenter Voiceover Recording and 48 kHz Drop-In Replacement Workflow

---

## Section 1: Exact 3 Google Flow (Veo) AI Cinema Video Prompts

To maintain clean Keynote visual restraint and avoid stock-footage clutter, **Video 1** uses **strictly 3 targeted 8.0-second cinema B-roll clips** at structural visual pivots: the opening compliance reality scene (`0:00 - 0:08`), the Savar clean-energy factory bridge (`1:45 - 1:53`), and the executive buyer trust closing (`4:15 - 4:23`).

### 1.1 Global Google Flow Generation Settings

| Setting | Exact Value | Production Rationale |
| :--- | :--- | :--- |
| **Generator** | Google Flow (Veo Cinema Video Mode) | High temporal coherence on glass reflections, solar arrays, and architectural motion |
| **Maximum Clip Count** | **3 clips total** (`broll_clip1.mp4`, `broll_clip2.mp4`, `broll_clip3.mp4`) | Strictly capped at 3 clips; remaining runtime presents clean 10-slide graphics and software screens |
| **Aspect Ratio & Resolution** | `16:9` Widescreen | `1920x1080` Full HD (conformed to `BT.709` TV range) |
| **Clip Duration** | `8.0 seconds` per clip | Matches exact 8.0s narration windows with zero frame-freezing |
| **Capture / Master Cadence** | `24 fps` native cinema -> conformed to `60.000 fps` on splice | Preserves natural 180-degree shutter motion while matching the 60.000 fps master timeline |
| **Audio Handling** | Strip all generated audio (`-an` / unmapped in FFmpeg) | Prevents synthetic room-tone artifacts from entering the 48 kHz studio voiceover mix |

---

### Clip 1 (`0:00 - 0:08` in Video 1 | Save as `broll_clip1.mp4`)
**Theme:** *Bangladeshi LEED Platinum Garment Factory Compliance Reality*  
**Timeline Window:** `0:00 - 0:08` (`Duration: 8.0s` | `16:9` | `1920x1080` | `24/60 fps`)

- **Lens & Optics:** `35mm anamorphic prime lens at f/2.0`, shallow foreground depth of field with smooth horizontal oval bokeh and clean rectilinear architectural lines.
- **Camera Movement:** Slow, ultra-smooth motorized dolly-in (`~8 cm/s` push-in on track) starting from a medium-wide composition of the foreground compliance office desk and gliding steadily toward the stacked binders, monitor edge, and ticking wall clock while keeping the sunlit garment floor visible behind a floor-to-ceiling acoustic glass partition.
- **Lighting Design:** Diffused natural South Asian morning skylight daylight (`5600K`) illuminating clean, modern garment sewing lines and indoor greenery in the background, contrasted against a warm tungsten practical desk lamp (`3200K`) casting crisp edge light across thick ring binders in the foreground.
- **Color Grade:** Kodak Vision3 250D editorial cinema LUT in `BT.709` color space: clean porcelain highlights, rich slate shadows, warm amber paper tones, and authentic Bangladeshi industrial daylight.

**Copy-Paste Positive Prompt (Google Flow / Veo):**
```text
Cinematic photorealistic 16:9 shot inside a modern Bangladeshi LEED Platinum garment factory in Savar Dhaka, captured on a 35mm anamorphic prime lens at f/2.0 with a slow smooth motorized dolly-in camera movement over 8 seconds. Through a clean floor-to-ceiling glass partition in the sunlit background, organized rows of Bangladeshi garment operators in neat attire work smoothly at modern industrial sewing machines under high-bay skylights and indoor green plants. In the sharp foreground compliance office, a wooden desk is stacked high with thick navy and burgundy lever-arch binders alongside a sleek desktop monitor displaying blurred spreadsheet rows of color-coded cells, while a clean minimalist analog wall clock ticks steadily above the glass partition. Natural 5600K morning daylight in the factory hall balanced with warm 3200K tungsten practical desk lamp lighting in the foreground, Kodak Vision3 250D editorial color grade, high dynamic range, crisp textures, zero camera shake.
```

**Copy-Paste Negative Prompt:**
```text
garbled text, gibberish letters, readable fake words, alien symbols on binders or monitor, distorted hands, extra fingers, mutated faces, dark dingy sweatshop, cluttered trash, flickering monitor, warped sewing machines, handheld jitter, sudden zoom, cartoon, 3D render look, oversaturated neon colors, watermark, subtitles, logo overlay
```

---

### Clip 2 (`1:45 - 1:53` in Video 1 | Save as `broll_clip2.mp4`)
**Theme:** *Green Industrial Excellence at DEPZ Savar*  
**Timeline Window:** `1:45 - 1:53` (`Duration: 8.0s` | `16:9` | `1920x1080` | `24/60 fps`)

- **Lens & Optics:** `24mm Cooke S4 Cinema Prime at f/2.8`, crisp wide architectural edge-to-edge sharpness transitioning cleanly to medium close-up separation.
- **Camera Movement:** Continuous stabilized crane/gimbal descent (`aerial-to-eye-level tracking shot`) gliding smoothly across gleaming rooftop solar photovoltaic arrays on a pristine Bangladeshi green textile campus at Dhaka EPZ Savar, descending past the sunlit glass curtain wall to reveal a Bangladeshi compliance officer inside the bright glass corridor tapping once confidently on a sleek tablet/laptop while automated thread-winding and garment production continues uninterrupted behind them.
- **Lighting Design:** Crisp golden-morning Savar sunlight (`5400K`) creating clean cobalt specular highlights across monocrystalline solar panels, transitioning naturally into airy high-key interior daylight along the glass production gallery.
- **Color Grade:** Clean architectural daylight grade (`BT.709`): deep photovoltaic cobalt blues, lush green campus trees, crisp white steel trusses, and natural skin tones.

**Copy-Paste Positive Prompt (Google Flow / Veo):**
```text
Continuous 8-second photorealistic cinema crane-to-gimbal tracking shot in 16:9 at a pristine modern green textile and sewing-thread manufacturing campus in Dhaka EPZ Savar Bangladesh, filmed on a 24mm cinema prime lens at f/2.8. The camera begins slightly elevated, gliding smoothly past rows of gleaming dark-blue rooftop solar photovoltaic panels catching crisp 5400K morning sunlight surrounded by manicured tropical greenery, then descends smoothly along a modern glass facade to eye level, viewing a composed Bangladeshi compliance engineer in smart industrial attire standing inside a bright glass-walled gallery. The engineer makes one calm single tap on a sleek silver laptop trackpad with clean abstract green status indicators on screen, while high-speed textile winding and garment lines run uninterrupted in the sunlit hall behind them. Crisp architectural daylight color grade, smooth cinematic motion, natural motion blur, broadcast photorealism.
```

**Copy-Paste Negative Prompt:**
```text
garbled screen text, unreadable UI letters, distorted hands, extra fingers, deformed fingers tapping, flickering solar panel moire, broken glass reflections, drone propeller shadow, abrupt jump cut, warped building geometry, smoky sky, watermark, text overlay, cartoon CGI
```

---

### Clip 3 (`4:15 - 4:23` in Video 1 | Save as `broll_clip3.mp4`)
**Theme:** *Executive Global Buyer Trust and Industrial Leadership*  
**Timeline Window:** `4:15 - 4:23` (`Duration: 8.0s` | `16:9` | `1920x1080` | `24/60 fps`)

- **Lens & Optics:** `50mm anamorphic prime lens at f/2.0`, natural executive portrait perspective with smooth skyline background separation and zero wide-angle distortion.
- **Camera Movement:** Subtle lateral slider arc from left to right paired with a gentle `5%` dolly push-in across a polished walnut and glass conference table over 8 seconds.
- **Lighting Design:** Soft directional window key light (`5500K`) through sheer architectural louvers overlooking a modern Dhaka skyline, balanced by a warm overhead linear LED diffuser (`4000K`) and natural table bounce.
- **Color Grade:** Refined executive neutral-warm cinema LUT (`BT.709`): tailored charcoal and navy suiting, natural South Asian, European, and Japanese skin tones, and crisp sapphire horizon light.

**Copy-Paste Positive Prompt (Google Flow / Veo):**
```text
Photorealistic 8-second 16:9 cinema shot inside a sunlit high-floor Dhaka corporate boardroom overlooking a clean modern city and green industrial horizon, filmed on a 50mm anamorphic prime lens at f/2.0 with a slow left-to-right slider arc and gentle push-in. Around a polished walnut conference table, senior Bangladeshi conglomerate and textile executives in tailored dark suits calmly present a sleek flat tablet showing clean minimalist green verification check icons (no readable text) to visiting European and Japanese apparel sourcing executives seated across from them. The European and Japanese buyers look up from the clean visual summary and nod in genuine confidence and mutual respect. Soft 5500K floor-to-ceiling window daylight balanced with warm 4000K architectural ceiling fill, refined broadcast commercial color grade, authentic expressions, natural hand posture resting on table.
```

**Copy-Paste Negative Prompt:**
```text
garbled text, fake letters on tablet or wall, distorted hands, mutated fingers, awkward handshake morphing, uncanny valley faces, blinking glitches, stock photo cheesy grins, harsh flash lighting, watermark, subtitles, oversaturated colors
```

---

### 1.2 Exact Tested 1-Line FFmpeg Command to Splice All 3 Clips into Video 1

After downloading the 3 clips from Google Flow, place them inside `deliverables/videos/` named:
- `broll_clip1.mp4`
- `broll_clip2.mp4`
- `broll_clip3.mp4`

Run this **single 1-line command** from the repository root:

```bash
ffmpeg -y -i deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4 -i deliverables/videos/broll_clip1.mp4 -i deliverables/videos/broll_clip2.mp4 -i deliverables/videos/broll_clip3.mp4 -filter_complex "[1:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1,fps=60,tpad=stop_mode=clone:stop_duration=0.5,trim=0:8,setpts=PTS-STARTPTS,subtitles='deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.srt':force_style='FontName=Noto Sans Bengali,FontSize=18,PrimaryColour=&H00FFFFFF,Outline=0,Shadow=2,BackColour=&H90000000,BorderStyle=4,MarginV=26',format=yuva420p,fade=t=out:st=7.65:d=0.35:alpha=1[c1];[2:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1,fps=60,tpad=stop_mode=clone:stop_duration=0.5,trim=0:8,setpts=PTS-STARTPTS+105/TB,subtitles='deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.srt':force_style='FontName=Noto Sans Bengali,FontSize=18,PrimaryColour=&H00FFFFFF,Outline=0,Shadow=2,BackColour=&H90000000,BorderStyle=4,MarginV=26',format=yuva420p,fade=t=in:st=105:d=0.35:alpha=1,fade=t=out:st=112.65:d=0.35:alpha=1[c2];[3:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1,fps=60,tpad=stop_mode=clone:stop_duration=0.5,trim=0:8,setpts=PTS-STARTPTS+255/TB,subtitles='deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.srt':force_style='FontName=Noto Sans Bengali,FontSize=18,PrimaryColour=&H00FFFFFF,Outline=0,Shadow=2,BackColour=&H90000000,BorderStyle=4,MarginV=26',format=yuva420p,fade=t=in:st=255:d=0.35:alpha=1,fade=t=out:st=262.65:d=0.35:alpha=1[c3];[0:v][c1]overlay=0:0:eof_action=pass:enable='between(t,0,8)'[v1];[v1][c2]overlay=0:0:eof_action=pass:enable='between(t,105,113)'[v2];[v2][c3]overlay=0:0:eof_action=pass:enable='between(t,255,263)',format=yuv420p[vout]" -map "[vout]" -map 0:a:0 -c:v libx264 -profile:v high -level 4.2 -preset medium -crf 16 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -r 60 -c:a copy -movflags +faststart deliverables/videos/Video1_Executive_Pitch_and_Demo_BN_FlowMaster.mp4 && mv deliverables/videos/Video1_Executive_Pitch_and_Demo_BN_FlowMaster.mp4 deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4
```

**Key properties of this splice command:**
1. **Strips AI B-roll audio automatically:** Only `-map 0:a:0 -c:a copy` is mapped, keeping the 48 kHz studio voiceover, ambient underscore, and outro chime untouched.
2. **Locks exact frame count to `[0:v]`:** Time-shifted `overlay` (`0..8s`, `105..113s`, `255..263s`) keeps `0.000s` duration drift even if Google Flow exports a `24 fps` or `7.96s` file.
3. **Preserves bilingual captions and smooth transitions:** Renders the matching `.srt` lines onto the three 8-second B-roll windows and blends each boundary with a `0.35s` alpha cross-dissolve in `BT.709` `60.000 fps` output.

---

## Section 2: Complete Time-Coded ~5-Minute Bilingual (`বাংলা + English`) Voiceover Scripts

Both scripts enforce strict **1:1 Spoken-to-Caption Parity**, **zero em-dashes**, **clean institutional branding**, **plain everyday Bengali definitions of every technical and business term**, and bounded engineering statements without personal or university identifiers.

### 2.0 `SPOKEN_EXPAND` Pronunciation Map (For Neural TTS & Teleprompter)

| Display Token in `.srt` / Slide | Spoken Expansion for TTS / Teleprompter |
| :--- | :--- |
| `$38.7B` | `38.7 billion dollar` |
| `$8,000` / `BDT 9.6L` | `8 thousand dollar বা 9.6 lakh টাকা` |
| `$38,000` / `BDT 45.6L` | `38 thousand dollar বা 45.6 lakh টাকা` |
| `$16,000/yr` / `BDT 19.2L` | `16 thousand dollar বা 19.2 lakh টাকা` |
| `$70,000` / `BDT 84.0L` | `70 thousand dollar বা 84 lakh টাকা` |
| `424 kWp` | `424 kilowatt peak` |
| `4 != 5` | `4 not equal to 5` |
| `~9 ms` / `~1 ms` | `9 millisecond` / `1 millisecond` |
| `বাংলা \| EN` | `বাংলা ও English` |

---

### 2.1 VIDEO 1 SCRIPT: Executive Overview, Bilingual Software Walkthrough, Constraints & Budget
- **Target Output:** `deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4`  
- **Target Duration:** `~290 seconds` (`4:50`, under 5:00)  
- **Default Neural Voice (`edge_tts`):** `bn-BD-PradeepNeural` (`rate="+2%"`, mastered at `48 kHz` to `-13.4 dBFS` active RMS)  
- **Tone:** Clear, institutional, executive-friendly Bengali explaining every concept in plain everyday language.

#### Video 1 Scene-by-Scene Master Script (`0:00 - 4:50`)

**[Scene 01 | `0:00 - 0:08` | Duration: `8.0s` | Visual: Flow Clip 1 (`broll_clip1.mp4`) -> Cut to Slide 01 Cover at `0:06.5`]**
> Breadcrumbs হলো তৈরি পোশাক ও টেক্সটাইল কারখানার জন্য একটি এন্টারপ্রাইজ কমপ্লায়েন্স ও নথি যাচাইকরণ প্ল্যাটফর্ম।

**[Scene 02 | `0:08 - 0:36` | Duration: `28.0s` | Visual: Slide 02 (`02 THE PROBLEM` - Audit Repetition & Withheld-Register Blind Spot)]**
> বাংলাদেশের প্রায় 38.7 billion dollar পোশাক রপ্তানি খাতে দুটি বড় কমপ্লায়েন্স চ্যালেঞ্জ রয়েছে। প্রথমত, ITC ও SLCP-র তথ্য অনুযায়ী, একাধিক আন্তর্জাতিক বায়ারের আলাদা অডিটে প্রতি বছর বিপুল কর্মঘণ্টা ও ব্যয় নষ্ট হয়। দ্বিতীয়ত, একটি মাসে ৫টি বেতন রেজিস্টার তৈরি করে অডিটে ৪টি দেখিয়ে ১টি গোপন রাখা হলে প্রচলিত Excel বা সাধারণ হ্যাশ যাচাইয়ে সেই অনুপস্থিত ফাইলটি ধরা পড়ে না।

**[Scene 03 | `0:36 - 1:02` | Duration: `26.0s` | Visual: Slide 03 (`03 MARKET & URGENCY` - 300+ LEED Factories & 2026-2029 Mandates)]**
> বাংলাদেশে ৩০০টির বেশি LEED সবুজ কারখানা রয়েছে, যার ১৩০টির বেশি LEED Platinum। তবে স্থির সনদপত্র দিয়ে গত মাসের ETP, সোলার বিদ্যুৎ বা ওভারটাইম খাতার পূর্ণতা প্রমাণ করা যায় না। ২০২৭ থেকে ২০২৮ সালে ইউরোপের EU Digital Product Passport (অর্থাৎ পণ্যের ডিজিটাল তথ্য যাচাই নিয়ম), EU CSDDD এবং যুক্তরাষ্ট্রের UFLPA নিয়মের কারণে দ্রুত ও বিশ্বাসযোগ্য মাসিক প্রমাণ জরুরি হয়ে উঠেছে।

**[Scene 04 | `1:02 - 1:26` | Duration: `24.0s` | Visual: Slide 04 (`04 HOW IT WORKS`) -> Smooth Dissolve to Slide 05 (`05 HYBRID ARCHITECTURE`)]**
> Breadcrumbs-এর Two-Plane Hybrid Architecture-এ মূল ডেটা, কর্মীদের NID, বেতন ও উৎপাদন খরচ কারখানার নিজস্ব AES-Fernet এনক্রিপ্টেড Private Vault-এ (অর্থাৎ স্থানীয় তালাবদ্ধ ডেটাবেজে) বাংলাদেশের ভেতরেই থাকে, যা Bangladesh Personal Data Protection Ordinance 2026 মেনে চলে। আর শেয়ার্ড Permissioned Ledger-এ যায় শুধু ডিজিটাল ফিঙ্গারপ্রিন্ট বা SHA-256 Merkle root এবং মাসিক Period Seal।

**[Scene 05 | `1:26 - 1:45` | Duration: `19.0s` | Visual: Software UI Tour Part 1 (`Login.tsx` 1-Click Sign-In -> `বাংলা | EN` Toggle -> `LoomFloor.tsx` -> `Upload.tsx`)]**
> সফটওয়্যারে রয়েছে ১-ক্লিক পাইলট সাইন-ইন এবং তাৎক্ষণিক বাংলা ও English ভাষা পরিবর্তনের সুবিধা। কারখানার ক্লার্ক এক ক্লিকেই payroll, RSC safety, ZDHC chemical, maintenance, production ও ESG এই ৬ ধরনের CSV ফাইল আপলোড করেন, যা সাধারণ CPU-তে ~1 millisecond-এ প্রাথমিক অসঙ্গতি যাচাই শেষে মাস শেষে সিল করা হয়।

**[Scene 06 | `1:45 - 1:53` | Duration: `8.0s` | Visual: Flow Clip 2 (`broll_clip2.mp4` - DEPZ Savar 424 kWp Rooftop Solar & Zero-Stoppage Floor)]**
> DEPZ সাভারের Gunze United-এর 424 kilowatt peak রুফটপ সোলার ও UPGD স্টিম ডেটাও প্রোডাকশন লাইন না থামিয়েই মাসিক সিলে যুক্ত হয়।

**[Scene 07 | `1:53 - 2:24` | Duration: `31.0s` | Visual: Software UI Tour Part 2 (`Lightbox.tsx` Single-Column Grant -> `CompletenessChecker.tsx` `4 != 5` -> `EnterpriseSync.tsx` & `Observatory.tsx`)]**
> Buyer Lightbox-এ আন্তর্জাতিক বায়ার যখন শুধু একটি অনুমোদিত কলাম, যেমন net pay বা chemical CAS নম্বর যাচাই করেন, সার্ভার স্তর থেকেই কর্মীদের নাম ও পরিচয় বাদ দেওয়া হয়। Completeness Check চালালে ৫টি সিল করা রেজিস্টারের বদলে ৪টি দেখালে সরাসরি গাণিতিক অমিল ধরা পড়ে। এক ক্লিকেই EU DPP JSON পাসপোর্ট ডাউনলোড করা যায় এবং সরকারি নিয়ন্ত্রক সংস্থা DIFE কোনো ব্যক্তিগত তথ্য না দেখেই লেজার চেইন যাচাই করতে পারে।

**[Scene 08 | `2:24 - 2:58` | Duration: `34.0s` | Visual: Slide 06 (`06 BENEFITS, CONSTRAINTS & MITIGATIONS`)]**
> সিস্টেমের প্রকৌশলগত সীমাবদ্ধতা ও তার প্রতিরক্ষা ব্যবস্থাও স্পষ্টভাবে নির্ধারিত। প্রথমত, আপলোডের আগেই ফ্লোরের কোনো ঘটনা খাতায় না তুললে শুধু ক্রিপ্টোগ্রাফি তা ধরতে পারে না; তাই Commit-Reveal দৈবচয়নে নির্বাচিত external witness স্বাক্ষর এবং বিদ্যুৎ ও উৎপাদনের সাথে payroll ক্রস-চেক যুক্ত রয়েছে। দ্বিতীয়ত, ১৮ কিলোবাইটের CPU ট্রায়াজ মডেল ৫ থেকে ১০ শতাংশ সাধারণ ফাইলেও সতর্কতা দিতে পারে, তাই একে চূড়ান্ত প্রমাণ নয় বরং মানুষের পর্যালোচনা অগ্রাধিকারের জন্য রাখা হয়েছে। তৃতীয়ত, পাইলটের Python ইঞ্জিন ফেজ ৩-এ Hyperledger Fabric-এ উন্নীত করা যায়।

**[Scene 09 | `2:58 - 3:30` | Duration: `32.0s` | Visual: Slide 07 (`07 4-MONTH ROLLOUT` - 16-Week Phased Deployment)]**
> ৪ মাস বা ১৬ সপ্তাহের ধাপে ধাপে বাস্তবায়ন পরিকল্পনায় কোনো প্রোডাকশন লাইন থামাতে হয় না। প্রথম ৪ সপ্তাহে আনুমানিক 8 thousand dollar বা ৯.৬ লাখ টাকায় Gunze United অথবা একটি LEED Platinum ইউনিটে ৩০ মিনিটের বাংলা প্রশিক্ষণে শ্যাডো পাইলট চলে। ৪র্থ সপ্তাহের মূল্যায়ন শেষে ২য় ও ৩য় মাসে Comilla Spinning এবং United Rotospin-সহ ৪টি কারখানায় মাসিক সিল চালু হয় এবং ৪র্থ মাসে Buyer ও BGMEA সিঙ্ক যুক্ত হয়।

**[Scene 10 | `3:30 - 4:15` | Duration: `45.0s` | Visual: Slide 08 (`08 COMMERCIAL POSITIONING`) -> Cut at `3:48` to Slide 09 (`09 BUDGET & OPERATIONAL SENSITIVITY`)]**
> অবকাঠামোগত ব্যয় স্বচ্ছ ও নিয়ন্ত্রিত, কারণ এতে কোনো GPU বা পাবলিক ব্লকচেইন গ্যাস ফি নেই। ৪টি কারখানার জন্য প্রথম বছরের আনুমানিক বাজেট 38 thousand dollar বা ৪৫.৬ লাখ টাকা, আর পরবর্তী বছরগুলোতে হোস্টিং ও সাপোর্ট ব্যয় বছরে আনুমানিক 16 thousand dollar বা কারখানা প্রতি মাসে ৩৩৩ ডলার। উদাহরণস্বরূপ, ম্যানুয়াল অডিট প্রস্তুতির কর্মঘণ্টা ৪০ থেকে ৫০ শতাংশ কমে আসা, নথিজনিত শিপমেন্ট বিলম্ব হ্রাস এবং রপ্তানি অর্ডার ধরে রাখার মাধ্যমে বাস্তবসম্মত পরিচালনাগত সাশ্রয় পাওয়া সম্ভব।

**[Scene 11 | `4:15 - 4:23` | Duration: `8.0s` | Visual: Flow Clip 3 (`broll_clip3.mp4` - Executive Boardroom Global Buyer Trust)]**
> ইউনাইটেড গ্রুপ বোর্ড, ইউরোপীয় ও জাপানি বায়ার, BGMEA এবং নিয়ন্ত্রক সংস্থার সামনে এটি একটি নির্ভরযোগ্য ও যাচাইযোগ্য মানদণ্ড স্থাপন করে।

**[Scene 12 | `4:23 - 4:50` | Duration: `27.0s` | Visual: Slide 10 (`10 IMPACT & UN SDGs` - SDGs 8, 9, 12, 13 & Pilot Next Step) -> `4:44` Clean Wordmark Outro + Chime]**
> এই প্ল্যাটফর্ম জাতিসংঘের SDG 8 শোভন কর্মপরিবেশ, SDG 9 টেকসই শিল্প উদ্ভাবন, SDG 12 দায়িত্বশীল উৎপাদন এবং SDG 13 জলবায়ু পদক্ষেপকে সহায়তা করে। প্রথম পাইলট কারখানা নির্বাচন করে ৪ সপ্তাহের শ্যাডো পাইলট শুরু করার মাধ্যমে পুরো প্রক্রিয়া বাস্তবে যাচাই করা সম্ভব। ধন্যবাদ।

---

### 2.2 VIDEO 2 SCRIPT: Plain-Bengali Technical & Cryptographic Data Flow Walkthrough
- **Target Output:** `deliverables/videos/Video2_Technical_System_Flow_Walkthrough_BN.mp4`  
- **Target Duration:** `~290 seconds` (`4:50`, under 5:00)  
- **Default Neural Voice (`edge_tts`):** `bn-BD-PradeepNeural` (`rate="+2%"`, mastered at `48 kHz` to `-13.4 dBFS` active RMS)  
- **Tone:** Crisp systems-engineering clarity in accessible Bengali, explaining every technical concept in everyday language as data travels from CSV upload to stakeholder sync.

#### Video 2 Scene-by-Scene Master Script (`0:00 - 4:50`)

**[Scene 01 | `0:00 - 0:24` | Duration: `24.0s` | Visual: Animated Hybrid Architecture Split Diagram (Centralized Vault vs. Permissioned Consortium Ledger)]**
> Breadcrumbs প্ল্যাটফর্মে একটি সাধারণ CSV ফাইল আপলোড থেকে শুরু করে অফ-চেইন AES-Fernet Private Vault, অন-চেইন X.509 ক্রিপ্টোগ্রাফি, CPU অসঙ্গতি ট্রায়াজ এবং ৫টি স্টেকহোল্ডার রোলের ডেটা সিঙ্ক কীভাবে কাজ করে তা প্রতিটি ধাপে সাজানো। পুরো ব্যবস্থাটি দুটি আলাদা স্তরে বিভক্ত, যাতে কর্মীদের ব্যক্তিগত তথ্য স্থানীয় কারখানা ডেটাবেজেই থাকে এবং শেয়ার্ড লেজারে না যায়।

**[Scene 02 | `0:24 - 0:58` | Duration: `34.0s` | Visual: `Upload.tsx` CSV Drop -> 25-Feature Vector Inspector -> Salted SHA-256 Merkle Tree Animation]**
> প্রথম ধাপে কারখানার ক্লার্ক বাংলা অথবা English ইন্টারফেসে ৬টি স্কিমার যেকোনো একটি, যেমন payroll register বা ESG utility log আপলোড করেন। সিস্টেম প্রথমে তারিখ ও সংখ্যার ফরম্যাট একক নিয়মে সাজায় (Normalization) এবং কর্মীর নাম ছাড়াই ২৫টি পরিসংখ্যানগত বৈশিষ্ট্য বের করে। এরপর প্রতিটি সারির সাথে একটি আলাদা 128-bit র‍্যান্ডম কোড বা Cryptographic Salt যুক্ত হয়, যাতে কেউ সাধারণ বেতন সংখ্যা অনুমান করে মূল তথ্য বের করতে না পারে। সব সারির হ্যাশ মিলিয়ে তৈরি হয় একটি ৬৪ ক্যারেক্টারের SHA-256 Merkle root।

**[Scene 03 | `0:58 - 1:34` | Duration: `36.0s` | Visual: Vault SQLite/PostgreSQL Envelope View vs. `LedgerExplorer.tsx` Execute-Order-Validate Transaction Lifecycle]**
> দ্বিতীয় ধাপে ডেটা দুটি স্তরে আলাদা হয়। মূল সারির তথ্য ও 128-bit salt কারখানার স্থানীয় SQLite বা PostgreSQL ভল্টে AES-Fernet এনক্রিপশনে তালাবদ্ধ থাকে। আইনি প্রয়োজনে কোনো কর্মীর ডেটা মুছতে হলে এনক্রিপশন চাবি বা salt মুছে দিলেই crypto-shredding সম্পন্ন হয়, আর লেজারের হ্যাশ অটুট থাকে। অন-চেইনে `doccustody` চেইনকোডে যায় কেবল Merkle root এবং নন-PII মেটাডেটা। প্রতিটি লেনদেন X.509 RSA-3072-PSS সার্টিফিকেট দিয়ে ~0.048 millisecond-এ যাচাই হয়ে ৫-নোডের Raft অর্ডারিং কোয়োরামে যুক্ত হয়।

**[Scene 04 | `1:34 - 2:02` | Duration: `28.0s` | Visual: `Screening.tsx` 18 KB CPU MLP Telemetry + `WitnessPanel.tsx` Commit-Reveal Assignment]**
> তৃতীয় ধাপে কাজ করে এমবেডেড CPU ট্রায়াজ মডেল এবং উইটনেস প্রোটোকল। মাত্র ১৮ কিলোবাইট বা ৩ হাজার ৭৯৬ প্যারামিটারের এই নিউরাল নেটওয়ার্ক কোনো GPU ছাড়াই ~1 millisecond-এ প্রতিটি ফাইল স্ক্রিন করে এবং ৫ শতাংশ ফলস-অ্যালার্ম বাজেটে ~৭৪.৫ শতাংশ একক-নথির অসঙ্গতি চিহ্নিত করে মানুষের রিভিউ অগ্রাধিকার ঠিক করে। পাশাপাশি Commit-Reveal যৌথ দৈবচয়নের মাধ্যমে নিরপেক্ষ বাহ্যিক উইটনেস নির্ধারিত হয়; ভুয়া তথ্যে স্বাক্ষর প্রমাণিত হলে ৮০০ রেপুটেশন পয়েন্ট কাটা পড়ে।

**[Scene 05 | `2:02 - 2:36` | Duration: `34.0s` | Visual: `Periods.tsx` & `SealActions.tsx` - `seal_period` (`record_count` + `records_root`) & 3-Step `reopen -> commit -> amend`]**
> চতুর্থ ধাপ হলো মাস সমাপনী Period Seal। মাস শেষে `seal_period` ফাংশনটি phantom-read সুরক্ষিত স্ক্যান চালিয়ে ঐ মাসের মোট `record_count` এবং সব ফাইল আইডির `records_root` অন-চেইনে লক করে। সিল বন্ধ হওয়ার পর কোনো নীরব পরিবর্তন গৃহীত হয় না। বাস্তব কারণে দেরিতে কোনো বৈধ রিপোর্ট এলে ৩-ধাপের স্বচ্ছ সংশোধন প্রক্রিয়া চলে: লিখিত কারণসহ `reopen_seal`, নতুন ফাইল `commit_record`, এবং `amend_seal`, যা আগের প্রতিটি সংস্করণ স্থায়ী ইতিহাসে সংরক্ষণ করে।

**[Scene 06 | `2:36 - 3:16` | Duration: `40.0s` | Visual: `Access.tsx` -> `Lightbox.tsx` -> `VerifyResult.tsx` -> `CompletenessChecker.tsx` Catching `4 != 5`]**
> পঞ্চম ধাপে আন্তর্জাতিক বায়ার ও অডিটর যাচাই সম্পন্ন করেন। কারখানা নির্দিষ্ট মেয়াদে শুধু একটি কলামের, যেমন `net_pay_bdt`, অন-চেইন অ্যাক্সেস অনুমোদন দেয়। সার্ভার-সাইড রিডাকশন মডিউল ডেটা পাঠানোর আগেই কর্মীর নাম, আইডি এবং ব্যাংক অ্যাকাউন্ট বাদ দিয়ে দেয়। বায়ার ঐ একক সেল, তার salt ও Merkle sibling path মিলিয়ে অন-চেইনে Verification Receipt সংরক্ষণ করেন। উদাহরণস্বরূপ, কোনো মাসে ৫টি রেজিস্টার সিল করে ৪টি শেয়ার করলে Completeness Check সাথে সাথেই `4 not equal to 5` অমিল চিহ্নিত করে।

**[Scene 07 | `3:16 - 3:58` | Duration: `42.0s` | Visual: `Anchor.tsx` & `ThreeChecks.tsx` - RSA-3072 Accumulator (`9.05 ms` PoE), Bezout Absence Proof & VDF Delay Proof]**
> ষষ্ঠ ধাপে বহু কারখানার শত শত নথি দ্রুত যাচাই করতে কাজ করে `anchor` চেইনকোডের RSA-3072 Accumulator। Hash-to-prime পদ্ধতিতে পুরো এপোকের তথ্য মাত্র ৩৮৪ বাইটের ধ্রুবক স্টেটে সংকুচিত হয়, যা অন-চেইন স্টোরেজ ১২.৬ গুণ কমায়। Wesolowski Proof of Exponentiation ব্যবহার করে ৫০০টি নথির ব্যাচ ~9.05 millisecond-এ যাচাই হয়, যা পুনঃগণনার চেয়ে ৪০৩ গুণ দ্রুত। কোনো সার্টিফিকেট কখনো জমা পড়েনি তা প্রমাণ করে Bezout non-membership witness। আর Wesolowski VDF সিকোয়েনশিয়াল স্কয়ারিং ও স্বাক্ষরিত EpochDigest সময়ের ক্রম নিশ্চিত করে। Three-Check Rule একা অ্যাকিউমুলেটর ট্র্যাপডোরের অপব্যবহার রোধ করে।

**[Scene 08 | `3:58 - 4:26` | Duration: `28.0s` | Visual: `GateDecision.tsx` & `ModelRegistry.tsx` - 3-of-5 Continuity Gate (`gamma`, `tau`, `sigma`)]**
> সপ্তম ধাপে শেয়ার্ড ট্রায়াজ মডেলের নিরাপদ আপডেট নিয়ন্ত্রণ করে `fedmodel` চেইনকোডের 3-of-5 Continuity Gate। রাউন্ড শুরুর আগেই বেঞ্চমার্ক হ্যাশ সিল করা হয়। নতুন আপডেট অনুমোদিত হতে হলে ৫টির মধ্যে অন্তত ৩টি স্বতন্ত্র সংস্থার স্বাক্ষরিত মূল্যায়নে নতুন টাস্কের উন্নতি `gamma` সীমা পূরণ করতে হয়, পুরনো প্রতিটি টাস্কের একক রাউন্ড অবনতি `tau`-এর নিচে থাকতে হয়, এবং সর্বোচ্চ মান থেকে ক্রমপুঞ্জিত অবনতি `sigma` সীমার ভেতরে থাকতে হয়।

**[Scene 09 | `4:26 - 4:50` | Duration: `24.0s` | Visual: `EnterpriseSync.tsx` 5-Role Delta Stream & `Observatory.tsx` Zero-PII HTTP 403 Boundary -> Clean Technical Outro]**
> অষ্টম ও শেষ ধাপে `/api/enterprise/sync/slice` এবং `/sync/export` এন্ডপয়েন্টের মাধ্যমে ৫টি ভূমিকা কেবল তাদের অনুমোদিত ডেটা স্লাইস সিঙ্ক করে। Factory পায় নিজস্ব ভল্ট ও সিল, Buyer পায় অনুমোদিত কলাম প্রমাণ ও EU DPP পাসপোর্ট, Auditor পায় অডিট স্কোপ, BGMEA পায় কনসোর্টিয়াম গভর্ন্যান্স, এবং DIFE Regulator পায় কোনো ব্যক্তিগত তথ্য ছাড়াই ব্লক ও এপোক হেডার। ধন্যবাদ।

---

## Section 3: Step-by-Step Instructions to Record & Drop In a Custom Presenter Voiceover

Both videos ship pre-mastered with Bangladeshi neural narration (`bn-BD-PradeepNeural`). To swap in a live recorded presenter voiceover (`.wav` or `.m4a`), follow these steps:

### Step 1: Record Clean Raw Audio (`.wav` or `.m4a`)
1. Record in a quiet room holding your microphone or recorder (`Voice Memos` Lossless / High Quality `.m4a` or `48 kHz .wav`) `15 to 20 cm` off-axis from your mouth to reduce `প/ফ/ব` plosives.
2. Read naturally from Section 2.1 (Video 1) or Section 2.2 (Video 2), pausing cleanly for `~1.0 second` between scenes.
3. Save the raw recording inside `deliverables/videos/` as:
   - `presenter_vo_video1_raw.m4a` (or `.wav`)
   - `presenter_vo_video2_raw.m4a` (or `.wav`)

### Step 2: Run the 48 kHz Broadcast Vocal Polish Command
Apply high-pass rumble removal, vocal EQ/compression, and `-15.0 LUFS` loudness normalization:

```bash
ffmpeg -y -i deliverables/videos/presenter_vo_video1_raw.m4a -af "highpass=f=75,anequalizer=c0 f=155 w=140 g=2.0 t=1|c0 f=285 w=180 g=-2.2 t=1|c0 f=3100 w=1200 g=2.4 t=1|c0 f=6800 w=1500 g=-1.6 t=1,agate=threshold=-45dB:ratio=3:attack=4:release=150,acompressor=threshold=-21dB:ratio=2.8:attack=8:release=115:makeup=3dB,loudnorm=I=-15.0:TP=-1.2:LRA=7" -ar 48000 -ac 2 -c:a pcm_s16le deliverables/videos/presenter_vo_video1_master48k.wav
```

*(For Video 2, substitute `presenter_vo_video2_raw.m4a` and `presenter_vo_video2_master48k.wav`.)*

### Step 3: Lossless Drop-In Audio Replacement (When Pacing Matches Scene Windows)
When spoken timings match the scene cuts, replace the audio stream without re-encoding video:

```bash
ffmpeg -y -i deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4 -i deliverables/videos/presenter_vo_video1_master48k.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -shortest -movflags +faststart deliverables/videos/Video1_Executive_Pitch_and_Demo_BN_CustomVO.mp4 && mv deliverables/videos/Video1_Executive_Pitch_and_Demo_BN_CustomVO.mp4 deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4
```

*(For Video 2, target `deliverables/videos/Video2_Technical_System_Flow_Walkthrough_BN.mp4` with `presenter_vo_video2_master48k.wav`.)*
