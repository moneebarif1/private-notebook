import { NextRequest, NextResponse } from "next/server";
import { readWorkspaceIndex } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const workspace = request.nextUrl.searchParams.get("workspace") || "default";
  const index = await readWorkspaceIndex(workspace);
  return NextResponse.json({ documents: index.documents });
}
