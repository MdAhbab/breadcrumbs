# Google Flow (Veo) Cinema Prompts and Presenter Voiceover Replacement Guide

**Platform:** Breadcrumbs | Collaborative Internal Record Verification & Digital Product Passport System  
**Team Context:** Built for our United Group team (management, plant compliance officers, merchandising, and CSE/IT engineers)  
**Deliverable Scope:**  
1. Three optional Google Flow (Veo) AI Cinema B-Roll Prompts (`16:9`, `1920x1080`, `8.0s` each) + Tested 1-Line FFmpeg Splice Command for the 8-Minute Video 1 (`08:22`)  
2. Reference to Clean Natural Bangla + Everyday English Teleprompter Scripts for **Video 1** (`08:22`, 20 scenes) and **Video 2** (`04:47`, 12 scenes)  
3. Step-by-Step Presenter Voiceover Recording & 48 kHz Drop-In Replacement Workflow (Preserving the `122 BPM` Energetic Background Music)

---

## Section 1: Three Optional Google Flow (Veo) AI Cinema B-Roll Prompts for Video 1 (`08:22`)

**Video 1** (`deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4`) ships complete at `1920x1080 @ 60.000 FPS` with animated Cairo vector motion graphics, flowcharts, and live zooming software spotlights. If you optionally want to splice three `8.0-second` photorealistic cinema clips at key narrative pivots (`00:00 - 00:08`, `02:11 - 02:19`, and `07:59 - 08:07`), use the exact prompts below.

### 1.1 Global Google Flow Generation Settings

| Setting | Exact Value | Production Rationale |
| :--- | :--- | :--- |
| **Generator** | Google Flow (Veo Cinema Video Mode) | Smooth temporal coherence on glass reflections, rooftop solar panels, and architectural motion |
| **Clip Count** | **3 clips total** (`broll_clip1.mp4`, `broll_clip2.mp4`, `broll_clip3.mp4`) | Placed at the opening scene, the Pilot Factory A-to-Z setup scene, and the closing call-to-action |
| **Aspect Ratio & Resolution** | `16:9` Widescreen | `1920x1080` Full HD (`BT.709` TV range) |
| **Clip Duration** | `8.0 seconds` per clip | Matches exact 8.0s opening windows of Scenes 01, 06, and 20 |
| **Master Cadence** | `24 fps` native cinema -> conformed to `60.000 fps` on splice | Preserves smooth shutter motion on the 60.000 FPS master timeline |
| **Audio Handling** | Strip generated clip audio (`-map 0:a:0` in FFmpeg) | Keeps the 48 kHz Bangla voiceover and ducked 122 BPM background track clean |

---

### Clip 1 (`00:00 - 00:08` in Video 1 | Save as `broll_clip1.mp4`)
**Theme:** *Bangladeshi Green Garment Factory Compliance Reality*  
**Timeline Window:** `00:00 - 00:08` (`Duration: 8.0s` | `16:9` | `1920x1080`)

**Copy-Paste Positive Prompt (Google Flow / Veo):**
```text
Cinematic photorealistic 16:9 shot inside a modern Bangladeshi LEED Platinum garment factory in Savar Dhaka, captured on a 35mm anamorphic prime lens at f/2.0 with a slow smooth motorized dolly-in camera movement over 8 seconds. Through a clean floor-to-ceiling glass partition in the sunlit background, organized rows of Bangladeshi garment operators in neat attire work smoothly at modern industrial sewing machines under high-bay skylights and indoor green plants. In the sharp foreground compliance office, a wooden desk is stacked high with thick navy and burgundy lever-arch binders alongside a sleek desktop monitor displaying blurred spreadsheet rows of color-coded cells, while a clean minimalist analog wall clock ticks steadily above the glass partition. Natural 5600K morning daylight in the factory hall balanced with warm 3200K tungsten practical desk lamp lighting in the foreground, Kodak Vision3 250D editorial color grade, high dynamic range, crisp textures, zero camera shake.
```

**Copy-Paste Negative Prompt:**
```text
garbled text, gibberish letters, readable fake words, alien symbols on binders or monitor, distorted hands, extra fingers, mutated faces, dark dingy sweatshop, cluttered trash, flickering monitor, warped sewing machines, handheld jitter, sudden zoom, cartoon, 3D render look, oversaturated neon colors, watermark, subtitles, logo overlay
```

---

### Clip 2 (`02:11 - 02:19` in Video 1 | Save as `broll_clip2.mp4`)
**Theme:** *Green Industrial Campus & Rooftop Solar at DEPZ Savar*  
**Timeline Window:** `02:11 - 02:19` (`131s - 139s` | `Duration: 8.0s` | `16:9` | `1920x1080`)

