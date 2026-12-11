const mongoose = require('mongoose');
const PdfChunk = require('../Models/PdfChunk');

const DEFAULT_VECTOR_INDEX = process.env.MONGODB_VECTOR_INDEX || 'pdf_chunks_vector_index';
const DEFAULT_EMBEDDING_DIMENSIONS = 2048;

const getVectorIndexDefinition = (numDimensions = DEFAULT_EMBEDDING_DIMENSIONS) => ({
    fields: [
        {
            type: 'vector',
            path: 'embedding',
            numDimensions,
            similarity: 'cosine',
        },
        {
            type: 'filter',
            path: 'userId',
        },
        {
            type: 'filter',
            path: 'documentId',
        },
    ],
});

const cosineSimilarity = (vecA, vecB) => {
    if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length || vecA.length === 0) {
        return 0;
    }

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i += 1) {
        const a = vecA[i];
        const b = vecB[i];
        dot += a * b;
        normA += a * a;
        normB += b * b;
    }

    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
};

/**
 * Ensures the Vector Search index exists on the pdfchunks collection without touching
 * any other collections or existing Atlas indexes.
 */
const ensurePdfVectorIndex = async (numDimensions = DEFAULT_EMBEDDING_DIMENSIONS) => {
    const db = mongoose.connection?.db;
    if (!db) {
        throw new Error('MongoDB connection is not ready.');
    }

    const collectionName = PdfChunk.collection.collectionName;
    const vectorIndexName = process.env.MONGODB_VECTOR_INDEX || DEFAULT_VECTOR_INDEX;

    const existingCollections = await db.listCollections({ name: collectionName }).toArray();
    if (existingCollections.length === 0) {
        await db.createCollection(collectionName);
    }

    const collection = db.collection(collectionName);
    const indexes = await collection.listSearchIndexes(vectorIndexName).toArray();

    if (indexes.length > 0) {
        return {
            created: false,
            database: db.databaseName,
            collection: collectionName,
            index: indexes[0],
        };
    }

    const createdName = await collection.createSearchIndex({
        name: vectorIndexName,
        type: 'vectorSearch',
        definition: getVectorIndexDefinition(numDimensions),
    });

    const updatedIndexes = await collection.listSearchIndexes(vectorIndexName).toArray();

    return {
        created: true,
        database: db.databaseName,
        collection: collectionName,
        indexName: createdName,
        index: updatedIndexes[0] || { name: createdName, type: 'vectorSearch', status: 'PENDING' },
    };
};

/**
 * Saves chunk records with vector embeddings into MongoDB Atlas.
 */
const storeChunkVectors = async ({ documentId, userId, filename, chunks, embeddings }) => {
    const docs = chunks.map((chunk, idx) => ({
        documentId,
        userId,
        filename,
        text: chunk.text,
        embedding: embeddings[idx],
        pageNumber: chunk.pageNumber,
        chunkIndex: chunk.chunkIndex,
    }));

    return PdfChunk.insertMany(docs);
};

/**
 * Searches user-scoped PDF chunks using MongoDB Atlas $vectorSearch with a safe cosine fallback
 * when the Atlas Vector Search index is not yet created or unavailable in the current environment.
 */
const searchRelevantChunks = async ({ userId, documentId, queryEmbedding, limit = 5 }) => {
    if (!Array.isArray(queryEmbedding) || queryEmbedding.length === 0) {
        const err = new Error('Query embedding vector is invalid or empty.');
        err.statusCode = 500;
        throw err;
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);
    const filter = { userId: userObjectId };
    if (documentId) {
        filter.documentId = new mongoose.Types.ObjectId(documentId);
    }

    const vectorIndexName = process.env.MONGODB_VECTOR_INDEX || DEFAULT_VECTOR_INDEX;
    const strictVectorSearch = process.env.VECTOR_SEARCH_STRICT === 'true';
    let fallbackReason = null;

    try {
        const atlasResults = await PdfChunk.aggregate([
            {
                $vectorSearch: {
                    index: vectorIndexName,
                    path: 'embedding',
                    queryVector: queryEmbedding,
                    numCandidates: Math.max(limit * 10, 50),
                    limit,
                    filter,
                },
            },
            {
                $project: {
                    documentId: 1,
                    filename: 1,
                    text: 1,
                    pageNumber: 1,
                    chunkIndex: 1,
                    score: { $meta: 'vectorSearchScore' },
                },
            },
        ]);

        if (atlasResults.length > 0) {
            return {
                results: atlasResults,
                searchMode: 'atlas_vector_search',
                vectorIndexName,
            };
        }

        fallbackReason = `Atlas Vector Search index "${vectorIndexName}" returned no results (index may not exist or is still syncing).`;
    } catch (error) {
        fallbackReason = error.message;
        console.warn(
            `Atlas $vectorSearch unavailable (${error.message}). Falling back to scoped cosine similarity.`
        );
    }

    if (strictVectorSearch) {
        const err = new Error(
            `MongoDB Atlas Vector Search is unavailable (${fallbackReason || 'index not ready'}).`
        );
        err.statusCode = 503;
        throw err;
    }

    const scopedChunks = await PdfChunk.find(filter)
        .select('documentId filename text pageNumber chunkIndex embedding')
        .lean();

    if (
        scopedChunks.length > 0 &&
        scopedChunks.every(
            (chunk) => !Array.isArray(chunk.embedding) || chunk.embedding.length !== queryEmbedding.length
        )
    ) {
        const err = new Error(
            'Embedding dimension mismatch between stored PDF chunks and the active embedding model. Please re-upload your PDF.'
        );
        err.statusCode = 422;
        throw err;
    }

    const ranked = scopedChunks
        .map((chunk) => ({
            _id: chunk._id,
            documentId: chunk.documentId,
            filename: chunk.filename,
            text: chunk.text,
            pageNumber: chunk.pageNumber,
            chunkIndex: chunk.chunkIndex,
            score: cosineSimilarity(queryEmbedding, chunk.embedding),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);

    return {
        results: ranked,
        searchMode: 'cosine_fallback',
        vectorIndexName,
        fallbackReason,
    };
};

module.exports = {
    storeChunkVectors,
    searchRelevantChunks,
    ensurePdfVectorIndex,
    getVectorIndexDefinition,
    cosineSimilarity,
    DEFAULT_VECTOR_INDEX,
    DEFAULT_EMBEDDING_DIMENSIONS,
};
