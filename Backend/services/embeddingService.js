const openrouter = require('../Config/openRouter');

const DEFAULT_EMBEDDING_MODEL =
    process.env.OPENROUTER_EMBEDDING_MODEL || 'nvidia/nemotron-3.5-embed-1b:free';
const EMBEDDING_BATCH_SIZE = 16;

const getEmbeddingModel = () =>
    process.env.OPENROUTER_EMBEDDING_MODEL || DEFAULT_EMBEDDING_MODEL;

/**
 * Generates vector embeddings for an array of text chunks in batches.
 */
const generateEmbeddings = async (texts) => {
    if (!Array.isArray(texts) || texts.length === 0) {
        return [];
    }

    if (!process.env.OPENROUTER_API_KEY) {
        throw new Error('OPENROUTER_API_KEY is not configured.');
    }

    const model = getEmbeddingModel();
    const embeddings = [];

    for (let i = 0; i < texts.length; i += EMBEDDING_BATCH_SIZE) {
        const batch = texts.slice(i, i + EMBEDDING_BATCH_SIZE);
        const response = await openrouter.embeddings.create({
            model,
            input: batch,
        });

        const sorted = [...(response?.data || [])].sort((a, b) => a.index - b.index);
        if (sorted.length !== batch.length) {
            throw new Error('Embedding service returned an unexpected number of vectors.');
        }

        for (const item of sorted) {
            if (!Array.isArray(item.embedding) || item.embedding.length === 0) {
                throw new Error('Embedding service returned an empty vector.');
            }
            embeddings.push(item.embedding);
        }
    }

    return embeddings;
};

/**
 * Generates a vector embedding for a single user question.
 */
const generateQueryEmbedding = async (query) => {
    const [embedding] = await generateEmbeddings([query]);
    return embedding;
};

module.exports = {
    generateEmbeddings,
    generateQueryEmbedding,
    getEmbeddingModel,
};
