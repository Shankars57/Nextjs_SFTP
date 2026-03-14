import { HttpError, mapToHttpError, resolveUploadPath, validateRemotePath } from "@/lib/security";

describe("validateRemotePath", () => {
  it("allows the base upload path", () => {
    expect(validateRemotePath("/upload")).toBe("/upload");
  });

  it("rejects traversal attempts", () => {
    expect(() => validateRemotePath("/upload/../etc/passwd")).toThrow(HttpError);
  });

  it("rejects paths outside the allowed base directory", () => {
    expect(() => validateRemotePath("/tmp/file.txt")).toThrow(HttpError);
  });
});

describe("resolveUploadPath", () => {
  it("sanitises the filename and keeps uploads inside /upload", () => {
    expect(resolveUploadPath("/upload/reports", "../q1.csv")).toBe("/upload/reports/q1.csv");
  });
});

describe("mapToHttpError", () => {
  it("maps missing resources to 404", () => {
    const error = mapToHttpError({ code: "NO_SUCH_FILE", message: "No such file" });
    expect(error.status).toBe(404);
  });

  it("maps permission errors to 403", () => {
    const error = mapToHttpError({ code: "PERMISSION_DENIED", message: "Permission denied" });
    expect(error.status).toBe(403);
  });

  it("maps connection failures to 503", () => {
    const error = mapToHttpError({ code: "ECONNREFUSED", message: "connect ECONNREFUSED 127.0.0.1:2222" });
    expect(error.status).toBe(503);
  });
});