**Copy-Paste Positive Prompt (Google Flow / Veo):**
```text
Continuous 8-second photorealistic cinema crane-to-gimbal tracking shot in 16:9 at a pristine modern green textile and sewing-thread manufacturing campus in Dhaka EPZ Savar Bangladesh, filmed on a 24mm cinema prime lens at f/2.8. The camera begins slightly elevated, gliding smoothly past rows of gleaming dark-blue rooftop solar photovoltaic panels catching crisp 5400K morning sunlight surrounded by manicured tropical greenery, then descends smoothly along a modern glass facade to eye level, viewing a composed Bangladeshi compliance engineer in smart industrial attire standing inside a bright glass-walled gallery. The engineer makes one calm single tap on a sleek silver laptop trackpad with clean abstract green status indicators on screen, while high-speed textile winding and garment lines run uninterrupted in the sunlit hall behind them. Crisp architectural daylight color grade, smooth cinematic motion, natural motion blur, broadcast photorealism.
```

**Copy-Paste Negative Prompt:**
```text
garbled screen text, unreadable UI letters, distorted hands, extra fingers, deformed fingers tapping, flickering solar panel moire, broken glass reflections, drone propeller shadow, abrupt jump cut, warped building geometry, smoky sky, watermark, text overlay, cartoon CGI
```

---

### Clip 3 (`07:59 - 08:07` in Video 1 | Save as `broll_clip3.mp4`)
**Theme:** *Collaborative Team Review & International Buyer Confidence*  
**Timeline Window:** `07:59 - 08:07` (`479s - 487s` | `Duration: 8.0s` | `16:9` | `1920x1080`)

**Copy-Paste Positive Prompt (Google Flow / Veo):**
```text
Photorealistic 8-second 16:9 cinema shot inside a sunlit high-floor Dhaka corporate boardroom overlooking a clean modern city and green industrial horizon, filmed on a 50mm anamorphic prime lens at f/2.0 with a slow left-to-right slider arc and gentle push-in. Around a polished walnut conference table, Bangladeshi industrial and textile team members in smart business attire review a sleek flat laptop showing clean minimalist green verification check icons (no readable text) alongside visiting European and Japanese apparel sourcing partners seated across from them. Everyone looks up from the clean visual summary and nods in genuine confidence and mutual respect. Soft 5500K floor-to-ceiling window daylight balanced with warm 4000K architectural ceiling fill, refined broadcast commercial color grade, authentic expressions, natural hand posture resting on table.
```

**Copy-Paste Negative Prompt:**
```text
garbled text, fake letters on tablet or wall, distorted hands, mutated fingers, awkward handshake morphing, uncanny valley faces, blinking glitches, stock photo cheesy grins, harsh flash lighting, watermark, subtitles, oversaturated colors
```

---

### 1.2 Tested 1-Line FFmpeg Command to Splice All 3 Clips into the 8-Minute Video 1

Place `broll_clip1.mp4`, `broll_clip2.mp4`, and `broll_clip3.mp4` inside `deliverables/videos/` and run:

```bash
ffmpeg -y -i deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4 -i deliverables/videos/broll_clip1.mp4 -i deliverables/videos/broll_clip2.mp4 -i deliverables/videos/broll_clip3.mp4 -filter_complex "[1:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1,fps=60,tpad=stop_mode=clone:stop_duration=0.5,trim=0:8,setpts=PTS-STARTPTS,subtitles='deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.srt':force_style='FontName=Noto Sans Bengali,FontSize=20,PrimaryColour=&H00FFFFFF,Outline=0,Shadow=2,BackColour=&H90000000,BorderStyle=4,MarginV=28',format=yuva420p,fade=t=out:st=7.65:d=0.35:alpha=1[c1];[2:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1,fps=60,tpad=stop_mode=clone:stop_duration=0.5,trim=0:8,setpts=PTS-STARTPTS+131/TB,subtitles='deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.srt':force_style='FontName=Noto Sans Bengali,FontSize=20,PrimaryColour=&H00FFFFFF,Outline=0,Shadow=2,BackColour=&H90000000,BorderStyle=4,MarginV=28',format=yuva420p,fade=t=in:st=131:d=0.35:alpha=1,fade=t=out:st=138.65:d=0.35:alpha=1[c2];[3:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1,fps=60,tpad=stop_mode=clone:stop_duration=0.5,trim=0:8,setpts=PTS-STARTPTS+479/TB,subtitles='deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.srt':force_style='FontName=Noto Sans Bengali,FontSize=20,PrimaryColour=&H00FFFFFF,Outline=0,Shadow=2,BackColour=&H90000000,BorderStyle=4,MarginV=28',format=yuva420p,fade=t=in:st=479:d=0.35:alpha=1,fade=t=out:st=486.65:d=0.35:alpha=1[c3];[0:v][c1]overlay=0:0:eof_action=pass:enable='between(t,0,8)'[v1];[v1][c2]overlay=0:0:eof_action=pass:enable='between(t,131,139)'[v2];[v2][c3]overlay=0:0:eof_action=pass:enable='between(t,479,487)',format=yuv420p[vout]" -map "[vout]" -map 0:a:0 -c:v libx264 -profile:v high -level 4.2 -preset superfast -crf 18 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -r 60 -c:a copy -movflags +faststart deliverables/videos/Video1_Executive_Pitch_and_Demo_BN_FlowMaster.mp4 && mv deliverables/videos/Video1_Executive_Pitch_and_Demo_BN_FlowMaster.mp4 deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4
```

