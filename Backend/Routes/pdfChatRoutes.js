const express = require('express');
const rateLimit = require('express-rate-limit');
const { pdfProtect } = require('../middleware/pdfAuthMiddleware');
const { pdfUploadMiddleware } = require('../middleware/pdfUploadMiddleware');
const {
    uploadPdf,
    listPdfDocuments,
    deletePdfDocument,
    askPdf,
} = require('../Controller/pdfChatController');

const router = express.Router();

const pdfLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    message: {
        success: false,
        message: 'Too many PDF requests. Please wait a minute before trying again.',
    },
    standardHeaders: 'draft-8',
    legacyHeaders: false,
});

router.use(pdfProtect);

router.post('/upload', pdfLimiter, pdfUploadMiddleware, uploadPdf);
router.get('/documents', listPdfDocuments);
router.delete('/documents/:id', deletePdfDocument);
router.post('/ask', pdfLimiter, askPdf);

module.exports = router;
