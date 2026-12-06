#!/usr/bin/env python3
"""Short-form captions: a few big words at a time, one keyword in the accent colour.

  captions.py script timeline.json out.ass
      timing estimated from a known script (explainer videos made by make_video.py)
  captions.py audio voice.wav out.ass [--lang vi] [--script script.txt] [--words 2] [--model small]
      timing measured by speech recognition (talking-head videos); needs faster-whisper:
      uv run --no-project --python 3.12 --with faster-whisper python captions.py audio ...
      With --script, the captions use your script's exact words on the measured timing, so
      misheard words and names never reach the screen.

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
    """Group (start, end, text, highlight) words into on-screen chunks: break after punctuation or every
    `per` words, but never inside a highlighted phrase."""
    stop = lambda w: re.search(r"[.,!?;:]$", w[2])
    groups, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        nxt = words[i + 1] if i + 1 < len(words) else None
        in_phrase = nxt is not None and w[3] and nxt[3] and not stop(w)
        if not in_phrase and (len(cur) >= per or stop(w)):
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
    return render(chunk(words, timeline.get("caption_words", 3)), title=timeline.get("title"), total=timeline["duration"], **kw)

def _plain(w):
    return re.sub(r"[^\w]", "", w).lower()

def align(heard, script):
    """Put the script's words on the recognised timing.
    heard: [(start, end, text)] from speech recognition; script: [(text, highlight)] -> [(start, end, text, highlight)]."""
    from difflib import SequenceMatcher
    ops = SequenceMatcher(None, [_plain(w[2]) for w in heard], [_plain(t) for t, _ in script], autojunk=False).get_opcodes()
    out = []
    for op, i1, i2, j1, j2 in ops:
        if op == "delete":          # recognised a word the script does not have
            continue
        if op == "insert":          # script words that were not recognised: fit them into the gap before the next word
            t0 = heard[i1 - 1][1] if i1 else 0.0
            t1 = max(t0, heard[i1][0]) if i1 < len(heard) else t0 + 0.3 * (j2 - j1)
        else:
            t0, t1 = heard[i1][0], heard[i2 - 1][1]
        n = j2 - j1
        out += [(t0 + (t1 - t0) * k / n, t0 + (t1 - t0) * (k + 1) / n, *script[j1 + k]) for k in range(n)]
    return out

def from_audio(path, lang="en", model=None, keywords=(), script=None, per=2, **kw):
    from faster_whisper import WhisperModel
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "quiet", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    segs, _ = WhisperModel(model or ("small.en" if lang == "en" else "small"), device="cpu", compute_type="int8").transcribe(
        np.frombuffer(raw, np.float32), language=lang, word_timestamps=True)
    heard = [(w.start, w.end, w.word.strip()) for s in segs for w in s.words]
    if script:
        words = align(heard, tokens(script))
    else:
        kws = {k.lower() for k in keywords}
        words = [(a, b, t, _plain(t) in kws) for a, b, t in heard]
    return render(chunk(words, per), **kw)

if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mode", choices=["script", "audio"])
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--lang", default="en")
    ap.add_argument("--model")
    ap.add_argument("--script", help="text file with the exact words that were spoken")
    ap.add_argument("--words", type=int, default=2, help="words per caption (audio mode)")
    a = ap.parse_args()
    if a.mode == "script":
        ass = from_script(json.load(open(a.src, encoding="utf-8")))
    else:
        text = Path(a.script).read_text(encoding="utf-8") if a.script else None
        ass = from_audio(a.src, lang=a.lang, model=a.model, script=text, per=a.words)
    Path(a.dst).write_text(ass, encoding="utf-8")
    print(f"wrote {a.dst}")
