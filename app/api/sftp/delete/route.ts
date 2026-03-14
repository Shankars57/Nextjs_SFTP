import { NextResponse } from "next/server";

import { deleteResource } from "@/lib/sftp";
import { toErrorResponseBody, validateRemotePath } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request): Promise<Response> {
  try {
    const { searchParams } = new URL(request.url);
    const requestedPath = searchParams.get("path");

    if (!requestedPath) {
      return NextResponse.json({ message: "The `path` query parameter is required." }, { status: 400 });
    }

    const safePath = validateRemotePath(requestedPath);
    await deleteResource(safePath);

    return NextResponse.json(
      {
        message: "Resource deleted successfully",
        path: safePath,
      },
      { status: 200 },
    );
  } catch (error) {
    const { status, message } = toErrorResponseBody(error, "Unable to delete the requested resource.");
    return NextResponse.json({ message }, { status });
  }
}
