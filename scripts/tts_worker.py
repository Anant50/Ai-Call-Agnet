import asyncio
import base64
import json
import sys
import traceback
import edge_tts


def speed_to_rate_str(speed: float) -> str:
    pct = int(round((speed - 1.0) * 100))
    pct = max(-45, min(80, pct))
    return f"+{pct}%" if pct >= 0 else f"{pct}%"


async def synthesize(text: str, voice: str, speed: float) -> bytes:
    rate_str = speed_to_rate_str(speed)
    communicate = edge_tts.Communicate(text, voice=voice, rate=rate_str)
    chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio":
            data = chunk.get("data")
            if data:
                chunks.append(data)
    return b"".join(chunks)


async def worker_loop() -> None:
    sys.stdout.write(json.dumps({"ready": True, "engine": "edge-tts"}) + "\n")
    sys.stdout.flush()

    loop = asyncio.get_running_loop()
    while True:
        line = await loop.run_in_executor(None, sys.stdin.readline)
        if not line:
            break
        line = line.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            text = (req.get("text") or "").strip()
            voice = (req.get("voice") or "en-US-JennyNeural").strip()
            speed = float(req.get("speed") or 1.0)
            if not text:
                raise ValueError("Empty text")

            audio_bytes = await synthesize(text, voice, speed)
            if not audio_bytes:
                raise RuntimeError("No audio synthesized")

            sys.stdout.write(
                json.dumps(
                    {
                        "id": req_id,
                        "audio_b64": base64.b64encode(audio_bytes).decode("ascii"),
                        "voice": voice,
                    }
                )
                + "\n"
            )
            sys.stdout.flush()
        except Exception as exc:
            sys.stdout.write(
                json.dumps(
                    {
                        "id": req_id,
                        "error": str(exc),
                        "trace": traceback.format_exc(),
                    }
                )
                + "\n"
            )
            sys.stdout.flush()


if __name__ == "__main__":
    asyncio.run(worker_loop())
