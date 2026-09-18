import sys
import os
import shutil
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

# ── ffmpeg path resolution — MUST happen before 'import whisper' ─────────────
# whisper/audio.py reads os.environ["MINDMESH_FFMPEG"] once at import time into
# FFMPEG_BIN.  Setting it here (before the import) guarantees the absolute path
# is used for every subprocess call, even when ffmpeg is not on the system PATH.
_BIN_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "bin")
_FFMPEG_EXE = os.path.join(_BIN_DIR, "ffmpeg.exe")

if not os.path.isfile(_FFMPEG_EXE):
    _FFMPEG_EXE = shutil.which("ffmpeg") or "ffmpeg"

os.environ["MINDMESH_FFMPEG"] = _FFMPEG_EXE

if os.path.isdir(_BIN_DIR) and _BIN_DIR not in os.environ.get("PATH", ""):
    os.environ["PATH"] = _BIN_DIR + os.pathsep + os.environ.get("PATH", "")

print(f"[Transcriber] ffmpeg: {_FFMPEG_EXE}")

import wave
import whisper
import numpy as _np
from subprocess import run as _sp_run, CalledProcessError as _CPError

from dotenv import load_dotenv

from sliding_window import get_file_size_mb, merge_transcripts
from pii_redactor import redact_pii

load_dotenv()

WHISPER_MODEL_NAME = os.getenv("WHISPER_MODEL", "base")
MAX_CHUNK_MB = float(os.getenv("MAX_CHUNK_SIZE_MB", "24"))
CONFIDENCE_THRESHOLD = float(os.getenv("CONFIDENCE_THRESHOLD", "0.30"))

print(f"[Transcriber] Loading Whisper '{WHISPER_MODEL_NAME}' model...")
print("[Transcriber] First run will download the model — please wait...")
MODEL = whisper.load_model(WHISPER_MODEL_NAME)
print(f"[Transcriber] Whisper '{WHISPER_MODEL_NAME}' ready.")


def _calculate_confidence(whisper_result: dict) -> float:
    """
    Convert Whisper's segment-level log probabilities into a 0.0–1.0 score.

    Previous formula multiplied avg_logprob (a negative number) by
    (1 - no_speech_prob), which made the result *less* negative whenever
    no_speech_prob was high — the opposite of what we want.

    Correct approach:
      - Skip segments where Whisper itself says there is no speech
        (no_speech_prob > 0.6); they add noise to the estimate.
      - avg_logprob for real speech is typically -0.3 (clear) to -1.0 (noisy).
        We rescale [-1.5, 0.0] → [0.0, 1.0] linearly — anything below -1.5 is
        clamped to 0.
    """
    segments = whisper_result.get("segments", [])
    if not segments:
        return 0.0

    total_log_prob = 0.0
    total_tokens = 0

    for seg in segments:
        no_speech = seg.get("no_speech_prob", 0.0)
        if no_speech > 0.6:          # silence / background — skip entirely
            continue
        avg_log = seg.get("avg_logprob", -1.5)
        tokens = max(1, len(seg.get("tokens", [1])))
        total_log_prob += avg_log * tokens
        total_tokens += tokens

    if total_tokens == 0:
        return 0.0

    avg = total_log_prob / total_tokens
    # Rescale [-1.5, 0.0] → [0.0, 1.0]
    confidence = max(0.0, min(1.0, (avg + 1.5) / 1.5))
    return round(confidence, 4)


def _load_wav_native(file_path: str, target_sr: int = 16000) -> _np.ndarray:
    """Load a WAV file using Python's built-in wave module — zero external deps."""
    import wave
    with wave.open(file_path, 'rb') as wf:
        n_ch   = wf.getnchannels()
        sw     = wf.getsampwidth()
        orig_sr = wf.getframerate()
        raw    = wf.readframes(wf.getnframes())

    dtype = {1: _np.int8, 2: _np.int16, 4: _np.int32}.get(sw, _np.int16)
    audio = _np.frombuffer(raw, dtype=dtype).astype(_np.float32)
    audio /= float(_np.iinfo(dtype).max)

    if n_ch > 1:                           # stereo → mono
        audio = audio.reshape(-1, n_ch).mean(axis=1)

    if orig_sr != target_sr:               # resample via linear interp (numpy only)
        n_new  = int(len(audio) * target_sr / orig_sr)
        x_old  = _np.linspace(0, len(audio) - 1, n_new)
        audio  = _np.interp(x_old, _np.arange(len(audio)), audio).astype(_np.float32)

    return audio


def _load_audio(file_path: str, sr: int = 16000) -> _np.ndarray:
    """
    Decode audio to float32 @ 16 kHz.
    WAV  → Python built-in wave module (no ffmpeg, no external libs).
    Other → bundled ffmpeg via absolute path.
    """
    if file_path.lower().endswith(".wav"):
        return _load_wav_native(file_path, sr)

    cmd = [
        _FFMPEG_EXE, "-nostdin", "-threads", "0",
        "-i", file_path,
        "-f", "s16le", "-ac", "1", "-acodec", "pcm_s16le",
        "-ar", str(sr), "-",
    ]
    try:
        out = _sp_run(cmd, capture_output=True, check=True).stdout
    except FileNotFoundError:
        raise RuntimeError(
            f"ffmpeg not found at {_FFMPEG_EXE}. "
            "Place ffmpeg.exe in the bin/ folder next to this agent."
        )
    except _CPError as e:
        raise RuntimeError(
            f"ffmpeg failed on {file_path}: {e.stderr.decode(errors='replace')}"
        ) from e
    return _np.frombuffer(out, _np.int16).flatten().astype(_np.float32) / 32768.0


