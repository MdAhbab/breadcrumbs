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

## Section 2: Complete Scene-by-Scene Voiceover Scripts (`বাংলা + English`)

Full standalone teleprompter copy is also saved in `deliverables/Voiceover_Scripts_5Min_Videos.md`. Both scripts enforce 1:1 spoken-to-caption parity, zero em-dashes, clean typographic wordmark branding, and plain everyday Bengali definitions of every technical and business term.

### 2.1 VIDEO 1 SCRIPT: Executive Pitch & Bilingual Software Overview (`11 Scenes`, `04:47`)
- **Target Output:** `deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4`

1. **Scene 01 (`00:00 - 00:26` | RMG Export Scale & 300+ LEED Green Factories):**  
   বাংলাদেশের তৈরি পোশাক খাত, অর্থাৎ RMG, বছরে প্রায় ৩৮.৭ বিলিয়ন ডলার রপ্তানি করে, যা মোট জাতীয় রপ্তানির ৮০ শতাংশের বেশি। বর্তমানে দেশে তিন শতাধিক LEED পরিবেশবান্ধব কারখানা রয়েছে, যার মধ্যে ১৩০টির বেশি LEED Platinum। LEED Platinum হলো পরিবেশবান্ধব কারখানার সর্বোচ্চ সনদ। এই বিশাল সবুজ বিনিয়োগ ধরে রাখতে এখন বৈশ্বিক ক্রেতারা শুধু স্থির সনদ নয়, প্রতি মাসের যাচাইযোগ্য প্রমাণ চাইছেন।
2. **Scene 02 (`00:27 - 00:55` | Duplicate Audits & Missing-Register Problem):**  
   প্রতিটি রপ্তানিমুখী কারখানাকে বছরে ৫ থেকে ১২ বার একই কমপ্লায়েন্স অডিট দিতে হয়। এতে শত শত কর্মঘণ্টা এক্সেল ও কাগজপত্র গোছাতে ব্যয় হয়। আরও বড় ঝুঁকি হলো Missing Register বা অনুপস্থিত খাতা সমস্যা। কোনো কারখানা মাসে ৫টি রেজিস্টার তৈরি করে অডিটে ৪টি দেখালে, প্রচলিত পদ্ধতি সেই বাদ পড়া ফাইল ধরতে পারে না। ইউরোপের আসন্ন EU Digital Product Passport বা DPP এবং CSDDD নিয়মে, প্রতি মাসের ধারাবাহিক প্রমাণ বাধ্যতামূলক হচ্ছে।
3. **Scene 03 (`00:55 - 01:20` | CSV Selection, Digital Hash & Secret Row Salt):**  
   ব্রেডক্রাম্বস এন্টারপ্রাইজ প্ল্যাটফর্ম এই জটিলতা সহজভাবে সমাধান করে। ফ্যাক্টরি বেতন, নিরাপত্তা বা কেমিক্যাল রেজিস্টারের CSV নির্বাচন করলে, প্রতিটি সারির জন্য একটি Digital Hash বা ডিজিটাল আঙুলের ছাপ তৈরি হয়। এটি ফাইলের তথ্য থেকে তৈরি একটি সংক্ষিপ্ত গাণিতিক কোড; একটি মাত্র সংখ্যা বদলালেই কোডটি বদলে যায়। প্রতিটি সারিতে আলাদা গোপন Row Salt যুক্ত থাকায়, বাইরের কেউ সংখ্যাটি অনুমান করতে পারে না।
4. **Scene 04 (`01:20 - 01:52` | Private Vault vs. Permissioned Ledger & Monthly Period Seal):**  
   তথ্যের গোপনীয়তা রক্ষায় ব্রেডক্রাম্বস দুই স্তরের কাঠামো ব্যবহার করে: Private Vault এবং Permissioned Ledger। মূল বেতন, কর্মীর নাম ও এনআইডি কারখানার নিজস্ব সার্ভারে সুরক্ষিত থাকে, আর শেয়ার্ড লেজারে যায় শুধু ৩২ বাইটের সংক্ষিপ্ত যাচাই কোড। মাস শেষে কারখানা Monthly Period Seal বা মাস সমাপনী সিল দেয়। এতে মাসের মোট ফাইল সংখ্যা লক হয়ে যায়, ফলে কোনো নথি গোপন রাখলে গণনায় ধরা পড়ে। প্রকৃত দেরিতে আসা নথির জন্য রয়েছে স্বচ্ছ সংশোধন রেকর্ড, যেখানে পুনরায় খোলা ও যুক্ত করার ইতিহাস সব পক্ষ দেখতে পায়।
