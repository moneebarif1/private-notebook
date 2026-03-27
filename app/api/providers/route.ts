import { NextResponse } from "next/server";
import { loadConfig, saveConfig } from "@/lib/config";
import { listProviders } from "@/lib/providers";
import { ProviderUpsertRequest } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  const payload = await listProviders();
  return NextResponse.json(payload);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ProviderUpsertRequest;

    if (!body.id || !body.label || !body.baseUrl || !body.modelId) {
      return NextResponse.json(
        { error: "id, label, baseUrl, and modelId are required" },
        { status: 400 }
      );
    }

    const config = await loadConfig();
    const nextProvider = {
      id: body.id,
      label: body.label,
      type: body.type,
      baseUrl: body.baseUrl.replace(/\/$/, ""),
      defaultModelId: body.modelId,
      embeddingModel: body.embeddingModel || undefined,
      models: [
        {
          id: body.modelId,
          label: body.modelLabel || body.modelId
        }
      ],
      headers: body.headers || {}
    };

    const existingIndex = config.providers.findIndex((provider) => provider.id === body.id);
    const providers = [...config.providers];

    if (existingIndex >= 0) {
      providers[existingIndex] = nextProvider;
    } else {
      providers.push(nextProvider);
    }

    const nextConfig = {
      ...config,
      providers,
      defaultProviderId: body.setDefault ? body.id : config.defaultProviderId,
      defaultModelId: body.setDefault ? body.modelId : config.defaultModelId
    };

    await saveConfig(nextConfig);

    return NextResponse.json(await listProviders());
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save provider" },
      { status: 500 }
    );
  }
}
