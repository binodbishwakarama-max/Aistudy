import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  FileText,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { DSU_BRANCHES, searchDsuSubjects } from '../../data/dsuHubData';
import { useAuth } from '../../context/AuthContext';
import { buildAuthLink } from '../../utils/authRedirect';
import EmptyState from '../../components/ui/EmptyState';
import Button from '../../components/ui/Button';

const DsuHubLanding = () => {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');

  const searchResults = useMemo(() => searchDsuSubjects(searchQuery), [searchQuery]);

  const studyWorkspacePath = user
    ? '/upload'
    : buildAuthLink('/register', { redirect: '/upload' });

  return (
    <div className="min-h-screen bg-[var(--bg-base)] pb-20 text-[var(--text-primary)]">
      {/* Hero Header */}
      <section className="border-b border-[var(--border)] bg-[var(--bg-surface)] px-4 py-8 sm:px-10 sm:py-14">
        <div className="mx-auto max-w-5xl">
          <div className="mb-3 sm:mb-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
              Dayananda Sagar University
            </span>
          </div>

          <h1 className="font-heading text-2xl font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-5xl">
            DSU Question Papers &amp; Exam Notes
          </h1>
          <p className="mt-2.5 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Browse branch-wise previous year question papers (PYQs), high-yield topics, predicted questions, and turn any subject guide into flashcards.
          </p>

          {/* Search Bar */}
          <div className="relative mt-6 max-w-xl sm:mt-8">
            <label htmlFor="dsu-hub-search" className="sr-only">
              Search DSU subjects by code or name
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              size={16}
            />
            <input
              id="dsu-hub-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && searchQuery) {
                  setSearchQuery('');
                }
              }}
              placeholder="Search subject (e.g. 21CS32, DBMS, Operating Systems)..."
              className="min-h-[46px] w-full rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] py-2.5 pl-10 pr-11 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] shadow-sm outline-none transition-all focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear subject search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="mx-auto max-w-5xl px-4 pt-6 sm:px-10 sm:pt-10">
        {searchQuery.trim().length > 0 ? (
          <div>
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Search Results ({searchResults.length})
              </h2>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[36px] text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                Clear search
              </button>
            </div>

            {searchResults.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={`No subjects matched "${searchQuery}"`}
                description="Try searching by DSU subject code (such as 21CS42) or clear your search to browse branches."
                action={
                  <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                    Clear search
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {searchResults.map((sub) => (
                  <Link
                    key={`${sub.branch.slug}-${sub.semesterNumber}-${sub.code}`}
                    to={`/dsu-hub/${sub.branch.slug}/${sub.semesterNumber}/${sub.slug}`}
                    className="group rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 transition-all hover:border-[var(--accent)] hover:shadow-md"
                  >
                    <div className="mb-2 flex items-center justify-between font-mono text-xs text-[var(--text-muted)]">
                      <span>
                        {sub.branch.shortName} · Sem {sub.semesterNumber}
                      </span>
                      <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 font-bold text-[var(--text-primary)]">
                        {sub.code}
                      </span>
                    </div>
                    <h3 className="font-bold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
                      {sub.name}
                    </h3>
                    <div className="mt-4 flex items-center justify-between text-xs font-semibold text-[var(--accent)]">
                      <span>{sub.pyqs?.length || 0} Question Papers</span>
                      <ArrowRight
                        size={14}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="mb-6">
              <h2 className="text-xl font-bold text-[var(--text-primary)]">
                Select Your Engineering Branch
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Choose a department to browse semester question papers and exam guidance.
              </p>
            </div>

            {/* Branch Cards Grid */}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {DSU_BRANCHES.map((branch) => (
                <Link
                  key={branch.slug}
                  to={`/dsu-hub/${branch.slug}`}
                  className="group relative flex flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 transition-all hover:border-[var(--accent)] hover:shadow-md"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <span className="rounded-md bg-[var(--accent)]/10 px-2.5 py-1 font-mono text-xs font-bold text-[var(--accent)]">
                        {branch.shortName}
                      </span>
                      {branch.badge && (
                        <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                          {branch.badge}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
                      {branch.name}
                    </h3>

                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {branch.description}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs font-semibold text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent)]">
                    <span>{branch.semesters.length} Semesters</span>
                    <ChevronRight
                      size={16}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </div>
                </Link>
              ))}
            </div>

            {/* Study Conversion Banner */}
            <div className="mt-14 rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-sm sm:flex sm:items-center sm:justify-between sm:p-8">
              <div className="max-w-xl">
                <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  <Sparkles size={14} />
                  <span>Turn Notes into Recall Practice</span>
                </div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  Have DSU lecture slides or exam notes?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Upload a text-based PDF or open any DSU subject page to send its exam guide straight into a MindFlow flashcard and quiz deck.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-0 sm:flex-shrink-0">
                <Link
                  to={studyWorkspacePath}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] bg-[var(--text-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-elevated)] transition-opacity hover:opacity-90"
                >
                  <Layers size={14} />
                  <span>{user ? 'Open Upload Workspace' : 'Create Study Deck Free'}</span>
                </Link>
                {!user && (
                  <Link
                    to="/demo/flashcards"
                    className="inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-base)]"
                  >
                    Try Demo Deck
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default DsuHubLanding;
