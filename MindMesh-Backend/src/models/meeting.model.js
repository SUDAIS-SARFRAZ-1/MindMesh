const mongoose = require('mongoose');

const meetingSchema = new mongoose.Schema({
    project_id:         { type: String, required: true, index: true },
    status: {
        type: String,
        enum: ['pending', 'processing', 'transcribed', 'extracting', 'extracted', 'approved', 'failed'],
        default: 'pending',
    },
    audio_path:         { type: String },
    source_name:        { type: String }, // original filename for document uploads
    // Fields written directly by the Meeting Agent
    transcript_text:    { type: String },
    confidence_score:   { type: Number },
    word_count:         { type: Number },
    pii_redactions:     { type: Number },
    fail_safe_triggered:{ type: Boolean, default: false },
    // Set by the Planning Agent once the draft backlog is written
    draft_id:           { type: String },
    error_message:      { type: String },
    // job_id is what the agents use to find this document
    job_id:             { type: String, required: true, unique: true, index: true },
    created_at:         { type: Date, default: Date.now },
    updated_at:         { type: Date, default: Date.now },
});

module.exports = mongoose.model('Meeting', meetingSchema);
