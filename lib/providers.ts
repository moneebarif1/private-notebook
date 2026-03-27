import { loadConfig } from "@/lib/config";
import { ChatMessage, ModelConfig, ProviderConfig } from "@/lib/types";

export async function listProviders() {
  const config = await loadConfig();
  const providers = await Promise.all(config.providers.map(enrichProvider));

  return {
    defaultProviderId: config.defaultProviderId,
    defaultModelId: config.defaultModelId,
    providers
  };
}

export async function getProvider(providerId: string) {
  const config = await loadConfig();
  const provider = config.providers.find((candidate) => candidate.id === providerId);

  if (!provider) {
    throw new Error(`Unknown provider: ${providerId}`);
  }

  return provider;
}

export async function sendChatCompletion(
  providerId: string,
  modelId: string,
  messages: ChatMessage[]
) {
  const provider = await getProvider(providerId);

  if (provider.type === "ollama") {
    const response = await fetch(`${provider.baseUrl}/api/chat`, {
      method: "POST",
      headers: withJsonHeaders(provider),
      body: JSON.stringify({
        model: modelId,
        stream: false,
        messages: messages.map((message) => ({
          role: message.role,
          content: message.content
        }))
      })
    });

    if (!response.ok) {
      throw new Error(await readProviderError(response));
    }

    const payload = (await response.json()) as {
      message?: { content?: string };
    };
    return payload.message?.content?.trim() || "";
  }

  const response = await fetch(`${provider.baseUrl}/chat/completions`, {
    method: "POST",
    headers: withJsonHeaders(provider),
    body: JSON.stringify({
      model: modelId,
      messages: messages.map((message) => ({
        role: message.role,
        content: message.content
      }))
    })
  });

  if (!response.ok) {
    throw new Error(await readProviderError(response));
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  return payload.choices?.[0]?.message?.content?.trim() || "";
}

export async function createEmbedding(
  providerId: string,
  fallbackModelId: string,
  input: string
) {
  const provider = await getProvider(providerId);
  const model = provider.embeddingModel || fallbackModelId;

  try {
    if (provider.type === "ollama") {
      const response = await fetch(`${provider.baseUrl}/api/embed`, {
        method: "POST",
        headers: withJsonHeaders(provider),
        body: JSON.stringify({
          model,
          input
        })
      });

      if (!response.ok) {
        return null;
      }

      const payload = (await response.json()) as {
        embeddings?: number[][];
      };
      return payload.embeddings?.[0] || null;
    }

    const response = await fetch(`${provider.baseUrl}/embeddings`, {
      method: "POST",
      headers: withJsonHeaders(provider),
      body: JSON.stringify({
        model,
        input
      })
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      data?: Array<{ embedding?: number[] }>;
    };
    return payload.data?.[0]?.embedding || null;
  } catch {
    return null;
  }
}

async function enrichProvider(provider: ProviderConfig) {
  if (provider.type !== "ollama") {
    return provider;
  }

  try {
    const response = await fetch(`${provider.baseUrl}/api/tags`, {
      headers: provider.headers
    });

    if (!response.ok) {
      return provider;
    }

    const payload = (await response.json()) as {
      models?: Array<{ name: string }>;
    };

    const models = payload.models?.length
      ? payload.models.map<ModelConfig>((model) => ({
          id: model.name,
          label: model.name
        }))
      : provider.models;

    return {
      ...provider,
      models
    };
  } catch {
    return provider;
  }
}

function withJsonHeaders(provider: ProviderConfig) {
  return {
    "Content-Type": "application/json",
    ...(provider.headers || {})
  };
}

async function readProviderError(response: Response) {
  const fallback = `${response.status} ${response.statusText}`;

  try {
    const payload = (await response.json()) as { error?: string; message?: string };
    return payload.error || payload.message || fallback;
  } catch {
    return fallback;
  }
}
