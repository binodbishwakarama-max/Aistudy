import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, ChevronRight, Layers } from 'lucide-react';
import { getBranchBySlug } from '../../data/dsuHubData';

const BranchPage = () => {
  const { branchSlug } = useParams();
  const branch = getBranchBySlug(branchSlug);

  if (!branch) {
    return <Navigate to="/dsu-hub" replace />;
  }

  return (
    <div className="min-h-screen bg-[var(--bg-base)] pb-20 text-[var(--text-primary)]">
      {/* Breadcrumb & Header */}
      <header className="border-b border-[var(--border)] bg-[var(--bg-surface)] px-4 py-6 sm:px-10 sm:py-10">
        <div className="mx-auto max-w-5xl">
          <nav
            className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)] sm:mb-4"
            aria-label="Breadcrumb"
          >
            <Link to="/dsu-hub" className="transition-colors hover:text-[var(--text-primary)]">
              DSU Hub
            </Link>
            <ChevronRight size={12} />
            <span className="font-semibold text-[var(--text-primary)]">{branch.shortName}</span>
          </nav>

          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="rounded bg-[var(--accent)]/10 px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--accent)]">
              {branch.shortName} Department
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              Dayananda Sagar University
            </span>
          </div>

          <h1 className="font-heading text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl lg:text-4xl">
            {branch.name}
          </h1>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            {branch.description} Select your semester to view previous exam question papers, passing strategies, and subject study guides.
          </p>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto max-w-5xl px-4 pt-6 sm:px-10 sm:pt-10">
        <div>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
            <Layers size={18} className="text-[var(--accent)]" />
            <span>Select Semester</span>
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {branch.semesters.map((sem) => (
              <Link
                key={sem.number}
                to={`/dsu-hub/${branch.slug}/${sem.number}`}
                className="group rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 transition-all hover:border-[var(--accent)] hover:shadow-md"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="rounded bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--text-primary)]">
                    Semester {sem.number}
                  </span>
                  <span className="text-xs font-semibold text-[var(--accent)]">
                    {sem.subjects.length} Subjects
                  </span>
                </div>

                <h3 className="text-base font-bold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
                  Semester {sem.number} Archive
                </h3>

                <ul className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]">
                  {sem.subjects.slice(0, 3).map((sub) => (
                    <li key={sub.code} className="truncate">
                      · {sub.code}: {sub.name}
                    </li>
                  ))}
                  {sem.subjects.length > 3 && (
                    <li className="text-[11px] text-[var(--text-muted)]">
                      + {sem.subjects.length - 3} more subjects
                    </li>
                  )}
                </ul>

                <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs font-semibold text-[var(--accent)]">
                  <span>View Semester {sem.number} Subjects</span>
                  <ArrowRight
                    size={14}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default BranchPage;
