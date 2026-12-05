#!/usr/bin/env python3
"""Short-form captions: a few big words at a time, one keyword in the accent colour.

  captions.py script  timeline.json out.ass   # timing estimated from a known script (explainer videos)
  captions.py audio   voice.wav     out.ass   # timing measured by speech recognition (talking-head videos)
                                              # needs: uv run --with faster-whisper (see skills/talking-head-tip)

Mark keywords in script text with *asterisks*: "the *spark plug* fires".
"""
import json, re, subprocess, sys
from pathlib import Path

ACCENT = "&H001A7AFF&"      # ASS colours are BGR: this is #FF7A1A
HEAD = """[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 0

[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: Cap,{font},{size},&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,{outline},2,2,40,40,{marginv},1
Style: Title,{font},{tsize},&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,1,0,1,3,2,8,50,50,{tmargin},1

[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
"""

def ts(t):
    h, r = divmod(max(t, 0), 3600); m, s = divmod(r, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"

def tokens(text):
    """'a *b c* d' -> [('a',False),('b',True),('c',True),('d',False)]"""
    out, hl = [], False
    text = re.sub(r"\*([.,!?;:]+)", r"\1*", text)   # keep trailing punctuation inside the highlight
    for part in re.split(r"(\*)", text):
        if part == "*": hl = not hl
        else: out += [(w, hl) for w in part.split()]
    return out

def chunk(words, per=3):
    """Group (start,end,text,hl) words into on-screen chunks, breaking after punctuation."""
    groups, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= per or re.search(r"[.,!?;:]$", w[2]):
            groups.append(cur); cur = []
    if cur: groups.append(cur)
    return groups

def render(groups, w=720, h=1280, font="Arial", title=None, total=None):
    size = round(h * 0.052)
    ass = HEAD.format(w=w, h=h, font=font, size=size, outline=max(4, size // 14),
                      marginv=round(h * 0.24), tsize=round(h * 0.034), tmargin=round(h * 0.06))
    if title and total:
        ass += f"Dialogue: 0,{ts(0)},{ts(total)},Title,,0,0,0,,{title}\n"
    for g in groups:
        # a chunk stays up until the next chunk starts, so captions never flicker between words
        start, end = g[0][0], g[-1][1]
        text = " ".join(f"{{\\c{ACCENT}}}{t.upper()}{{\\c&H00FFFFFF&}}" if hl else t.upper() for _, _, t, hl in g)
        ass += f"Dialogue: 0,{ts(start)},{ts(end)},Cap,,0,0,0,,{text}\n"
    return ass

def from_script(timeline, **kw):
    words = []
    for ln in timeline["lines"]:
        toks = tokens(ln["text"])
        weights = [max(len(t), 2) for t, _ in toks]
        t0, span, acc = ln["start"], ln["dur"], 0
        for (t, hl), wgt in zip(toks, weights):
            a = t0 + span * acc / sum(weights); acc += wgt
            words.append((a, t0 + span * acc / sum(weights), t, hl))
    return render(chunk(words), title=timeline.get("title"), total=timeline["duration"], **kw)

def from_audio(path, lang="en", model="small.en", keywords=(), **kw):
    from faster_whisper import WhisperModel
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "quiet", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    segs, _ = WhisperModel(model, device="cpu", compute_type="int8").transcribe(
        np.frombuffer(raw, np.float32), language=lang, word_timestamps=True)
    kws = {k.lower() for k in keywords}
    words = [(w.start, w.end, w.word.strip(), w.word.strip(" .,!?").lower() in kws) for s in segs for w in s.words]
    return render(chunk(words, per=2), **kw)

if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[1] not in ("script", "audio"):
        sys.exit(__doc__)
    mode, src, dst = sys.argv[1:]
    ass = from_script(json.load(open(src, encoding="utf-8"))) if mode == "script" else from_audio(src)
    Path(dst).write_text(ass, encoding="utf-8")
    print(f"wrote {dst}")
