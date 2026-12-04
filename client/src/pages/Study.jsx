import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle,
  Clock,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  Layers,
  Save,
  Upload,
} from 'lucide-react';
import ChatInterface from '../components/ChatInterface';
import Flashcard from '../components/Flashcard';
import Quiz from '../components/Quiz';
import ReviewSheet from '../components/ReviewSheet';
import AdaptiveQuiz from '../components/AdaptiveQuiz';
import StudyLibrary from '../components/StudyLibrary';
import ProgressiveLoader from '../components/ui/ProgressiveLoader';
import { useAuth } from '../context/AuthContext';
import { useStudy } from '../context/StudyContext';
import { BRAND } from '../config/brand';
import { DEMO_DECK } from '../data/demoDeck';
import { getDueSummary } from '../services/api';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';

const isDemoPath = (pathname) => pathname.startsWith('/demo');
const FOCUS_MODE_STORAGE_KEY = 'mindflow_focus_mode';

const modeDetails = {
  flashcards: {
    title: 'Flashcards',
    description: 'Recall the answer before flipping, then rate how well you knew it.',
  },
  quiz: {
    title: 'Quizzes',
    description: 'Test understanding with multiple-choice questions and explanations.',
  },
  review: {
    title: 'Review sheet',
    description: 'Scan questions, answers, and explanations in one reading view.',
  },
  library: {
    title: 'Library',
    description: 'Open a saved study deck and resume where you left off.',
  },
  adaptive: {
    title: 'Adaptive',
    description: 'Drill weak spots with dynamic difficulty adjustment.',
  },
};

const buildSessionKey = (items) => items.map((item) => JSON.stringify(item)).join('|');

const getModeFromLocation = (pathname, search, hasText) => {
  if (pathname === '/flashcards' || pathname === '/demo/flashcards') return 'flashcards';
  if (pathname === '/quizzes' || pathname === '/demo/quizzes') return 'quiz';
  if (pathname === '/demo') return 'flashcards';

  const params = new URLSearchParams(search);
  const queryMode = params.get('mode');

  if (queryMode === 'review') return 'review';
  if (queryMode === 'library') return 'library';
  if (queryMode === 'adaptive') return 'adaptive';

  return hasText ? 'flashcards' : 'library';
};

