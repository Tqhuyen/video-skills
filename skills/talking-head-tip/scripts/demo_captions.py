#!/usr/bin/env python3
"""Build demos/talking-head-captions.mp4: synthetic voice + placeholder background + measured captions.

Shows the caption pipeline only. Replace the placeholder with your own footage in real use.
usage (from this folder): uv run --no-project --python 3.12 --with faster-whisper python scripts/demo_captions.py ../../demos/talking-head-captions.mp4
"""
import subprocess, sys, tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO / "tools" / "captions"))
import captions

TEXT = ("If your app sells something online, anyone can send it a fake payment message. "
        "Payment companies tell your server about each sale with a webhook. "
        "A webhook is only a web request, so an attacker can forge one. "
        "The fix is a signature. The processor signs every message with a secret key. "
        "Your server recomputes the signature and rejects anything that does not match. "
        "Also check the timestamp, so old messages cannot be replayed. "
        "Verify the signature on your server, never in the browser.")
KEYWORDS = ["fake", "forge", "signature", "secret", "server", "timestamp"]

def run(c, **kw): subprocess.run(c, check=True, **kw)

out = Path(sys.argv[1]).resolve()
out.parent.mkdir(parents=True, exist_ok=True)
w = Path(tempfile.mkdtemp(prefix="th-demo-"))
(w / "t.txt").write_text(TEXT, encoding="utf-8")
run(["powershell", "-NoProfile", "-Command",
     "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer;"
     f"$s.SelectVoice('Microsoft David Desktop'); $s.SetOutputToWaveFile('{w / 'v.wav'}');"
     f"$s.Speak([IO.File]::ReadAllText('{w / 't.txt'}')); $s.Dispose()"])
total = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(w / "v.wav")], text=True)) + 0.6
ass = captions.from_audio(str(w / "v.wav"), keywords=KEYWORDS, title="CAPTION STYLE DEMO · PLACEHOLDER BACKGROUND · SYNTHETIC VOICE", total=total)
(w / "c.ass").write_text(ass, encoding="utf-8")
run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"gradients=s=720x1280:d={total}:c0=0x1c2c4d:c1=0x0b1220:x0=360:y0=0:x1=360:y1=1280:speed=0.0",
     "-i", "v.wav", "-vf", "subtitles=c.ass", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22", "-c:a", "aac", "-shortest",
     "-r", "30", "-movflags", "+faststart", str(out)], cwd=w)
print(out, f"{total:.1f}s")
