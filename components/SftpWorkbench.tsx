"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";

import Breadcrumbs from "@/components/Breadcrumbs";
import DirectoryTree from "@/components/DirectoryTree";
import FileList from "@/components/FileList";
import PreviewPanel from "@/components/PreviewPanel";
import UploadProgress from "@/components/UploadProgress";
import { useDirectory } from "@/hooks/useDirectory";
import type { SftpEntry } from "@/lib/types";

type SftpWorkbenchProps = {
  initialEntries: SftpEntry[];
  initialError: string | null;
  initialPath: string;
};

type Notice = {
  tone: "error" | "info" | "success";
  text: string;
};

type UploadState = {
  fileName: string;
  progress: number;
};

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

function buildApiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

function joinRemotePath(basePath: string, childName: string): string {
  return `${basePath.replace(/\/$/, "")}/${childName}`.replace(/\/+/g, "/");
}

function getParentPath(remotePath: string): string {
  const parts = remotePath.split("/").filter(Boolean);

  if (parts.length <= 1) {
    return "/upload";
  }

  return `/${parts.slice(0, -1).join("/")}`;
}

function normaliseRenameTarget(currentPath: string, input: string): string {
  const trimmed = input.trim().replace(/\\/g, "/");

  if (trimmed.startsWith("/upload")) {
    return trimmed.replace(/\/+/g, "/");
  }

  return joinRemotePath(currentPath, trimmed);
}

async function readJsonMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { message?: string };
    return payload.message ?? "The request failed.";
  } catch {
    return "The request failed.";
  }
}

function getNoticeClasses(tone: Notice["tone"]): string {
  if (tone === "success") {
    return "border-teal-200 bg-teal-50 text-teal-900";
  }

  if (tone === "error") {
    return "border-red-200 bg-red-50 text-red-700";
  }

  return "border-slate-200 bg-white/80 text-slate-700";
}

