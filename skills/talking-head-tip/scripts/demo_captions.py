#!/usr/bin/env python3
"""Build the caption demo: synthetic voice + placeholder background + captions timed from the audio.

Shows the caption pipeline only. Replace the placeholder with your own footage in real use.
usage (from this folder):
  uv run --no-project --python 3.12 --with faster-whisper python scripts/demo_captions.py ../../demos/talking-head-captions.mp4
  uv run --no-project --python 3.12 --with faster-whisper --with edge-tts python scripts/demo_captions.py ../../demos/talking-head-captions-vi.mp4 vi
"""
import subprocess
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO / "tools" / "captions"))
sys.path.insert(0, str(REPO / "tools"))
import captions
from tts import speak

# *asterisks* mark the caption keywords; the same text is spoken and then laid over the measured timing
DEMOS = {
    "en": dict(
        voice="Microsoft David Desktop", engine="sapi",
        title="CAPTION STYLE DEMO · PLACEHOLDER BACKGROUND · SYNTHETIC VOICE",
        text=("If your app sells something online, anyone can send it a *fake* payment message. "
              "Payment companies tell your server about each sale with a webhook. "
              "A webhook is only a web request, so an attacker can *forge* one. "
              "The fix is a *signature*. The processor signs every message with a *secret* key. "
              "Your server recomputes the signature and rejects anything that does not match. "
              "Also check the *timestamp*, so old messages cannot be replayed. "
              "Verify the signature on your *server*, never in the browser."),
    ),
    "vi": dict(
        voice="vi-VN-NamMinhNeural", engine="edge",
        title="MẪU PHỤ ĐỀ · NỀN GIẢ · GIỌNG MÁY",
        text=("Nếu ứng dụng của bạn bán hàng trên mạng, kẻ xấu có thể gửi cho nó một thông báo thanh toán *giả*. "
              "Cổng thanh toán báo cho máy chủ của bạn về từng đơn hàng bằng webhook. "
              "Webhook chỉ là một yêu cầu web, nên ai cũng có thể *giả mạo*. "
              "Cách chặn là dùng *chữ ký*. Cổng thanh toán ký mỗi thông báo bằng một *khóa bí mật*. "
              "Máy chủ của bạn tính lại chữ ký và từ chối mọi thông báo không khớp. "
              "Hãy kiểm tra cả *mốc thời gian*, để thông báo cũ không bị gửi lại. "
              "Luôn xác minh chữ ký trên *máy chủ*, đừng bao giờ làm ở trình duyệt."),
    ),
}


def run(cmd, **kw):
    subprocess.run(cmd, check=True, **kw)


def main(out, lang="en"):
    demo = DEMOS[lang]
    out = Path(out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix="th-demo-"))
    speak(demo["text"], demo["voice"], work / "v.wav", demo["engine"])
    total = float(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(work / "v.wav")], text=True)) + 0.6
    ass = captions.from_audio(str(work / "v.wav"), lang=lang, script=demo["text"], per=2 if lang == "en" else 3,
                              title=demo["title"], total=total)
    (work / "c.ass").write_text(ass, encoding="utf-8")
    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi",
         "-i", f"gradients=s=720x1280:d={total}:c0=0x1c2c4d:c1=0x0b1220:x0=360:y0=0:x1=360:y1=1280:speed=0.0",
         "-i", "v.wav", "-vf", "subtitles=c.ass", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22",
         "-c:a", "aac", "-shortest", "-r", "30", "-movflags", "+faststart", str(out)], cwd=work)
    print(out, f"{total:.1f}s")


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    main(*sys.argv[1:])
