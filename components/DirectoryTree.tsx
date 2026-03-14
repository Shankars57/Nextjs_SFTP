"use client";

import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";

import type { DirectoryCache } from "@/hooks/useDirectory";

type DirectoryTreeProps = {
  cache: DirectoryCache;
  currentPath: string;
  loadDirectory: (path: string, options?: { force?: boolean }) => Promise<unknown>;
  onNavigate: (path: string) => void | Promise<void>;
  rootPath: string;
};

type TreeNodeProps = DirectoryTreeProps & {
  expandedPaths: Set<string>;
  level: number;
  nodePath: string;
  setExpandedPaths: Dispatch<SetStateAction<Set<string>>>;
};

function getAncestorPaths(path: string): string[] {
  const segments = path.split("/").filter(Boolean);
  const ancestors: string[] = [];

  segments.forEach((_, index) => {
    ancestors.push(`/${segments.slice(0, index + 1).join("/")}`);
  });

  return ancestors;
}

function getPathLabel(path: string): string {
  const parts = path.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? "/";
}

function TreeNode({
  cache,
  currentPath,
  expandedPaths,
  level,
  loadDirectory,
  nodePath,
  onNavigate,
  rootPath,
  setExpandedPaths,
}: TreeNodeProps) {
  const directories = useMemo(
    () => (cache[nodePath]?.entries ?? []).filter((entry) => entry.type === "d"),
    [cache, nodePath],
  );
  const isExpanded = expandedPaths.has(nodePath);
  const isActive = currentPath === nodePath;
  const hasChildren = directories.length > 0;
  const isLoading = cache[nodePath]?.loading ?? false;
  const error = cache[nodePath]?.error;

  const handleToggle = async () => {
    if (!isExpanded) {
      try {
        await loadDirectory(nodePath);
      } catch {
        // Inline directory errors are rendered directly in the tree.
      }
    }

    setExpandedPaths((previous) => {
      const next = new Set(previous);

      if (next.has(nodePath)) {
        next.delete(nodePath);
      } else {
        next.add(nodePath);
      }

      return next;
    });
  };

  return (
    <div className="space-y-2">
      <div
        className="flex items-center gap-2"
        style={{
          paddingLeft: `${level * 12}px`,
        }}
      >
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/80 text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
          onClick={() => void handleToggle()}
          type="button"
        >
          {isExpanded ? "-" : "+"}
        </button>
        <button
          className={`min-w-0 flex-1 rounded-2xl px-3 py-2 text-left text-sm font-semibold transition ${
            isActive
              ? "bg-teal-800 text-white shadow"
              : "bg-white/60 text-slate-700 hover:bg-white hover:text-slate-950"
          }`}
          onClick={() => void onNavigate(nodePath)}
          type="button"
        >
          <span className="truncate">{nodePath === rootPath ? "/upload" : getPathLabel(nodePath)}</span>
        </button>
      </div>

      {error ? (
        <div
          className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          style={{ marginLeft: `${level * 12 + 40}px` }}
        >
          {error}
        </div>
      ) : null}

      {isExpanded ? (
        <div className="space-y-2">
          {isLoading ? (
            <div className="pl-12 text-xs uppercase tracking-[0.18em] text-slate-400">Loading...</div>
          ) : null}
          {!isLoading && !hasChildren ? (
            <div className="pl-12 text-xs uppercase tracking-[0.18em] text-slate-400">No subdirectories</div>
          ) : null}
          {directories.map((entry) => (
            <TreeNode
              cache={cache}
              currentPath={currentPath}
              expandedPaths={expandedPaths}
              key={`${nodePath}/${entry.name}`}
              level={level + 1}
              loadDirectory={loadDirectory}
              nodePath={`${nodePath.replace(/\/$/, "")}/${entry.name}`.replace(/\/+/g, "/")}
              onNavigate={onNavigate}
              rootPath={rootPath}
              setExpandedPaths={setExpandedPaths}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function DirectoryTree(props: DirectoryTreeProps) {
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(
    () => new Set(getAncestorPaths(props.currentPath)),
  );

  useEffect(() => {
    setExpandedPaths((previous) => {
      const next = new Set(previous);

      getAncestorPaths(props.currentPath).forEach((path) => {
        next.add(path);
      });

      return next;
    });
  }, [props.currentPath]);

  return (
    <section className="panel-surface rounded-[2rem] p-5 sm:p-6" data-test-id="directory-tree">
      <div className="mb-4">
        <div className="text-sm uppercase tracking-[0.22em] text-slate-400">Directory Tree</div>
        <h2 className="mt-1 text-2xl font-semibold text-slate-950">Remote Folders</h2>
      </div>
      <div className="thin-scrollbar max-h-[60vh] space-y-2 overflow-auto pr-1">
        <TreeNode
          {...props}
          expandedPaths={expandedPaths}
          level={0}
          nodePath={props.rootPath}
          setExpandedPaths={setExpandedPaths}
        />
      </div>
    </section>
  );
}
