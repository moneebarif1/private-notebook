import crypto from "crypto";
import { chunkText, tokenize } from "@/lib/chunking";
import { extractText } from "@/lib/extractors";
import { createEmbedding } from "@/lib/providers";
import { readWorkspaceIndex, writeUploadedFile, writeWorkspaceIndex } from "@/lib/storage";
import { Citation, ChunkRecord, DocumentRecord } from "@/lib/types";

export async function ingestDocument(args: {
  workspace: string;
  filename: string;
  mimeType: string;
  providerId: string;
  modelId: string;
  buffer: Buffer;
}) {
  const { workspace, filename, mimeType, providerId, modelId, buffer } = args;
  const text = await extractText(filename, mimeType, buffer);

  if (!text.trim()) {
    throw new Error("No readable text found in document");
  }

  await writeUploadedFile(workspace, filename, buffer);

  const documentId = crypto.randomUUID();
  const documentName = filename;
  const chunks = chunkText(text, documentId, documentName);
  const embeddedChunks = await attachEmbeddings(chunks, providerId, modelId);
  const index = await readWorkspaceIndex(workspace);

  const document: DocumentRecord = {
    id: documentId,
    name: documentName,
    mimeType,
    workspace,
    chunkCount: embeddedChunks.length,
    createdAt: new Date().toISOString()
  };

  const nextIndex = {
    ...index,
    documents: [...index.documents, document],
    chunks: [...index.chunks, ...embeddedChunks]
  };

  await writeWorkspaceIndex(workspace, nextIndex);

  return {
    document,
    chunks: embeddedChunks.length
  };
}

export async function retrieveRelevantContext(args: {
  workspace: string;
  providerId: string;
  modelId: string;
  query: string;
  topK?: number;
}) {
  const { workspace, providerId, modelId, query, topK = 4 } = args;
  const index = await readWorkspaceIndex(workspace);
  if (index.chunks.length === 0) {
    return { citations: [] as Citation[], context: "" };
  }

  const queryEmbedding = await createEmbedding(providerId, modelId, query);
  const queryTokens = tokenize(query);

  const ranked = index.chunks
    .map((chunk) => ({
      chunk,
      score: scoreChunk(chunk, queryTokens, queryEmbedding)
    }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, topK);

  const citations: Citation[] = ranked.map(({ chunk, score }) => ({
    documentId: chunk.documentId,
    documentName: chunk.documentName,
    chunkId: chunk.id,
    score,
    excerpt: chunk.text.slice(0, 220)
  }));

  const context = ranked
    .map(
      ({ chunk }, indexPosition) =>
        `[Source ${indexPosition + 1}: ${chunk.documentName}]\n${chunk.text}`
    )
    .join("\n\n");

  return { citations, context };
}

async function attachEmbeddings(
  chunks: ChunkRecord[],
  providerId: string,
  modelId: string
): Promise<ChunkRecord[]> {
  const embedded: ChunkRecord[] = [];

  for (const chunk of chunks) {
    const embedding = await createEmbedding(providerId, modelId, chunk.text);
    embedded.push({
      ...chunk,
      embedding: embedding || undefined
    });
  }

  return embedded;
}

function scoreChunk(chunk: ChunkRecord, queryTokens: string[], queryEmbedding: number[] | null) {
  const lexical = lexicalOverlapScore(chunk.tokens, queryTokens);

  if (!chunk.embedding || !queryEmbedding) {
    return lexical;
  }

  const semantic = cosineSimilarity(chunk.embedding, queryEmbedding);
  return semantic * 0.8 + lexical * 0.2;
}

function lexicalOverlapScore(chunkTokens: string[], queryTokens: string[]) {
  if (queryTokens.length === 0 || chunkTokens.length === 0) {
    return 0;
  }

  const chunkSet = new Set(chunkTokens);
  const hits = queryTokens.filter((token) => chunkSet.has(token)).length;
  return hits / queryTokens.length;
}

function cosineSimilarity(left: number[], right: number[]) {
  if (left.length !== right.length || left.length === 0) {
    return 0;
  }

  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;

  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] ** 2;
    rightNorm += right[index] ** 2;
  }

  if (leftNorm === 0 || rightNorm === 0) {
    return 0;
  }

  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}
