"""
MindMesh Planning Agent — FastAPI Server
Port: 8002

Endpoints:
  GET  /health              — Health check
  POST /v1/extract          — Extract requirements from transcript
  POST /v1/extract-minimal  — Lightweight extraction (no MongoDB write)
"""

import os
import uuid
from datetime import datetime
from typing import Optional, List

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv
import pymongo

from extractor import extract_requirements
from validator import validate_all_stories
from dependency_graph import DependencyGraph

load_dotenv()

# ── FastAPI App ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="MindMesh Planning Agent",
    description=(
        "Extracts structured Epics, User Stories, Tasks, and Acceptance Criteria "
        "from meeting transcripts using Gemini 1.5 Flash. "
        "Implements Recursive Task Decomposer, INVEST Validation, "
        "and Dependency Graph (DAG) cycle detection."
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
MONGODB_URI     = os.getenv("MONGODB_URI")
MONGODB_DB_NAME = os.getenv("MONGODB_DB_NAME", "mindmesh")

try:
    mongo_client = pymongo.MongoClient(
        MONGODB_URI, serverSelectionTimeoutMS=5000
    )
    mongo_client.server_info()
    db = mongo_client[MONGODB_DB_NAME]
    drafts_col   = db["draft_backlogs"]
    meetings_col = db["meetings"]
    print(f"[PlanningAgent] MongoDB connected: {MONGODB_DB_NAME}")
except Exception as e:
    print(f"[PlanningAgent] MongoDB connection failed: {e}")
    drafts_col   = None
    meetings_col = None

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")


# ── Request / Response Schemas ────────────────────────────────────────────────

class ExtractionRequest(BaseModel):
    transcript:  str   = Field(..., min_length=10, description="Meeting transcript text")
    meeting_id:  str   = Field(..., description="MongoDB meeting document ID")
    job_id:      str   = Field(..., description="Unique job identifier")
    project_id:  str   = Field(..., description="Project this meeting belongs to")


class HealthResponse(BaseModel):
    status:            str
    agent:             str
    gemini_model:      str
    mongodb_connected: bool


# ── Endpoints ─────────────────────────────────────────────────────────────────

@app.get("/health", response_model=HealthResponse)
@app.get("/",       response_model=HealthResponse)
async def health():
    return HealthResponse(
        status="healthy",
        agent="MindMesh Planning Agent v1.0",
        gemini_model=GEMINI_MODEL,
        mongodb_connected=drafts_col is not None
    )


@app.post("/v1/extract")
async def extract(req: ExtractionRequest):
    """
    Main extraction endpoint.

    Full pipeline:
    1. Validate transcript length
    2. Run Semantic Context Window splitting
    3. Call Gemini API for each window
    4. Apply Recursive Task Decomposer
    5. Run INVEST Validation on all stories
    6. Run Dependency Graph cycle detection
    7. Store draft backlog in MongoDB
    8. Return complete structured backlog
    """

    print(f"\n[PlanningAgent] ── New Extraction Job ──────────")
    print(f"[PlanningAgent] job_id    : {req.job_id}")
    print(f"[PlanningAgent] meeting_id: {req.meeting_id}")
    print(f"[PlanningAgent] words     : {len(req.transcript.split())}")

    # ── Step 1: Validate input ─────────────────────────────────────────────
    if len(req.transcript.strip()) < 10:
        raise HTTPException(
            status_code=400,
            detail="Transcript too short. Need at least 10 characters."
        )

    if len(req.transcript.split()) < 5:
        raise HTTPException(
            status_code=422,
            detail="Transcript too short for meaningful extraction (minimum 5 words)."
        )

    try:
        # ── Step 2 & 3: Extract via Gemini + Semantic Windows ─────────────
        print("[PlanningAgent] Starting Gemini extraction pipeline...")
        extraction = extract_requirements(req.transcript)

        epics        = extraction.get("epics", [])
        action_items = extraction.get("action_items", [])
        risks        = extraction.get("risks", [])
        summary      = extraction.get("summary", "")

        print(f"[PlanningAgent] Extracted: {len(epics)} epics")

        # ── Step 4: INVEST Validation ──────────────────────────────────────
        print("[PlanningAgent] Running INVEST validation...")
        epics, invest_stats = validate_all_stories(epics)

        # ── Step 5: Dependency Graph Validation ────────────────────────────
        print("[PlanningAgent] Running dependency graph validation...")
        dag = DependencyGraph()
        dag_result = dag.validate_backlog(epics)

        # If cycles detected — remove the circular dependencies automatically
        if dag_result["cycle_detected"]:
            print(
                f"[PlanningAgent] Circular dependencies detected — auto-removing..."
            )
            epics = _remove_circular_dependencies(epics, dag_result["cycles"])

        # ── Step 6: Count all artifacts ───────────────────────────────────
        total_stories = sum(
            len(epic.get("user_stories", []))
            for epic in epics
        )
        total_tasks = sum(
            len(story.get("tasks", []))
            for epic in epics
            for story in epic.get("user_stories", [])
        )

        # ── Step 7: Build the draft backlog document ───────────────────────
        gtid = str(uuid.uuid4())  # Global Transaction ID for atomic commit later

        draft_document = {
            "gtid":           gtid,
            "job_id":         req.job_id,
            "meeting_id":     req.meeting_id,
            "project_id":     req.project_id,
            "status":         "draft",
            "backlog": {
                "epics":   epics,
                "summary": summary
            },
            "action_items":   action_items,
            "risks":          risks,
            "invest_stats":   invest_stats,
            "dag_validation": dag_result,
            "stats": {
                "total_epics":   len(epics),
                "total_stories": total_stories,
                "total_tasks":   total_tasks,
            },
            "created_at":  datetime.utcnow(),
            "updated_at":  datetime.utcnow()
        }

        # ── Step 8: Save to MongoDB ────────────────────────────────────────
        if drafts_col is not None:
            result = drafts_col.insert_one(draft_document)
            draft_id = str(result.inserted_id)
            print(f"[PlanningAgent] Draft saved to MongoDB: {draft_id}")

            # Update the meetings document status
            if meetings_col is not None:
                meetings_col.update_one(
                    {"job_id": req.job_id},
                    {"$set": {
                        "status":     "extracted",
                        "draft_id":   draft_id,
                        "updated_at": datetime.utcnow()
                    }}
                )
        else:
            draft_id = f"no_db_{gtid[:8]}"
            print("[PlanningAgent] MongoDB not connected — draft not persisted")

        # Remove MongoDB ObjectId before returning (not JSON serialisable)
        if "_id" in draft_document:
            del draft_document["_id"]

        print(
            f"[PlanningAgent] ✓ Complete — "
            f"{len(epics)} epics, "
            f"{total_stories} stories, "
            f"{total_tasks} tasks"
        )

        return {
            "success":                    True,
            "job_id":                     req.job_id,
            "meeting_id":                 req.meeting_id,
            "project_id":                 req.project_id,
            "draft_id":                   draft_id,
            "gtid":                       gtid,
            "backlog": {
                "epics":   epics,
                "summary": summary
            },
            "action_items":               action_items,
            "risks":                      risks,
            "invest_stats":               invest_stats,
            "dag_validation":             dag_result,
            "circular_dependencies_detected": dag_result["cycle_detected"],
            "stats": {
                "total_epics":   len(epics),
                "total_stories": total_stories,
                "total_tasks":   total_tasks,
            },
            "status":  "draft",
            "message": (
                f"Successfully extracted {len(epics)} epics, "
                f"{total_stories} user stories, "
                f"{total_tasks} tasks."
            )
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        print(f"[PlanningAgent] FATAL ERROR: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Extraction pipeline failed: {str(e)}"
        )


@app.post("/v1/extract-minimal")
async def extract_minimal(req: ExtractionRequest):
    """
    Lightweight extraction endpoint — no MongoDB write.
    Useful for testing and previewing extraction results.
    """
    if len(req.transcript.strip()) < 10:
        raise HTTPException(status_code=400, detail="Transcript too short.")

    try:
        extraction = extract_requirements(req.transcript)
        epics, invest_stats = validate_all_stories(extraction.get("epics", []))

        total_stories = sum(len(e.get("user_stories", [])) for e in epics)
        total_tasks   = sum(
            len(s.get("tasks", []))
            for e in epics
            for s in e.get("user_stories", [])
        )

        return {
            "success":        True,
            "epics":          epics,
            "action_items":   extraction.get("action_items", []),
            "risks":          extraction.get("risks", []),
            "summary":        extraction.get("summary", ""),
            "invest_stats":   invest_stats,
            "stats": {
                "total_epics":   len(epics),
                "total_stories": total_stories,
                "total_tasks":   total_tasks,
            }
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Helper Functions ──────────────────────────────────────────────────────────

def _remove_circular_dependencies(epics: List[dict], cycles: list) -> List[dict]:
    """
    Auto-fix circular dependencies by removing dependency links
    that are part of detected cycles.
    The task itself is kept — only its problematic dependency is removed.
    """
    # Collect all task titles involved in cycles
    cycle_edges = set()
    for cycle in cycles:
        for i in range(len(cycle) - 1):
            cycle_edges.add((cycle[i], cycle[i+1]))

    for epic in epics:
        for story in epic.get("user_stories", []):
            for task in story.get("tasks", []):
                task_title = task.get("title", "")
                safe_deps = [
                    dep for dep in task.get("dependencies", [])
                    if (task_title, dep) not in cycle_edges
                ]
                if len(safe_deps) != len(task.get("dependencies", [])):
                    removed = len(task.get("dependencies", [])) - len(safe_deps)
                    print(
                        f"[PlanningAgent] Removed {removed} circular dependency "
                        f"from task: '{task_title}'"
                    )
                task["dependencies"] = safe_deps

    return epics


# ── Entry Point ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("AGENT_PORT", "8002"))
    print(f"[PlanningAgent] Starting on http://localhost:{port}")
    print(f"[PlanningAgent] API docs: http://localhost:{port}/docs")
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=port,
        reload=True,
        log_level="info"
    )