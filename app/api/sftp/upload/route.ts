import { Readable, type Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";

import Busboy from "busboy";
import { NextResponse } from "next/server";

import { createWriteStream, deleteResource } from "@/lib/sftp";
import { HttpError, resolveUploadPath, toErrorResponseBody, validateRemotePath } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_UPLOAD_SIZE = 100 * 1024 * 1024;

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
  isSettled: () => boolean;
};

function createDeferred<T>(): Deferred<T> {
  let settled = false;
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (reason?: unknown) => void;

  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = (value) => {
      settled = true;
      resolve(value);
    };

    rejectPromise = (reason) => {
      settled = true;
      reject(reason);
    };
  });

  void promise.catch(() => undefined);

  return {
    promise,
    resolve: resolvePromise,
    reject: rejectPromise,
    isSettled: () => settled,
  };
}

export async function POST(request: Request): Promise<Response> {
  if (!request.body) {
    return NextResponse.json({ message: "A multipart request body is required." }, { status: 400 });
  }

  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json({ message: "Content-Type must be multipart/form-data." }, { status: 400 });
  }

  const pathDeferred = createDeferred<string>();
  const requestBodyStream = Readable.fromWeb(request.body as unknown as NodeReadableStream<Uint8Array>);
  const parser = Busboy({
    headers: Object.fromEntries(request.headers.entries()),
    limits: {
      fileSize: MAX_UPLOAD_SIZE,
      files: 1,
      fields: 10,
    },
  });

  let destinationDirectory: string | null = null;
  let uploadedFilePath: string | null = null;
  let activeWriteStream: Writable | null = null;
  let uploadTask: Promise<void> | null = null;
  let encounteredError: unknown = null;
  let sawFile = false;
  let sawPath = false;

  const abortHandler = () => {
    const abortError = new HttpError(400, "The upload was aborted by the client.");
    encounteredError = encounteredError ?? abortError;
    requestBodyStream.destroy(abortError);
    activeWriteStream?.destroy(abortError);
  };

  request.signal.addEventListener("abort", abortHandler, { once: true });

  try {
    parser.on("field", (fieldName, value) => {
      if (fieldName !== "path") {
        return;
      }

      try {
        destinationDirectory = validateRemotePath(value);
        sawPath = true;

        if (!pathDeferred.isSettled()) {
          pathDeferred.resolve(destinationDirectory);
        }
      } catch (error) {
        encounteredError = encounteredError ?? error;

        if (!pathDeferred.isSettled()) {
          pathDeferred.reject(error);
        }
      }
    });

    parser.on("file", (fieldName, fileStream, info) => {
      sawFile = true;

      if (fieldName !== "file") {
        fileStream.resume();
        encounteredError = encounteredError ?? new HttpError(400, "Unexpected file field.");
        return;
      }

      uploadTask = (async () => {
        try {
          const uploadDirectory = destinationDirectory ?? (await pathDeferred.promise);
          const remoteFilePath = resolveUploadPath(uploadDirectory, info.filename);
          const remoteWriteStream = await createWriteStream(remoteFilePath);

          uploadedFilePath = remoteFilePath;
          activeWriteStream = remoteWriteStream;

          fileStream.on("limit", () => {
            const sizeError = new HttpError(413, "Payload Too Large.", { code: "LIMIT_FILE_SIZE" });
            encounteredError = encounteredError ?? sizeError;
            activeWriteStream?.destroy(sizeError);
          });

          await pipeline(fileStream, remoteWriteStream);
        } catch (error) {
          encounteredError = encounteredError ?? error;
          fileStream.resume();
        } finally {
          activeWriteStream = null;
        }
      })();
    });

    parser.on("filesLimit", () => {
      encounteredError = encounteredError ?? new HttpError(400, "Only one file can be uploaded at a time.");
    });

    const parsingComplete = new Promise<void>((resolve, reject) => {
      parser.on("error", reject);
      parser.on("close", resolve);
      requestBodyStream.on("error", reject);
    });

    requestBodyStream.pipe(parser);
    await parsingComplete;

    if (!pathDeferred.isSettled()) {
      pathDeferred.reject(new HttpError(400, "The `path` field is required."));
    }

    if (!sawPath) {
      throw new HttpError(400, "The `path` field is required.");
    }

    if (!sawFile) {
      throw new HttpError(400, "The `file` field is required.");
    }

    if (uploadTask) {
      await uploadTask;
    }

    if (encounteredError) {
      throw encounteredError;
    }

    if (!uploadedFilePath) {
      throw new HttpError(500, "The server could not determine the uploaded file path.", { expose: false });
    }

    return NextResponse.json(
      {
        message: "File uploaded successfully",
        filePath: uploadedFilePath,
      },
      { status: 201 },
    );
  } catch (error) {
    if (uploadedFilePath) {
      try {
        await deleteResource(uploadedFilePath);
      } catch {
        // Ignore cleanup errors for partial uploads.
      }
    }

    const { status, message } = toErrorResponseBody(error, "Unable to upload the requested file.");
    return NextResponse.json({ message }, { status });
  } finally {
    request.signal.removeEventListener("abort", abortHandler);
  }
}