5. **Scene 05 (`01:52 - 02:16` | Bilingual Factory Dashboard, 7 CSV Templates & 18 KB CPU Triage):**  
   সফটওয়্যারটির ইন্টারফেস এক ক্লিকে বাংলা ও ইংরেজি দুই ভাষাতেই চলে। ফ্যাক্টরি ড্যাশবোর্ডে প্রকাশিত নথি, সক্রিয় অনুমতি ও সিল বাকি মাসের তালিকা দেখা যায়। আপলোড স্ক্রিনে বেতন, নিরাপত্তা, কেমিক্যাল ও LEED সহ ৭টি প্রস্তুত CSV টেমপ্লেট রয়েছে। পাশাপাশি ১৮ কিলোবাইটের CPU ট্রায়াজ মডেল প্রায় ১ মিলিসেকেন্ডে প্রাথমিক অসঙ্গতি চিহ্নিত করে মানব পর্যালোচনায় সহায়তা করে।
6. **Scene 06 (`02:16 - 02:41` | Buyer Single-Column Portal & Completeness Check `23 vs. 24`):**  
   বায়ার পোর্টালে আন্তর্জাতিক ক্রেতা পুরো বেতন শীট না চেয়ে, শুধু নির্দিষ্ট একটি কলাম, যেমন নিট বেতন বা কেমিক্যাল কোড চান। কারখানা অনুমোদন দিলে ক্রেতা শুধু সেই কলামের সংখ্যা ও প্রমাণ দেখেন; কর্মীর নাম ও ব্যক্তিগত পরিচয় সম্পূর্ণ আড়ালে থাকে। মাসিক সম্পূর্ণতা যাচাই ট্যাব সিলকৃত মোট নথির সাথে প্রদর্শিত নথি মেলায়। ২৪টি সিলকৃত নথির মধ্যে ২৩টি দেখালে ঘাটতি তাৎক্ষণিক ধরা পড়ে।
7. **Scene 07 (`02:41 - 03:06` | Auditor Batch Check, Consortium 3-of-5 Gate, Regulator & Sync Passport):**  
   স্বাধীন অডিটর এক ক্লিকে ব্যাচ যাচাইয়ে প্রত্যয়ন স্বাক্ষর করেন, যা RSA অ্যাকিউমুলেটরে শত শত নথি প্রায় ৯ মিলিসেকেন্ডে যাচাই করে। কনসোর্টিয়াম প্যানেলে সদস্য অনুমোদন ও এআই মান নিয়ন্ত্রণে ৩-অব-৫ ভোটিং চালু থাকে। রেগুলেটর ড্যাশবোর্ডে ব্যক্তিগত তথ্য ছাড়াই খাতভিত্তিক সামগ্রিক চিত্র দেখা যায়। আর স্টেকহোল্ডার সিঙ্ক পাতা থেকে ইউরোপীয় EU DPP উপযোগী স্বাক্ষরিত JSON পাসপোর্ট ডাউনলোড করা যায়।
8. **Scene 08 (`03:06 - 03:38` | Operational Benefits, System Boundaries & Mitigations):**  
   ব্রেডক্রাম্বসের মূল সুবিধা হলো কলামভিত্তিক গোপনীয়তা, স্বয়ংক্রিয় অনুপস্থিত নথি শনাক্তকরণ এবং পুনরাবৃত্ত অডিট প্রস্তুতিতে আনুমানিক ৪০ থেকে ৫০ শতাংশ কম ম্যানুয়াল শ্রম। পাশাপাশি প্রযুক্তির বাস্তব সীমাবদ্ধতাও স্পষ্টভাবে বিবেচনায় রাখা হয়েছে। কোনো নথি যদি লেজারে আপলোডই না করা হয়, তা শুধু সফটওয়্যার দিয়ে ধরা যায় না; এর সমাধানে রয়েছে সাক্ষী স্বাক্ষর, ইআরপি সংযোগ ও সরেজমিন অডিট। আর এআই ট্রায়াজ মডেল প্রায় ৭৭ শতাংশ অসঙ্গতি শনাক্ত করে, যা চূড়ান্ত প্রমাণ নয়, বরং মানব পর্যালোচনার সহায়ক।
