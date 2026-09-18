const mongoose = require('mongoose');

// The Planning Agent (Python) writes this document directly via pymongo into the
// `draft_backlogs` collection. This mongoose model is used by Node ONLY to read
// and (when the PM edits) update it. The real shape is:
//   { gtid, job_id, meeting_id, project_id, status,
//     backlog: { epics: [ { title, description, priority,
//                           user_stories: [ { description, acceptance_criteria,
//                                             story_points, priority,
//                                             tasks: [ { title, description,
//                                                        estimated_hours, dependencies } ] } ] } ],
//                summary },
//     action_items: [], risks: [], invest_stats, dag_validation, stats }
//
// backlog is stored as Mixed so the nested agent structure round-trips intact.
const Mixed = mongoose.Schema.Types.Mixed;

const draftBacklogSchema = new mongoose.Schema({
    gtid:           { type: String },
    job_id:         { type: String, index: true },
    meeting_id:     { type: String },
    project_id:     { type: String, index: true },
    status:         { type: String, default: 'draft' },
    backlog:        { type: Mixed, default: {} },
    action_items:   { type: [Mixed], default: [] },
    risks:          { type: [Mixed], default: [] },
    invest_stats:   { type: Mixed },
    dag_validation: { type: Mixed },
    stats:          { type: Mixed },
    created_at:     { type: Date, default: Date.now },
    updated_at:     { type: Date, default: Date.now },
}, { collection: 'draft_backlogs', strict: false });

module.exports = mongoose.model('DraftBacklog', draftBacklogSchema);
