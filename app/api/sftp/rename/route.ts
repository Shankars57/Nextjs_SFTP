import { NextResponse } from "next/server";

import { renameResource } from "@/lib/sftp";
import { HttpError, toErrorResponseBody, validateRemotePath } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RenamePayload = {
  fromPath?: string;
  toPath?: string;
};

export async function PATCH(request: Request): Promise<Response> {
  try {
    const payload = (await request.json().catch(() => {
      throw new HttpError(400, "A valid JSON body is required.");
    })) as RenamePayload;

    if (!payload.fromPath || !payload.toPath) {
      throw new HttpError(400, "Both `fromPath` and `toPath` are required.");
    }

    const fromPath = validateRemotePath(payload.fromPath);
    const toPath = validateRemotePath(payload.toPath);

    await renameResource(fromPath, toPath);

    return NextResponse.json(
      {
        message: "Resource renamed successfully",
        fromPath,
        toPath,
      },
      { status: 200 },
    );
  } catch (error) {
    const { status, message } = toErrorResponseBody(error, "Unable to rename the requested resource.");
    return NextResponse.json({ message }, { status });
  }
}
