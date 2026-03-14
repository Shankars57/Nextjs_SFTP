"use client";

import type { SftpEntry } from "@/lib/types";

type FileItemProps = {
  currentPath: string;
  entry: SftpEntry;
  isSelected: boolean;
  onDelete: (entry: SftpEntry) => void | Promise<void>;
  onDownload: (entry: SftpEntry) => void;
  onOpenDirectory: (entry: SftpEntry) => void | Promise<void>;
  onRename: (entry: SftpEntry) => void | Promise<void>;
  onSelectFile: (entry: SftpEntry) => void;
};

function formatFileSize(size: number): string {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  if (size < 1024 * 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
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

function getItemLabel(entry: SftpEntry): string {
  if (entry.type === "d") {
    return "DIR";
  }

  if (entry.type === "l") {
    return "LINK";
  }

  return "FILE";
}

export default function FileItem({
  currentPath,
  entry,
  isSelected,
  onDelete,
  onDownload,
  onOpenDirectory,
  onRename,
  onSelectFile,
}: FileItemProps) {
  const isDirectory = entry.type === "d";
  const destinationPath = `${currentPath.replace(/\/$/, "")}/${entry.name}`.replace(/\/+/g, "/");

  return (
    <article
      className={`grid gap-4 rounded-3xl border p-4 transition ${
        isSelected
          ? "border-teal-500 bg-teal-50/80 shadow-lg shadow-teal-900/5"
          : "border-slate-200/70 bg-white/80 hover:border-slate-300 hover:bg-white"
      }`}
      data-test-id={isDirectory ? "dir-item" : "file-item"}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <button
          className="flex min-w-0 flex-1 items-start gap-4 text-left"
          onClick={() => (isDirectory ? void onOpenDirectory(entry) : onSelectFile(entry))}
          type="button"
        >
          <div className="rounded-2xl bg-slate-900 px-3 py-2 text-xs font-bold tracking-[0.2em] text-white">
            {getItemLabel(entry)}
          </div>
          <div className="min-w-0">
            <div className="truncate text-lg font-semibold text-slate-900">{entry.name}</div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-500">
              <span>{isDirectory ? "Directory" : formatFileSize(entry.size)}</span>
              <span>Modified {formatDate(entry.modifyTime)}</span>
              <span className="font-mono text-xs text-slate-400">{destinationPath}</span>
            </div>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {isDirectory ? (
            <button
              className="rounded-full bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
              onClick={() => void onOpenDirectory(entry)}
              type="button"
            >
              Open
            </button>
          ) : (
            <button
              className="rounded-full bg-teal-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-teal-600"
              onClick={() => onDownload(entry)}
              type="button"
            >
              Download
            </button>
          )}

          <button
            className="rounded-full border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
            onClick={() => void onRename(entry)}
            type="button"
          >
            Rename
          </button>
          <button
            className="rounded-full border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-50"
            onClick={() => void onDelete(entry)}
            type="button"
          >
            Delete
          </button>
        </div>
      </div>
      <div className="grid gap-2 text-xs uppercase tracking-[0.2em] text-slate-400 sm:grid-cols-3">
        <span>User rights: {entry.rights.user || "---"}</span>
        <span>Group rights: {entry.rights.group || "---"}</span>
        <span>Other rights: {entry.rights.other || "---"}</span>
      </div>
    </article>
  );
}
