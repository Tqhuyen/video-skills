"""Text to speech for the video scripts.

engine "sapi": Windows built-in voices, offline (voice e.g. "Microsoft Zira Desktop").
engine "edge": Microsoft neural voices through the edge-tts package, online, many languages
               (voice e.g. "vi-VN-HoaiMyNeural", "vi-VN-NamMinhNeural", "en-US-AriaNeural").
               Run the calling script with:  uv run --no-project --python 3.12 --with edge-tts python ...
"""
import re
import subprocess
import time
from pathlib import Path


def speak(text, voice, out_wav, engine="sapi"):
    """Write `text` as speech to out_wav. Asterisks (caption keyword marks) are not spoken."""
    text = re.sub(r"\*", "", text)
    out_wav = Path(out_wav)
    if engine == "edge":
        import asyncio
        import edge_tts
        from edge_tts import exceptions as ex
        # the service sometimes closes a connection without sending audio; it says to try again
        transient = tuple(getattr(ex, n) for n in ("ConnectionClosedBeforeAudio", "NoAudioReceived") if hasattr(ex, n))
        mp3 = out_wav.with_suffix(".mp3")
        for attempt in range(5):
            try:
                asyncio.run(edge_tts.Communicate(text, voice).save(str(mp3)))
                break
            except transient:
                if attempt == 4:
                    raise
                time.sleep(2 ** attempt)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(mp3), str(out_wav)], check=True)
        return
    if engine != "sapi":
        raise ValueError(f"unknown tts engine {engine!r}")
    txt = out_wav.with_suffix(".txt")
    txt.write_text(text, encoding="utf-8")
    ps = ("Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer;"
          f"$s.SelectVoice('{voice}'); $s.SetOutputToWaveFile('{out_wav}');"
          f"$s.Speak([IO.File]::ReadAllText('{txt}')); $s.Dispose()")
    subprocess.run(["powershell", "-NoProfile", "-Command", ps], check=True)
