const multer = require('multer');
const path = require('path');

const maxSizeMb = Number(process.env.PDF_MAX_FILE_SIZE_MB) || 10;
const MAX_PDF_SIZE_BYTES = maxSizeMb * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set([
    'application/pdf',
    'application/x-pdf',
]);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_PDF_SIZE_BYTES,
        files: 1,
    },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        if (ext !== '.pdf' || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
            const err = new Error('Invalid file type. Only PDF files (.pdf) are allowed.');
            err.statusCode = 400;
            return cb(err);
        }
        return cb(null, true);
    },
});

/**
 * Handles multipart PDF upload with clear validation errors.
 */
const pdfUploadMiddleware = (req, res, next) => {
    upload.single('pdf')(req, res, (err) => {
        if (err) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({
                    success: false,
                    message: `PDF file is too large. Maximum allowed size is ${maxSizeMb} MB.`,
                });
            }
            return res.status(err.statusCode || 400).json({
                success: false,
                message: err.message || 'Invalid PDF upload.',
            });
        }

        if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Please select a non-empty PDF file to upload.',
            });
        }

        return next();
    });
};

module.exports = { pdfUploadMiddleware, MAX_PDF_SIZE_BYTES };
