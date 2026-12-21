import json
import os
import sys
import traceback
import wave
import av
import numpy as np
from faster_whisper import WhisperModel


def decode_audio_to_16k_mono(audio_path: str) -> np.ndarray:
    pcm16: np.ndarray | None = None
    if audio_path.lower().endswith(".wav"):
        try:
            with wave.open(audio_path, "rb") as wf:
                if wf.getnchannels() == 1 and wf.getsampwidth() == 2 and wf.getframerate() == 16000:
                    raw = wf.readframes(wf.getnframes())
                    pcm16 = np.frombuffer(raw, dtype=np.int16)
        except Exception:
            pcm16 = None

    if pcm16 is None:
        resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
        chunks: list[np.ndarray] = []
        with av.open(audio_path) as container:
            audio_stream = next((s for s in container.streams if s.type == "audio"), None)
            if audio_stream is None:
                return np.zeros((0,), dtype=np.float32)
            for frame in container.decode(audio_stream):
                for out_frame in resampler.resample(frame):
                    arr = out_frame.to_ndarray()
                    chunks.append(arr.reshape(-1))
            for out_frame in resampler.resample(None):
                arr = out_frame.to_ndarray()
                chunks.append(arr.reshape(-1))

        if not chunks:
            return np.zeros((0,), dtype=np.float32)
        pcm16 = np.concatenate(chunks)

    audio = pcm16.astype(np.float32) / 32768.0
    if audio.size == 0:
        return audio

    # Remove DC offset
    audio = audio - float(np.mean(audio))

    # Reject quiet background chatter / room noise without foreground speaker energy
    peak = float(np.max(np.abs(audio)))
    rms = float(np.sqrt(np.mean(audio * audio)))
    if peak < 0.015 or rms < 0.0028:
        return np.zeros((0,), dtype=np.float32)

    # Gentle bounded normalization so close-mic speech is clear without amplifying background noise
    if 0.05 < peak < 0.78:
        gain = min(5.0, 0.82 / peak)
        audio = np.clip(audio * gain, -1.0, 1.0)
    return audio


def load_model(prefer_multilingual: bool = False) -> tuple[WhisperModel, str]:
    hf_cache = os.path.expanduser("~/.cache/huggingface/hub")

    def has_cached(repo_dir: str) -> bool:
        target = os.path.join(hf_cache, repo_dir)
        if not os.path.isdir(target):
            return False
        for _, _, files in os.walk(target):
            if "model.bin" in files:
                return True
        return False

    if prefer_multilingual:
        if has_cached("models--Systran--faster-whisper-base"):
            try:
                return (
                    WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=4, local_files_only=True),
                    "base",
                )
            except Exception:
                pass
        try:
            return (
                WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=4),
                "base",
            )
        except Exception:
            pass

    if has_cached("models--Systran--faster-whisper-tiny.en"):
        try:
            return (
                WhisperModel("tiny.en", device="cpu", compute_type="int8", cpu_threads=4, local_files_only=True),
                "tiny.en",
            )
        except Exception:
            pass

    return (
        WhisperModel("base.en", device="cpu", compute_type="int8", cpu_threads=4, local_files_only=True),
        "base.en",
    )


def main() -> None:
    models: dict[str, tuple[WhisperModel, str]] = {}
    models["en"] = load_model(prefer_multilingual=False)
    # Preload multilingual model too if already cached locally so Hindi / non-English has zero cold delay
    hf_cache = os.path.expanduser("~/.cache/huggingface/hub")
    if os.path.isdir(os.path.join(hf_cache, "models--Systran--faster-whisper-base")):
        models["multi"] = load_model(prefer_multilingual=True)

    sys.stdout.write(json.dumps({"ready": True, "model": models["en"][1]}) + "\n")
    sys.stdout.flush()

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            audio_path = req.get("path")
            prompt_hint = req.get("prompt") or None
            req_lang = (req.get("language") or "").strip().lower()
            if req_lang in ("", "auto", "default", "multilingual"):
                req_lang = None
            elif "-" in req_lang:
                req_lang = req_lang.split("-", 1)[0]

            if not audio_path:
                raise ValueError("Missing audio path")

            audio_np = decode_audio_to_16k_mono(audio_path)
            if audio_np.size < 3200:  # < 200ms after noise gate
                sys.stdout.write(
                    json.dumps({"id": req_id, "text": "", "language": req_lang or "en"}) + "\n"
                )
                sys.stdout.flush()
                continue

            use_multi = req_lang != "en"
            if use_multi:
                if "multi" not in models:
                    models["multi"] = load_model(prefer_multilingual=True)
                model, model_name = models["multi"]
            else:
                model, model_name = models["en"]

            effective_prompt = prompt_hint
            if req_lang == "hi":
                effective_prompt = "नमस्ते, बताइए। हाँ, बिल्कुल।"

            segments, info = model.transcribe(
                audio_np,
                language=req_lang,
                beam_size=1,
                best_of=1,
                temperature=0.0,
                repetition_penalty=1.2,
                no_repeat_ngram_size=3,
                initial_prompt=effective_prompt,
                condition_on_previous_text=False,
                no_speech_threshold=0.65,
                log_prob_threshold=-1.05,
                vad_filter=False,
            )
            kept = []
            for seg in segments:
                no_speech = float(getattr(seg, "no_speech_prob", 0.0) or 0.0)
                avg_logprob = float(getattr(seg, "avg_logprob", 0.0) or 0.0)
                if no_speech > 0.65 or avg_logprob < -1.15:
                    continue
                part = seg.text.strip()
                if part:
                    kept.append(part)

            text = " ".join(kept).strip()
            sys.stdout.write(
                json.dumps(
                    {
                        "id": req_id,
                        "text": text,
                        "language": getattr(info, "language", "en"),
                        "model": model_name,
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
    main()
