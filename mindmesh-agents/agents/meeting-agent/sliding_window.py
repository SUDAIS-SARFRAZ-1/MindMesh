import os
import tempfile
from pathlib import Path
from typing import List, Tuple


def _configure_pydub():
    """Point pydub at the bundled ffmpeg.exe so it never falls back to PATH lookup."""
    _bin = os.path.join(os.path.dirname(os.path.abspath(__file__)), "bin", "ffmpeg.exe")
    if os.path.isfile(_bin):
        from pydub import AudioSegment
        AudioSegment.converter = _bin
        AudioSegment.ffmpeg    = _bin
        AudioSegment.ffprobe   = _bin  # pydub uses ffmpeg as a ffprobe fallback


_configure_pydub()


def get_file_size_mb(file_path: str) -> float:
    """Return file size in MB."""
    return os.path.getsize(file_path) / (1024 * 1024)


def split_audio_into_chunks(
    file_path: str,
    max_chunk_mb: float = 24.0,
    overlap_seconds: int = 10
) -> List[str]:
    """
    Sliding Window algorithm: splits large audio files into overlapping chunks.
    Prevents memory overflow for recordings larger than 25MB.
    Returns list of temp file paths (original path if no split needed).
    """
    from pydub import AudioSegment

    file_size_mb = get_file_size_mb(file_path)

    if file_size_mb <= max_chunk_mb:
        print(f"[SlidingWindow] File {file_size_mb:.1f}MB — no chunking needed.")
        return [file_path]

    print(f"[SlidingWindow] File {file_size_mb:.1f}MB — splitting into chunks...")

    # Use from_file() for all formats — it auto-detects via ffmpeg and handles
    # webm/ogg/m4a correctly.  from_mp3() on a .webm file would corrupt the decode.
    audio = AudioSegment.from_file(file_path)

    total_ms = len(audio)
    total_s = total_ms / 1000
    file_bytes = os.path.getsize(file_path)
    bytes_per_sec = file_bytes / total_s
    max_bytes = max_chunk_mb * 1024 * 1024
    chunk_s = max(60, max_bytes / bytes_per_sec)  # min 60s per chunk
    chunk_ms = int(chunk_s * 1000)
    overlap_ms = overlap_seconds * 1000

    chunk_paths = []
    start_ms = 0
    idx = 0

    while start_ms < total_ms:
        end_ms = min(start_ms + chunk_ms, total_ms)
        chunk = audio[start_ms:end_ms]
        tmp = tempfile.NamedTemporaryFile(
            suffix=f"_chunk{idx}.mp3", delete=False
        )
        chunk.export(tmp.name, format="mp3")
        chunk_paths.append(tmp.name)
        size = get_file_size_mb(tmp.name)
        print(
            f"[SlidingWindow] Chunk {idx}: "
            f"{start_ms/1000:.0f}s–{end_ms/1000:.0f}s ({size:.1f}MB)"
        )
        start_ms = end_ms - overlap_ms
        if start_ms >= end_ms:
            break
        idx += 1

    print(f"[SlidingWindow] Created {len(chunk_paths)} chunks.")
    return chunk_paths


def merge_transcripts(transcripts: List[Tuple[str, int]]) -> str:
    """
    Merges overlapping chunk transcripts into one continuous text.
    Detects and removes duplicate content at chunk boundaries.
    """
    if not transcripts:
        return ""
    if len(transcripts) == 1:
        return transcripts[0][0].strip()

    merged = transcripts[0][0].strip()

    for i in range(1, len(transcripts)):
        current = transcripts[i][0].strip()
        words_merged = merged.split()
        words_current = current.split()
        overlap_found = False

        for size in range(min(30, len(words_merged), len(words_current)), 5, -1):
            end_part = " ".join(words_merged[-size:]).lower()
            start_part = " ".join(words_current[:size]).lower()
            if end_part == start_part:
                merged = merged + " " + " ".join(words_current[size:])
                overlap_found = True
                break

        if not overlap_found:
            merged = merged + " " + current

    return merged.strip()


def cleanup_temp_files(chunk_paths: List[str], original_path: str) -> None:
    """Remove temp chunk files — never deletes the original."""
    for path in chunk_paths:
        if path != original_path and os.path.exists(path):
            os.remove(path)
    print(f"[SlidingWindow] Cleaned up {len(chunk_paths)} temp files.")