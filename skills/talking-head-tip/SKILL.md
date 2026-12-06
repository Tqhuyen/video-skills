---
name: talking-head-tip
description: Plan, caption and cut a short vertical talking-head or walk-and-talk video (a 30 to 60 s tip, security warning, tutorial or opinion) with one-word-at-a-time captions, sound effects on the first words, and hard cuts between takes. Use when the user wants to make or remake a selfie-style educational short, or add captions to a talking video.
---

# Talking-head tip

Reference structure, from a public 55 s walk-and-talk reel (720x1280, 30 fps, front camera, outdoors, no music, 10 takes joined by hard cuts):

| Time | Job | Pattern |
|---|---|---|
| 0 to 5 s | Hook | First-person threat or claim aimed at the viewer's money or time, face to camera |
| 5 to 7 s | Promise | "Unless you know how to stop me, and I'm going to teach you how." An open loop that pays off at the end |
| 7 to 10 s | Share ask | One line asking to share, framed as helping a named group |
| 10 to 40 s | Steps | One step per sentence, plain words, one number to make it real |
| 40 to 53 s | Fix | The answer, said twice in different words |
| last 2 s | Callback | Repeat the opening claim, now defused |

## Steps

1. **Script**: 120 to 150 spoken words for 55 s. One sentence per take. No take over 8 s. Put the number or the surprising word at the end of a sentence.
2. **Shoot**: phone vertical, front camera, arm's length, eye level or slightly below. Daylight only, facing the brightest part of the sky. Record each sentence separately. Change location between takes or do not, but keep the same framing so cuts feel intentional. Leave 0.3 s of silence at both ends of each take.
3. **Edit**: butt-cut the takes with no transitions. Trim every breath gap. No B-roll is needed. Add a short click or pop sound on the first caption words only, not on every word.
4. **Captions**: generate them from the final audio so timing is measured, not guessed. Give the tool your script so the words on screen are exactly yours:
   ```bash
   uv run --no-project --python 3.12 --with faster-whisper \
       python ../../tools/captions/captions.py audio final.wav captions.ass --script script.txt --lang en
   ffmpeg -i final.mp4 -vf subtitles=captions.ass -c:a copy out.mp4
   ```
   Use `--lang vi` (or another language code) for other languages, and `--words 3` for Vietnamese. Mark one keyword per sentence in `script.txt` with `*asterisks*`.
   Style: 2 words at a time, bold sans, white with a thick black outline, centred below the face, hard on and off.
5. **Without a script**, the tool shows what speech recognition heard. Read it before publishing: a real run turned "webhook" into "whip hook".

## Verify the facts

Short tips spread wrong advice easily. Before publishing, check every technical claim against the primary documentation. Example from the reference reel: the fix was said to be "store an authorization token in your browser", but payment webhooks arrive at the server, so the correct fix is to verify the processor's signature on the server. Do not copy a claim without checking it.

## Demo

`demos/talking-head-captions.mp4` (English) and `demos/talking-head-captions-vi.mp4` (Vietnamese) show the caption style on a placeholder background with a synthetic voice. `scripts/demo_captions.py` builds both. It demonstrates the caption pipeline only; it is not a filmed talking head.
