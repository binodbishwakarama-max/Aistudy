import React, { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  FileText,
  Flame,
  GraduationCap,
  KeyRound,
  Layers,
  Lightbulb,
  Share2,
  Sparkles,
  Tag,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { getSubject } from '../../data/dsuHubData';
import { useAuth } from '../../context/AuthContext';
import { buildAuthLink, savePendingStudyDraft } from '../../utils/authRedirect';
import { isNativePlatform, openPdfAsset } from '../../utils/capacitorBridge';
import StudyTabs from '../../components/ui/StudyTabs';
import EmptyState from '../../components/ui/EmptyState';
import Button from '../../components/ui/Button';

const EXAM_TYPE_LABELS = {
  end_sem: { label: 'End Semester', bg: 'bg-[var(--success-soft)]', text: 'text-[var(--success)]' },
  mid1: { label: 'Mid-Term 1 (CIA-1)', bg: 'bg-[var(--accent)]/10', text: 'text-[var(--accent)]' },
  mid2: { label: 'Mid-Term 2 (CIA-2)', bg: 'bg-[var(--accent)]/10', text: 'text-[var(--accent)]' },
  other: { label: 'Supplementary / Model', bg: 'bg-[var(--bg-surface)]', text: 'text-[var(--text-secondary)]' },
};

const resolveFileUrl = (url) => {
  if (!url) return '#';
  try {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const parsed = new URL(url);
      if (parsed.pathname.startsWith('/sample-pyqs/')) {
        return parsed.pathname;
      }
    }
  } catch {
    // Fallback to raw URL
  }
  return url;
};

const buildSubjectStudyDraft = (subject) => {
  const { branch, semester, guidance, predictedQuestions = [] } = subject;
  const sections = [
    `Subject: ${subject.code} - ${subject.name} (Dayananda Sagar University, ${branch.name}, Semester ${semester.number})`,
  ];

  if (guidance?.notes) {
    sections.push(`Overview & Syllabus Focus:\n${guidance.notes}`);
  }
  if (guidance?.passingTips) {
    sections.push(`Exam Strategy:\n${guidance.passingTips}`);
  }
  if (guidance?.highYieldTopics?.length) {
    sections.push(`High-Yield Exam Topics:\n- ${guidance.highYieldTopics.join('\n- ')}`);
  }
  if (predictedQuestions.length > 0) {
    const formattedQuestions = predictedQuestions
      .map((item, idx) => {
        const meta = [item.module, item.marks ? `${item.marks} marks` : '']
          .filter(Boolean)
          .join(', ');
        const lines = [`Q${idx + 1}${meta ? ` (${meta})` : ''}: ${item.question}`];
        if (item.answerKey) {
          lines.push(`Key points: ${item.answerKey}`);
        }
        return lines.join('\n');
      })
      .join('\n\n');
    sections.push(`Important Exam Questions & Solution Points:\n${formattedQuestions}`);
  }

  return {
    title: `${subject.code} — ${subject.name}`,
    text: sections.join('\n\n').slice(0, 24000),
    sourceLabel: `DSU Hub · ${subject.code}`,
  };
};

const SubjectPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { branchSlug, semesterNum, subjectCode } = useParams();
  const subject = getSubject(branchSlug, semesterNum, subjectCode);

  const [activeTab, setActiveTab] = useState('all');
  const [expandedQuestions, setExpandedQuestions] = useState({});

  const studyDraft = useMemo(() => (subject ? buildSubjectStudyDraft(subject) : null), [subject]);

  if (!subject) {
    return <Navigate to="/dsu-hub" replace />;
  }

  const { branch, semester, guidance, pyqs = [], resources = [], predictedQuestions = [] } = subject;
  const hasStudyMaterial = Boolean(guidance?.notes || guidance?.highYieldTopics?.length || predictedQuestions.length);

  const toggleQuestion = (index) => {
    setExpandedQuestions((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${subject.name} (${subject.code}) PYQs & Resources - DSU Hub`,
          text: `Question papers, predicted questions, and study resources for ${subject.name} at Dayananda Sagar University.`,
          url: window.location.href,
        });
        return;
      } catch {
        // Ignore user cancel
      }
    }

    try {
      await navigator.clipboard?.writeText(window.location.href);
      toast.success('Subject link copied.');
    } catch {
      toast.error('Unable to copy link from this browser.');
    }
  };

  const handleStartStudyingSubject = (authBasePath = '/register') => {
    if (hasStudyMaterial && studyDraft?.text?.length >= 20) {
      if (user) {
        navigate('/upload', { state: { studyDraft } });
        return;
      }
      savePendingStudyDraft(studyDraft);
    }

    if (user) {
      navigate('/upload');
      return;
    }

    navigate(
      buildAuthLink(authBasePath, {
        redirect: '/upload',
        subject: subject.code,
      })
    );
  };

  return (
    <div className="min-h-screen bg-[var(--bg-base)] pb-24 text-[var(--text-primary)]">
      {/* Header & Breadcrumb */}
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
            <Link
              to={`/dsu-hub/${branch.slug}/${semester.number}`}
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              Sem {semester.number}
            </Link>
            <ChevronRight size={12} />
            <span className="max-w-[140px] truncate font-semibold text-[var(--text-primary)] sm:max-w-none">
              {subject.code}
            </span>
          </nav>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="rounded bg-[var(--accent)]/10 px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--accent)]">
              {subject.code}
            </span>
            <span className="rounded bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
              {branch.shortName} · Sem {semester.number}
            </span>
            <span className="rounded bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
              {subject.credits} Credits
            </span>
          </div>

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
            <h1 className="font-heading min-w-0 [overflow-wrap:anywhere] text-xl font-extrabold leading-snug tracking-tight text-[var(--text-primary)] sm:text-3xl lg:text-4xl">
              {subject.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleStartStudyingSubject('/register')}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--text-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-elevated)] transition-opacity hover:opacity-90 sm:flex-initial"
              >
                <Layers size={14} />
                <span>Practice Flashcards</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share subject page link"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <Share2 size={14} />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Quick Tab Navigator (roving focus + Arrow keys) */}
          <div className="mt-6 border-t border-[var(--border)] pt-4">
            <StudyTabs
              variant="pill"
              ariaLabel="Subject material filter"
              value={activeTab}
              onChange={setActiveTab}
              tabs={[
                { id: 'all', label: 'All Materials' },
                { id: 'pyqs', label: 'Papers', icon: FileText, badge: pyqs.length },
                ...(predictedQuestions.length > 0
                  ? [
                      {
                        id: 'predicted',
                        label: 'Predicted Questions',
                        icon: Flame,
                        badge: predictedQuestions.length,
                      },
                    ]
                  : []),
                ...(resources.length > 0
                  ? [
                      {
                        id: 'resources',
                        label: 'Open Source Courses',
                        icon: GraduationCap,
                        badge: resources.length,
                      },
                    ]
                  : []),
              ]}
            />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto grid max-w-5xl gap-8 px-4 pt-6 sm:px-10 sm:pt-10 lg:grid-cols-3">
        {/* Left 2 Cols: Main Learning Materials */}
        <div className="space-y-8 sm:space-y-10 lg:col-span-2">
          {/* 1. Exam Guidance Block */}
          {(activeTab === 'all' || activeTab === 'pyqs') && guidance && (
            <section className="rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-sm sm:p-8">
              <div className="mb-3 flex items-center gap-2 text-base font-bold text-[var(--accent)] sm:mb-4">
                <Lightbulb size={18} />
                <h2>DSU Exam Strategy &amp; Guidance</h2>
              </div>

              <div className="space-y-3 text-xs leading-relaxed text-[var(--text-secondary)] sm:space-y-4 sm:text-sm">
                <p>{guidance.notes}</p>

                {guidance.passingTips && (
                  <div className="rounded-xl border border-[rgba(24,128,56,0.2)] bg-[var(--success-soft)] p-3.5 text-xs text-[var(--text-primary)] sm:p-4">
                    <span className="mb-1 flex items-center gap-1.5 font-bold text-[var(--success)]">
                      <CheckCircle2 size={14} />
                      <span>High-Yield Passing Strategy</span>
                    </span>
                    <p>{guidance.passingTips}</p>
                  </div>
                )}

                {guidance.highYieldTopics && guidance.highYieldTopics.length > 0 && (
                  <div className="pt-1 sm:pt-2">
                    <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] sm:text-xs">
                      Most Repeated Question Topics
                    </h3>
                    <div className="flex flex-wrap gap-1.5 sm:gap-2">
                      {guidance.highYieldTopics.map((topic, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] sm:text-xs"
                        >
                          <Tag size={10} className="text-[var(--accent)]" />
                          <span>{topic}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 2. High-Probability Predicted Exam Questions */}
          {(activeTab === 'all' || activeTab === 'predicted') && predictedQuestions.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flame size={18} className="text-[var(--warning)]" />
                  <h2 className="text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                    Most Predictable Exam Questions ({predictedQuestions.length})
                  </h2>
                </div>
                <span className="rounded bg-[var(--warning-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--warning)]">
                  High Probability
                </span>
              </div>

              <div className="space-y-3">
                {predictedQuestions.map((item, idx) => {
                  const isExpanded = Boolean(expandedQuestions[idx]);
                  return (
                    <div
                      key={idx}
                      className="rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition-all hover:border-[var(--border-strong)] sm:p-5"
                    >
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[var(--warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warning)]">
                          {item.probability || 'High Probability'}
                        </span>
                        <span className="rounded bg-[var(--accent)]/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                          {item.marks} Marks
                        </span>
                        {item.module && (
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            {item.module}
                          </span>
                        )}
                      </div>

                      <h3 className="text-xs font-bold leading-snug text-[var(--text-primary)] sm:text-sm">
                        Q{idx + 1}. {item.question}
                      </h3>

                      {item.answerKey && (
                        <div className="mt-3 border-t border-[var(--border)] pt-3">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() => toggleQuestion(idx)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline"
                          >
                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            <span>
                              {isExpanded
                                ? 'Hide solution strategy'
                                : 'View solution strategy & answer breakdown'}
                            </span>
                          </button>

                          {isExpanded && (
                            <div className="mt-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                              <span className="mb-1 flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                                <KeyRound size={12} className="text-[var(--accent)]" />
                                <span>Key Points to Include for Full Marks</span>
                              </span>
                              <p>{item.answerKey}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. Open Source Video Lectures & Playlists */}
          {(activeTab === 'all' || activeTab === 'resources') && resources.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GraduationCap size={19} className="text-[var(--success)]" />
                  <h2 className="text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                    Open Source Courses &amp; Video Playlists ({resources.length})
                  </h2>
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                  MIT · Stanford · Harvard · NPTEL
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {resources.map((res, idx) => (
                  <a
                    key={idx}
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition-all hover:border-[var(--accent)] hover:shadow-sm"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="rounded bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                          {res.provider}
                        </span>
                        <ExternalLink
                          size={12}
                          className="text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent)]"
                        />
                      </div>
                      <h3 className="text-xs font-bold leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)] sm:text-sm">
                        {res.title}
                      </h3>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-2 text-[11px] text-[var(--text-muted)]">
                      <span className="capitalize">{res.type.replace('_', ' ')}</span>
                      <span className="font-semibold text-[var(--accent)] group-hover:underline">
                        Open course
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* 4. Previous Year Questions Section */}
          {(activeTab === 'all' || activeTab === 'pyqs') && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText size={18} className="text-[var(--accent)]" />
                  <h2 className="text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                    Previous Year Question Papers ({pyqs.length})
                  </h2>
                </div>
                <span className="text-xs text-[var(--text-muted)]">DSU Archive</span>
              </div>

              {pyqs.length === 0 ? (
                <EmptyState
                  compact
                  tone="subtle"
                  icon={FileText}
                  title="No question papers archived yet"
                  description="You can still turn this subject's high-yield topics or your own lecture notes into flashcards."
                  action={
                    <Button
                      size="sm"
                      leftIcon={Layers}
                      onClick={() => handleStartStudyingSubject('/register')}
                    >
                      Practice {subject.code} Flashcards
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {pyqs.map((paper, idx) => {
                    const typeInfo = EXAM_TYPE_LABELS[paper.examType] || EXAM_TYPE_LABELS.other;

                    return (
                      <div
                        key={idx}
                        className="group flex flex-col justify-between gap-3 rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-4 transition-all hover:border-[var(--border-strong)] hover:shadow-sm sm:flex-row sm:items-center sm:gap-4 sm:p-5"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-semibold ${typeInfo.bg} ${typeInfo.text}`}
                            >
                              {typeInfo.label}
                            </span>
                            <span className="font-mono text-xs font-bold text-[var(--text-muted)]">
                              Year {paper.year}
                            </span>
                            {paper.duration && (
                              <span className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                                <Clock size={11} />
                                {paper.duration}
                              </span>
                            )}
                            {paper.maxMarks && (
                              <span className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                                <Award size={11} />
                                {paper.maxMarks} Marks
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-bold leading-snug text-[var(--text-primary)]">
                            {paper.title}
                          </h3>
                          <p className="font-mono text-[11px] text-[var(--text-muted)]">
                            Dayananda Sagar University · {subject.code}
                            {paper.date ? ` · Exam Date: ${paper.date}` : ''}
                          </p>
                        </div>

                        <div className="w-full pt-1 sm:w-auto sm:pt-0">
                          {isNativePlatform() ? (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await openPdfAsset(resolveFileUrl(paper.fileUrl), paper.title);
                                } catch (err) {
                                  toast.error(err?.message || 'Unable to open PDF on this device.');
                                }
                              }}
                              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] sm:w-auto"
                            >
                              <ExternalLink size={13} />
                              <span>Open PDF Paper</span>
                            </button>
                          ) : (
                            <a
                              href={resolveFileUrl(paper.fileUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] sm:w-auto"
                            >
                              <ExternalLink size={13} />
                              <span>View PDF Paper</span>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Col: Conversion Card into Study Mode */}
        <aside className="space-y-6">
          <div className="sticky top-24 rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-[var(--shadow-soft)]">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)]/10 text-[var(--accent)]">
              <Sparkles size={20} />
            </div>

            <h3 className="text-base font-bold leading-snug text-[var(--text-primary)]">
              Turn {subject.code} into a study session
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {hasStudyMaterial
                ? `Bring this subject's high-yield topics${predictedQuestions.length ? ` and ${predictedQuestions.length} predicted questions` : ''} straight into MindFlow, or upload your own ${subject.name} PDF notes.`
                : `Upload your ${subject.name} lecture notes or question paper PDF to build flashcards and practice quizzes.`}
            </p>

            <ul className="mt-4 space-y-2 text-xs text-[var(--text-secondary)]">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="flex-shrink-0 text-[var(--success)]" />
                <span>~15 active-recall flashcards with explanations</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="flex-shrink-0 text-[var(--success)]" />
                <span>15-question mock quiz &amp; adaptive weak-topic drill</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={14} className="flex-shrink-0 text-[var(--success)]" />
                <span>Spaced review scheduling before exam week</span>
              </li>
            </ul>

            <button
              type="button"
              onClick={() => handleStartStudyingSubject('/register')}
              className="mt-6 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--text-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-elevated)] shadow-sm transition-opacity hover:opacity-90"
            >
              <Layers size={14} />
              <span>
                {user
                  ? `Study ${subject.code} in Upload`
                  : `Create ${subject.code} Study Deck`}
              </span>
            </button>

            {!user && (
              <div className="mt-3 space-y-2 text-center">
                <Link
                  to="/demo/flashcards"
                  className="inline-flex min-h-[36px] items-center justify-center text-xs font-semibold text-[var(--accent)] hover:underline"
                >
                  Or try the live flashcard demo first
                </Link>
                <p className="flex flex-wrap items-center justify-center gap-1 text-[11px] text-[var(--text-muted)]">
                  <span>Already have an account?</span>
                  <button
                    type="button"
                    onClick={() => handleStartStudyingSubject('/login')}
                    className="inline-flex min-h-[44px] items-center px-1.5 font-semibold text-[var(--text-primary)] underline"
                  >
                    Sign in &amp; continue
                  </button>
                </p>
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
};

export default SubjectPage;
