import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, ChevronRight, Sparkles } from 'lucide-react';
import { getSemester } from '../../data/dsuHubData';
import { useAuth } from '../../context/AuthContext';
import { buildAuthLink } from '../../utils/authRedirect';

const SemesterPage = () => {
  const { user } = useAuth();
  const { branchSlug, semesterNum } = useParams();
  const semester = getSemester(branchSlug, semesterNum);

  if (!semester) {
    return <Navigate to="/dsu-hub" replace />;
  }

  const { branch } = semester;
  const uploadTarget = user
    ? '/upload'
    : buildAuthLink('/register', { redirect: '/upload' });

  return (
    <div className="min-h-screen bg-[var(--bg-base)] pb-20 text-[var(--text-primary)]">
      {/* Header */}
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
            <Link
              to={`/dsu-hub/${branch.slug}`}
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              {branch.shortName}
            </Link>
            <ChevronRight size={12} />
            <span className="font-semibold text-[var(--text-primary)]">
              Semester {semester.number}
            </span>
          </nav>

          <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-[var(--accent)]">
            <span>{branch.name}</span>
            <span>·</span>
            <span>Sem {semester.number}</span>
          </div>

          <h1 className="font-heading text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl lg:text-4xl">
            Semester {semester.number} Question Papers &amp; Guidance
          </h1>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            Subjects, passing tips, predicted exam questions, and previous year mid-term and end-sem question papers for {branch.name} (Sem {semester.number}).
          </p>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto max-w-5xl px-4 pt-6 sm:px-10 sm:pt-10">
        <div className="mb-4 flex items-center justify-between sm:mb-6">
          <h2 className="text-base font-bold text-[var(--text-primary)] sm:text-lg">
            Semester {semester.number} Subjects ({semester.subjects.length})
          </h2>
          <span className="text-[11px] text-[var(--text-muted)] sm:text-xs">
            Dayananda Sagar University
          </span>
        </div>

        {/* Subject Grid */}
        <div className="grid gap-5 sm:grid-cols-2">
          {semester.subjects.map((sub) => (
            <Link
              key={sub.code}
              to={`/dsu-hub/${branch.slug}/${semester.number}/${sub.slug}`}
              className="group flex flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 transition-all hover:border-[var(--accent)] hover:shadow-md"
            >
              <div>
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="rounded bg-[var(--accent)]/10 px-2.5 py-1 font-mono font-bold text-[var(--accent)]">
                    {sub.code}
                  </span>
                  <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 font-semibold text-[var(--text-muted)]">
                    {sub.credits} Credits
                  </span>
                </div>

                <h3 className="text-base font-bold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
                  {sub.name}
                </h3>

                {sub.guidance && (
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {sub.guidance.notes}
                  </p>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs font-semibold text-[var(--accent)]">
                <span>{sub.pyqs?.length || 0} Question Papers</span>
                <ArrowRight
                  size={14}
                  className="transition-transform group-hover:translate-x-1"
                />
              </div>
            </Link>
          ))}
        </div>

        {/* Bottom Banner */}
        <div className="mt-14 flex flex-col justify-between gap-4 rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Studying for Semester {semester.number} exams?
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Upload your lecture slides or pick a subject above to turn exam guidance into flashcards.
            </p>
          </div>
          <Link
            to={uploadTarget}
            className="inline-flex min-h-[44px] flex-shrink-0 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--text-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-elevated)] transition-opacity hover:opacity-90"
          >
            <Sparkles size={13} />
            <span>{user ? 'Open Upload Workspace' : 'Create Study Deck'}</span>
          </Link>
        </div>
      </main>
    </div>
  );
};

export default SemesterPage;
