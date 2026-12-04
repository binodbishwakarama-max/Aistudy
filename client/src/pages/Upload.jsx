import React, { useCallback, useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { AlertCircle, ArrowRight, BookOpen, RotateCcw } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import FileUpload from '../components/FileUpload';
import Button from '../components/ui/Button';
import { getStudyHistory } from '../services/api';
import { useStudy } from '../context/StudyContext';
import { clearPendingStudyDraft, peekPendingStudyDraft } from '../utils/authRedirect';

const UploadPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { text, activeDeckTitle, loadDeck } = useStudy();
  const [history, setHistory] = useState([]);
  const [historyError, setHistoryError] = useState(null);
  const [initialDraft] = useState(() => location.state?.studyDraft || peekPendingStudyDraft());

  useEffect(() => {
    if (initialDraft?.text) {
      clearPendingStudyDraft();
    }
  }, [initialDraft]);

  const fetchHistory = useCallback(async () => {
    setHistoryError(null);
    try {
      const data = await getStudyHistory();
      setHistory(Array.isArray(data) ? data : []);
    } catch (error) {
      setHistoryError(error?.message || 'Unable to load recent decks right now.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    getStudyHistory()
      .then((data) => {
        if (active) setHistory(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        if (active) {
          setHistoryError(error?.message || 'Unable to load recent decks right now.');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const openSession = async (sessionId) => {
    await loadDeck(sessionId);
    navigate('/flashcards');
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-6 overflow-x-hidden pb-6 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <Motion.header
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="min-w-0 max-w-full"
      >
        <h1 className="font-heading break-words text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          Create Study Deck
        </h1>
        <p className="mt-2 break-words text-sm leading-relaxed text-[var(--text-secondary)]">
          Upload lecture slides, textbook chapters, or pasted notes to build flashcards, quizzes, and due review schedules.
        </p>
      </Motion.header>

      {/* Main Grid */}
      <div className="grid min-w-0 gap-6 sm:gap-8 xl:grid-cols-[1.25fr_0.75fr]">
        {/* Upload & Paste Card */}
        <Motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 }}
          className="w-full min-w-0 max-w-full rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)]"
        >
          <FileUpload
            key={initialDraft?.title || initialDraft?.sourceLabel || 'default'}
            initialDraft={initialDraft}
            existingDecks={history}
            onDeckCreated={fetchHistory}
          />
        </Motion.section>

        {/* Sidebar */}
        <Motion.aside
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="w-full min-w-0 max-w-full space-y-6"
        >
          {/* How It Works Card */}
          <div className="w-full min-w-0 max-w-full rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              What Happens Next
            </h2>
            <ol className="mt-4 space-y-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <li className="flex min-w-0 items-start gap-2.5">
                <span className="flex-shrink-0 font-mono font-bold text-[var(--text-primary)]">1.</span>
                <span className="min-w-0 flex-1 break-words">Text-based PDF, TXT, or Markdown notes are extracted (up to 25,000 characters per deck).</span>
              </li>
              <li className="flex min-w-0 items-start gap-2.5">
                <span className="flex-shrink-0 font-mono font-bold text-[var(--text-primary)]">2.</span>
                <span className="min-w-0 flex-1 break-words">Around 15 question-answer flashcards with explanations are drafted and saved to your library.</span>
              </li>
              <li className="flex min-w-0 items-start gap-2.5">
                <span className="flex-shrink-0 font-mono font-bold text-[var(--text-primary)]">3.</span>
                <span className="min-w-0 flex-1 break-words">Inside Study mode you can review flashcards, generate a 15-question quiz, or ask the AI tutor.</span>
              </li>
            </ol>

            {text && (
              <div className="mt-6 min-w-0 max-w-full border-t border-[var(--border)] pt-4">
                {activeDeckTitle && (
                  <p className="mb-2 break-words text-xs text-[var(--text-muted)] [overflow-wrap:anywhere]">
                    Active: <span className="font-medium text-[var(--text-primary)]">{activeDeckTitle}</span>
                  </p>
                )}
                <Button
                  className="w-full max-w-full justify-center whitespace-normal text-center"
                  rightIcon={ArrowRight}
                  onClick={() => navigate('/flashcards')}
                >
                  Continue Active Session
                </Button>
              </div>
            )}
          </div>

          {/* Recent Decks Library */}
          {historyError ? (
            <div className="w-full min-w-0 max-w-full rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)]">
              <div className="flex min-w-0 items-start gap-2.5 text-xs text-[var(--text-secondary)]">
                <AlertCircle size={15} className="mt-0.5 flex-shrink-0 text-[var(--warning)]" />
                <div className="min-w-0 flex-1 space-y-2 break-words">
                  <p>{historyError}</p>
                  <button
                    type="button"
                    onClick={fetchHistory}
                    className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-[var(--text-primary)] underline"
                  >
                    <RotateCcw size={12} />
                    <span>Retry loading decks</span>
                  </button>
                </div>
              </div>
            </div>
          ) : history.length > 0 ? (
            <div className="w-full min-w-0 max-w-full rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] sm:p-6">
              <div className="flex min-w-0 items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <BookOpen size={14} className="flex-shrink-0 text-[var(--text-muted)]" />
                  <h2 className="truncate text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Recent Decks
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/study')}
                  className="inline-flex min-h-[44px] flex-shrink-0 items-center px-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  View all
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {history.slice(0, 4).map((session) => (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => openSession(session.id)}
                    className="flex min-h-[44px] w-full min-w-0 max-w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-left text-xs transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-[var(--text-primary)]">
                        {session.title}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">
                        {session.card_count ?? session.flashcards?.length ?? 0} cards
                      </span>
                    </span>
                    <ArrowRight size={13} className="flex-shrink-0 text-[var(--text-muted)]" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </Motion.aside>
      </div>
    </div>
  );
};

export default UploadPage;