def _iter_audio_chunks(file_path: str, target_sr: int = 16000,
                       chunk_sec: int = 600, overlap_sec: int = 5):
    """
    Yield (audio_array, index) chunks WITHOUT pydub/ffprobe.

    WAV  → streamed segment-by-segment via the built-in wave module, so even a
           400 MB file never loads fully into memory. No ffmpeg required.
    Other→ decoded once via the bundled ffmpeg (single chunk; Whisper windows
           internally). Browser recordings are compressed and stay small.
    """
    if not file_path.lower().endswith(".wav"):
        # Non-WAV: one ffmpeg decode, single chunk
        yield _load_audio(file_path, target_sr), 0
        return

    with wave.open(file_path, "rb") as wf:
        n_ch    = wf.getnchannels()
        sw      = wf.getsampwidth()
        orig_sr = wf.getframerate()
        total   = wf.getnframes()
        dtype   = {1: _np.int8, 2: _np.int16, 4: _np.int32}.get(sw, _np.int16)
        max_val = float(_np.iinfo(dtype).max)

        frames_per_chunk = max(1, int(chunk_sec * orig_sr))
        overlap_frames   = int(overlap_sec * orig_sr)

        idx, start = 0, 0
        while start < total:
            wf.setpos(start)
            to_read = min(frames_per_chunk, total - start)
            raw = wf.readframes(to_read)
            audio = _np.frombuffer(raw, dtype=dtype).astype(_np.float32) / max_val

            if n_ch > 1:                                   # stereo → mono
                audio = audio.reshape(-1, n_ch).mean(axis=1)

            if orig_sr != target_sr and len(audio) > 1:    # resample (numpy only)
                n_new = int(len(audio) * target_sr / orig_sr)
                x_old = _np.linspace(0, len(audio) - 1, n_new)
                audio = _np.interp(x_old, _np.arange(len(audio)), audio).astype(_np.float32)

            yield audio, idx
            idx += 1
            if to_read < frames_per_chunk:
                break
            start += frames_per_chunk - overlap_frames


def transcribe_audio_file(file_path: str) -> dict:
    """
    Core transcription pipeline:
    1. Check file size — apply sliding window if > MAX_CHUNK_MB
    2. Run Whisper STT on each chunk
    3. Merge overlapping chunk transcripts
    4. Apply PII redaction
    5. Return transcript + metadata

    Returns dict with: transcript, confidence_score, word_count,
    was_chunked, chunk_count, pii_redactions, file_size_mb, status
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Audio file not found: {file_path}")

    file_size_mb = get_file_size_mb(file_path)
    print(f"[Transcriber] Processing: {Path(file_path).name} ({file_size_mb:.1f}MB)")

    # Decode + chunk WITHOUT pydub/ffprobe (memory-safe for huge WAVs).
    # Each chunk is a numpy array passed straight to Whisper, so whisper/audio.py
    # and ffprobe are never involved.
    all_transcripts = []
    confidences = []
    chunk_overlap = int(os.getenv("CHUNK_OVERLAP_SECONDS", "5"))
    chunk_seconds = int(os.getenv("CHUNK_SECONDS", "600"))

    i = 0
    for audio_array, idx in _iter_audio_chunks(
        file_path, target_sr=16000,
        chunk_sec=chunk_seconds, overlap_sec=chunk_overlap,
    ):
        i = idx
        print(f"[Transcriber] Transcribing chunk {idx + 1} ({len(audio_array) / 16000:.0f}s)...")
        try:
            result = MODEL.transcribe(
                audio_array,
                language="en",
                task="transcribe",
                verbose=False,
                fp16=False          # CPU-safe: no half-precision
            )
            text = result.get("text", "").strip()
            conf = _calculate_confidence(result)
            all_transcripts.append((text, idx))
            confidences.append(conf)
            print(f"[Transcriber]   Chunk {idx + 1}: {len(text)} chars, conf={conf:.2f}")
        except Exception as e:
            print(f"[Transcriber]   ERROR chunk {idx + 1}: {e}")
            all_transcripts.append((f"[Segment {idx + 1} error]", idx))
            confidences.append(0.0)

    is_chunked = i > 0

    # Merge all chunks (dedupes the overlap)
    raw_transcript = merge_transcripts(all_transcripts)

    # Overall confidence = average across chunks
    overall_confidence = (
        sum(confidences) / len(confidences) if confidences else 0.0
    )

    # Low confidence is a WARNING, not a hard failure — the transcript text was
    # produced and is still useful.  Mark fail_safe_triggered so the UI can show
    # a banner, but keep status = "transcribed" so the pipeline continues to the
    # Planning Agent instead of stopping here.
    fail_safe = overall_confidence < CONFIDENCE_THRESHOLD
    status = "transcribed"
    if fail_safe:
        print(
            f"[Transcriber] Low confidence ({overall_confidence:.2f} < {CONFIDENCE_THRESHOLD}) "
            f"— fail_safe_triggered=True but continuing pipeline."
        )

    # PII Redaction
    print("[Transcriber] Applying PII redaction...")
    pii = redact_pii(raw_transcript)
    clean_transcript = pii["redacted_text"]

    # No temp chunk files to clean up — chunks are in-memory numpy arrays.
    chunk_count = len(all_transcripts)

    word_count = len(clean_transcript.split())
    print(
        f"[Transcriber] Done — {word_count} words, "
        f"confidence={overall_confidence:.2f}, "
        f"PII redactions={pii['total_redactions']}, "
        f"status={status}"
    )

    return {
        "transcript": clean_transcript,
        "confidence_score": overall_confidence,
        "word_count": word_count,
        "was_chunked": is_chunked,
        "chunk_count": chunk_count,
        "pii_redactions": pii["total_redactions"],
        "file_size_mb": round(file_size_mb, 2),
        "status": status,
        "fail_safe_triggered": fail_safe
    }