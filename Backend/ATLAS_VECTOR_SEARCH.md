# MongoDB Atlas Vector Search Configuration

The AI PDF Chatbot stores PDF metadata in `pdfdocuments` (`PdfDocument` model) and chunk embeddings in `pdfchunks` (`PdfChunk` model) inside the **`test`** database (resolved from `MONGO_URL` with path `/`), and queries them using `$vectorSearch` in `Backend/services/vectorSearchService.js`.

> **Important:** Do **not** delete or modify your existing `autoembed_index` on `test.messages`.

## Verified Configuration

- **Database:** `test` (resolved from `MONGO_URL`)
- **Collection:** `pdfchunks` (verified via `PdfChunk.collection.collectionName`)
- **Index Name:** `pdf_chunks_vector_index` (or `MONGODB_VECTOR_INDEX` in `.env`)
- **Embedding Model:** `nvidia/nemotron-3.5-embed-1b:free`
- **Verified Dimensions:** `2048`

## Option 1: Automatic Setup Script (Recommended after IP Whitelist)

Once your current IP address is added in **MongoDB Atlas -> Security -> Network Access**, run:

```bash
cd Backend
npm run setup:vector-index
```

This creates the `pdfchunks` collection (if not yet created) and registers `pdf_chunks_vector_index` without touching `messages` or `autoembed_index`.

## Option 2: Manual Setup in MongoDB Atlas UI

1. Open **MongoDB Atlas** -> select your cluster (`cluster0.qogyk0z`) -> **Atlas Search** -> **Create Search Index**.
2. Choose **JSON Editor** under **Atlas Vector Search**.
3. Select Database **`test`** and Collection **`pdfchunks`**.
   *(If `pdfchunks` does not appear yet, upload 1 PDF through the app or create an empty `pdfchunks` collection in Atlas Data Explorer first.)*
4. Set **Index Name** to `pdf_chunks_vector_index`.
5. Paste the following index definition:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 2048,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "userId"
    },
    {
      "type": "filter",
      "path": "documentId"
    }
  ]
}
```

6. Click **Next** -> **Create Search Index**, and wait until the index status becomes **Active / Queryable**.

> **Note:** Until `pdf_chunks_vector_index` finishes building (or if `$vectorSearch` is unavailable), `vectorSearchService.js` automatically falls back to user-scoped cosine similarity unless `VECTOR_SEARCH_STRICT=true` is set in `.env`.
