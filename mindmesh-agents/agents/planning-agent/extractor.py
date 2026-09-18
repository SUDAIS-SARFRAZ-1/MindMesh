"""
Recursive Task Decomposer
Uses Gemini 1.5 Flash to extract structured Epics, User Stories,
Tasks, Acceptance Criteria, Action Items, and Risks from transcripts.

Architecture:
1. Build a carefully engineered prompt with strict JSON schema
2. Call Gemini API with retry logic
3. Parse and validate the JSON response
4. Run recursive decomposition if any Story lacks Tasks
"""

import os
import json
import time
import re
from typing import List, Optional
from dotenv import load_dotenv

import google.generativeai as genai

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
MAX_RETRIES = int(os.getenv("MAX_RETRIES", "3"))
RETRY_DELAY = float(os.getenv("RETRY_DELAY_SECONDS", "2"))

# Configure Gemini
genai.configure(api_key=GEMINI_API_KEY)

# Generation config — low temperature for consistent structured output.
# response_mime_type forces raw JSON (no markdown fences) and improves validity.
# max_output_tokens is generous: JSON is token-dense and gemini-2.5-flash is a
# "thinking" model whose reasoning also draws from this budget — too low a cap
# truncates the response mid-string and breaks JSON parsing.
GENERATION_CONFIG = genai.types.GenerationConfig(
    temperature=0.2,        # Low = more deterministic, structured output
    top_p=0.8,
    top_k=40,
    max_output_tokens=int(os.getenv("MAX_OUTPUT_TOKENS", "32768")),
    response_mime_type="application/json",
)

print(f"[Extractor] Gemini configured — model: {GEMINI_MODEL}")


# ── Prompt Engineering ────────────────────────────────────────────────────────

SYSTEM_INSTRUCTION = """You are an expert Agile Project Manager and Software Architect.
Your job is to analyze meeting transcripts and extract structured agile artifacts.
You ALWAYS respond with valid JSON only. No markdown, no code blocks, no explanation text.
Just the raw JSON object."""


EXTRACTION_PROMPT_TEMPLATE = """Analyze the following meeting transcript and extract all software project requirements.

TRANSCRIPT:
{transcript}

Extract and structure the following into a JSON object. Follow this EXACT schema:

{{
  "epics": [
    {{
      "title": "Short descriptive title of the Epic (e.g. User Authentication Module)",
      "description": "What this Epic covers and its business goal",
      "priority": "High" | "Medium" | "Low",
      "user_stories": [
        {{
          "description": "As a [user role], I want to [action] so that [benefit]",
          "acceptance_criteria": "Given [context], when [action], then [outcome]. Add multiple criteria separated by semicolons.",
          "story_points": <integer 1-13, use Fibonacci: 1,2,3,5,8,13>,
          "priority": "High" | "Medium" | "Low",
          "tasks": [
            {{
              "title": "Specific technical implementation task",
              "description": "Detailed description of what needs to be done",
              "estimated_hours": <number 1-16>,
              "dependencies": ["title of task this depends on", "..."]
            }}
          ]
        }}
      ]
    }}
  ],
  "action_items": [
    "Person Name: specific action they committed to"
  ],
  "risks": [
    "Description of identified risk or concern"
  ],
  "summary": "2-3 sentence summary of what the meeting covered and key decisions made"
}}

RULES:
1. Extract ALL requirements mentioned, even brief ones
2. Every Epic MUST have at least 1 User Story
3. Every User Story MUST have at least 1 Task
4. User Stories MUST follow "As a [role], I want [action] so that [benefit]" format
5. Acceptance criteria MUST be specific and testable
6. Story points: 1=trivial, 2=very small, 3=small, 5=medium, 8=large, 13=very large
7. tasks.estimated_hours: realistic development time (1-16 hours per task)
8. If no action items mentioned, return empty array []
9. If no risks mentioned, return empty array []
10. Return ONLY valid JSON. No markdown. No backticks. No explanation.

JSON RESPONSE:"""


