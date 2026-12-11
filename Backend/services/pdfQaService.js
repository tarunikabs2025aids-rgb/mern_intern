const mongoose = require('mongoose');
const openrouter = require('../Config/openRouter');
const PdfDocument = require('../Models/PdfDocument');
const { generateQueryEmbedding } = require('./embeddingService');
const { searchRelevantChunks } = require('./vectorSearchService');

const DEFAULT_CHAT_MODEL =
    process.env.OPENROUTER_CHAT_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free';
const MIN_SIMILARITY_SCORE = 0.15;
const NOT_FOUND_MESSAGE =
    'I could not find this information in your uploaded PDF document(s). Please try rephrasing your question or check another document.';

const buildExcerpt = (text, maxLength = 240) => {
    const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
    if (cleaned.length <= maxLength) return cleaned;
    return `${cleaned.slice(0, maxLength - 3).trim()}...`;
};

/**
 * Answers a natural-language question grounded strictly in the user's retrieved PDF chunks.
 */
const answerPdfQuestion = async ({ userId, documentId, question }) => {
    if (typeof question !== 'string' || !question.trim()) {
        const err = new Error('Please enter a question about your PDF.');
        err.statusCode = 400;
        throw err;
    }

    const cleanQuestion = question.trim();
    if (cleanQuestion.length > 2000) {
        const err = new Error('Question must be 2000 characters or fewer.');
        err.statusCode = 400;
        throw err;
    }

    if (documentId) {
        if (!mongoose.Types.ObjectId.isValid(documentId)) {
            const err = new Error('Invalid PDF document ID.');
            err.statusCode = 400;
            throw err;
        }

        const ownedDoc = await PdfDocument.findOne({ _id: documentId, user: userId }).lean();
        if (!ownedDoc) {
            const err = new Error('PDF document not found or you do not have access to it.');
            err.statusCode = 404;
            throw err;
        }
    } else {
        const hasDocs = await PdfDocument.exists({ user: userId });
        if (!hasDocs) {
            const err = new Error('Please upload a PDF document before asking questions.');
            err.statusCode = 400;
            throw err;
        }
    }

    const queryEmbedding = await generateQueryEmbedding(cleanQuestion);
    const { results, searchMode } = await searchRelevantChunks({
        userId,
        documentId,
        queryEmbedding,
        limit: 5,
    });

    const relevantChunks = results.filter((chunk) => chunk.score >= MIN_SIMILARITY_SCORE);

    if (relevantChunks.length === 0) {
        return {
            answer: NOT_FOUND_MESSAGE,
            notFound: true,
            sources: [],
            searchMode,
        };
    }

    const contextBlock = relevantChunks
        .map(
            (chunk, index) =>
                `[Source ${index + 1} | File: ${chunk.filename} | Page: ${chunk.pageNumber}]\n${chunk.text}`
        )
        .join('\n\n---\n\n');

    const chatModel = process.env.OPENROUTER_CHAT_MODEL || DEFAULT_CHAT_MODEL;

    const completion = await openrouter.chat.completions.create({
        model: chatModel,
        messages: [
            {
                role: 'system',
                content:
                    'You are a strict document question-answering assistant. ' +
                    'Answer the user ONLY using the provided PDF excerpts. ' +
                    'Do not use outside knowledge, do not guess, and do not fabricate facts, filenames, or page numbers. ' +
                    'If the answer is not explicitly contained in the provided PDF excerpts, reply clearly: ' +
                    '"The requested information was not found in the uploaded PDF document." ' +
                    'When answering, be concise and accurate, and cite the supporting page number(s) from the excerpts.',
            },
            {
                role: 'user',
                content: `PDF Excerpts:\n${contextBlock}\n\nUser Question: ${cleanQuestion}`,
            },
        ],
        max_tokens: 1500,
        temperature: 0.1,
    });

    const rawAnswer = completion?.choices?.[0]?.message?.content;
    const answer = typeof rawAnswer === 'string' && rawAnswer.trim()
        ? rawAnswer.trim()
        : NOT_FOUND_MESSAGE;

    const lower = answer.toLowerCase();
    const notFound =
        lower.includes('was not found in the uploaded pdf') ||
        lower.includes('could not find this information in your uploaded pdf') ||
        lower.includes('not mentioned in the provided');

    const sources = notFound
        ? []
        : relevantChunks.map((chunk) => ({
            documentId: chunk.documentId,
            filename: chunk.filename,
            pageNumber: chunk.pageNumber,
            chunkIndex: chunk.chunkIndex,
            excerpt: buildExcerpt(chunk.text),
            score: Number(chunk.score.toFixed(4)),
        }));

    return {
        answer,
        notFound,
        sources,
        searchMode,
    };
};

module.exports = {
    answerPdfQuestion,
    NOT_FOUND_MESSAGE,
    MIN_SIMILARITY_SCORE,
};
