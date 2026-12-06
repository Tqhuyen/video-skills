---
name: reverse-video
description: Reverse-engineer a social video link (Facebook reel, TikTok, YouTube short) into a script, shot list, caption style, audio notes and a remake plan. Use when the user shares a reference video and asks how it was made, what it says, or how to make a similar one.
---

# Reverse a video

Goal: from a link, produce (1) transcript with times, (2) shot list with cut times, (3) how each shot was made (live action, 3D render, screen recording), (4) caption style, (5) the structure the video uses, (6) a remake plan that changes the content.

## Steps

1. **Download**: `yt-dlp -o ref.%(ext)s -f "b[ext=mp4]/b" --write-info-json <url>`. Read `ref.info.json` for title, uploader, duration. Facebook reels download without login.
2. **Transcript**: speech recognition on the audio. Use `faster-whisper` through `uv` so it does not touch your Python environment:
   ```bash
   uv run --no-project --python 3.12 --with faster-whisper python scripts/transcribe.py ref.mp4 vi
   ```
   Pass the language code (`vi`, `en`, ...). Use model `small` for non-English. The output has start/end seconds per sentence.
3. **Shots**: `rea-video survey ref.mp4 -o out/ref` then answer its overview and keyframe tasks by looking at the images. Cut times from its tool detector were accurate on a 3D video with many cuts. `rea-video decompose` then produces the report.
4. **Look at frames yourself**: contact sheets for each shot, and close-ups (`rea-video tiles ref.mp4 --start S --end E --every 0.15 -o t.jpg`) for caption style. Tool output about caption boxes was wrong on a real run; trust the frames.
5. **Structure**: map transcript lines to jobs (hook, promise, step, fix, callback; or naive, BUT, SO chain). That is what to reuse.
6. **Write the remake plan** with different content, and check technical claims against primary sources.

## Pitfalls found in practice

- `rea-video decompose --ocr-lang vi` is rejected; only `zh en ja ko` are valid. Use `en`; Latin text with diacritics is read approximately.
- `pip install sherpa-onnx` can clash with an older `onnxruntime.dll` already on the machine (`API version [28] is not available`). `rea-video decompose` then fails at its speaker step even with `--no-asr`. The fix that worked: `pip uninstall sherpa-onnx sherpa-onnx-core`, and use `faster-whisper` through `uv` for transcripts.
- Run one decompose at a time. Alone, a 104 s video took 14.5 minutes and a 145 s video took 15 minutes.
- After decompose, run `rea-video review`, look at the storyboard and frames yourself, fill `review_answers.json` and run `rea-video apply-review`. On two real runs the tool reported scene objects as stickers and one-word captions as hundreds of text labels.
- Worked examples of the final write-up: `examples/overhead-line-reel.md`, `examples/air-conditioner-reel.md`.
- The tool's AI-vs-live verdict is a statistical guess. Look at the frames: warped hands, flickering textures and impossible physics mean AI; a stable identity across locations and natural wobble mean live action.
- Never commit downloaded third-party videos or frames to a public repo.
