import { NextResponse } from "next/server";
import { ChatRequest, ChatResponse } from "@/lib/types";
import { retrieveRelevantContext } from "@/lib/rag";
import { sendChatCompletion } from "@/lib/providers";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ChatRequest;

    if (!body.providerId || !body.modelId || !body.messages?.length) {
      return NextResponse.json({ error: "providerId, modelId, and messages are required" }, { status: 400 });
    }

    const lastUserMessage = [...body.messages]
      .reverse()
      .find((message) => message.role === "user");

    const retrieval = body.useRetrieval && lastUserMessage
      ? await retrieveRelevantContext({
          workspace: body.workspace || "default",
          providerId: body.providerId,
          modelId: body.modelId,
          query: lastUserMessage.content
        })
      : { citations: [], context: "" };

    const systemPrompt = [
      "You are a local-first organizational assistant.",
      "Use retrieved context when it is relevant, but do not invent facts that are not supported by context or the user's message."
    ];

    if (retrieval.context) {
      systemPrompt.push(`Retrieved context:\n${retrieval.context}`);
    }

    const answer = await sendChatCompletion(body.providerId, body.modelId, [
      {
        role: "system",
        content: systemPrompt.join("\n\n")
      },
      ...body.messages
    ]);

    const response: ChatResponse = {
      answer,
      citations: retrieval.citations,
      providerId: body.providerId,
      modelId: body.modelId
    };

    return NextResponse.json(response);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Chat failed" },
      { status: 500 }
    );
  }
}
