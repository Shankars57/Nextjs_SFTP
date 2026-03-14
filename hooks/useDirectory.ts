"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import type { SftpEntry } from "@/lib/types";

export type DirectoryCacheEntry = {
  entries: SftpEntry[];
  loading: boolean;
  error: string | null;
};

export type DirectoryCache = Record<string, DirectoryCacheEntry>;

type UseDirectoryOptions = {
  initialPath: string;
  initialEntries: SftpEntry[];
  initialError?: string | null;
};

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { message?: string };
    return payload.message ?? "The request failed.";
  } catch {
    return "The request failed.";
  }
}

async function fetchDirectory(path: string): Promise<SftpEntry[]> {
  const response = await fetch(`/api/sftp/list?path=${encodeURIComponent(path)}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  return (await response.json()) as SftpEntry[];
}

export function useDirectory({ initialPath, initialEntries, initialError }: UseDirectoryOptions) {
  const initialCache = useMemo<DirectoryCache>(
    () => ({
      [initialPath]: {
        entries: initialEntries,
        loading: false,
        error: initialError ?? null,
      },
    }),
    [initialEntries, initialError, initialPath],
  );

  const cacheRef = useRef<DirectoryCache>(initialCache);
  const [cache, setCache] = useState<DirectoryCache>(initialCache);
  const [currentPath, setCurrentPath] = useState(initialPath);

  const updateCache = useCallback((updater: (previous: DirectoryCache) => DirectoryCache) => {
    setCache((previous) => {
      const next = updater(previous);
      cacheRef.current = next;
      return next;
    });
  }, []);

  const loadDirectory = useCallback(
    async (path: string, options?: { force?: boolean }) => {
      const cachedDirectory = cacheRef.current[path];

      if (!options?.force && cachedDirectory && !cachedDirectory.error) {
        return cachedDirectory.entries;
      }

      updateCache((previous) => ({
        ...previous,
        [path]: {
          entries: previous[path]?.entries ?? [],
          loading: true,
          error: null,
        },
      }));

      try {
        const entries = await fetchDirectory(path);

        updateCache((previous) => ({
          ...previous,
          [path]: {
            entries,
            loading: false,
            error: null,
          },
        }));

        return entries;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to load the directory.";

        updateCache((previous) => ({
          ...previous,
          [path]: {
            entries: previous[path]?.entries ?? [],
            loading: false,
            error: message,
          },
        }));

        throw error;
      }
    },
    [updateCache],
  );

  const navigateTo = useCallback(
    async (path: string) => {
      setCurrentPath(path);
      return loadDirectory(path);
    },
    [loadDirectory],
  );

  const refreshDirectory = useCallback(
    async (path = currentPath) => {
      return loadDirectory(path, { force: true });
    },
    [currentPath, loadDirectory],
  );

  return {
    cache,
    currentEntries: cache[currentPath]?.entries ?? [],
    currentError: cache[currentPath]?.error ?? null,
    currentLoading: cache[currentPath]?.loading ?? false,
    currentPath,
    loadDirectory,
    navigateTo,
    refreshDirectory,
    setCurrentPath,
  };
}
