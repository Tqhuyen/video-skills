---
name: explainer-3d-mechanical
description: Make a vertical "how does X work" video with a 3D animated mechanism, narration and word-highlighted captions (the Hiểu Online / Spark to Wheels style). Use when the user wants to explain an engine, gearbox, steering, brake, train overhead line, air conditioner or any mechanical or physical system as a short 3D explainer, or add a new lesson to the mech3d viewer.
---

# 3D mechanical explainer

Output: a 9:16 mp4, 30 to 150 s, one animated 3D object, one narrator, captions that highlight one keyword.
The animation follows the narration: what you hear is what moves.

## What the reference videos do

Observed in two public reels (a train overhead-wire video of 104 s and an air-conditioner video of 145 s, both 720x1280, 30 fps, 3D-rendered, narrated in Vietnamese, captions at 3 to 5 words with the key phrase highlighted red):

1. **Start with a naive version** of the machine in one sentence ("hang a copper pipe on the bedroom wall, you have a mini air conditioner").
2. **Show the failure** with a "But" (the room barely cools, the wire sags, the pantograph bounces and sparks).
3. **Add one fix** with "So" (add fins, add a second wire).
4. **Name the fix** in one short line ("this is called the insulator"). The viewer leaves with the real term.
5. **Repeat** until the real machine exists. Each fix creates the next problem.
6. **Close on the surprise** that explains the strange detail (the zig-zag wire spreads wear across the carbon strip).
7. Numbers appear inside the 3D scene while they are spoken (25,000 V, 20 cm, 1 km sections, 300 km/h).

The chain is: naive -> BUT failure -> SO fix -> name -> BUT new failure -> SO fix -> name ... -> final design. The train video runs five rounds in 104 s with 33 shots (3.2 s each). A beat-by-beat example is in `skills/reverse-video/examples/overhead-line-reel.md`. Write the script in that shape before touching 3D.

Three extra devices from the air-conditioner video (145 s, 39 shots), worth copying when the physics is not visible:

- **Analogy cutaways**: a 2 to 3 s shot of something familiar (alcohol evaporating on a hand, a bicycle pump getting hot, a cold glass getting wet).
- **A witness**: a person and a thermometer that react to each fix, so the viewer sees whether it worked.
- **A useful ending**: one or two checks the viewer can do at home.

Beat-by-beat: `skills/reverse-video/examples/air-conditioner-reel.md`.

## Steps

1. **Write the script** as `lines`, one sentence each, 8 to 15 words. Mark the keyword with `*asterisks*`. One idea per line. See `examples/four-stroke.json`.
2. **Pick or build the 3D lesson.** Existing lessons live in `tools/mech3d/src/devices/`: `four-stroke`, `gear-train`, `rack-pinion` (one looping motion) and `overhead-line`, `air-conditioner` (staged: one part is added per stage, and the lesson steers the camera). For a "naive, BUT, SO" script, copy a staged lesson: one stage per BUT/SO pair. Follow `tools/mech3d/README.md`. Rules that kept the models readable:
   - Generate geometry in code (extrude, lathe, tube, cylinder). No model files.
   - Steel for parts, orange for the driving part, blue for the driven part, translucent glass for housings.
   - A cutaway plane removes the front half. Use `cut(mesh, stage)`.
   - Colour carries meaning (gas colour per stroke). Keep labels to one or two words.
3. **Map lines to simulation time.** Each line gets `"sim": [from, to]` in lesson seconds. A line about the compression stroke covers exactly that stroke. Use `[t, t]` to hold a pose.
4. **Frame for portrait.** Staged lessons bring their own camera path; leave `cam` out and set `"labels": 0`. For other lessons set `"cam": "x,y,z,tx,ty,tz"`. Portrait has far less width than landscape, so move the camera back until the widest part fits with margin, and keep the object in the upper two thirds so captions have room.
5. **Render.**
   ```bash
   cd tools/mech3d && npm install     # once
   cd ../../skills/explainer-3d-mechanical
   python scripts/make_video.py examples/four-stroke.json out/engine.mp4
   python scripts/make_video.py examples/overhead-line.json out/overhead.mp4
   python scripts/make_video.py examples/air-conditioner.json out/aircon.mp4
   ```
   Vietnamese and other languages use neural voices from `edge-tts` (needs internet). Set `"tts": "edge"`, a voice such as `"vi-VN-HoaiMyNeural"` or `"vi-VN-NamMinhNeural"`, and `"caption_words": 4`, then:
   ```bash
   uv run --no-project --python 3.12 --with edge-tts python scripts/make_video.py examples/overhead-line.vi.json out/overhead-vi.mp4
   ```
   The script creates narration (`tools/tts.py`), builds the timeline, renders PNG frames deterministically through headless Chrome, burns captions from `tools/captions`, and muxes with ffmpeg.
6. **Check** by extracting 4 to 6 frames (`ffmpeg -ss 5 -i out.mp4 -frames:v 1 f.png`) and look at them: object fully in frame, captions not covering it, the right stroke on screen when the line is spoken.

## Choices and limits

- The English examples use a built-in Windows voice, which is clear but flat. The `edge-tts` voices sound more natural. Write numbers as words ("hai mươi lăm nghìn vôn") so the voice reads them the way you intend.
- Language: write the script in the audience language; do not machine-translate another creator's script. A highlighted phrase (`*xu páp nạp*`) is never split across two captions. The captions tool upper-cases text; for languages where that is wrong, remove `.upper()` in `tools/captions/captions.py`.
- Rendering runs at roughly 6 frames per second with a GPU, so a 70 s video takes about 6 minutes. Without a GPU set `SOFTWARE_GL=1`; it is several times slower.
- Do not copy another creator's script or footage. Reuse the structure, replace the machine, the wording and the visuals.
