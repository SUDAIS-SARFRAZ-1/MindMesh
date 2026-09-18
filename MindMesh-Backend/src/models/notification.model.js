const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    user_id:    { type: String, required: true, index: true },
    project_id: { type: String },
    type:       { type: String, required: true },
    message:    { type: String, required: true },
    read:       { type: Boolean, default: false },
    created_at: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Notification', notificationSchema);