9. **Scene 09 (`03:38 - 04:04` | 4-Month / 16-Week Rollout & UN SDGs 8, 9, 12, 13):**  
   প্রতিষ্ঠান পর্যায়ে ১৬ সপ্তাহ বা ৪ মাসের ধাপে ধাপে পরিকল্পনা সাজানো হয়েছে। প্রথম মাসে একটি কারখানায় পাইলট ও কর্মী প্রশিক্ষণ, দ্বিতীয় মাসে নিরাপত্তা ও ক্রেতা-অডিটর যাচাই, তৃতীয় মাসে চারটি কারখানায় LEED ইউটিলিটিসহ সম্প্রসারণ, এবং চতুর্থ মাসে কনসোর্টিয়াম গভর্ন্যান্স ও EU DPP পাসপোর্ট হস্তান্তর সম্পন্ন হয়। এই কাঠামো জাতিসংঘের SDG ৮, ৯, ১২ ও ১৩ লক্ষ্যমাত্রার সাথে সরাসরি সামঞ্জস্যপূর্ণ।
10. **Scene 10 (`04:04 - 04:35` | Transparent Cost Estimates & Operational Value):**  
    বাস্তবায়ন ব্যয় সম্পূর্ণ স্বচ্ছ ও আনুমানিক ক্লাউড-সার্ভার হিসাবের ওপর ভিত্তি করে নির্ধারিত। চার সপ্তাহের এক-কারখানা পাইলটের আনুমানিক ব্যয় ৮ হাজার ডলার বা ৯.৬ লাখ টাকা। প্রথম বছরে চারটি ইউনিটে বাস্তবায়নের আনুমানিক ব্যয় ৩৮ হাজার ডলার বা ৪৫.৬ লাখ টাকা। পরবর্তী বছরগুলোতে হোস্টিং ও সাপোর্ট ব্যয় বছরে আনুমানিক ১৬ হাজার ডলার, অর্থাৎ ইউনিটপ্রতি মাসে প্রায় ৩৩৩ ডলার। পুনরাবৃত্ত অডিট প্রস্তুতি সহজ হওয়ায় নথিজনিত শিপমেন্ট বিলম্ব কমে এবং ক্রেতার আস্থা বাড়ে।
11. **Scene 11 (`04:35 - 04:47` | Clean `Breadcrumbs` Wordmark Closing):**  
    তথ্যের গোপনীয়তা রক্ষা করেই গাণিতিক প্রমাণ ও আস্থা অর্জন করুন। ব্রেডক্রাম্বস, বাংলাদেশের পোশাক শিল্পের জন্য যাচাইযোগ্য কমপ্লায়েন্স ও রেকর্ড নিরাপত্তা প্ল্যাটফর্ম।

---

### 2.2 VIDEO 2 SCRIPT: Plain-Bengali Technical & System Flow Walkthrough (`10 Scenes`, `04:46`)
- **Target Output:** `deliverables/videos/Video2_Technical_System_Flow_Walkthrough_BN.mp4`

1. **Scene 01 (`00:00 - 00:26` | CSV Selection, Normalization & Zero-PII 25-Feature Vector):**  
   কারখানার একজন কর্মী যখন Excel বা CSV বেতন তালিকা বা নিরাপত্তা শিট নির্বাচন করেন, তখন প্রথম ধাপেই শুরু হয় Normalization। Normalization অর্থ হলো ভিন্ন ফরম্যাটের তারিখ, কমা-যুক্ত সংখ্যা আর বাড়তি ফাঁকা জায়গাকে একক নিয়মে সাজিয়ে নেওয়া। এরপর সিস্টেম কর্মীর নাম, পরিচয়পত্র বা কারখানার ঠিকানা বাদ দিয়েই ফাইলটি থেকে ২৫টি সংক্ষিপ্ত গাণিতিক সূচক বের করে, যেমন যোগফলের গরমিল, ওভারটাইম অনুপাত এবং তারিখের ধারাবাহিকতা।
2. **Scene 02 (`00:27 - 00:54` | 128-Bit Per-Row Cryptographic Salt & SHA-256 Merkle Root):**  
   ফাইলটি সাজানোর পর প্রতিটি সারির সাথে যুক্ত হয় একটি আলাদা Cryptographic Salt। Cryptographic Salt হলো প্রতিটি সারির জন্য তৈরি ১২৮-বিটের আলাদা গোপন র‍্যান্ডম কোড, যাতে সাধারণ বেতনের অঙ্ক অনুমান করে মূল তথ্য বের করা না যায়। তারপর প্রতিটি সারি ও তার সল্ট মিলিয়ে তৈরি হয় ডিজিটাল ছাপ, আর সব সারির ছাপ ধাপে ধাপে জুড়ে তৈরি হয় একটি ৩২-বাইটের SHA-256 Merkle Root। ফাইলে পরে এক টাকাও বদলালে এই মূল কোড পাল্টে যায়।
