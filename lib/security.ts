import path from "node:path";

export const SFTP_BASE_PATH = "/upload";

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

export class HttpError extends Error {
  status: number;
  code?: string;
  expose: boolean;

  constructor(status: number, message: string, options?: { code?: string; expose?: boolean }) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = options?.code;
    this.expose = options?.expose ?? status < 500;
  }
}

export function validateRemotePath(inputPath: string): string {
  const sanitized = sanitizeInput(inputPath);

  if (!sanitized) {
    throw new HttpError(400, "A path is required.");
  }

  if (sanitized.includes("..")) {
    throw new HttpError(403, "Path traversal is not allowed.");
  }

  if (CONTROL_CHARACTERS.test(sanitized)) {
    throw new HttpError(400, "The supplied path contains invalid characters.");
  }

  let normalized = path.posix.normalize(sanitized.replace(/\\/g, "/"));

  if (!normalized.startsWith("/")) {
    normalized = `/${normalized}`;
  }

  if (normalized !== SFTP_BASE_PATH && !normalized.startsWith(`${SFTP_BASE_PATH}/`)) {
    throw new HttpError(403, "Only resources inside /upload are allowed.");
  }

  return normalized;
}

export function sanitizeFileName(fileName: string): string {
  const leafName = sanitizeInput(fileName).split(/[/\\]/).pop() ?? "";

  if (!leafName || leafName === "." || leafName === "..") {
    throw new HttpError(400, "A valid file name is required.");
  }

  if (CONTROL_CHARACTERS.test(leafName) || leafName.includes("..")) {
    throw new HttpError(400, "The supplied file name is invalid.");
  }

  return leafName.replace(/[<>:"|?*]/g, "_");
}

export function resolveUploadPath(destinationDirectory: string, originalFileName: string): string {
  const safeDirectory = validateRemotePath(destinationDirectory);
  const safeFileName = sanitizeFileName(originalFileName);

  return validateRemotePath(path.posix.join(safeDirectory, safeFileName));
}

export function getParentDirectory(remotePath: string): string {
  const safePath = validateRemotePath(remotePath);

  if (safePath === SFTP_BASE_PATH) {
    return SFTP_BASE_PATH;
  }

  const parentPath = path.posix.dirname(safePath);
  return parentPath === "/" ? SFTP_BASE_PATH : validateRemotePath(parentPath);
}

export function sanitizeInput(value: string): string {
  return value.trim();
}

export function mapToHttpError(error: unknown, fallbackMessage = "Request failed."): HttpError {
  if (error instanceof HttpError) {
    return error;
  }

  const typedError = error as NodeJS.ErrnoException | undefined;
  const code = typedError?.code ?? "";
  const message = typedError?.message ?? "";

  if (code === "LIMIT_FILE_SIZE") {
    return new HttpError(413, "Payload Too Large.", { code });
  }

  if (code === "NO_SUCH_FILE" || code === "ENOENT" || /no such file/i.test(message)) {
    return new HttpError(404, "Resource not found.", { code });
  }

  if (
    code === "PERMISSION_DENIED" ||
    code === "EACCES" ||
    code === "EPERM" ||
    /permission denied/i.test(message)
  ) {
    return new HttpError(403, "Permission denied.", { code });
  }

  if (
    code === "ECONNREFUSED" ||
    code === "ECONNRESET" ||
    code === "ENOTFOUND" ||
    code === "ETIMEDOUT" ||
    /configured sftp port is invalid/i.test(message) ||
    /missing required sftp connection environment variables/i.test(message) ||
    /getConnection: Timed out while waiting for handshake/i.test(message) ||
    /connect econnrefused/i.test(message) ||
    /unable to connect/i.test(message)
  ) {
    return new HttpError(503, "SFTP server unavailable. Start the SFTP service or verify the SFTP_* settings.", {
      code,
      expose: true,
    });
  }

  return new HttpError(500, fallbackMessage, {
    code,
    expose: false,
  });
}

export function toErrorResponseBody(
  error: unknown,
  fallbackMessage = "Request failed.",
): { message: string; status: number } {
  const httpError = mapToHttpError(error, fallbackMessage);

  return {
    status: httpError.status,
    message: httpError.expose ? httpError.message : fallbackMessage,
  };
}
