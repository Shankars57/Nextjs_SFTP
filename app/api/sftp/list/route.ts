import { NextResponse } from "next/server";

import { listDirectory } from "@/lib/sftp";
import { toErrorResponseBody, validateRemotePath } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    const { searchParams } = new URL(request.url);
    const requestedPath = searchParams.get("path");

    if (!requestedPath) {
      return NextResponse.json({ message: "The `path` query parameter is required." }, { status: 400 });
    }

    const safePath = validateRemotePath(requestedPath);
    const entries = await listDirectory(safePath);

    return NextResponse.json(entries, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const { status, message } = toErrorResponseBody(error, "Unable to list the requested directory.");
    return NextResponse.json({ message }, { status });
  }
}
