const mongoose = require('mongoose');

const pdfDocumentSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        filename: {
            type: String,
            required: true,
            trim: true,
        },
        fileSize: {
            type: Number,
            required: true,
        },
        fileHash: {
            type: String,
            required: true,
        },
        pageCount: {
            type: Number,
            required: true,
        },
        chunkCount: {
            type: Number,
            required: true,
        },
        embeddingModel: {
            type: String,
            required: true,
        },
        embeddingDimensions: {
            type: Number,
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

pdfDocumentSchema.index({ user: 1, fileHash: 1 });

module.exports = mongoose.model('PdfDocument', pdfDocumentSchema);
