const normalizeWhitespace = (text) =>
    text
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

/**
 * Splits a single page's text into overlapping chunks without breaking words abruptly.
 */
const splitPageText = (text, chunkSize = 800, overlap = 150) => {
    const cleaned = normalizeWhitespace(text);
    if (!cleaned) return [];

    if (cleaned.length <= chunkSize) {
        return [cleaned];
    }

    const chunks = [];
    const safeOverlap = Math.min(overlap, Math.floor(chunkSize / 2));
    let start = 0;

    while (start < cleaned.length) {
        let end = Math.min(start + chunkSize, cleaned.length);

        if (end < cleaned.length) {
            const windowText = cleaned.slice(start, end);
            const sentenceBreak = Math.max(
                windowText.lastIndexOf('. '),
                windowText.lastIndexOf('.\n'),
                windowText.lastIndexOf('? '),
                windowText.lastIndexOf('! '),
                windowText.lastIndexOf('\n\n')
            );

            if (sentenceBreak > chunkSize * 0.45) {
                end = start + sentenceBreak + 1;
            } else {
                const spaceBreak = windowText.lastIndexOf(' ');
                if (spaceBreak > chunkSize * 0.45) {
                    end = start + spaceBreak;
                }
            }
        }

        const slice = cleaned.slice(start, end).trim();
        if (slice) {
            chunks.push(slice);
        }

        if (end >= cleaned.length) {
            break;
        }

        const nextStart = Math.max(end - safeOverlap, start + 1);
        start = nextStart;
    }

    return chunks;
};

/**
 * Splits extracted PDF pages into ordered chunks preserving page numbers and chunk indices.
 */
const chunkPages = (pages, options = {}) => {
    const chunkSize = options.chunkSize || 800;
    const overlap = options.overlap || 150;
    const allChunks = [];
    let chunkIndex = 0;

    for (const page of pages) {
        const pageChunks = splitPageText(page.text, chunkSize, overlap);
        for (const text of pageChunks) {
            allChunks.push({
                text,
                pageNumber: page.pageNumber,
                chunkIndex,
            });
            chunkIndex += 1;
        }
    }

    return allChunks;
};

module.exports = {
    chunkPages,
    splitPageText,
    normalizeWhitespace,
};
