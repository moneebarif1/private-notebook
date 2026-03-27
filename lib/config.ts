import { promises as fs } from "fs";
import path from "path";
import { AppConfig } from "@/lib/types";

const defaultConfig: AppConfig = {
  defaultProviderId: "ollama",
  defaultModelId: "llama3.2:3b",
  providers: [
    {
      id: "ollama",
      label: "Local Ollama",
      type: "ollama",
      baseUrl: "http://127.0.0.1:11434",
      defaultModelId: "llama3.2:3b",
      embeddingModel: "nomic-embed-text",
      models: [
        {
          id: "llama3.2:3b",
          label: "Llama 3.2 3B"
        },
        {
          id: "qwen2.5:3b",
          label: "Qwen 2.5 3B"
        }
      ]
    }
  ],
  storagePaths: {
    root: ".local-data"
  }
};

export function getConfigPath() {
  return path.join(process.cwd(), "config", "providers.json");
}

export async function loadConfig(): Promise<AppConfig> {
  try {
    const raw = await fs.readFile(getConfigPath(), "utf8");
    const parsed = JSON.parse(raw) as AppConfig;
    if (!parsed.providers?.length) {
      return defaultConfig;
    }

    return {
      ...defaultConfig,
      ...parsed
    };
  } catch {
    return defaultConfig;
  }
}

export async function saveConfig(config: AppConfig) {
  const configPath = getConfigPath();
  await fs.mkdir(path.dirname(configPath), { recursive: true });
  await fs.writeFile(configPath, JSON.stringify(config, null, 2), "utf8");
}
