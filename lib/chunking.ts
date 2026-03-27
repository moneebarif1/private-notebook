import { ChunkRecord } from "@/lib/types";

const DEFAULT_CHUNK_SIZE = 900;
const DEFAULT_OVERLAP = 180;

export function chunkText(
  text: string,
  documentId: string,
  documentName: string,
  chunkSize = DEFAULT_CHUNK_SIZE,
  overlap = DEFAULT_OVERLAP
): ChunkRecord[] {
  const normalized = normalizeWhitespace(text);
  if (!normalized) {
    return [];
  }

  const chunks: ChunkRecord[] = [];
  let cursor = 0;
  let chunkIndex = 0;

  while (cursor < normalized.length) {
    const windowEnd = Math.min(cursor + chunkSize, normalized.length);
    let end = windowEnd;

    if (windowEnd < normalized.length) {
      const boundary = normalized.lastIndexOf(" ", windowEnd);
      if (boundary > cursor + Math.floor(chunkSize * 0.6)) {
        end = boundary;
      }
    }

    const content = normalized.slice(cursor, end).trim();
    if (content) {
      chunks.push({
        id: `${documentId}-chunk-${chunkIndex}`,
        documentId,
        documentName,
        text: content,
        tokens: tokenize(content)
      });
      chunkIndex += 1;
    }

    if (end >= normalized.length) {
      break;
    }

    cursor = Math.max(end - overlap, cursor + 1);
  }

  return chunks;
}

export function normalizeWhitespace(input: string) {
  return input.replace(/\r/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]+/g, " ").trim();
}

export function tokenize(input: string) {
  return input
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter((token) => token.length > 1);
}
