#!/usr/bin/env python3
"""Script JSON -> narrated, captioned vertical video of a mech3d lesson.

  python make_video.py examples/four-stroke.json out/four-stroke.mp4

Needs: node + `npm i` in tools/mech3d, ffmpeg (with libass), Chrome or Edge, and a TTS voice.
Voice: Windows SAPI by default (set "voice"); on macOS/Linux set "tts": "edge" and `pip install edge-tts`,
with "voice" like "en-US-AriaNeural".
Each line carries the simulation seconds it should show ("sim": [from, to]); the video clock follows the
narration, so what you hear is what moves on screen.
"""
import json, subprocess, sys, tempfile, os, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
MECH = REPO / "tools" / "mech3d"
sys.path.insert(0, str(REPO / "tools" / "captions"))
import captions

LEAD, TAIL, FPS = 0.5, 1.0, 30

def run(cmd, **kw):
    subprocess.run(cmd, check=True, **kw)

def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)], text=True))

def tts(text, voice, engine, out):
    plain = re.sub(r"\*", "", text)
    if engine == "edge":
        run([sys.executable, "-m", "edge_tts", "--voice", voice, "--text", plain, "--write-media", str(out) + ".mp3"])
        run(["ffmpeg", "-y", "-v", "error", "-i", str(out) + ".mp3", str(out)])
        return
    txt = Path(str(out) + ".txt"); txt.write_text(plain, encoding="utf-8")
    ps = ("Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer;"
          f"$s.SelectVoice('{voice}'); $s.Rate = 0; $s.SetOutputToWaveFile('{out}');"
          f"$s.Speak([IO.File]::ReadAllText('{txt}')); $s.Dispose()")
    run(["powershell", "-NoProfile", "-Command", ps])

def main(script_path, out_mp4):
    sc = json.load(open(script_path, encoding="utf-8"))
    out_mp4 = Path(out_mp4).resolve(); out_mp4.parent.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix="mech-video-"))
    gap = sc.get("gap", 0.3)

    # 1. narration, one clip per line, padded with the gap so the timeline is sums of clip lengths
    clips, t = [], LEAD
    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=22050:cl=mono", "-t", str(LEAD), str(work / "lead.wav")])
    clips.append(work / "lead.wav")
    lines = []
    for i, ln in enumerate(sc["lines"]):
        raw, padded = work / f"raw{i}.wav", work / f"line{i}.wav"
        tts(ln["text"], sc["voice"], sc.get("tts", "sapi"), raw)
        d = dur(raw)
        run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-ar", "22050", "-ac", "1", "-af", f"apad=pad_dur={gap}", "-t", str(d + gap), str(padded)])
        lines.append({**ln, "start": t, "dur": d})
        clips.append(padded); t += d + gap
    total = t + TAIL
    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=22050:cl=mono", "-t", str(TAIL), str(work / "tail.wav")])
    clips.append(work / "tail.wav")
    (work / "list.txt").write_text("".join(f"file '{c.as_posix()}'\n" for c in clips))
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(work / "list.txt"), "-c", "copy", str(work / "voice.wav")])

    # 2. video clock: piecewise-linear map from video seconds to simulation seconds
    keys = [[0, lines[0]["sim"][0]]]
    for ln in lines:
        keys += [[ln["start"], ln["sim"][0]], [ln["start"] + ln["dur"] + gap, ln["sim"][1]]]
    keys.append([total, keys[-1][1]])
    timeline = {"title": sc.get("title"), "duration": total, "keys": keys, "lines": lines}
    (work / "timeline.json").write_text(json.dumps(timeline, indent=1), encoding="utf-8")

    # 3. frames, captions, mux
    cmd = ["node", "scripts/render-frames.mjs", "--timeline", str(work / "timeline.json"), "--out", str(work / "frames"),
           "--fps", str(FPS), "--lesson", sc["lesson"]]
    if sc.get("cam"): cmd += ["--cam", sc["cam"]]
    if sc.get("labels") is not None: cmd += ["--labels", str(sc["labels"])]
    run(cmd, cwd=MECH)
    (work / "captions.ass").write_text(captions.from_script(timeline), encoding="utf-8")
    run(["ffmpeg", "-y", "-v", "error", "-framerate", str(FPS), "-i", "frames/f%05d.png", "-i", "voice.wav",
         "-vf", "subtitles=captions.ass", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20",
         "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", str(out_mp4)], cwd=work)
    print(f"{out_mp4}  {total:.1f}s")

if __name__ == "__main__":
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(*sys.argv[1:])
