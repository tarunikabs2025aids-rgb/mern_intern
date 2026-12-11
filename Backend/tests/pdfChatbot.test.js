process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || 'test-openrouter-key';

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const {
    extractPagesFromPdfBuffer,
    PdfExtractionError,
} = require('../services/pdfExtractionService');
const { chunkPages } = require('../services/textChunker');
const {
    cosineSimilarity,
    searchRelevantChunks,
    getVectorIndexDefinition,
    DEFAULT_VECTOR_INDEX,
    DEFAULT_EMBEDDING_DIMENSIONS,
} = require('../services/vectorSearchService');

/**
 * Builds a minimal valid multi-page PDF 1.4 buffer with extractable text.
 */
function createSamplePdfBuffer(pageTexts) {
    const objects = [];
    const pageObjectIds = [];
    const contentObjectIds = [];

    // 1: Catalog, 2: Pages
    let nextId = 3;
    const fontId = nextId++;

    for (let i = 0; i < pageTexts.length; i += 1) {
        pageObjectIds.push(nextId++);
        contentObjectIds.push(nextId++);
    }

    objects.push({ id: 1, body: '<< /Type /Catalog /Pages 2 0 R >>' });
    objects.push({
        id: 2,
        body: `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageTexts.length} >>`,
    });
    objects.push({
        id: fontId,
        body: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    });

    for (let i = 0; i < pageTexts.length; i += 1) {
        const escaped = pageTexts[i]
            .replace(/\\/g, '\\\\')
            .replace(/\(/g, '\\(')
            .replace(/\)/g, '\\)');
        const streamContent = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET`;

        objects.push({
            id: pageObjectIds[i],
            body: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentObjectIds[i]} 0 R >>`,
        });
        objects.push({
            id: contentObjectIds[i],
            body: `<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream`,
        });
    }

    objects.sort((a, b) => a.id - b.id);

    let pdf = '%PDF-1.4\n';
    const offsets = [0];

    for (const obj of objects) {
        offsets[obj.id] = Buffer.byteLength(pdf, 'utf8');
        pdf += `${obj.id} 0 obj\n${obj.body}\nendobj\n`;
    }

    const xrefOffset = Buffer.byteLength(pdf, 'utf8');
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let id = 1; id <= objects.length; id += 1) {
        pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    return Buffer.from(pdf, 'utf8');
}

describe('PDF Extraction and Chunking Pipeline', () => {
    test('extracts multi-page PDF text while preserving page numbers', async () => {
        const pdfBuffer = createSamplePdfBuffer([
            'Page one discusses renewable solar microgrids and battery storage.',
            'Page two explains that the internship project deadline is December 2026.',
        ]);

        const result = await extractPagesFromPdfBuffer(pdfBuffer);
        expect(result.pageCount).toBe(2);
        expect(result.pages).toHaveLength(2);
        expect(result.pages[0].pageNumber).toBe(1);
        expect(result.pages[0].text).toContain('solar microgrids');
        expect(result.pages[1].pageNumber).toBe(2);
        expect(result.pages[1].text).toContain('December 2026');
    });

    test('rejects invalid non-PDF files and empty/scanned PDFs', async () => {
        await expect(extractPagesFromPdfBuffer(Buffer.from('not a pdf'))).rejects.toThrow(
            PdfExtractionError
        );

        const emptyTextPdf = createSamplePdfBuffer(['   ']);
        await expect(extractPagesFromPdfBuffer(emptyTextPdf)).rejects.toThrow(
            /No extractable text/i
        );
    });

    test('splits long text into overlapping chunks with page metadata', () => {
        const longPage = Array.from({ length: 40 }, (_, i) => `Sentence number ${i + 1} provides context.`).join(' ');
        const chunks = chunkPages(
            [
                { pageNumber: 1, text: longPage },
                { pageNumber: 2, text: 'Short summary on page two.' },
            ],
            { chunkSize: 300, overlap: 60 }
        );

        expect(chunks.length).toBeGreaterThan(2);
        expect(chunks[0].pageNumber).toBe(1);
        expect(chunks[0].chunkIndex).toBe(0);
        const lastChunk = chunks[chunks.length - 1];
        expect(lastChunk.pageNumber).toBe(2);
        expect(lastChunk.chunkIndex).toBe(chunks.length - 1);
        expect(lastChunk.text).toContain('Short summary on page two.');
    });

    test('computes cosine similarity accurately', () => {
        expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1, 5);
        expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 5);
    });
});

