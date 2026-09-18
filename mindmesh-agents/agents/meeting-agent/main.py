import sys
import os
import shutil
import tempfile
from pathlib import Path
from datetime import datetime

# Windows fix: default stdout encoding is cp1252 which crashes on any
# Unicode character outside that range (smart quotes, em dashes, etc.)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

import threading
from fastapi import FastAPI, File, UploadFile, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from dotenv import load_dotenv
import pymongo

from transcriber import transcribe_audio_file
import whisper.audio as _wa

load_dotenv()

print(f"[MeetingAgent] ffmpeg path in use: {_wa.FFMPEG_BIN}")

# ── FastAPI App ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="MindMesh Meeting Agent",
    description=(
        "Transcribes meeting audio using Whisper (local, free). "
        "Implements Sliding Window chunking for large files. "
        "Applies PII redaction before storing transcripts."
    ),
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── MongoDB ───────────────────────────────────────────────────────────────────
MONGODB_URI = os.getenv("MONGODB_URI")
MONGODB_DB_NAME = os.getenv("MONGODB_DB_NAME", "mindmesh")

try:
    mongo_client = pymongo.MongoClient(
        MONGODB_URI, serverSelectionTimeoutMS=5000
    )
    mongo_client.server_info()
    db = mongo_client[MONGODB_DB_NAME]
    meetings_col = db["meetings"]
    print(f"[MeetingAgent] MongoDB connected: {MONGODB_DB_NAME}")
except Exception as e:
    print(f"[MeetingAgent] MongoDB connection failed: {e}")
    meetings_col = None

# ── Constants ─────────────────────────────────────────────────────────────────
SUPPORTED_FORMATS = {".mp3", ".mp4", ".wav", ".m4a", ".ogg", ".webm"}

# Use a local temp dir inside the agent folder — avoids [WinError 2] failures
# that occur when the system TEMP/TMP env var points to a path that doesn't
# exist or is temporarily unavailable (network drive, OneDrive, etc.).
TEMP_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "temp_uploads")
os.makedirs(TEMP_DIR, exist_ok=True)
print(f"[MeetingAgent] Temp dir: {TEMP_DIR} (exists: {os.path.isdir(TEMP_DIR)})", flush=True)

WHISPER_MODEL_NAME = os.getenv("WHISPER_MODEL", "base")


# ── Response Schemas ──────────────────────────────────────────────────────────
class TranscriptionResponse(BaseModel):
    success: bool
    job_id: str
    meeting_id: str
    transcript: str
    confidence_score: float
    word_count: int
    was_chunked: bool
    chunk_count: int
    pii_redactions: int
    file_size_mb: float
    status: str              # "transcribed" | "failed"
    fail_safe_triggered: bool
    message: str


class HealthResponse(BaseModel):
    status: str
    agent: str
    whisper_model: str
    mongodb_connected: bool
    confidence_threshold: float


# ── Health Check ──────────────────────────────────────────────────────────────
@app.get("/health", response_model=HealthResponse)
@app.get("/", response_model=HealthResponse)
async def health():
    return HealthResponse(
        status="healthy",
        agent="MindMesh Meeting Agent v1.0",
        whisper_model=WHISPER_MODEL_NAME,
        mongodb_connected=meetings_col is not None,
        confidence_threshold=float(os.getenv("CONFIDENCE_THRESHOLD", "0.30"))
    )


# ── Background worker ─────────────────────────────────────────────────────────
def _process_audio_job(temp_path: str, job_id: str, meeting_id: str):
    """
    Runs the heavy Whisper transcription in a background thread and writes the
    result to MongoDB. The HTTP request has already returned 202 by now, so this
    can take as long as it needs — Node polls MongoDB for completion.
    """
    try:
        if meetings_col is not None:
            meetings_col.update_one(
                {"job_id": job_id},
                {"$set": {"status": "processing", "updated_at": datetime.utcnow()}}
            )

        result = transcribe_audio_file(temp_path)

        if meetings_col is not None:
            meetings_col.update_one(
                {"job_id": job_id},
                {"$set": {
                    "transcript_text":   result["transcript"],
                    "confidence_score":  result["confidence_score"],
                    "word_count":        result["word_count"],
                    "status":            result["status"],         # "transcribed"
                    "fail_safe_triggered": result["fail_safe_triggered"],
                    "pii_redactions":    result["pii_redactions"],
                    "updated_at":        datetime.utcnow(),
                }}
            )
        print(f"[MeetingAgent] job {job_id} done → status={result['status']}, "
              f"{result['word_count']} words", flush=True)

    except Exception as e:
        import traceback
        tb = traceback.format_exc()
        print(f"[MeetingAgent] job {job_id} FAILED:\n{tb}", flush=True)
        try:
            with open(os.path.join(TEMP_DIR, "error_log.txt"), "a", encoding="utf-8") as _f:
                _f.write(f"\n=== {datetime.utcnow()} job={job_id} ===\n{tb}\n")
        except OSError:
            pass
        if meetings_col is not None:
            meetings_col.update_one(
                {"job_id": job_id},
                {"$set": {"status": "failed", "error_message": str(e)[:500],
                          "updated_at": datetime.utcnow()}}
            )
    finally:
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                pass


