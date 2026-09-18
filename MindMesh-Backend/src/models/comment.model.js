const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
    task_id:     { type: String, required: true, index: true },
    user_id:     { type: String, required: true },
    author_name: { type: String, required: true },
    content:     { type: String, required: true },
    created_at:  { type: Date, default: Date.now },
});

module.exports = mongoose.model('Comment', commentSchema);