describe('PDF Chatbot API Routes (Auth, Validation, Isolation, QA)', () => {
    let app;
    const userAId = new mongoose.Types.ObjectId().toString();
    const userBId = new mongoose.Types.ObjectId().toString();
    const tokenA = jwt.sign({ id: userAId, role: 'user' }, process.env.JWT_SECRET);
    const tokenB = jwt.sign({ id: userBId, role: 'user' }, process.env.JWT_SECRET);

    const storedDocs = [];
    const storedChunks = [];

    beforeAll(() => {
        const PdfDocument = require('../Models/PdfDocument');
        const PdfChunk = require('../Models/PdfChunk');
        const openrouter = require('../Config/openRouter');

        mongoose.connection.readyState = 1;

        jest.spyOn(PdfDocument, 'findOne').mockImplementation((query) => {
            const found = storedDocs.find(
                (doc) =>
                    (!query._id || String(doc._id) === String(query._id)) &&
                    (!query.user || String(doc.user) === String(query.user)) &&
                    (!query.fileHash || doc.fileHash === query.fileHash)
            );
            return {
                lean: async () => found || null,
                then: (resolve, reject) => Promise.resolve(found || null).then(resolve, reject),
            };
        });

        jest.spyOn(PdfDocument, 'exists').mockImplementation(async (query) => {
            const found = storedDocs.some((doc) => String(doc.user) === String(query.user));
            return found ? { _id: 'exists' } : null;
        });

        jest.spyOn(PdfDocument, 'find').mockImplementation((query) => ({
            sort: () => ({
                select: () => ({
                    lean: async () =>
                        storedDocs.filter((doc) => String(doc.user) === String(query.user)),
                }),
            }),
        }));

        jest.spyOn(PdfDocument, 'create').mockImplementation(async (doc) => {
            const created = {
                ...doc,
                _id: new mongoose.Types.ObjectId(),
                createdAt: new Date(),
            };
            storedDocs.push(created);
            return created;
        });

        jest.spyOn(PdfDocument, 'deleteOne').mockImplementation(async (query) => {
            const idx = storedDocs.findIndex(
                (doc) =>
                    String(doc._id) === String(query._id) &&
                    String(doc.user) === String(query.user)
            );
            if (idx >= 0) storedDocs.splice(idx, 1);
            return { deletedCount: idx >= 0 ? 1 : 0 };
        });

        jest.spyOn(PdfChunk, 'countDocuments').mockImplementation(async (query) =>
            storedChunks.filter(
                (c) =>
                    String(c.documentId) === String(query.documentId) &&
                    String(c.userId) === String(query.userId)
            ).length
        );

        jest.spyOn(PdfChunk, 'insertMany').mockImplementation(async (docs) => {
            const inserted = docs.map((d) => ({
                ...d,
                _id: new mongoose.Types.ObjectId(),
            }));
            storedChunks.push(...inserted);
            return inserted;
        });

        jest.spyOn(PdfChunk, 'deleteMany').mockImplementation(async (query) => {
            for (let i = storedChunks.length - 1; i >= 0; i -= 1) {
                if (
                    String(storedChunks[i].documentId) === String(query.documentId) &&
                    (!query.userId || String(storedChunks[i].userId) === String(query.userId))
                ) {
                    storedChunks.splice(i, 1);
                }
            }
            return { deletedCount: 1 };
        });

        jest.spyOn(PdfChunk, 'aggregate').mockRejectedValue(
            new Error('Atlas vector index not available in unit test')
        );

        jest.spyOn(PdfChunk, 'find').mockImplementation((query) => ({
            select: () => ({
                lean: async () =>
                    storedChunks.filter(
                        (c) =>
                            String(c.userId) === String(query.userId) &&
                            (!query.documentId || String(c.documentId) === String(query.documentId))
                    ),
            }),
        }));

        jest.spyOn(openrouter.embeddings, 'create').mockImplementation(async ({ input }) => {
            const texts = Array.isArray(input) ? input : [input];
            return {
                data: texts.map((txt, index) => {
                    const lower = String(txt).toLowerCase();
                    const vec = lower.includes('deadline') || lower.includes('december')
                        ? [0.95, 0.05, 0.0]
                        : lower.includes('solar') || lower.includes('microgrid')
                            ? [0.05, 0.95, 0.0]
                            : [0.0, 0.0, 1.0];
                    return { index, embedding: vec };
                }),
            };
        });

        jest.spyOn(openrouter.chat.completions, 'create').mockImplementation(async ({ messages }) => {
            const userMsg = messages[1]?.content || '';
            if (userMsg.includes('December 2026')) {
                return {
                    choices: [
                        {
                            message: {
                                content: 'According to Page 2, the internship project deadline is December 2026.',
                            },
                        },
                    ],
                };
            }
            return {
                choices: [
                    {
                        message: {
                            content: 'The requested information was not found in the uploaded PDF document.',
                        },
                    },
                ],
            };
        });

        app = express();
        app.use(express.json());
        app.use('/api/pdf', require('../Routes/pdfChatRoutes'));
    });

    afterAll(() => {
        mongoose.connection.readyState = 0;
        jest.restoreAllMocks();
    });

    test('blocks unauthenticated access to PDF endpoints', async () => {
        const res = await request(app).get('/api/pdf/documents');
        expect(res.statusCode).toBe(401);
        expect(res.body.success).toBe(false);
    });

    test('rejects invalid non-PDF file uploads', async () => {
        const res = await request(app)
            .post('/api/pdf/upload')
            .set('Authorization', `Bearer ${tokenA}`)
            .attach('pdf', Buffer.from('plain text'), {
                filename: 'notes.txt',
                contentType: 'text/plain',
            });

        expect(res.statusCode).toBe(400);
        expect(res.body.success).toBe(false);
    });

    test('uploads PDF, deduplicates repeat upload, isolates per user, and answers with sources', async () => {
        const pdfBuffer = createSamplePdfBuffer([
            'Solar microgrids store energy in lithium batteries.',
            'The internship project deadline is December 2026.',
        ]);

        const uploadRes = await request(app)
            .post('/api/pdf/upload')
            .set('Authorization', `Bearer ${tokenA}`)
            .attach('pdf', pdfBuffer, {
                filename: 'internship-guide.pdf',
                contentType: 'application/pdf',
            });

        expect(uploadRes.statusCode).toBe(201);
        expect(uploadRes.body.success).toBe(true);
        expect(uploadRes.body.deduplicated).toBe(false);
        expect(uploadRes.body.document.filename).toBe('internship-guide.pdf');
        expect(uploadRes.body.document.pageCount).toBe(2);
        expect(uploadRes.body.document.chunkCount).toBe(2);

        const docId = uploadRes.body.document._id;

        // Repeat upload by same user reuses existing embeddings
        const dupRes = await request(app)
            .post('/api/pdf/upload')
            .set('Authorization', `Bearer ${tokenA}`)
            .attach('pdf', pdfBuffer, {
                filename: 'internship-guide.pdf',
                contentType: 'application/pdf',
            });
        expect(dupRes.statusCode).toBe(200);
        expect(dupRes.body.deduplicated).toBe(true);

        // User B cannot see or query User A's PDF
        const listB = await request(app)
            .get('/api/pdf/documents')
            .set('Authorization', `Bearer ${tokenB}`);
        expect(listB.statusCode).toBe(200);
        expect(listB.body.documents).toHaveLength(0);

        const askB = await request(app)
            .post('/api/pdf/ask')
            .set('Authorization', `Bearer ${tokenB}`)
            .send({ documentId: docId, question: 'When is the deadline?' });
        expect(askB.statusCode).toBe(404);

        const deleteB = await request(app)
            .delete(`/api/pdf/documents/${docId}`)
            .set('Authorization', `Bearer ${tokenB}`);
        expect(deleteB.statusCode).toBe(404);

        // User A asks a relevant question -> gets answer + Page 2 citation
        const askRelevant = await request(app)
            .post('/api/pdf/ask')
            .set('Authorization', `Bearer ${tokenA}`)
            .send({ documentId: docId, question: 'What is the project deadline?' });

        expect(askRelevant.statusCode).toBe(200);
        expect(askRelevant.body.notFound).toBe(false);
        expect(askRelevant.body.answer).toContain('December 2026');
        expect(askRelevant.body.sources.length).toBeGreaterThan(0);
        expect(askRelevant.body.sources[0].filename).toBe('internship-guide.pdf');
        expect(askRelevant.body.sources[0].pageNumber).toBe(2);
        expect(askRelevant.body.sources[0].excerpt).toContain('December 2026');

        // User A asks an unrelated question -> does not fabricate
        const askUnrelated = await request(app)
            .post('/api/pdf/ask')
            .set('Authorization', `Bearer ${tokenA}`)
            .send({ documentId: docId, question: 'What is the recipe for chocolate cake?' });

        expect(askUnrelated.statusCode).toBe(200);
        expect(askUnrelated.body.notFound).toBe(true);
        expect(askUnrelated.body.sources).toEqual([]);
    });

    test('verifies Atlas vector index definition, primary $vectorSearch query, strict 503 error, and dimension mismatch', async () => {
        const PdfChunk = require('../Models/PdfChunk');
        const indexDef = getVectorIndexDefinition(DEFAULT_EMBEDDING_DIMENSIONS);

        expect(DEFAULT_VECTOR_INDEX).toBe('pdf_chunks_vector_index');
        expect(DEFAULT_EMBEDDING_DIMENSIONS).toBe(2048);
        expect(indexDef.fields).toEqual([
            { type: 'vector', path: 'embedding', numDimensions: 2048, similarity: 'cosine' },
            { type: 'filter', path: 'userId' },
            { type: 'filter', path: 'documentId' },
        ]);

        const docObjectId = new mongoose.Types.ObjectId();
        let capturedPipeline = null;

        jest.spyOn(PdfChunk, 'aggregate').mockImplementationOnce(async (pipeline) => {
            capturedPipeline = pipeline;
            return [
                {
                    documentId: docObjectId,
                    filename: 'atlas-doc.pdf',
                    text: 'Atlas vector search matched chunk on page 3.',
                    pageNumber: 3,
                    chunkIndex: 4,
                    score: 0.91,
                },
            ];
        });

        const atlasRes = await searchRelevantChunks({
            userId: userAId,
            documentId: docObjectId.toString(),
            queryEmbedding: [0.95, 0.05, 0.0],
            limit: 5,
        });

        expect(atlasRes.searchMode).toBe('atlas_vector_search');
        expect(atlasRes.results).toHaveLength(1);
        expect(atlasRes.results[0].pageNumber).toBe(3);
        expect(capturedPipeline[0].$vectorSearch.index).toBe('pdf_chunks_vector_index');
        expect(capturedPipeline[0].$vectorSearch.path).toBe('embedding');
        expect(capturedPipeline[0].$vectorSearch.filter.userId).toEqual(
            new mongoose.Types.ObjectId(userAId)
        );
        expect(capturedPipeline[0].$vectorSearch.filter.documentId).toEqual(docObjectId);

        // Strict mode throws 503 when Vector Search is unavailable
        process.env.VECTOR_SEARCH_STRICT = 'true';
        await expect(
            searchRelevantChunks({
                userId: userAId,
                documentId: docObjectId.toString(),
                queryEmbedding: [0.95, 0.05, 0.0],
            })
        ).rejects.toMatchObject({ statusCode: 503 });
        delete process.env.VECTOR_SEARCH_STRICT;

        // Dimension mismatch in stored chunks returns 422
        await expect(
            searchRelevantChunks({
                userId: userAId,
                queryEmbedding: Array(2048).fill(0.01),
            })
        ).rejects.toMatchObject({ statusCode: 422 });
    });
});
