import { Suspense } from "react";

import SftpWorkbench from "@/components/SftpWorkbench";
import { listDirectory } from "@/lib/sftp";
import { SFTP_BASE_PATH, toErrorResponseBody } from "@/lib/security";
import type { SftpEntry } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function ExplorerContent() {
  let initialEntries: SftpEntry[] = [];
  let initialError: string | null = null;

  try {
    initialEntries = await listDirectory(SFTP_BASE_PATH);
  } catch (error) {
    initialError = toErrorResponseBody(error, "Unable to connect to the SFTP server right now.").message;
  }

  return <SftpWorkbench initialEntries={initialEntries} initialError={initialError} initialPath={SFTP_BASE_PATH} />;
}

function PageFallback() {
  return (
    <div className="grid gap-6 xl:grid-cols-[18rem,minmax(0,1fr),22rem]">
      <div className="panel-surface h-[32rem] animate-pulse rounded-[2rem] bg-white/60" />
      <div className="space-y-6">
        <div className="panel-surface h-60 animate-pulse rounded-[2rem] bg-white/60" />
        <div className="panel-surface h-[28rem] animate-pulse rounded-[2rem] bg-white/60" />
      </div>
      <div className="panel-surface h-[32rem] animate-pulse rounded-[2rem] bg-white/60" />
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="min-h-screen bg-app-glow px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[96rem] space-y-6">
        <header className="panel-surface rounded-[2rem] border border-white/60 px-6 py-8 sm:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="text-sm uppercase tracking-[0.28em] text-slate-500">Production-Ready Submission</div>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
                Secure web interface for an SFTP server
              </h1>
              <p className="mt-4 text-base leading-7 text-slate-600">
                Browse, preview, upload, rename, delete, and download files through a hardened Next.js bridge that
                keeps SFTP traffic on the server and streams data efficiently.
              </p>
            </div>
            <div className="grid gap-3 rounded-[1.5rem] border border-slate-200 bg-white/70 px-5 py-4 text-sm text-slate-700">
              <div className="font-semibold text-slate-900">Runtime highlights</div>
              <div>Next.js App Router + TypeScript</div>
              <div>Route handlers with stream piping</div>
              <div>Docker Compose with atmoz/sftp</div>
            </div>
          </div>
        </header>

        <Suspense fallback={<PageFallback />}>
          <ExplorerContent />
        </Suspense>
      </div>
    </main>
  );
}
