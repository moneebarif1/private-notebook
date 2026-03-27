"use client";

import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import type {
  ChatMessage,
  ChatResponse,
  DocumentRecord,
  ProviderType,
  ProviderUpsertRequest,
  ProvidersResponse
} from "@/lib/types";

type UploadState = {
  status: string;
  error?: string;
};

export function Workbench() {
  const [providers, setProviders] = useState<ProvidersResponse | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [workspace, setWorkspace] = useState("default");
  const [providerId, setProviderId] = useState("");
  const [modelId, setModelId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<string>("Loading configuration...");
  const [error, setError] = useState<string>("");
  const [uploadState, setUploadState] = useState<UploadState>({ status: "" });
  const [providerForm, setProviderForm] = useState({
    id: "",
    label: "",
    type: "openai-compatible" as ProviderType,
    baseUrl: "http://127.0.0.1:8000/v1",
    modelId: "",
    modelLabel: "",
    embeddingModel: "",
    setDefault: false
  });
  const [providerSaveState, setProviderSaveState] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    void loadProviders();
  }, []);

  useEffect(() => {
    if (!providers) {
      return;
    }

    setProviderId((current) => current || providers.defaultProviderId);
  }, [providers]);

  const activeProvider = useMemo(() => {
    return providers?.providers.find((provider) => provider.id === providerId) ?? null;
  }, [providerId, providers]);

  useEffect(() => {
    if (!activeProvider) {
      return;
    }

    setModelId((current) => {
      if (current && activeProvider.models.some((model) => model.id === current)) {
        return current;
      }

      return activeProvider.defaultModelId || activeProvider.models[0]?.id || "";
    });
  }, [activeProvider]);

  useEffect(() => {
    void loadDocuments(workspace);
  }, [workspace]);

  async function loadProviders() {
    try {
      setStatus("Loading providers...");
      const response = await fetch("/api/providers");
      if (!response.ok) {
        throw new Error("Failed to load providers");
      }

      const payload = (await response.json()) as ProvidersResponse;
      setProviders(payload);
      setStatus("Ready");
    } catch (loadError) {
      setError(readError(loadError));
      setStatus("Provider loading failed");
    }
  }

  async function loadDocuments(targetWorkspace: string) {
    try {
      const response = await fetch(`/api/documents?workspace=${encodeURIComponent(targetWorkspace)}`);
      if (!response.ok) {
        throw new Error("Failed to load documents");
      }

      const payload = (await response.json()) as { documents: DocumentRecord[] };
      setDocuments(payload.documents);
    } catch (loadError) {
      setError(readError(loadError));
    }
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("workspace", workspace);
    formData.set("providerId", providerId);
    formData.set("modelId", modelId);
    setUploadState({ status: "Indexing file..." });

    try {
      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || "Upload failed");
      }

      setUploadState({ status: "Document indexed" });
      form.reset();
      await loadDocuments(workspace);
    } catch (uploadError) {
      setUploadState({
        status: "Upload failed",
        error: readError(uploadError)
      });
    }
  }

  async function handleProviderSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProviderSaveState("Saving local model...");

    const payload: ProviderUpsertRequest = {
      id: providerForm.id.trim(),
      label: providerForm.label.trim(),
      type: providerForm.type,
      baseUrl: providerForm.baseUrl.trim(),
      modelId: providerForm.modelId.trim(),
      modelLabel: providerForm.modelLabel.trim() || undefined,
      embeddingModel: providerForm.embeddingModel.trim() || undefined,
      setDefault: providerForm.setDefault
    };

    try {
      const response = await fetch("/api/providers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const nextProviders = (await response.json()) as ProvidersResponse & { error?: string };
      if (!response.ok) {
        throw new Error(nextProviders.error || "Failed to save provider");
      }

      setProviders(nextProviders);
      setProviderId(payload.id);
      setModelId(payload.modelId);
      setProviderSaveState("Local model attached");
      setProviderForm({
        id: "",
        label: "",
        type: "openai-compatible",
        baseUrl: "http://127.0.0.1:8000/v1",
        modelId: "",
        modelLabel: "",
        embeddingModel: "",
        setDefault: false
      });
    } catch (saveError) {
      setProviderSaveState(readError(saveError));
    }
  }

  async function handleChatSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextPrompt = prompt.trim();
    if (!nextPrompt || !providerId || !modelId) {
      return;
    }

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: nextPrompt }
    ];
    setMessages(nextMessages);
    setPrompt("");
    setError("");

    startTransition(async () => {
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            workspace,
            providerId,
            modelId,
            messages: nextMessages,
            useRetrieval: true
          })
        });

        const payload = (await response.json()) as ChatResponse & { error?: string };
        if (!response.ok) {
          throw new Error(payload.error || "Chat request failed");
        }

        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            content: payload.answer,
            citations: payload.citations
          }
        ]);
      } catch (chatError) {
        setError(readError(chatError));
      }
    });
  }

  return (
    <main className="shell">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <div className="eyebrow">Local-first AI workspace</div>
            <h1>Private Notebook</h1>
            <p>
              Chat with local models, index internal documents, and keep provider selection
              configurable so the same app can run with Ollama today and org-hosted
              OpenAI-compatible runtimes later.
            </p>
          </div>
          <div className="hero-aside">
            <div className="hero-card">
              <span className="tiny-label">System</span>
              <strong>{status}</strong>
            </div>
            <div className="hero-card">
              <span className="tiny-label">Library</span>
              <strong>{documents.length} indexed docs</strong>
            </div>
            <div className="hero-card">
              <span className="tiny-label">Runtime</span>
              <strong>{activeProvider?.type ?? "No provider"}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="ribbon panel">
        <div className="ribbon-item">
          <span className="tiny-label">Workspace</span>
          <strong>{workspace}</strong>
        </div>
        <div className="ribbon-item">
          <span className="tiny-label">Provider</span>
          <strong>{activeProvider?.label ?? "Loading"}</strong>
        </div>
        <div className="ribbon-item">
          <span className="tiny-label">Model</span>
          <strong>{modelId || "Select a model"}</strong>
        </div>
      </section>

      <section className="main-grid">
        <div className="stack">
          <article className="panel">
            <div className="section-head">
              <h2>Settings</h2>
            </div>
            <div className="stack">
              <div className="field">
                <label htmlFor="workspace">Workspace</label>
                <input
                  id="workspace"
                  className="input"
                  value={workspace}
                  onChange={(event) => setWorkspace(event.target.value || "default")}
                  placeholder="default"
                />
              </div>
              <div className="field">
                <label htmlFor="provider">Provider</label>
                <select
                  id="provider"
                  className="select"
                  value={providerId}
                  onChange={(event) => setProviderId(event.target.value)}
                >
                  {providers?.providers.map((provider) => (
                    <option key={provider.id} value={provider.id}>
                      {provider.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="model">Model</label>
                <select
                  id="model"
                  className="select"
                  value={modelId}
                  onChange={(event) => setModelId(event.target.value)}
                >
                  {activeProvider?.models.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.label}
                    </option>
                  ))}
                </select>
              </div>
              <p className="tiny">
                Provider config lives in <code>config/providers.json</code>.
              </p>
            </div>
          </article>

          <article className="panel">
            <div className="section-head">
              <h2>Attach Local Model</h2>
              <span className="tiny">Save a local runtime from the UI</span>
            </div>
            <form className="stack" onSubmit={handleProviderSave}>
              <div className="field">
                <label htmlFor="provider-form-type">Runtime type</label>
                <select
                  id="provider-form-type"
                  className="select"
                  value={providerForm.type}
                  onChange={(event) =>
                    setProviderForm((current) => ({
                      ...current,
                      type: event.target.value as ProviderType,
                      baseUrl:
                        event.target.value === "ollama"
                          ? "http://127.0.0.1:11434"
                          : "http://127.0.0.1:8000/v1"
                    }))
                  }
                >
                  <option value="openai-compatible">OpenAI-compatible local endpoint</option>
                  <option value="ollama">Ollama</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="provider-form-id">Provider id</label>
                <input
                  id="provider-form-id"
                  className="input"
                  value={providerForm.id}
                  onChange={(event) =>
                    setProviderForm((current) => ({ ...current, id: event.target.value }))
                  }
                  placeholder="org-small-model"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="provider-form-label">Label</label>
                <input
                  id="provider-form-label"
                  className="input"
                  value={providerForm.label}
                  onChange={(event) =>
                    setProviderForm((current) => ({ ...current, label: event.target.value }))
                  }
                  placeholder="Org Small Model"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="provider-form-url">Base URL</label>
                <input
                  id="provider-form-url"
                  className="input"
                  value={providerForm.baseUrl}
                  onChange={(event) =>
                    setProviderForm((current) => ({ ...current, baseUrl: event.target.value }))
                  }
                  placeholder="http://127.0.0.1:8000/v1"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="provider-form-model-id">Model id</label>
                <input
                  id="provider-form-model-id"
                  className="input"
                  value={providerForm.modelId}
                  onChange={(event) =>
                    setProviderForm((current) => ({ ...current, modelId: event.target.value }))
                  }
                  placeholder="qwen2.5:3b or local-small-model"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="provider-form-model-label">Model label</label>
                <input
                  id="provider-form-model-label"
                  className="input"
                  value={providerForm.modelLabel}
                  onChange={(event) =>
                    setProviderForm((current) => ({ ...current, modelLabel: event.target.value }))
                  }
                  placeholder="Readable model name"
                />
              </div>
              <div className="field">
                <label htmlFor="provider-form-embedding">Embedding model</label>
                <input
                  id="provider-form-embedding"
                  className="input"
                  value={providerForm.embeddingModel}
                  onChange={(event) =>
                    setProviderForm((current) => ({
                      ...current,
                      embeddingModel: event.target.value
                    }))
                  }
                  placeholder="nomic-embed-text"
                />
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={providerForm.setDefault}
                  onChange={(event) =>
                    setProviderForm((current) => ({
                      ...current,
                      setDefault: event.target.checked
                    }))
                  }
                />
                <span>Set as default provider</span>
              </label>
              <button className="button" type="submit">
                Attach local model
              </button>
              <div className="status">{providerSaveState}</div>
            </form>
          </article>

          <article className="panel">
            <div className="section-head">
              <h2>Knowledge</h2>
              <span className="tiny">PDF, TXT, Markdown, CSV, DOCX, HTML</span>
            </div>
            <form className="stack" onSubmit={handleUpload}>
              <div className="field">
                <label htmlFor="file">Upload file</label>
                <input
                  id="file"
                  className="file"
                  name="file"
                  type="file"
                  accept=".pdf,.txt,.md,.markdown,.csv,.docx,.html,.htm"
                  required
                />
              </div>
              <button className="button" type="submit">
                Index document
              </button>
              <div className={`status${uploadState.error ? " error" : ""}`}>
                {uploadState.error || uploadState.status}
              </div>
            </form>
          </article>

          <article className="panel">
            <div className="section-head">
              <h2>Indexed Documents</h2>
            </div>
            <div className="docs-list">
              {documents.length === 0 ? (
                <div className="doc-card">
                  <p>No documents indexed for this workspace yet.</p>
                </div>
              ) : (
                documents.map((document) => (
                  <div className="doc-card" key={document.id}>
                    <h4>{document.name}</h4>
                    <p>
                      {document.mimeType} · {document.chunkCount} chunks ·{" "}
                      {new Date(document.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </article>
        </div>

        <article className="panel stack">
          <div className="section-head">
            <h2>Chat</h2>
            <span className="tiny">
              Retrieval uses the active workspace when documents exist.
            </span>
          </div>

          <div className="message-list chat-surface">
            {messages.length === 0 ? (
              <div className="message assistant">
                <h4>Assistant</h4>
                <p>Ask a question, or upload documents and ask about their contents.</p>
              </div>
            ) : (
              messages.map((message, index) => (
                <div className={`message ${message.role}`} key={`${message.role}-${index}`}>
                  <h4>{message.role === "user" ? "You" : "Assistant"}</h4>
                  <p>{message.content}</p>
                  {message.citations && message.citations.length > 0 ? (
                    <p className="tiny">
                      Sources: {message.citations.map((citation) => citation.documentName).join(", ")}
                    </p>
                  ) : null}
                </div>
              ))
            )}
          </div>

          <form className="stack" onSubmit={handleChatSubmit}>
            <div className="field">
              <label htmlFor="prompt">Prompt</label>
              <textarea
                id="prompt"
                className="textarea"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="Summarize our policy updates, or compare vendor requirements."
                required
              />
            </div>
            <div className="split">
              <button className="button" disabled={isPending} type="submit">
                {isPending ? "Thinking..." : "Send"}
              </button>
              <button
                className="button secondary"
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError("");
                }}
              >
                Clear chat
              </button>
            </div>
            <div className={`status${error ? " error" : ""}`}>{error}</div>
          </form>
        </article>
      </section>
    </main>
  );
}

function readError(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown error";
}
