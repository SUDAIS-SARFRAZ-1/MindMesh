// State Pattern for the task lifecycle (DTS §1.4).
// Backlog -> In-Progress -> Review -> Done. States cannot be skipped.
// Moving one step backward (e.g. Review -> In-Progress to reopen) is allowed;
// jumping more than one step in either direction is blocked.

const ORDER = ['backlog', 'in_progress', 'review', 'done'];

const isValidStatus = (status) => ORDER.includes(status);

const canTransition = (from, to) => {
    if (from === to) return true;
    const fromIdx = ORDER.indexOf(from);
    const toIdx = ORDER.indexOf(to);
    if (fromIdx === -1 || toIdx === -1) return false;
    return Math.abs(toIdx - fromIdx) === 1;
};

const transitionError = (from, to) =>
    `Invalid transition ${from} → ${to}. Tasks must progress through ` +
    `Backlog → In Progress → Review → Done without skipping.`;

module.exports = { ORDER, isValidStatus, canTransition, transitionError };