3. **Scene 03 (`00:54 - 01:20` | Local AES-Fernet Encrypted Vault vs. Shared Permissioned Ledger):**  
   Breadcrumbs মূল ফাইলকে শেয়ার্ড লেজারে পাঠায় না। কর্মীদের নাম, বেতন, মূল সারি আর গোপন সল্ট থাকে কারখানার নিজস্ব AES-Fernet Encrypted Vault-এ। এই ভল্ট হলো গোপন চাবি দিয়ে তালাবদ্ধ একটি স্থানীয় ডেটাবেজ, যা আইনি প্রয়োজনে চাবি মুছে নিরাপদে অপাঠ্য করে ফেলা যায়। অন্যদিকে শেয়ার্ড লেজারে যায় কেবল ৩২-বাইটের সংক্ষিপ্ত মূল কোড ও ফাইল ধরন বা মাসের মতো সাধারণ তথ্য, ফলে ব্যক্তিগত তথ্য ফ্যাক্টরির সীমানার ভেতরেই থাকে।
4. **Scene 04 (`01:21 - 01:51` | 18 KB CPU Anomaly Triage Model Running in ~1 Millisecond):**  
   স্থানীয় সার্ভারেই পাশাপাশি কাজ করে একটি ১৮ কিলোবাইটের Anomaly Triage Model। এটি মাত্র ১৮ কিলোবাইটের একটি গাণিতিক ছাঁকনি মডেল, যা ব্যয়বহুল GPU ছাড়াই সাধারণ CPU-তে প্রায় ১ মিলিসেকেন্ডে আগের ২৫টি সূচক পরীক্ষা করে। যোগফলের ত্রুটি, বাড়তি ওভারটাইম বা উল্টো তারিখের মতো অস্বাভাবিকতা পেলে এটি মানুষের রিভিউর জন্য সংকেত দেয়। পরীক্ষায় প্রায় ১০ শতাংশ ফলস-অ্যালার্ম হারে এটি প্রায় ৭৭ শতাংশ অসঙ্গতি শনাক্ত করেছে; এটি চূড়ান্ত প্রমাণ নয়, কেবল মানুষের রিভিউ অগ্রাধিকার ঠিক করে।
5. **Scene 05 (`01:51 - 02:20` | Commit-Reveal Witness Selection & MSP Counter-Signature):**  
   বেতন তালিকা বা নিরাপত্তা পরিদর্শনের মতো সংবেদনশীল ফাইলে দ্বিতীয় একটি অনুমোদিত প্রতিষ্ঠানের পাল্টা স্বাক্ষর প্রয়োজন হয়। এখানে ব্যবহৃত হয় Commit-Reveal Seed, যা লটারির মতো যৌথভাবে তৈরি একটি নিরপেক্ষ বীজ সংখ্যা; ফলে কোনো কারখানা নিজের পছন্দমতো অডিটর বেছে নিতে পারে না। নির্বাচিত সাক্ষী ফাইলটি যাচাই করে নিজস্ব MSP দিয়ে স্বাক্ষর করেন। MSP হলো প্রতিটি অংশগ্রহণকারী প্রতিষ্ঠানের অফিসিয়াল ডিজিটাল পরিচয় সনদ, যা প্রতিটি স্বাক্ষরকে প্রাতিষ্ঠানিকভাবে দায়বদ্ধ রাখে।
6. **Scene 06 (`02:20 - 02:47` | Month-End Period Seal & 3-Step Late Amendment):**  
   প্রতি মাস শেষে নির্দিষ্ট কারখানা ও ক্যাটাগরির সব ফাইল মিলিয়ে দেওয়া হয় Month-End Period Seal। Month-End Period Seal অর্থ হলো ওই মাসে মোট কয়টি ফাইল জমা হয়েছে এবং তাদের তালিকা ছাপ কী, তা একসাথে লেজারে লক করে দেওয়া। মাস শেষ হওয়ার পর বৈধ কোনো দেরিতে আসা ফাইল যোগ করতে হলে গোপনে পরিবর্তন করা যায় না; বরং ৩-ধাপের স্বচ্ছ সংশোধন রেকর্ড লাগে: লিখিত কারণসহ Reopen করা, নতুন ফাইল Upload করা, এবং নতুন ভার্সনে Amend করে আবার সিল করা।
