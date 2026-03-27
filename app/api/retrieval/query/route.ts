import { NextResponse } from "next/server";
import { loadConfig } from "@/lib/config";
import { retrieveRelevantContext } from "@/lib/rag";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      workspace?: string;
      query?: string;
      providerId?: string;
      modelId?: string;
    };

    if (!body.query?.trim()) {
      return NextResponse.json({ error: "Query is required" }, { status: 400 });
    }

    const config = await loadConfig();
    const providerId = body.providerId || config.defaultProviderId;
    const provider =
      config.providers.find((candidate) => candidate.id === providerId) || config.providers[0];
    const modelId = body.modelId || provider?.defaultModelId || provider?.models[0]?.id;

    if (!provider || !modelId) {
      return NextResponse.json({ error: "No provider available" }, { status: 500 });
    }

    const result = await retrieveRelevantContext({
      workspace: body.workspace || "default",
      query: body.query,
      providerId,
      modelId
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Retrieval failed" },
      { status: 500 }
    );
  }
}
