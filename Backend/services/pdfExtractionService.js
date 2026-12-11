const pdfParse = require('pdf-parse');
const path = require('path');

class PdfExtractionError extends Error {
    constructor(message, statusCode = 422) {
        super(message);
        this.name = 'PdfExtractionError';
        this.statusCode = statusCode;
    }
}

const sanitizeFilename = (originalname = 'document.pdf') => {
    const base = path.basename(originalname).replace(/[\r\n\0<>:"/\\|?*]+/g, '_').trim();
    return base || 'document.pdf';
};

/**
 * Extracts text per page from a PDF buffer while preserving 1-based page numbers.
 */
const extractPagesFromPdfBuffer = async (buffer) => {
    if (!Buffer.isBuffer(buffer) || buffer.length < 5) {
        throw new PdfExtractionError('Uploaded file is empty or not a valid PDF.', 400);
    }

    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
        throw new PdfExtractionError('Invalid PDF signature. Please upload a valid PDF document.', 400);
    }

    const pages = [];
    let parsed;

    try {
        parsed = await pdfParse(new Uint8Array(buffer), {
            pagerender: async (pageData) => {
                const textContent = await pageData.getTextContent({
                    normalizeWhitespace: false,
                    disableCombineTextItems: false,
                });

                let lastY;
                let pageText = '';
                for (const item of textContent.items) {
                    const y = item.transform?.[5];
                    if (lastY === y || lastY === undefined) {
                        pageText += item.str;
                    } else {
                        pageText += '\n' + item.str;
                    }
                    lastY = y;
                }

                const cleaned = pageText.replace(/\u0000/g, '').trim();
                pages.push({
                    pageNumber: pageData.pageNumber || pages.length + 1,
                    text: cleaned,
                });
                return cleaned;
            },
        });
    } catch (error) {
        const msg = String(error?.message || '').toLowerCase();
        if (msg.includes('password') || msg.includes('encrypted')) {
            throw new PdfExtractionError(
                'This PDF is password-protected or encrypted and cannot be read.',
                422
            );
        }
        throw new PdfExtractionError(
            'Unable to read this PDF file. It may be corrupted or unsupported.',
            422
        );
    }

    const nonEmptyPages = pages.filter((p) => p.text && p.text.replace(/\s+/g, '').length > 0);
    const totalChars = nonEmptyPages.reduce(
        (sum, page) => sum + page.text.replace(/\s+/g, '').length,
        0
    );

    if (nonEmptyPages.length === 0 || totalChars < 10) {
        throw new PdfExtractionError(
            'No extractable text was found in this PDF. Scanned, image-only, or empty PDFs cannot be processed.',
            422
        );
    }

    return {
        pageCount: parsed.numpages || pages.length,
        pages: nonEmptyPages,
    };
};

module.exports = {
    extractPagesFromPdfBuffer,
    sanitizeFilename,
    PdfExtractionError,
};
