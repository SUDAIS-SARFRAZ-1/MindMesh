const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { randomUUID } = require('crypto');

// Absolute path so fs.createReadStream works regardless of process.cwd().
// AUDIO_UPLOAD_PATH env var still overrides if set (and should also be absolute).
const uploadDir = process.env.AUDIO_UPLOAD_PATH
    ? path.resolve(process.env.AUDIO_UPLOAD_PATH)
    : path.join(__dirname, '../../uploads/audio');

if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename:    (req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname)}`),
});

const fileFilter = (req, file, cb) => {
    const allowed = ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/x-m4a'];
    allowed.includes(file.mimetype)
        ? cb(null, true)
        : cb(new Error('Invalid file type. Only audio files are allowed.'));
};

module.exports = multer({
    storage,
    fileFilter,
    limits: { fileSize: 1024 * 1024 * 1024 }, // 1 GB
});