const Study = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    text,
    activeDeckTitle,
    flashcards,
    quiz,
    generateFlashcards,
    generateQuiz,
    saveSession,
    loading,
    error,
    lastDeckId,
    isDemoMode,
    startDemo,
    resetUploadStage,
  } = useStudy();

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [deckDueCount, setDeckDueCount] = useState(null);
  const [hideAsideForFocus, setHideAsideForFocus] = useState(() => {
    try {
      return localStorage.getItem(FOCUS_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const demoRoute = isDemoPath(location.pathname);

  useLayoutEffect(() => {
    if (demoRoute) {
      startDemo();
    }
  }, [demoRoute, startDemo]);

  useEffect(() => {
    if (location.pathname === '/demo') {
      navigate('/demo/flashcards', { replace: true });
    }
  }, [location.pathname, navigate]);

  useEffect(() => {
    if (demoRoute || !lastDeckId || lastDeckId === 'demo') {
      setDeckDueCount(null);
      return;
    }

    let active = true;
    getDueSummary()
      .then((summary) => {
        if (!active) return;
        const match = (summary?.dueByDeck || []).find((entry) => entry.deckId === lastDeckId);
        setDeckDueCount(match ? match.dueCount : 0);
      })
      .catch(() => {
        if (active) setDeckDueCount(null);
      });

    return () => {
      active = false;
    };
  }, [demoRoute, lastDeckId]);

  const mode = getModeFromLocation(location.pathname, location.search, Boolean(text));
  const activeMode = modeDetails[mode] || modeDetails.library;
  const isStudyFocus = mode === 'flashcards' || mode === 'quiz';
  const showSidePanel = !demoRoute && !hideAsideForFocus;
  const flashcardSessionKey = useMemo(() => buildSessionKey(flashcards), [flashcards]);
  const quizSessionKey = useMemo(() => buildSessionKey(quiz), [quiz]);

  const sourcePreview = useMemo(() => {
    if (!text) return 'No source loaded';
    const cleaned = text.replace(/\s+/g, ' ').trim();
    return cleaned.length > 72 ? `${cleaned.slice(0, 72)}…` : cleaned;
  }, [text]);

  const headingTitle = demoRoute
    ? DEMO_DECK.title
    : mode === 'library'
      ? 'Your study library'
      : activeDeckTitle || sourcePreview;

  if (demoRoute && location.pathname === '/demo') {
    return null;
  }

  const tabs = demoRoute
    ? [
        { id: 'flashcards', label: 'Cards', icon: Layers, to: '/demo/flashcards' },
        { id: 'quiz', label: 'Quiz', icon: HelpCircle, to: '/demo/quizzes' },
      ]
    : [
        { id: 'library', label: 'Library', icon: BookOpen, to: '/study' },
        { id: 'flashcards', label: 'Cards', icon: Layers, to: '/flashcards' },
        { id: 'quiz', label: 'Quiz', icon: HelpCircle, to: '/quizzes' },
        { id: 'adaptive', label: 'Adaptive', icon: Brain, to: '/study?mode=adaptive' },
        { id: 'review', label: 'Review', icon: FileText, to: '/study?mode=review' },
      ];

  const handleToggleFocus = () => {
    const next = !hideAsideForFocus;
    setHideAsideForFocus(next);
    try {
      localStorage.setItem(FOCUS_MODE_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleSave = async () => {
    if (!user) {
      toast.error('Please sign in to save your progress.');
      return;
    }

    setSaving(true);
    try {
      const saveTitle = activeDeckTitle || `Study Session ${new Date().toLocaleDateString()}`;
      const result = await saveSession(saveTitle);
      if (result.ok) {
        setSaved(true);
        result.warnings?.forEach((warning) => toast(warning));
        window.setTimeout(() => setSaved(false), 3000);
      } else if (result.error) {
        toast.error(result.error);
      }
    } finally {
      setSaving(false);
    }
  };

  if (!demoRoute && !text && mode !== 'library') {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center py-10">
        <EmptyState
          headingLevel={1}
          icon={BookOpen}
          title="Load a source to study"
          description="Upload a PDF or paste notes to generate flashcards and quizzes, or open a saved deck from your library."
          action={
            <Button leftIcon={Upload} onClick={() => navigate('/upload')}>
              Upload notes
            </Button>
          }
          secondaryAction={
            <Button variant="secondary" onClick={() => navigate('/study')}>
              Open library
            </Button>
          }
          className="w-full"
        />
      </div>
    );
  }

  return (
    <div className="space-y-3.5 sm:space-y-6">
      <header className="session-bar !mb-2 !pb-2 sm:!mb-6 sm:!pb-4">
        <div className="min-w-0 flex-1">
          <p className="kicker">{demoRoute ? BRAND.examSprintLabel : activeMode.title}</p>
          <h1 className="font-heading mt-1 line-clamp-2 [overflow-wrap:anywhere] text-lg font-bold tracking-tight sm:truncate sm:text-2xl">
            {headingTitle}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {demoRoute ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} />
                ~{DEMO_DECK.estimatedMinutes} min review · {flashcards.length} cards
              </span>
            ) : (
              activeMode.description
            )}
          </p>
        </div>

        <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
          {!demoRoute && text && (
            <Button
              variant="ghost"
              size="sm"
              className="hidden xl:inline-flex"
              leftIcon={hideAsideForFocus ? Eye : EyeOff}
              onClick={handleToggleFocus}
              title={hideAsideForFocus ? 'Show deck context panel' : 'Hide side panel for focus'}
            >
              {hideAsideForFocus ? 'Show notes' : 'Focus'}
            </Button>
          )}
          {text && !demoRoute && (
            <Button
              onClick={handleSave}
              loading={saving}
              variant={saved ? 'subtle' : 'secondary'}
              leftIcon={saved ? CheckCircle : Save}
              size="sm"
            >
              {saved ? 'Saved' : 'Save'}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            leftIcon={Upload}
            onClick={() => navigate(demoRoute ? '/register' : '/upload')}
          >
            {demoRoute ? 'Upload yours' : 'New deck'}
          </Button>
        </div>
      </header>

      <nav className="segmented-control segmented-control--scroll w-full sm:w-auto" aria-label="Study modes">
        {tabs.map((tab) => {
          const isActive = tab.id === mode;
          return (
            <Link key={tab.id} to={tab.to} className={isActive ? 'is-active' : ''}>
              <tab.icon size={15} />
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[rgba(215,0,21,0.2)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={resetUploadStage}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className={showSidePanel ? 'grid gap-6 xl:grid-cols-[1.25fr_0.75fr]' : 'space-y-6'}>
        <AnimatePresence mode="wait">
          <Motion.div
            key={mode}
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="study-stage p-4 sm:p-6"
          >
            {mode === 'flashcards' && (
              <>
                {flashcards.length === 0 ? (
                  loading ? (
                    <ProgressiveLoader
                      title="Creating Flashcards"
                      subtitle={activeDeckTitle || 'From loaded study notes'}
                      estimatedTimeMs={16000}
                      steps={[
                        'Reading key concepts from your loaded notes...',
                        'Drafting active-recall question and answer pairs...',
                        'Saving flashcards to your study deck...',
                      ]}
                    />
                  ) : (
                    <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
                      <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                        Generate flashcards
                      </h2>
                      <p className="mt-3 max-w-md text-sm leading-7 text-[var(--text-secondary)]">
                        Create ~15 active-recall flashcards from your loaded notes (uses up to 25,000 characters).
                      </p>
                      <Button className="mt-8" loading={loading} onClick={() => generateFlashcards()}>
                        Generate flashcards
                      </Button>
                    </div>
                  )
                ) : (
                  <Flashcard
                    key={flashcardSessionKey}
                    cards={flashcards}
                    deckId={lastDeckId}
                    isDemoMode={isDemoMode}
                    onStartQuiz={() => navigate(demoRoute ? '/demo/quizzes' : '/quizzes')}
                    onStartReviewSheet={!demoRoute ? () => navigate('/study?mode=review') : null}
                  />
                )}
              </>
            )}

            {mode === 'quiz' && (
              <>
                {quiz.length === 0 ? (
                  loading ? (
                    <ProgressiveLoader
                      title="Creating Multiple-Choice Quiz"
                      subtitle={activeDeckTitle || '15 questions with explanations'}
                      estimatedTimeMs={18000}
                      steps={[
                        'Scanning your notes for testable facts & concepts...',
                        'Writing 15 multiple-choice questions and distractors...',
                        'Preparing answer explanations...',
                      ]}
                    />
                  ) : (
                    <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
                      <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                        Generate a quiz
                      </h2>
                      <p className="mt-3 max-w-md text-sm leading-7 text-[var(--text-secondary)]">
                        Build 15 multiple-choice questions with explanations from your loaded source.
                      </p>
                      <Button className="mt-8" loading={loading} onClick={() => generateQuiz()}>
                        Generate 15-question quiz
                      </Button>
                    </div>
                  )
                ) : (
                  <Quiz
                    key={quizSessionKey}
                    questions={quiz}
                    deckId={lastDeckId}
                    isDemoMode={isDemoMode}
                    onReviewFlashcards={() =>
                      navigate(demoRoute ? '/demo/flashcards' : '/flashcards')
                    }
                    onStartAdaptive={!demoRoute ? () => navigate('/study?mode=adaptive') : null}
                  />
                )}
              </>
            )}

            {mode === 'review' && (
              <ReviewSheet
                flashcards={flashcards}
                onStartFlashcards={() => navigate('/flashcards')}
                onStartQuiz={() => navigate('/quizzes')}
              />
            )}
            {mode === 'adaptive' && (
              <AdaptiveQuiz onReviewFlashcards={() => navigate('/flashcards')} />
            )}
            {mode === 'library' && <StudyLibrary onSelect={() => navigate('/flashcards')} />}
          </Motion.div>
        </AnimatePresence>

        {showSidePanel && (
          <aside className={`space-y-4 ${isStudyFocus ? 'hidden md:block' : ''}`}>
            {text ? (
              <div className="rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  In This Deck
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] px-2 py-2.5">
                    <div className="font-mono text-base font-bold text-[var(--text-primary)]">
                      {flashcards.length}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Cards</div>
                  </div>
                  <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] px-2 py-2.5">
                    <div className="font-mono text-base font-bold text-[var(--text-primary)]">
                      {quiz.length}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Quiz Qs</div>
                  </div>
                  <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] px-2 py-2.5">
                    <div className="font-mono text-base font-bold text-[var(--accent)]">
                      {deckDueCount ?? '—'}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Due now</div>
                  </div>
                </div>

                {mode === 'flashcards' && (
                  <button
                    type="button"
                    onClick={() => navigate('/quizzes')}
                    className="mt-4 flex min-h-[40px] w-full items-center justify-between rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <span>{quiz.length > 0 ? 'Switch to deck quiz' : 'Generate deck quiz'}</span>
                    <ArrowRight size={14} />
                  </button>
                )}

                {mode === 'quiz' && flashcards.length > 0 && (
                  <button
                    type="button"
                    onClick={() => navigate('/flashcards')}
                    className="mt-4 flex min-h-[40px] w-full items-center justify-between rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <span>Review {flashcards.length} flashcards</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            ) : null}

            {text && (
              <div className="rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Source Excerpt
                </p>
                <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)]">
                  {text.replace(/\s+/g, ' ').trim().slice(0, 420)}
                  {text.length > 420 ? '…' : ''}
                </p>
                <p className="mt-3 text-xs text-[var(--text-muted)]">
                  {text.length.toLocaleString()} characters loaded
                </p>
              </div>
            )}
          </aside>
        )}
      </div>

      {isStudyFocus && text && (
        <details className="study-mobile-source md:hidden">
          <summary>Source material</summary>
          <div className="study-mobile-source__body">
            <p>
              {text.replace(/\s+/g, ' ').trim().slice(0, 280)}
              {text.length > 280 ? '…' : ''}
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              {flashcards.length} cards · {quiz.length} questions
            </p>
          </div>
        </details>
      )}

      {demoRoute && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--border-accent)] bg-[var(--bg-strong)] px-4 py-3 text-center text-sm text-[var(--text-secondary)]">
          {BRAND.wedge} — demo deck only.{' '}
          <Link to="/register" className="font-semibold text-[var(--accent)] underline">
            Create a free account
          </Link>{' '}
          to upload your PDF.
        </div>
      )}

      {mode !== 'flashcards' && mode !== 'quiz' ? (
        <ChatInterface deckTitle={activeDeckTitle || ''} />
      ) : null}
    </div>
  );
};

export default Study;
