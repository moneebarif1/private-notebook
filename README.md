# Private Notebook

Local-first organizational AI workspace built with Next.js. It supports:

- Ollama as the default local model runtime
- Generic OpenAI-compatible local runtimes for organization-owned small models
- Document upload and indexing for PDF, TXT, Markdown, CSV, DOCX, and HTML
- Retrieval-augmented chat over local workspaces
- Local JSON storage with no cloud dependency

## Run locally

1. Install dependencies:

```bash
npm install
```

2. Make sure Ollama is running and at least one chat model plus one embedding model are available:

```bash
ollama serve
ollama pull llama3.2:3b
ollama pull nomic-embed-text
```

3. Start the app:

```bash
npm run dev
```

4. Open `http://localhost:3000`

## Attach a local model from the UI

Use the **Attach Local Model** panel in the app to register:

- an Ollama runtime and model name
- an OpenAI-compatible local `/v1` endpoint
- an optional embedding model

Saved providers are written into `config/providers.json` and become available immediately in the provider selector.

## Provider configuration

Edit `config/providers.json` to add or replace providers. Two provider styles are supported:

- `ollama`
- `openai-compatible`

For OpenAI-compatible local runtimes, set `baseUrl` to the local `/v1` endpoint and supply headers if needed.

## Storage

Indexed documents and chunk data are stored locally under `.local-data/workspaces/<workspace>/`.

## Notes

- Retrieval uses embeddings when available and falls back to lexical matching if the embedding endpoint is unavailable.
- Upload indexing uses the currently selected provider and model from the UI.
- This app attaches local runtimes or local API endpoints. It does not directly execute raw model files such as `.gguf` inside the app process.