DECOMPOSE_PROMPT_TEMPLATE = """A User Story needs to be broken down into specific implementation tasks.

USER STORY: {story_description}
ACCEPTANCE CRITERIA: {acceptance_criteria}

Generate 2-5 specific technical tasks for this story. Return ONLY this JSON:

{{
  "tasks": [
    {{
      "title": "Specific task title",
      "description": "What exactly needs to be implemented",
      "estimated_hours": <number 1-16>,
      "dependencies": []
    }}
  ]
}}

Return ONLY valid JSON:"""


# ── Gemini API Call ───────────────────────────────────────────────────────────

def call_gemini(prompt: str, attempt: int = 1) -> Optional[str]:
    """
    Call Gemini API with retry logic.
    Returns raw text response or None on failure.
    """
    try:
        model = genai.GenerativeModel(
            model_name=GEMINI_MODEL,
            generation_config=GENERATION_CONFIG,
            system_instruction=SYSTEM_INSTRUCTION
        )

        print(f"[Extractor] Calling Gemini API (attempt {attempt}/{MAX_RETRIES})...")
        response = model.generate_content(prompt)

        if response and response.text:
            print(f"[Extractor] Gemini response received ({len(response.text)} chars)")
            return response.text
        else:
            print(f"[Extractor] Empty response from Gemini")
            return None

    except Exception as e:
        error_msg = str(e)
        print(f"[Extractor] Gemini API error (attempt {attempt}): {error_msg}")

        # Handle rate limit — wait longer
        if "quota" in error_msg.lower() or "rate" in error_msg.lower():
            wait_time = RETRY_DELAY * (attempt * 2)
            print(f"[Extractor] Rate limited — waiting {wait_time}s...")
            time.sleep(wait_time)
        elif attempt < MAX_RETRIES:
            time.sleep(RETRY_DELAY)

        return None


def _repair_truncated_json(text: str) -> Optional[str]:
    """
    Best-effort repair for JSON that was cut off (e.g. the model hit the
    output-token limit mid-string). Closes any open string, drops a trailing
    incomplete property/comma, then balances the open braces/brackets.

    Returns a candidate string to re-parse, or None if nothing salvageable.
    """
    stack = []
    in_string = False
    escape = False

    for ch in text:
        if escape:
            escape = False
            continue
        if in_string:
            if ch == '\\':
                escape = True
            elif ch == '"':
                in_string = False
            continue
        if ch == '"':
            in_string = True
        elif ch in '{[':
            stack.append('}' if ch == '{' else ']')
        elif ch in '}]':
            if stack:
                stack.pop()

    if not stack and not in_string:
        return None  # nothing to repair

    repaired = text
    if in_string:
        repaired += '"'           # close the dangling string value

    repaired = repaired.rstrip()
    repaired = re.sub(r',\s*$', '', repaired)             # trailing comma
    repaired = re.sub(r',?\s*"[^"]*"\s*:\s*$', '', repaired)  # dangling "key":
    repaired = re.sub(r',\s*$', '', repaired.rstrip())

    repaired += ''.join(reversed(stack))  # close open arrays/objects
    return repaired


def parse_json_response(raw_text: str) -> Optional[dict]:
    """
    Parse Gemini's text response into a Python dict.
    Handles markdown code blocks and best-effort repair of truncated JSON.
    """
    if not raw_text:
        return None

    text = raw_text.strip()

    # Remove markdown code blocks if present
    # Pattern 1: ```json ... ```
    if text.startswith("```"):
        text = re.sub(r'^```(?:json)?\s*', '', text)
        text = re.sub(r'\s*```$', '', text)
        text = text.strip()

    # Pattern 2: Just backtick wrapping
    text = text.strip('`').strip()

    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        print(f"[Extractor] JSON parse error: {e}")
        print(f"[Extractor] Raw text preview: {text[:300]}")

        # Try to find a complete JSON object within the text
        json_match = re.search(r'\{.*\}', text, re.DOTALL)
        if json_match:
            try:
                return json.loads(json_match.group())
            except json.JSONDecodeError:
                pass

        # Last resort: the response was likely truncated at the token limit —
        # try to salvage the complete portion by repairing the structure.
        repaired = _repair_truncated_json(text)
        if repaired:
            try:
                result = json.loads(repaired)
                print("[Extractor] Recovered partial JSON from a truncated response")
                return result
            except json.JSONDecodeError:
                pass

        return None


