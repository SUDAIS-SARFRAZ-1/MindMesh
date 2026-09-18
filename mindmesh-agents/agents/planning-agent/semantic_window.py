"""
Semantic Context Window Manager
Implements 2000-word sliding window with 200-word overlap buffer.
Addresses the "Lost in the Middle" problem for long transcripts.
"""

from typing import List
import os
from dotenv import load_dotenv

load_dotenv()

WINDOW_WORDS = int(os.getenv("SEMANTIC_WINDOW_WORDS", "2000"))
OVERLAP_WORDS = int(os.getenv("SEMANTIC_OVERLAP_WORDS", "200"))


def split_into_semantic_windows(transcript: str) -> List[str]:
    """
    Split transcript into overlapping semantic windows.
    
    Each window is WINDOW_WORDS words long.
    Consecutive windows share OVERLAP_WORDS at their boundaries.
    This overlap preserves context continuity — a requirement
    mentioned at the end of window 1 is repeated at the start
    of window 2, so the LLM never loses context.
    
    Returns: List of text chunks. Single item if transcript is short.
    """
    words = transcript.split()
    total_words = len(words)

    # Short transcript — no splitting needed
    if total_words <= WINDOW_WORDS:
        print(f"[SemanticWindow] {total_words} words — no split needed.")
        return [transcript]

    chunks = []
    start = 0
    chunk_idx = 0

    while start < total_words:
        end = min(start + WINDOW_WORDS, total_words)
        chunk_words = words[start:end]
        chunk_text = " ".join(chunk_words)
        chunks.append(chunk_text)

        print(
            f"[SemanticWindow] Window {chunk_idx}: "
            f"words {start}–{end} ({end - start} words)"
        )

        # Move forward by (WINDOW_WORDS - OVERLAP_WORDS)
        # This creates the overlap buffer at each boundary
        advance = WINDOW_WORDS - OVERLAP_WORDS
        start += advance
        chunk_idx += 1

        # Safety — if remaining words are only overlap size, include them in last chunk
        if start < total_words and (total_words - start) <= OVERLAP_WORDS:
            final_chunk = " ".join(words[start:])
            if final_chunk.strip():
                chunks.append(final_chunk)
            break

    print(f"[SemanticWindow] Split into {len(chunks)} windows.")
    return chunks


def merge_extraction_results(results: List[dict]) -> dict:
    """
    Merge extraction results from multiple semantic windows.
    Deduplicates Epics by title similarity.
    Combines action items and risks from all windows.
    """
    if not results:
        return {"epics": [], "action_items": [], "risks": [], "summary": ""}

    if len(results) == 1:
        return results[0]

    merged_epics = []
    seen_epic_titles = set()
    merged_action_items = []
    merged_risks = []
    summaries = []

    for result in results:
        # Merge epics with deduplication
        for epic in result.get("epics", []):
            title_key = epic.get("title", "").lower().strip()
            # Simple deduplication — skip if very similar title already exists
            is_duplicate = any(
                _similarity(title_key, seen) > 0.7
                for seen in seen_epic_titles
            )
            if not is_duplicate:
                merged_epics.append(epic)
                seen_epic_titles.add(title_key)

        # Collect all action items
        merged_action_items.extend(result.get("action_items", []))

        # Collect all risks
        merged_risks.extend(result.get("risks", []))

        # Collect summaries
        if result.get("summary"):
            summaries.append(result["summary"])

    # Deduplicate action items and risks by text similarity
    merged_action_items = _deduplicate_strings(merged_action_items)
    merged_risks = _deduplicate_strings(merged_risks)

    combined_summary = " ".join(summaries)

    print(
        f"[SemanticWindow] Merged {len(results)} windows → "
        f"{len(merged_epics)} epics, "
        f"{len(merged_action_items)} action items, "
        f"{len(merged_risks)} risks"
    )

    return {
        "epics": merged_epics,
        "action_items": merged_action_items,
        "risks": merged_risks,
        "summary": combined_summary
    }


def _similarity(a: str, b: str) -> float:
    """Simple word-overlap similarity score between two strings."""
    if not a or not b:
        return 0.0
    words_a = set(a.lower().split())
    words_b = set(b.lower().split())
    if not words_a or not words_b:
        return 0.0
    intersection = words_a & words_b
    union = words_a | words_b
    return len(intersection) / len(union)


def _deduplicate_strings(items: List[str]) -> List[str]:
    """Remove near-duplicate strings from a list."""
    unique = []
    for item in items:
        is_dup = any(_similarity(item, u) > 0.7 for u in unique)
        if not is_dup:
            unique.append(item)
    return unique