---

## Section 2: Clean Natural Bangla + Everyday English Teleprompter Scripts

The complete scene-by-scene teleprompter scripts for both videos are maintained in:
- **`deliverables/Voiceover_Scripts_Video1_8Min_and_Video2_5Min.md`**
  - **Part A:** Video 1 (`08:22` / `501.95s`, 20 scenes) covering the garment Excel problem, why the Local Database stays inside our Factory PC, the 5-step A-to-Z physical PC-to-Cloud flowchart, all 5 stakeholder roles, real-world failure handling, the 5-screen software spotlight tour, and step-by-step budget & time-savings math.
  - **Part B:** Video 2 (`04:47` / `286.89s`, 12 scenes) covering the 10-step journey of a single Excel/CSV sheet from upload to browser verification.

All four rendered videos currently ship with clean `48 kHz` neural voiceover (`bn-BD-NabanitaNeural` for Bangla+English Videos 1, 2, and 3; `en-US-AndrewMultilingualNeural` for English Video 3) mixed over an upbeat `122 BPM` stereo background groove.

---

## Section 3: Step-by-Step Workflow to Record & Drop In Your Own Voiceover

Once you review the rendered videos and are ready to record your own human narration for **Video 1** (`08:22`) and **Video 2** (`04:47`), follow these three quick steps:

### Step 1: Record Clean Raw Audio (`.wav` or `.m4a`)
1. Open `deliverables/Voiceover_Scripts_Video1_8Min_and_Video2_5Min.md` on a laptop or phone screen in a quiet room.
2. Hold your microphone `15 to 20 cm` slightly off-axis from your mouth to avoid `প/ফ/ব` air pops.
3. Read each scene naturally inside its `[MM:SS to MM:SS]` window, leaving a short `~0.8 to 1.0s` breath between scenes.
4. Save your raw files inside `deliverables/videos/` as:
   - `presenter_vo_video1_raw.m4a` (or `.wav`)
   - `presenter_vo_video2_raw.m4a` (or `.wav`)

### Step 2: Polish Your Voice Recording to Studio `48 kHz` Loudness (`-15.0 LUFS`)
Run this command to remove low-frequency room rumble, apply crisp vocal clarity EQ, and normalize loudness:

```bash
ffmpeg -y -i deliverables/videos/presenter_vo_video1_raw.m4a -af "highpass=f=75,anequalizer=c0 f=155 w=140 g=2.0 t=1|c0 f=285 w=180 g=-2.2 t=1|c0 f=3100 w=1200 g=2.4 t=1|c0 f=6800 w=1500 g=-1.6 t=1,agate=threshold=-45dB:ratio=3:attack=4:release=150,acompressor=threshold=-21dB:ratio=2.8:attack=8:release=115:makeup=3dB,loudnorm=I=-15.0:TP=-1.2:LRA=7" -ar 48000 -ac 2 -c:a pcm_s16le deliverables/videos/presenter_vo_video1_master48k.wav
```

*(For Video 2, replace `video1` with `video2`.)*

### Step 3: Lossless Drop-In Audio Swap (Zero Video Re-Encoding)
Swap your polished `48 kHz` voice recording directly into the 60 FPS video in under 2 seconds:

```bash
ffmpeg -y -i deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4 -i deliverables/videos/presenter_vo_video1_master48k.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -shortest -movflags +faststart deliverables/videos/Video1_Executive_Pitch_and_Demo_BN_CustomVO.mp4 && mv deliverables/videos/Video1_Executive_Pitch_and_Demo_BN_CustomVO.mp4 deliverables/videos/Video1_Executive_Pitch_and_Demo_BN.mp4
```

*(Or, if you want the `122 BPM` upbeat background music mixed automatically beneath your recording, place your `.wav` at `scratch/motion_v4/video1_8min_bn/custom_vo.wav` or ask in chat and we can mux it with automatic ducking in seconds.)*