# ── Recursive Decomposition ───────────────────────────────────────────────────

def decompose_story_into_tasks(story: dict) -> List[dict]:
    """
    Recursive Task Decomposer.
    If a User Story has no tasks (or just 1 vague task),
    calls Gemini again specifically to break it into tasks.
    
    This is the "recursive" part — it can handle any level of
    abstraction that Gemini initially produces.
    """
    existing_tasks = story.get("tasks", [])

    # Story already has tasks from the main extraction — don't spend an extra
    # Gemini call (the free tier is only 20 requests/day, and one decomposition
    # call per story exhausts the quota fast).
    if len(existing_tasks) >= 1:
        return existing_tasks

    print(
        f"[Extractor] Story '{story.get('description', '')[:50]}...' "
        f"has insufficient tasks — decomposing recursively..."
    )

    prompt = DECOMPOSE_PROMPT_TEMPLATE.format(
        story_description=story.get("description", ""),
        acceptance_criteria=story.get("acceptance_criteria", "")
    )

    for attempt in range(1, MAX_RETRIES + 1):
        raw = call_gemini(prompt, attempt)
        if not raw:
            continue

        parsed = parse_json_response(raw)
        if parsed and "tasks" in parsed:
            tasks = parsed["tasks"]
            if tasks:
                print(f"[Extractor] Decomposed into {len(tasks)} tasks")
                return tasks

        time.sleep(RETRY_DELAY)

    # Fallback — generate a minimal task if decomposition fails
    print(f"[Extractor] Decomposition failed — using fallback task")
    return [{
        "title": f"Implement: {story.get('description', 'Feature')[:50]}",
        "description": "Full implementation as described in user story",
        "estimated_hours": 4,
        "dependencies": []
    }]


def extract_from_window(transcript_chunk: str, chunk_index: int) -> Optional[dict]:
    """
    Extract requirements from a single transcript window.
    Handles API retries and JSON parsing failures.
    """
    prompt = EXTRACTION_PROMPT_TEMPLATE.format(transcript=transcript_chunk)

    for attempt in range(1, MAX_RETRIES + 1):
        raw_response = call_gemini(prompt, attempt)
        if not raw_response:
            if attempt < MAX_RETRIES:
                time.sleep(RETRY_DELAY)
            continue

        parsed = parse_json_response(raw_response)

        if parsed and "epics" in parsed:
            epics = parsed.get("epics", [])
            print(
                f"[Extractor] Window {chunk_index}: "
                f"extracted {len(epics)} epics"
            )

            # Apply recursive decomposition to any story missing tasks
            for epic in epics:
                for story in epic.get("user_stories", []):
                    story["tasks"] = decompose_story_into_tasks(story)

            return parsed

        print(
            f"[Extractor] Window {chunk_index} attempt {attempt}: "
            f"invalid response — retrying..."
        )
        time.sleep(RETRY_DELAY)

    print(f"[Extractor] Window {chunk_index}: all {MAX_RETRIES} attempts failed")
    return None


def extract_requirements(transcript: str) -> dict:
    """
    Main extraction entry point.
    Handles single-window and multi-window transcripts.
    
    Returns the complete structured extraction result.
    """
    from semantic_window import split_into_semantic_windows, merge_extraction_results

    if not transcript or not transcript.strip():
        raise ValueError("Transcript is empty")

    # Split into semantic windows if needed
    windows = split_into_semantic_windows(transcript)
    print(f"[Extractor] Processing {len(windows)} semantic window(s)")

    results = []
    for i, window in enumerate(windows):
        print(f"\n[Extractor] ── Window {i+1}/{len(windows)} ──────────")
        result = extract_from_window(window, i)
        if result:
            results.append(result)
        else:
            print(f"[Extractor] WARNING: Window {i+1} returned no data")

    if not results:
        raise RuntimeError(
            "Extraction failed — Gemini returned no valid data. "
            "Check your GEMINI_API_KEY in the .env file."
        )

    # Merge results from all windows
    merged = merge_extraction_results(results)

    # Final validation — ensure we have at least one epic
    if not merged.get("epics"):
        raise RuntimeError(
            "No epics could be extracted from this transcript. "
            "The transcript may not contain enough requirement information."
        )

    return merged