"use client";

type UploadProgressProps = {
  fileName: string;
  progress: number;
};

export default function UploadProgress({ fileName, progress }: UploadProgressProps) {
  return (
    <div className="rounded-3xl border border-teal-100 bg-teal-50/80 px-4 py-3">
      <div className="flex items-center justify-between gap-4 text-sm text-slate-700">
        <span className="font-semibold text-slate-900">Uploading {fileName}</span>
        <span>{progress}%</span>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/80">
        <div
          className="h-full rounded-full bg-gradient-to-r from-teal-600 to-orange-500 transition-[width] duration-200"
          data-test-id="upload-progress-bar"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
