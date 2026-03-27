export type ProviderType = "ollama" | "openai-compatible";

export type ModelConfig = {
  id: string;
  label: string;
};

export type ProviderConfig = {
  id: string;
  label: string;
  type: ProviderType;
  baseUrl: string;
  models: ModelConfig[];
  defaultModelId?: string;
  embeddingModel?: string;
  headers?: Record<string, string>;
};

export type AppConfig = {
  defaultProviderId: string;
  defaultModelId?: string;
  providers: ProviderConfig[];
  storagePaths?: {
    root?: string;
  };
};

export type Citation = {
  documentId: string;
  documentName: string;
  chunkId: string;
  score: number;
  excerpt: string;
};

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
  citations?: Citation[];
};

export type ChatRequest = {
  workspace: string;
  providerId: string;
  modelId: string;
  messages: ChatMessage[];
  useRetrieval?: boolean;
};

export type ChatResponse = {
  answer: string;
  citations: Citation[];
  providerId: string;
  modelId: string;
};

export type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  workspace: string;
  chunkCount: number;
  createdAt: string;
};

export type ChunkRecord = {
  id: string;
  documentId: string;
  documentName: string;
  text: string;
  tokens: string[];
  embedding?: number[];
};

export type WorkspaceIndex = {
  workspace: string;
  documents: DocumentRecord[];
  chunks: ChunkRecord[];
  updatedAt: string;
};

export type ProvidersResponse = {
  defaultProviderId: string;
  defaultModelId?: string;
  providers: ProviderConfig[];
};

export type ProviderUpsertRequest = {
  id: string;
  label: string;
  type: ProviderType;
  baseUrl: string;
  modelId: string;
  modelLabel?: string;
  embeddingModel?: string;
  headers?: Record<string, string>;
  setDefault?: boolean;
};
