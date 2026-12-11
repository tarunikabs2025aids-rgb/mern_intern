const crypto = require('crypto');
const mongoose = require('mongoose');
const PdfDocument = require('../Models/PdfDocument');
const PdfChunk = require('../Models/PdfChunk');
const {
    extractPagesFromPdfBuffer,
    sanitizeFilename,
    PdfExtractionError,
} = require('../services/pdfExtractionService');
const { chunkPages } = require('../services/textChunker');
const { generateEmbeddings, getEmbeddingModel } = require('../services/embeddingService');
const { storeChunkVectors } = require('../services/vectorSearchService');
const { answerPdfQuestion } = require('../services/pdfQaService');

const isDatabaseReady = () => mongoose.connection.readyState === 1;

const uploadPdf = async (req, res) => {
    if (!isDatabaseReady()) {
        return res.status(503).json({
            success: false,
            message: 'Database unavailable. Check your MongoDB connection and Atlas Network Access list.',
        });
    }

    let createdDocument = null;

    try {
        const userId = req.user.id;
        const filename = sanitizeFilename(req.file.originalname);
        const fileHash = crypto.createHash('sha256').update(req.file.buffer).digest('hex');

        const existingDoc = await PdfDocument.findOne({ user: userId, fileHash }).lean();
        if (existingDoc) {
            const existingChunkCount = await PdfChunk.countDocuments({
                documentId: existingDoc._id,
                userId,
            });
            if (existingChunkCount > 0) {
                return res.status(200).json({
                    success: true,
                    deduplicated: true,
                    message: `"${existingDoc.filename}" is already indexed. Reusing existing embeddings.`,
                    document: existingDoc,
                });
            }
        }

        const { pageCount, pages } = await extractPagesFromPdfBuffer(req.file.buffer);
        const chunks = chunkPages(pages);

        if (chunks.length === 0) {
            return res.status(422).json({
                success: false,
                message: 'No usable text chunks could be created from this PDF.',
            });
        }

        const embeddings = await generateEmbeddings(chunks.map((chunk) => chunk.text));
        const embeddingDimensions = embeddings[0]?.length || 0;
        const embeddingModel = getEmbeddingModel();

        createdDocument = await PdfDocument.create({
            user: userId,
            filename,
            fileSize: req.file.size,
            fileHash,
            pageCount,
            chunkCount: chunks.length,
            embeddingModel,
            embeddingDimensions,
        });

        await storeChunkVectors({
            documentId: createdDocument._id,
            userId,
            filename,
            chunks,
            embeddings,
        });

        return res.status(201).json({
            success: true,
            deduplicated: false,
            message: `Uploaded and indexed "${filename}" (${pageCount} page(s), ${chunks.length} chunk(s)).`,
            document: createdDocument,
        });
    } catch (error) {
        if (createdDocument?._id) {
            await PdfChunk.deleteMany({ documentId: createdDocument._id }).catch(() => {});
            await PdfDocument.deleteOne({ _id: createdDocument._id }).catch(() => {});
        }

        if (error instanceof PdfExtractionError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
            });
        }

        console.error('PDF Upload Error:', error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || 'Failed to process the uploaded PDF.',
        });
    }
};

const listPdfDocuments = async (req, res) => {
    if (!isDatabaseReady()) {
        return res.status(503).json({
            success: false,
            message: 'Database unavailable. Check your MongoDB connection and Atlas Network Access list.',
        });
    }

    try {
        const documents = await PdfDocument.find({ user: req.user.id })
            .sort({ createdAt: -1 })
            .select('_id filename fileSize pageCount chunkCount embeddingModel createdAt')
            .lean();

        return res.status(200).json({
            success: true,
            documents,
        });
    } catch (error) {
        console.error('List PDFs Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load your uploaded PDF documents.',
        });
    }
};

const deletePdfDocument = async (req, res) => {
    if (!isDatabaseReady()) {
        return res.status(503).json({
            success: false,
            message: 'Database unavailable. Check your MongoDB connection and Atlas Network Access list.',
        });
    }

    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid PDF document ID.',
            });
        }

        const document = await PdfDocument.findOne({ _id: id, user: req.user.id });
        if (!document) {
            return res.status(404).json({
                success: false,
                message: 'PDF document not found or you do not have permission to delete it.',
            });
        }

        await PdfChunk.deleteMany({ documentId: document._id, userId: req.user.id });
        await PdfDocument.deleteOne({ _id: document._id, user: req.user.id });

        return res.status(200).json({
            success: true,
            message: `Deleted "${document.filename}".`,
        });
    } catch (error) {
        console.error('Delete PDF Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete the PDF document.',
        });
    }
};

const askPdf = async (req, res) => {
    if (!isDatabaseReady()) {
        return res.status(503).json({
            success: false,
            message: 'Database unavailable. Check your MongoDB connection and Atlas Network Access list.',
        });
    }

    try {
        const { question, documentId } = req.body || {};
        const result = await answerPdfQuestion({
            userId: req.user.id,
            documentId,
            question,
        });

        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        console.error('PDF QA Error:', error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || 'Failed to answer question from PDF.',
        });
    }
};

module.exports = {
    uploadPdf,
    listPdfDocuments,
    deletePdfDocument,
    askPdf,
};
