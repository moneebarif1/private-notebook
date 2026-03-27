import { NextResponse } from "next/server";
import { loadConfig } from "@/lib/config";
import { ingestDocument } from "@/lib/rag";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const uploaded = form.get("file");
    const workspace = String(form.get("workspace") || "default");
    const selectedProviderId = String(form.get("providerId") || "");
    const selectedModelId = String(form.get("modelId") || "");

    if (!(uploaded instanceof File)) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const buffer = Buffer.from(await uploaded.arrayBuffer());
    const config = await loadConfig();
    const providerId = selectedProviderId || config.defaultProviderId;
    const provider =
      config.providers.find((candidate) => candidate.id === providerId) || config.providers[0];
    const modelId = selectedModelId || provider?.defaultModelId || provider?.models[0]?.id;

    if (!provider || !modelId) {
      return NextResponse.json(
        { error: "No provider/model configured for ingestion" },
        { status: 500 }
      );
    }

    const result = await ingestDocument({
      workspace,
      filename: uploaded.name,
      mimeType: uploaded.type || "application/octet-stream",
      providerId: provider.id,
      modelId,
      buffer
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload failed" },
      { status: 500 }
    );
  }
}
