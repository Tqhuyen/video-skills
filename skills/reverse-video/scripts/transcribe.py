#!/usr/bin/env python3
"""usage: uv run --no-project --python 3.12 --with faster-whisper python transcribe.py video.mp4 [lang] [model]"""
import subprocess, sys
import numpy as np
from faster_whisper import WhisperModel

src = sys.argv[1]
lang = sys.argv[2] if len(sys.argv) > 2 else None
model = sys.argv[3] if len(sys.argv) > 3 else ("small.en" if lang == "en" else "small")
# decode with ffmpeg ourselves: faster-whisper's own decoder needs a matching PyAV build
raw = subprocess.run(["ffmpeg", "-v", "quiet", "-i", src, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                     capture_output=True, check=True).stdout
segs, info = WhisperModel(model, device="cpu", compute_type="int8").transcribe(np.frombuffer(raw, np.float32), language=lang)
for s in segs:
    print(f"{s.start:7.2f}-{s.end:7.2f} {s.text.strip()}")
