const multer = require('multer');

// Requirements documents are small and read once → keep in memory, no disk write.
const ALLOWED = [
    'text/plain',
    'text/markdown',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    'application/msword', // .doc (best-effort)
];

const fileFilter = (req, file, cb) => {
    const name = (file.originalname || '').toLowerCase();
    const okByName = /\.(txt|md|pdf|docx)$/.test(name);
    if (ALLOWED.includes(file.mimetype) || okByName) return cb(null, true);
    cb(new Error('Unsupported file type. Upload a .txt, .md, .docx, or .pdf document.'));
};

module.exports = multer({
    storage: multer.memoryStorage(),
    fileFilter,
    limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
});
