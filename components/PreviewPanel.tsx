"use client";

import { useEffect, useMemo, useState } from "react";

import type { SftpEntry } from "@/lib/types";

type PreviewPanelProps = {
  entry: SftpEntry | null;
  path: string | null;
};

type PreviewState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "text"; content: string }
  | { kind: "image"; src: string }
  | { kind: "unsupported"; message: string }
  | { kind: "error"; message: string };

const TEXT_EXTENSIONS = new Set([
  "csv",
  "json",
  "js",
  "jsx",
  "log",
  "md",
  "sql",
  "ts",
  "tsx",
  "txt",
  "xml",
  "yaml",
  "yml",
]);

const IMAGE_EXTENSIONS = new Set(["bmp", "gif", "jpeg", "jpg", "png", "svg", "webp"]);

function getExtension(fileName: string): string {
  const extension = fileName.split(".").pop();
  return extension ? extension.toLowerCase() : "";
}

function formatFileSize(size: number): string {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(timestamp: number): string {
  if (!timestamp) {
    return "Unknown";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

async function readError(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { message?: string };
    return payload.message ?? "Preview failed.";
  } catch {
    return "Preview failed.";
  }
}

export default function PreviewPanel({ entry, path }: PreviewPanelProps) {
  const [previewState, setPreviewState] = useState<PreviewState>({ kind: "idle" });
  const extension = useMemo(() => (entry ? getExtension(entry.name) : ""), [entry]);

  useEffect(() => {
    let imageUrl: string | null = null;
    const controller = new AbortController();

    async function loadPreview(): Promise<void> {
      if (!entry || !path) {
        setPreviewState({ kind: "idle" });
        return;
      }

      if (entry.type === "d") {
        setPreviewState({
          kind: "unsupported",
          message: "Directory metadata is shown here. Select a file to preview its contents.",
        });
        return;
      }

      if (TEXT_EXTENSIONS.has(extension)) {
        if (entry.size > 1_000_000) {
          setPreviewState({
            kind: "unsupported",
            message: "Text previews are limited to files up to 1 MB.",
          });
          return;
        }

        setPreviewState({ kind: "loading" });
        const response = await fetch(`/api/sftp/download?path=${encodeURIComponent(path)}`, {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(await readError(response));
        }

        const content = await response.text();
        setPreviewState({ kind: "text", content });
        return;
      }

      if (IMAGE_EXTENSIONS.has(extension)) {
        if (entry.size > 8_000_000) {
          setPreviewState({
            kind: "unsupported",
            message: "Image previews are limited to files up to 8 MB.",
          });
          return;
        }

        setPreviewState({ kind: "loading" });
        const response = await fetch(`/api/sftp/download?path=${encodeURIComponent(path)}`, {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(await readError(response));
        }

        const blob = await response.blob();
        imageUrl = URL.createObjectURL(blob);
        setPreviewState({ kind: "image", src: imageUrl });
        return;
      }

      setPreviewState({
        kind: "unsupported",
        message: "This file type does not have an inline preview.",
      });
    }

    void loadPreview().catch((error) => {
      if (controller.signal.aborted) {
        return;
      }

      setPreviewState({
        kind: "error",
        message: error instanceof Error ? error.message : "Preview failed.",
      });
    });

    return () => {
      controller.abort();

      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [entry, extension, path]);

  return (
    <aside className="panel-surface rounded-[2rem] p-5 sm:p-6" data-test-id="preview-panel">
      <div className="mb-4">
        <div className="text-sm uppercase tracking-[0.22em] text-slate-400">Preview Panel</div>
        <h2 className="mt-1 text-2xl font-semibold text-slate-950">Selection Details</h2>
      </div>

      {!entry || !path ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/60 px-5 py-8 text-sm text-slate-500">
          Choose a file to preview its contents and metadata.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-3xl bg-slate-950 px-4 py-4 text-white">
            <div className="text-xs uppercase tracking-[0.22em] text-slate-300">Remote Path</div>
            <div className="mt-2 break-all text-sm text-white/90">{path}</div>
          </div>

          <div className="grid gap-3 rounded-3xl border border-slate-200 bg-white/70 p-4 text-sm text-slate-600">
            <div>
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Name</div>
              <div className="mt-1 text-base font-semibold text-slate-900">{entry.name}</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Type</div>
                <div className="mt-1">{entry.type === "d" ? "Directory" : entry.type === "l" ? "Link" : "File"}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Size</div>
                <div className="mt-1">{entry.type === "d" ? "Directory" : formatFileSize(entry.size)}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Modified</div>
                <div className="mt-1">{formatDate(entry.modifyTime)}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Rights</div>
                <div className="mt-1 font-mono text-xs">
                  {entry.rights.user || "---"} / {entry.rights.group || "---"} / {entry.rights.other || "---"}
                </div>
              </div>
            </div>
          </div>

          {previewState.kind === "loading" ? (
            <div className="rounded-3xl border border-slate-200 bg-white/70 px-5 py-8 text-sm text-slate-500">
              Loading preview...
            </div>
          ) : null}

          {previewState.kind === "text" ? (
            <pre
              className="thin-scrollbar max-h-[28rem] overflow-auto rounded-3xl border border-slate-200 bg-slate-950 p-4 text-sm text-slate-100"
              data-test-id="preview-text"
            >
              {previewState.content}
            </pre>
          ) : null}

          {previewState.kind === "image" ? (
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white/70 p-3">
              {/* The plain img tag is required here for the specified test hook and blob URL preview flow. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt={entry.name}
                className="max-h-[28rem] w-full rounded-2xl object-contain"
                data-test-id="preview-image"
                src={previewState.src}
              />
            </div>
          ) : null}

          {previewState.kind === "unsupported" ? (
            <div
              className="rounded-3xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900"
              data-test-id="preview-unsupported"
            >
              {previewState.message}
            </div>
          ) : null}

          {previewState.kind === "error" ? (
            <div className="rounded-3xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
              {previewState.message}
            </div>
          ) : null}
        </div>
      )}
    </aside>
  );
}
