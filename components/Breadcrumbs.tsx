"use client";

type BreadcrumbsProps = {
  currentPath: string;
  onNavigate: (path: string) => void | Promise<void>;
};

type Crumb = {
  label: string;
  path: string;
};

function buildCrumbs(currentPath: string): Crumb[] {
  const segments = currentPath.split("/").filter(Boolean);
  let runningPath = "";

  return segments.map((segment, index) => {
    runningPath += `/${segment}`;

    return {
      label: index === 0 ? "/upload" : segment,
      path: runningPath,
    };
  });
}

export default function Breadcrumbs({ currentPath, onNavigate }: BreadcrumbsProps) {
  const crumbs = buildCrumbs(currentPath);

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center gap-2 text-sm text-slate-600"
      data-test-id="breadcrumbs"
    >
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1;

        return (
          <div className="flex items-center gap-2" key={crumb.path}>
            <button
              className={`rounded-full px-3 py-1 transition ${
                isLast
                  ? "bg-teal-900 text-white shadow-sm"
                  : "bg-white/70 text-slate-700 hover:bg-white hover:text-slate-900"
              }`}
              onClick={() => void onNavigate(crumb.path)}
              type="button"
            >
              {crumb.label}
            </button>
            {!isLast ? <span className="text-slate-400">/</span> : null}
          </div>
        );
      })}
    </nav>
  );
}
