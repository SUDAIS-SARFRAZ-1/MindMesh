-- ============================================================================
-- MindMesh — PostgreSQL schema
--
-- Generated from the live database. All primary keys are UUIDs.
--
-- HOW TO RUN
--   createdb mindmesh
--   psql -U postgres -d mindmesh -f src/db/schema.sql
--
-- Idempotent (CREATE TABLE IF NOT EXISTS) — safe to run more than once.
-- ============================================================================

-- gen_random_uuid() — built into PG 13+; pgcrypto supplies it on older versions.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- M1 — Users
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    user_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name     VARCHAR(255) NOT NULL,
    email         VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),                  -- NULL for OAuth-only accounts
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- M2 — Projects, membership, invites
-- ============================================================
CREATE TABLE IF NOT EXISTS projects (
    project_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    owner_id        UUID REFERENCES users(user_id) ON DELETE CASCADE,
    sprint_duration INTEGER DEFAULT 14,          -- default sprint length, in days
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_members (
    project_id UUID NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(user_id)       ON DELETE CASCADE,
    role       VARCHAR(50),                      -- PM | developer | ...
    skills     TEXT DEFAULT '',                  -- free-text skills, used for task suggestions
    joined_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (project_id, user_id)
);

CREATE TABLE IF NOT EXISTS invite_tokens (
    token      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(project_id) ON DELETE CASCADE,
    code       VARCHAR(6) UNIQUE,                -- short human-typeable join code
    expires_at TIMESTAMP NOT NULL,
    used       BOOLEAN DEFAULT false
);

-- ============================================================
-- M3 — Epics & Stories (written by draft-backlog approval)
-- ============================================================
CREATE TABLE IF NOT EXISTS epics (
    epic_id     UUID PRIMARY KEY,
    project_id  UUID NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    title       VARCHAR(500) NOT NULL,
    description TEXT,
    created_at  TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stories (
    story_id            UUID PRIMARY KEY,
    epic_id             UUID NOT NULL REFERENCES epics(epic_id) ON DELETE CASCADE,
    title               VARCHAR(500) NOT NULL,
    acceptance_criteria TEXT,
    story_points        INTEGER DEFAULT 0,
    created_at          TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- M4 — Sprints & Tasks
-- ============================================================
CREATE TABLE IF NOT EXISTS sprints (
    sprint_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(project_id) ON DELETE CASCADE,
    name       VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date   DATE NOT NULL,
    status     VARCHAR(50) DEFAULT 'planned'     -- planned | active | completed
);

-- A task is created by backlog approval with sprint_id NULL (it sits in the
-- backlog) and is assigned to a sprint later during planning. Deleting a sprint
-- therefore returns its tasks to the backlog rather than deleting them.
CREATE TABLE IF NOT EXISTS tasks (
    task_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id        UUID,                        -- see note below
    sprint_id       UUID REFERENCES sprints(sprint_id) ON DELETE SET NULL,
    title           VARCHAR(500) NOT NULL DEFAULT '',
    description     TEXT DEFAULT '',
    status          VARCHAR(50),                 -- backlog | in_progress | review | done
    estimated_hours INTEGER DEFAULT 0,
    actual_hours    INTEGER DEFAULT 0,
    assigned_to     UUID REFERENCES users(user_id) ON DELETE SET NULL,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- NOTE: tasks.story_id carries no FOREIGN KEY constraint, matching the live
-- database. Tasks are joined to stories in application code (task.model.js).
-- Adding the constraint would be an improvement; it is left off here so this
-- file reproduces the deployed schema exactly.
