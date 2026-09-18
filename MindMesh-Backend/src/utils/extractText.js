const mammoth = require('mammoth');
const pdfParse = require('pdf-parse');

// Extract plain text from an uploaded requirements document buffer.
// Supports .txt / .md (raw), .docx (mammoth), .pdf (pdf-parse).
const extractText = async (buffer, filename = '') => {
    const name = filename.toLowerCase();

    if (name.endsWith('.docx')) {
        const { value } = await mammoth.extractRawText({ buffer });
        return value;
    }

    if (name.endsWith('.pdf')) {
        const { text } = await pdfParse(buffer);
        return text;
    }

    // .txt, .md, or anything plain
    return buffer.toString('utf-8');
};

module.exports = { extractText };