export default function SftpWorkbench({ initialEntries, initialError, initialPath }: SftpWorkbenchProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(
    initialError
      ? {
          tone: "error",
          text: initialError,
        }
      : null,
  );
  const [uploadState, setUploadState] = useState<UploadState | null>(null);
  const { cache, currentEntries, currentError, currentLoading, currentPath, loadDirectory, navigateTo, refreshDirectory } =
    useDirectory({
      initialEntries,
      initialError,
      initialPath,
    });

  const selectedEntry = useMemo(() => {
    if (!selectedPath) {
      return null;
    }

    for (const [directoryPath, directoryState] of Object.entries(cache)) {
      const match = directoryState.entries.find((entry) => joinRemotePath(directoryPath, entry.name) === selectedPath);

      if (match) {
        return match;
      }
    }

    return null;
  }, [cache, selectedPath]);

  const refreshRelatedDirectories = async (paths: string[]) => {
    await Promise.all(
      Array.from(new Set(paths)).map(async (path) => {
        try {
          await refreshDirectory(path);
        } catch {
          // The hook retains the latest visible error for the active directory.
        }
      }),
    );
  };

  const handleRefresh = async (path: string) => {
    setNotice(null);

    try {
      await refreshDirectory(path);
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Unable to refresh the current directory.",
      });
    }
  };

  const handleNavigate = async (path: string) => {
    setNotice(null);
    setSelectedPath(null);

    try {
      await navigateTo(path);
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Unable to open the requested directory.",
      });
    }
  };

  const handleDownload = (entry: SftpEntry) => {
    const link = document.createElement("a");
    link.href = buildApiUrl(`/api/sftp/download?path=${encodeURIComponent(joinRemotePath(currentPath, entry.name))}`);
    link.rel = "noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleDelete = async (entry: SftpEntry) => {
    const remotePath = joinRemotePath(currentPath, entry.name);
    const confirmed = window.confirm(`Delete ${remotePath}? This action cannot be undone.`);

    if (!confirmed) {
      return;
    }

    const response = await fetch(`/api/sftp/delete?path=${encodeURIComponent(remotePath)}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      setNotice({
        tone: "error",
        text: await readJsonMessage(response),
      });
      return;
    }

    if (selectedPath === remotePath) {
      setSelectedPath(null);
    }

    setNotice({
      tone: "success",
      text: "Resource deleted successfully.",
    });
    await refreshRelatedDirectories([currentPath, getParentPath(remotePath)]);
  };

  const handleRename = async (entry: SftpEntry) => {
    const fromPath = joinRemotePath(currentPath, entry.name);
    const nextValue = window.prompt(
      "Enter a new name, or provide an absolute /upload path to move the resource.",
      entry.name,
    );

    if (!nextValue || !nextValue.trim()) {
      return;
    }

    const toPath = normaliseRenameTarget(currentPath, nextValue);
    const response = await fetch("/api/sftp/rename", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fromPath,
        toPath,
      }),
    });

    if (!response.ok) {
      setNotice({
        tone: "error",
        text: await readJsonMessage(response),
      });
      return;
    }

    if (selectedPath === fromPath) {
      setSelectedPath(toPath);
    }

    setNotice({
      tone: "success",
      text: "Resource renamed successfully.",
    });
    await refreshRelatedDirectories([currentPath, getParentPath(fromPath), getParentPath(toPath)]);
  };

  const handleUploadSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    event.target.value = "";

    if (!selectedFile) {
      return;
    }

    const formData = new FormData();
    formData.append("path", currentPath);
    formData.append("file", selectedFile, selectedFile.name);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", buildApiUrl("/api/sftp/upload"));

    xhr.upload.onprogress = (progressEvent) => {
      if (!progressEvent.lengthComputable) {
        return;
      }

      setUploadState({
        fileName: selectedFile.name,
        progress: Math.round((progressEvent.loaded / progressEvent.total) * 100),
      });
    };

    xhr.onerror = () => {
      setUploadState(null);
      setNotice({
        tone: "error",
        text: "The upload failed before the server returned a response.",
      });
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        setUploadState({
          fileName: selectedFile.name,
          progress: 100,
        });
        setNotice({
          tone: "success",
          text: "File uploaded successfully.",
        });
        void refreshRelatedDirectories([currentPath]).finally(() => {
          window.setTimeout(() => {
            setUploadState(null);
          }, 350);
        });
        return;
      }

      try {
        const payload = JSON.parse(xhr.responseText) as { message?: string };
        setNotice({
          tone: "error",
          text: payload.message ?? "The upload failed.",
        });
      } catch {
        setNotice({
          tone: "error",
          text: "The upload failed.",
        });
      }

      setUploadState(null);
    };

    setNotice({
      tone: "info",
      text: `Uploading ${selectedFile.name} to ${currentPath}.`,
    });
    setUploadState({
      fileName: selectedFile.name,
      progress: 0,
    });
    xhr.send(formData);
  };

  return (
    <section className="grid gap-6 xl:grid-cols-[18rem,minmax(0,1fr),22rem]">
      <div className="space-y-6">
        <DirectoryTree cache={cache} currentPath={currentPath} loadDirectory={loadDirectory} onNavigate={handleNavigate} rootPath="/upload" />
      </div>

      <div className="space-y-6">
        <section className="panel-surface rounded-[2rem] p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <div className="text-sm uppercase tracking-[0.22em] text-slate-400">Secure SFTP Bridge</div>
              <h1 className="text-3xl font-semibold text-slate-950">Manage files inside /upload</h1>
              <p className="max-w-2xl text-sm leading-6 text-slate-600">
                The browser talks only to Next.js route handlers. All SFTP operations are validated server-side and
                streamed over Node.js without loading whole files into memory.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <input className="hidden" onChange={handleUploadSelection} ref={fileInputRef} type="file" />
              <button
                className="rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
                onClick={() => fileInputRef.current?.click()}
                type="button"
              >
                Upload File
              </button>
              <button
                className="rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                onClick={() => void handleRefresh(currentPath)}
                type="button"
              >
                Refresh
              </button>
            </div>
          </div>

          <div className="mt-5">
            <Breadcrumbs currentPath={currentPath} onNavigate={handleNavigate} />
          </div>

          <div className="mt-5 flex flex-wrap gap-3 text-sm">
            <div className="rounded-full bg-slate-950 px-4 py-2 font-semibold text-white">Server-side SFTP only</div>
            <div className="rounded-full border border-teal-200 bg-teal-50 px-4 py-2 font-semibold text-teal-900">
              Streaming upload and download
            </div>
            <div className="rounded-full border border-orange-200 bg-orange-50 px-4 py-2 font-semibold text-orange-900">
              Path traversal blocked
            </div>
          </div>

          {notice ? (
            <div className={`mt-5 rounded-3xl border px-4 py-3 text-sm ${getNoticeClasses(notice.tone)}`}>{notice.text}</div>
          ) : null}

          {uploadState ? (
            <div className="mt-5">
              <UploadProgress fileName={uploadState.fileName} progress={uploadState.progress} />
            </div>
          ) : null}
        </section>

        <FileList
          currentPath={currentPath}
          entries={currentEntries}
          error={currentError}
          isLoading={currentLoading}
          onDelete={handleDelete}
          onDownload={handleDownload}
          onOpenDirectory={(entry) => handleNavigate(joinRemotePath(currentPath, entry.name))}
          onRename={handleRename}
          onSelectFile={(entry) => setSelectedPath(joinRemotePath(currentPath, entry.name))}
          selectedPath={selectedPath}
        />
      </div>

      <PreviewPanel entry={selectedEntry} path={selectedPath} />
    </section>
  );
}
