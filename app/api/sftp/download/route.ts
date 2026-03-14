import path from "node:path";
import { Readable } from "node:stream";

import { NextResponse } from "next/server";

import { createReadStream, statResource } from "@/lib/sftp";
import { toErrorResponseBody, validateRemotePath } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function buildContentDisposition(filePath: string): string {
  const fileName = path.posix.basename(filePath).replace(/"/g, "");
  return `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function GET(request: Request): Promise<Response> {
  try {
    const { searchParams } = new URL(request.url);
    const requestedPath = searchParams.get("path");

    if (!requestedPath) {
      return NextResponse.json({ message: "The `path` query parameter is required." }, { status: 400 });
    }

    const safePath = validateRemotePath(requestedPath);
    const resourceStats = await statResource(safePath);
    const sftpReadStream = await createReadStream(safePath);

    request.signal.addEventListener(
      "abort",
      () => {
        sftpReadStream.destroy(new Error("Client aborted the download."));
      },
      { once: true },
    );

    return new Response(Readable.toWeb(sftpReadStream) as ReadableStream<Uint8Array>, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": buildContentDisposition(safePath),
        "Content-Length": String(resourceStats.size ?? 0),
        "Content-Type": "application/octet-stream",
      },
    });
  } catch (error) {
    const { status, message } = toErrorResponseBody(error, "Unable to download the requested file.");
    return NextResponse.json({ message }, { status });
  }
}