# ── Main Transcription Endpoint (async: returns 202, processes in background) ──
@app.post("/v1/transcribe")
async def transcribe(
    audio: UploadFile = File(..., description="Meeting audio: MP3, MP4, WAV, M4A, OGG, WEBM"),
    meeting_id: str = Form(..., description="The MongoDB _id of the meeting document"),
    job_id: str = Form(..., description="Unique job UUID assigned by the Node backend"),
    project_id: str = Form(..., description="Project this meeting belongs to"),
):
    """
    Accept the audio, persist it, and kick off transcription in a background
    thread. Returns 202 immediately so the caller never blocks on long audio —
    Node polls MongoDB (status: processing → transcribed/failed) for the result.
    """
    ext = Path(audio.filename).suffix.lower()
    if ext not in SUPPORTED_FORMATS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported format '{ext}'. Allowed: {', '.join(SUPPORTED_FORMATS)}",
        )

    temp_path = os.path.join(TEMP_DIR, f"mindmesh_{job_id}{ext}")

    # Save the upload to disk (fast) before responding.
    try:
        with open(temp_path, "wb") as f:
            shutil.copyfileobj(audio.file, f)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Could not save upload: {e}")

    size_mb = os.path.getsize(temp_path) / (1024 * 1024)
    print(f"\n[MeetingAgent] queued job {job_id} — {audio.filename} ({size_mb:.1f}MB) "
          f"→ transcribing in background", flush=True)

    # Detached worker thread; the request returns immediately.
    threading.Thread(
        target=_process_audio_job, args=(temp_path, job_id, meeting_id), daemon=True
    ).start()

    return JSONResponse(
        status_code=202,
        content={
            "success": True,
            "job_id": job_id,
            "meeting_id": meeting_id,
            "status": "processing",
            "message": "Transcription started — poll meeting status for the result.",
        },
    )


# ── Text-input fallback (for typed meeting notes) ─────────────────────────────
@app.post("/v1/transcribe-text")
async def transcribe_text(
    text: str = Form(..., description="Pre-written meeting notes or typed transcript"),
    meeting_id: str = Form(...),
    job_id: str = Form(...),
    project_id: str = Form(...)
):
    """
    For typed meeting notes instead of audio.
    Applies PII redaction and stores directly as transcript.
    """
    from pii_redactor import redact_pii

    pii = redact_pii(text)

    if meetings_col is not None:
        meetings_col.update_one(
            {"job_id": job_id},
            {"$set": {
                "transcript_text": pii["redacted_text"],
                "confidence_score": 1.0,
                "word_count": len(text.split()),
                "status": "transcribed",
                "fail_safe_triggered": False,
                "pii_redactions": pii["total_redactions"],
                "updated_at": datetime.utcnow()
            }}
        )

    return {
        "success": True,
        "job_id": job_id,
        "meeting_id": meeting_id,
        "transcript": pii["redacted_text"],
        "confidence_score": 1.0,
        "word_count": len(text.split()),
        "pii_redactions": pii["total_redactions"],
        "status": "transcribed",
        "fail_safe_triggered": False,
        "message": "Text transcript stored successfully."
    }


# ── Entry Point ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("AGENT_PORT", "8001"))
    print(f"[MeetingAgent] Starting server on http://localhost:{port}")
    print(f"[MeetingAgent] API docs: http://localhost:{port}/docs")
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=port,
        reload=True,
        reload_dirs=["."],
        reload_excludes=["venv/*", "*.pyc", "__pycache__/*"],
        log_level="info"
    )