7. **Scene 07 (`02:47 - 03:16` | Buyer Single-Column Proof & Completeness Check):**  
   আন্তর্জাতিক বায়ার যখন বেতন যাচাই করতে চান, তখন পুরো ফাইল নয়, কেবল একটি কলাম যেমন Net Pay চাওয়া হয়। কারখানার সার্ভার নিজ থেকেই কর্মীর নাম ও পরিচয় নম্বর বাদ দিয়ে কেবল ওই কলামের মান, সল্ট ও প্রমাণের অংশ পাঠায়। বায়ার সেই ১টি কলামের গাণিতিক প্রমাণ মিলিয়ে লেজারে একটি যাচাই রসিদ লিখে রাখেন। এরপর Completeness Check চালালে, যদি মাসে ৫টি ফাইল সিল হয়ে থাকে আর ৪টি শেয়ার করা হয়, তবে সংখ্যার গরমিল সাথে সাথেই বাদ পড়া ফাইলটি চিহ্নিত করে।
8. **Scene 08 (`03:16 - 03:46` | RSA-3072 Batch Accumulator & Sequential Time-Delay Proof):**  
   শত শত বা হাজারো ফাইল আলাদাভাবে পরীক্ষা করলে সময় বেশি লাগে। তাই ব্যবহৃত হয় RSA Accumulator, যা শত শত ফাইলের প্রমাণকে মাত্র ৩৮৪-বাইটের একটি ছোট সংখ্যায় সংকুচিত করে, যাতে ৫০০টি ফাইলের ব্যাচ প্রায় ৯ মিলিসেকেন্ডে একসাথে যাচাই করা যায়। এটি মূল লেজার রেকর্ডের বিকল্প নয়, বরং দ্রুত যাচাইয়ের সহায়ক। পাশাপাশি থাকে Time-Delay Proof, একটি ধাপে ধাপে গণনার গাণিতিক প্রমাণ, যা তৈরি করতে কয়েক সেকেন্ড লাগে কিন্তু যাচাই হয় ১০ মিলিসেকেন্ডের কমে, ফলে সময়ের ক্রম নিশ্চিত থাকে।
9. **Scene 09 (`03:46 - 04:15` | 3-of-5 Continuity Gate Protecting AI Updates):**  
   সময়ের সাথে নতুন ধরন চেনার জন্য ১৮ কিলোবাইটের এআই মডেল আপডেট করা হয়। এই আপডেট নিয়ন্ত্রণ করে Continuity Gate, অর্থাৎ নতুন এআই আপডেটে পুরনো দক্ষতা কমে গেলে তা আটকে দেওয়ার ৩-অব-৫ ভোটিং নিয়ম। পাঁচটি অনুমোদিত প্রতিষ্ঠান আলাদাভাবে সংরক্ষিত পুরনো ও নতুন পরীক্ষার ডেটায় আপডেটটি যাচাই করে। নতুন কাজে উন্নতি হলেও যদি পুরনো প্যাটার্ন চেনার মান নির্ধারিত সীমার নিচে নামে, তবে ভোট না মেলায় আপডেটটি বাতিল হয়ে আগের নিরাপদ মডেল বহাল থাকে।
10. **Scene 10 (`04:15 - 04:46` | Kilobyte-Scale `/enterprise/sync` Across All 5 Stakeholder Roles):**  
    সবশেষে Enterprise Sync ব্যবস্থাটি বিশাল ডেটাবেজ কপি না পাঠিয়ে ৫টি পক্ষকে কেবল তাদের অনুমোদিত কয়েক কিলোবাইটের অংশ পৌঁছে দেয়। ফ্যাক্টরি নিজস্ব ভল্ট ও মাসিক সিল পরিচালনা করে, বায়ার কর্মীর নাম ছাড়াই অনুমোদিত কলামের প্রমাণ পায়, অডিটর কয়েক মিলিসেকেন্ডে ব্যাচ যাচাই করে, ইন্ডাস্ট্রি কনসোর্টিয়াম সদস্যপদ ও ভোটিং গেট তদারকি করে, আর সরকারি রেগুলেটর ব্যক্তিগত ফাইল না খুলেই ব্লক হেডার ও চেইনের অখণ্ডতা যাচাই করে। এভাবেই একটি সাধারণ CSV ফাইল থেকে তৈরি হয় নিরাপদ ও যাচাইযোগ্য কমপ্লায়েন্স প্রমাণ।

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
