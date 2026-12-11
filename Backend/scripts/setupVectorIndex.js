const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);

require('dotenv').config();
const mongoose = require('mongoose');
const {
    ensurePdfVectorIndex,
    DEFAULT_EMBEDDING_DIMENSIONS,
} = require('../services/vectorSearchService');

async function main() {
    if (!process.env.MONGO_URL) {
        console.error('MONGO_URL is not configured in Backend/.env.');
        process.exit(1);
    }

    try {
        await mongoose.connect(process.env.MONGO_URL, {
            serverSelectionTimeoutMS: 10000,
        });

        const result = await ensurePdfVectorIndex(DEFAULT_EMBEDDING_DIMENSIONS);
        console.log('Database:', result.database);
        console.log('Collection:', result.collection);
        console.log(
            result.created
                ? 'Created Vector Search index:'
                : 'Existing Vector Search index found:'
        );
        console.log(JSON.stringify(result.index, null, 2));
    } catch (error) {
        console.error('Failed to setup MongoDB Atlas Vector Search index:', error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect().catch(() => {});
    }
}

main();
