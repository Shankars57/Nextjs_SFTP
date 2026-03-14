"use client";

import FileItem from "@/components/FileItem";
import type { SftpEntry } from "@/lib/types";

type FileListProps = {
  currentPath: string;
  entries: SftpEntry[];
  error: string | null;
  isLoading: boolean;
  onDelete: (entry: SftpEntry) => void | Promise<void>;
  onDownload: (entry: SftpEntry) => void;
  onOpenDirectory: (entry: SftpEntry) => void | Promise<void>;
  onRename: (entry: SftpEntry) => void | Promise<void>;
  onSelectFile: (entry: SftpEntry) => void;
  selectedPath: string | null;
};

function buildPath(currentPath: string, name: string): string {
  return `${currentPath.replace(/\/$/, "")}/${name}`.replace(/\/+/g, "/");
}

export default function FileList({
  currentPath,
  entries,
  error,
  isLoading,
  onDelete,
  onDownload,
  onOpenDirectory,
  onRename,
  onSelectFile,
  selectedPath,
}: FileListProps) {
  return (
    <section className="panel-surface rounded-[2rem] p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm uppercase tracking-[0.22em] text-slate-400">Current Directory</div>
          <h2 className="mt-1 text-2xl font-semibold text-slate-950">{currentPath}</h2>
        </div>
        <div className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
          {entries.length} item{entries.length === 1 ? "" : "s"}
        </div>
      </div>

      {error ? (
        <div className="rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      {isLoading ? <div className="mb-4 text-sm text-slate-500">Refreshing directory contents...</div> : null}

      <div className="space-y-3" data-test-id="file-list-view">
        {entries.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/60 px-5 py-8 text-center text-sm text-slate-500">
            This directory is empty.
          </div>
        ) : (
          entries.map((entry) => (
            <FileItem
              currentPath={currentPath}
              entry={entry}
              isSelected={buildPath(currentPath, entry.name) === selectedPath}
              key={`${entry.type}:${entry.name}`}
              onDelete={onDelete}
              onDownload={onDownload}
              onOpenDirectory={onOpenDirectory}
              onRename={onRename}
              onSelectFile={onSelectFile}
            />
          ))
        )}
      </div>
    </section>
  );
}
