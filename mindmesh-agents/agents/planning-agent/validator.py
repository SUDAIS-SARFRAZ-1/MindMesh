"""
INVEST Validator for User Stories
INVEST = Independent, Negotiable, Valuable, Estimable, Small, Testable

Each generated User Story is scored and auto-corrected if it
fails any INVEST criteria. Stories below a minimum score threshold
are flagged for PM review rather than discarded.
"""

import re
from typing import List, Tuple


# Minimum acceptable INVEST score (out of 6 criteria)
MIN_INVEST_SCORE = 3

# Story point Fibonacci scale — valid values
VALID_STORY_POINTS = {1, 2, 3, 5, 8, 13}

# Story point thresholds
MAX_STORY_POINTS = 13  # Stories above this are too large (not Small)
MIN_STORY_POINTS = 1


def validate_independent(story: dict) -> Tuple[bool, str]:
    """
    I — Independent: Story should be self-contained.
    Check: No explicit hard coupling to exactly one other story.
    """
    description = story.get("description", "").lower()
    # Warning signs of tight coupling
    coupling_phrases = [
        "only after", "requires story", "blocked by story",
        "depends on the previous", "must wait for"
    ]
    for phrase in coupling_phrases:
        if phrase in description:
            return False, f"Story may be tightly coupled ('{phrase}' found)"
    return True, "Story appears independent"


def validate_negotiable(story: dict) -> Tuple[bool, str]:
    """
    N — Negotiable: Should not be a rigid contract.
    Check: Acceptance criteria exist but aren't overly prescriptive.
    """
    ac = story.get("acceptance_criteria", "")
    if not ac or len(ac.strip()) < 10:
        return False, "Missing or insufficient acceptance criteria"
    # Having acceptance criteria is a positive sign of negotiability
    return True, "Acceptance criteria present"


def validate_valuable(story: dict) -> Tuple[bool, str]:
    """
    V — Valuable: Story must deliver value to a user or stakeholder.
    Check: Description mentions a user role or outcome.
    """
    description = story.get("description", "").lower()
    value_indicators = [
        "user", "customer", "admin", "developer", "manager",
        "can ", "should ", "must ", "will ", "able to",
        "so that", "in order to", "allows", "enables"
    ]
    for indicator in value_indicators:
        if indicator in description:
            return True, "Story appears to deliver user value"
    return False, "Story description lacks clear user value statement"


def validate_estimable(story: dict) -> Tuple[bool, str]:
    """
    E — Estimable: Team must be able to estimate the effort.
    Check: Story points are set and within the valid Fibonacci range.
    """
    sp = story.get("story_points")
    if sp is None:
        return False, "Story points not set"
    if not isinstance(sp, int) or sp <= 0:
        return False, f"Invalid story points: {sp}"
    if sp > MAX_STORY_POINTS:
        return False, f"Story too large ({sp} pts) — split into smaller stories"
    return True, f"Story estimable at {sp} story points"


def validate_small(story: dict) -> Tuple[bool, str]:
    """
    S — Small: Story should be completable in one sprint.
    Check: Story points ≤ 8 (larger stories need splitting).
    """
    sp = story.get("story_points", 0)
    task_count = len(story.get("tasks", []))

    if sp > 8:
        return False, f"Story too large ({sp} pts) — consider splitting"
    if task_count > 8:
        return False, f"Too many tasks ({task_count}) — story may be too broad"
    return True, f"Story is appropriately sized"


def validate_testable(story: dict) -> Tuple[bool, str]:
    """
    T — Testable: Story must have clear, verifiable acceptance criteria.
    Check: Acceptance criteria are specific and measurable.
    """
    ac = story.get("acceptance_criteria", "")
    if not ac or len(ac.strip()) < 15:
        return False, "Acceptance criteria too vague or missing"

    # Look for testable language
    testable_phrases = [
        "when", "then", "given", "should", "must", "displays",
        "returns", "shows", "navigates", "validates", "redirects",
        "receives", "stores", "sends", "allows", "prevents"
    ]
    ac_lower = ac.lower()
    for phrase in testable_phrases:
        if phrase in ac_lower:
            return True, "Acceptance criteria contain testable conditions"

    return False, "Acceptance criteria lack testable/verifiable conditions"


def normalize_story_points(sp) -> int:
    """
    Map any story point value to the nearest Fibonacci number.
    Ensures consistency with standard agile estimation.
    """
    if sp is None or not isinstance(sp, (int, float)):
        return 3  # Default to 3 if missing

    sp = int(sp)
    sp = max(1, min(sp, 13))  # Clamp to 1–13

    # Find nearest Fibonacci value
    fibonacci = sorted(VALID_STORY_POINTS)
    nearest = min(fibonacci, key=lambda x: abs(x - sp))
    return nearest


def validate_story(story: dict) -> dict:
    """
    Run full INVEST validation on a single User Story.
    Returns the story with validation metadata added.
    Auto-corrects story points to nearest Fibonacci value.
    """
    checks = [
        ("independent",  validate_independent),
        ("negotiable",   validate_negotiable),
        ("valuable",     validate_valuable),
        ("estimable",    validate_estimable),
        ("small",        validate_small),
        ("testable",     validate_testable),
    ]

    invest_results = {}
    invest_score = 0

    for criterion, fn in checks:
        passed, message = fn(story)
        invest_results[criterion] = {"passed": passed, "message": message}
        if passed:
            invest_score += 1

    # Auto-correct story points to Fibonacci scale
    story["story_points"] = normalize_story_points(story.get("story_points"))

    # Add INVEST metadata to story
    story["invest_score"] = invest_score
    story["invest_results"] = invest_results
    story["invest_valid"] = invest_score >= MIN_INVEST_SCORE
    story["needs_review"] = invest_score < MIN_INVEST_SCORE

    return story


def validate_all_stories(epics: List[dict]) -> Tuple[List[dict], dict]:
    """
    Run INVEST validation on every User Story in all Epics.
    Returns: (validated_epics, summary_stats)
    """
    total_stories = 0
    valid_stories = 0
    flagged_stories = 0

    for epic in epics:
        for story in epic.get("user_stories", []):
            story = validate_story(story)
            total_stories += 1
            if story["invest_valid"]:
                valid_stories += 1
            else:
                flagged_stories += 1

    stats = {
        "total_stories": total_stories,
        "invest_valid": valid_stories,
        "flagged_for_review": flagged_stories,
        "pass_rate": round(
            (valid_stories / total_stories * 100) if total_stories > 0 else 0, 1
        )
    }

    print(
        f"[INVESTValidator] {valid_stories}/{total_stories} stories pass "
        f"({stats['pass_rate']}%) — {flagged_stories} flagged for PM review"
    )

    return epics, stats