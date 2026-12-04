import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { useGamification } from '../context/GamificationContext';
import { useStudy } from '../context/StudyContext';
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Frown,
  HelpCircle,
  Meh,
  Pencil,
  Quote,
  RefreshCw,
  RotateCw,
  Shuffle,
  Smile,
  Star,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { toast } from 'react-hot-toast';
import { getDueSummary, recordStudySession, reviewFlashcard } from '../services/api';
import { readJSONStorage, writeJSONStorage } from '../utils/storage';
import { playSound } from '../utils/soundEngine';
import SessionSummary from './SessionSummary';
import Button from './ui/Button';

const Flashcard = ({
  cards,
  deckId = null,
  isDemoMode = false,
  onStartQuiz = null,
  onStartReviewSheet = null,
}) => {
  const { updateFlashcardInDeck, regenerateFlashcard } = useStudy();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [shuffledCards, setShuffledCards] = useState(cards);
  const [isShuffled, setIsShuffled] = useState(false);
  const [dueTomorrow, setDueTomorrow] = useState(null);
  const [sessionStats, setSessionStats] = useState({ reviewed: 0, easy: 0, hard: 0 });
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editDraft, setEditDraft] = useState({ question: '', answer: '', explanation: '' });
  const [regenerating, setRegenerating] = useState(false);
  const [useSimpleFlip, setUseSimpleFlip] = useState(false);
  const [sessionDurationMs, setSessionDurationMs] = useState(0);
  const [sessionStartTime] = useState(() => Date.now());
  const startTimeRef = useRef(sessionStartTime);
  const sessionRecordedRef = useRef(false);
  const resolvedDeckId = deckId || cards[0]?.deckId || null;

  const [favorites, setFavorites] = useState(() => {
    const saved = readJSONStorage('flashcard_favorites', []);
    return Array.isArray(saved) ? new Set(saved) : new Set();
  });

  const { addXP, updateStreak } = useGamification();
  const currentCard = shuffledCards[currentIndex];

  useEffect(() => {
    setShuffledCards(cards);
  }, [cards]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setUseSimpleFlip(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (currentCard) {
      setEditDraft({
        question: currentCard.question || '',
        answer: currentCard.answer || '',
        explanation: currentCard.explanation || '',
      });
      setIsEditing(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on currentCard?.id and index intentionally
  }, [currentCard?.id, currentIndex]);

  const saveFavorites = (newFavorites) => {
    writeJSONStorage('flashcard_favorites', [...newFavorites]);
  };

  const toggleFavorite = () => {
    if (!currentCard?.question) return;
    const cardId = currentCard.question;
    const newFavorites = new Set(favorites);
    if (newFavorites.has(cardId)) newFavorites.delete(cardId);
    else newFavorites.add(cardId);
    setFavorites(newFavorites);
    saveFavorites(newFavorites);
  };

  const recordSession = useCallback(async (reviewedCount) => {
    if (sessionRecordedRef.current) return;
    sessionRecordedRef.current = true;

    const durationSeconds = Math.max(1, Math.floor((Date.now() - startTimeRef.current) / 1000));

    try {
      if (!isDemoMode) {
        await recordStudySession({
          deckId: resolvedDeckId,
          mode: 'flashcard',
          durationSeconds,
          cardsReviewed: reviewedCount,
          correctCount: 0,
          xpEarned: reviewedCount * 5,
        });
      }
    } catch (err) {
      console.error('Failed to record session:', err);
    }

    if (!isDemoMode) {
      try {
        const due = await getDueSummary();
        setDueTomorrow(due.dueTomorrow ?? 0);
      } catch {
        setDueTomorrow(0);
      }
    }
  }, [resolvedDeckId, isDemoMode]);

  const nextCard = useCallback(() => {
    if (currentIndex < shuffledCards.length - 1) {
      setIsFlipped(false);
      setCurrentIndex((prev) => prev + 1);
    } else {
      setSessionDurationMs(Date.now() - startTimeRef.current);
      setIsCompleted(true);
      recordSession(shuffledCards.length);
      playSound('achievement');
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    }
  }, [currentIndex, shuffledCards.length, recordSession]);

  const handleReview = useCallback(async (rating) => {
    playSound(rating >= 3 ? 'correct' : 'click');
    if (currentCard?.id && !isDemoMode) {
      try {
        await reviewFlashcard(currentCard.id, rating);
      } catch (err) {
        console.error('Failed to save review:', err);
      }
    }

    const xpMap = { 1: 1, 2: 3, 3: 5, 4: 8 };
    addXP(xpMap[rating] || 5);
    updateStreak();

    setSessionStats((prev) => ({
      reviewed: prev.reviewed + 1,
      easy: prev.easy + (rating >= 3 ? 1 : 0),
      hard: prev.hard + (rating === 1 ? 1 : 0),
    }));

    nextCard();
  }, [currentCard, addXP, updateStreak, nextCard, isDemoMode]);

  const handleSaveEdit = async () => {
    if (!currentCard?.id || savingEdit) return;
    setSavingEdit(true);

    try {
      const result = await updateFlashcardInDeck(currentCard.id, {
        front: editDraft.question,
        back: editDraft.answer,
        explanation: editDraft.explanation,
      });

      if (result.ok) {
        setShuffledCards((prev) =>
          prev.map((card) =>
            card.id === currentCard.id
              ? {
                  ...card,
                  question: editDraft.question,
                  answer: editDraft.answer,
                  explanation: editDraft.explanation,
                }
              : card
          )
        );
        setIsEditing(false);
        toast.success('Card updated.');
      } else {
        toast.error(result.error || 'Could not save changes.');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRegenerate = async () => {
    if (!currentCard?.id || regenerating) return;

    setRegenerating(true);
    const result = await regenerateFlashcard(currentCard.id, 'This card felt inaccurate or unclear.');
    if (result.ok && result.card) {
      setShuffledCards((prev) =>
        prev.map((card) => (card.id === currentCard.id ? { ...card, ...result.card } : card))
      );
      setIsFlipped(false);
    }
    setRegenerating(false);
  };

  const prevCard = useCallback(() => {
    if (currentIndex > 0) {
      setIsFlipped(false);
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex]);

  const shuffleCards = () => {
    setShuffledCards([...cards].sort(() => Math.random() - 0.5));
    setIsShuffled(true);
    setCurrentIndex(0);
    setIsFlipped(false);
    sessionRecordedRef.current = false;
    startTimeRef.current = Date.now();
  };

  const resetOrder = () => {
    setShuffledCards(cards);
    setIsShuffled(false);
    setCurrentIndex(0);
    setIsFlipped(false);
    sessionRecordedRef.current = false;
    startTimeRef.current = Date.now();
  };

  const restart = () => {
    setIsCompleted(false);
    setCurrentIndex(0);
    setIsFlipped(false);
    setSessionStats({ reviewed: 0, easy: 0, hard: 0 });
    setSessionDurationMs(0);
    sessionRecordedRef.current = false;
    startTimeRef.current = Date.now();
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (isCompleted) return;
      const target = event.target;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        if (isEditing && event.key === 'Escape') {
          setIsEditing(false);
        }
        return;
      }

      if (isEditing) {
        if (event.key === 'Escape') {
          setIsEditing(false);
        }
        return;
      }

      if (event.code === 'Space') {
        if (tag === 'BUTTON' || tag === 'A') return;
        event.preventDefault();
        setIsFlipped((prev) => !prev);
        return;
      }

      if (isFlipped) {
        if (event.key >= '1' && event.key <= '4') {
          event.preventDefault();
          handleReview(Number(event.key));
        }
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        nextCard();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        prevCard();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCompleted, isEditing, isFlipped, handleReview, nextCard, prevCard]);

  if (isCompleted) {
    const durationMinutes = Math.max(1, Math.round(sessionDurationMs / 60000));
    const cardsPerMin = (shuffledCards.length / durationMinutes).toFixed(1);

    return (
      <SessionSummary
        title="Deck complete"
        subtitle={`You reviewed all ${shuffledCards.length} flashcards.`}
        stats={[
          { label: 'Cards reviewed', value: shuffledCards.length },
          { label: 'Marked good or easy', value: sessionStats.easy },
          { label: 'Marked hard', value: sessionStats.hard },
          { label: 'Pace', value: `${cardsPerMin}/min` },
        ]}
        dueTomorrow={dueTomorrow}
        isDemoMode={isDemoMode}
        onRestart={restart}
        restartLabel="Review again"
        primaryAction={
          onStartQuiz
            ? {
                label: isDemoMode ? 'Take sample quiz' : 'Take quiz on this deck',
                icon: HelpCircle,
                onClick: onStartQuiz,
              }
            : null
        }
        secondaryActions={
          !isDemoMode && onStartReviewSheet
            ? [{ label: 'Open review sheet', onClick: onStartReviewSheet }]
            : []
        }
      />
    );
  }

  const ratingButtons = [
    { rating: 1, icon: Frown, label: 'Hard', color: 'var(--danger)', key: '1' },
    { rating: 2, icon: Meh, label: 'Okay', color: 'var(--warm)', key: '2' },
    { rating: 3, icon: Smile, label: 'Good', color: 'var(--success)', key: '3' },
    { rating: 4, icon: CheckCircle, label: 'Easy', color: 'var(--accent)', key: '4' },
  ];

  const progressPercent = ((currentIndex + 1) / Math.max(1, shuffledCards.length)) * 100;
  const isFavorited = favorites.has(currentCard?.question);

  return (
    <div
      className={`study-session mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center space-y-4 sm:space-y-6 ${
        isFlipped ? 'study-session--rated' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Motion.button
          type="button"
          onClick={isShuffled ? resetOrder : shuffleCards}
          className="secondary-button px-4 py-2 text-sm"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          <Shuffle size={16} />
          {isShuffled ? 'Reset order' : 'Shuffle'}
        </Motion.button>
        <div className="flex items-center gap-3">
          <div className="info-chip font-mono">
            {currentIndex + 1} / {shuffledCards.length}
          </div>
          <div className="text-xs text-[var(--text-muted)] sm:hidden">
            {isFlipped ? 'Rate below' : 'Tap card to flip'}
          </div>
        </div>
      </div>

      {/* Linear deck progress bar */}
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
        role="progressbar"
        aria-label="Flashcard deck progress"
        aria-valuemin={1}
        aria-valuemax={shuffledCards.length}
        aria-valuenow={currentIndex + 1}
      >
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="relative min-h-[13.25rem] flex-1 sm:h-[min(27rem,58dvh)] sm:min-h-[19rem] md:flex-none lg:h-[min(29rem,62dvh)]">
        {useSimpleFlip ? (
          <div className="flashcard-simple h-full">
            {!isFlipped ? (
              <div
                role="button"
                tabIndex={isEditing ? -1 : 0}
                className="flashcard-simple__panel h-full w-full text-left"
                onClick={() => {
                  if (!isEditing) setIsFlipped(true);
                }}
                onKeyDown={(event) => {
                  if (isEditing) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.stopPropagation();
                    event.preventDefault();
                    setIsFlipped(true);
                  }
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flashcard-simple__label">
                    Card {currentIndex + 1} of {shuffledCards.length}
                  </span>
                  <button
                    type="button"
                    aria-pressed={isFavorited}
                    aria-label={isFavorited ? 'Remove favorite' : 'Favorite card'}
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleFavorite();
                    }}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text-muted)]"
                  >
                    <Star
                      size={18}
                      className={isFavorited ? 'fill-[var(--warm)] text-[var(--warm)]' : ''}
                    />
                  </button>
                </div>

                <div className="flashcard-simple__question">
                  {isEditing ? (
                    <div className="w-full space-y-2.5 text-left" onClick={(e) => e.stopPropagation()}>
                      <div>
                        <label
                          htmlFor="mobile-card-question"
                          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                        >
                          Question
                        </label>
                        <textarea
                          id="mobile-card-question"
                          value={editDraft.question}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, question: e.target.value }))
                          }
                          className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-3 text-sm"
                          rows={2}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="mobile-card-answer"
                          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                        >
                          Answer
                        </label>
                        <textarea
                          id="mobile-card-answer"
                          value={editDraft.answer}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, answer: e.target.value }))
                          }
                          className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-3 text-sm"
                          rows={3}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="mobile-card-explanation"
                          className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                        >
                          Explanation (optional)
                        </label>
                        <textarea
                          id="mobile-card-explanation"
                          value={editDraft.explanation}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, explanation: e.target.value }))
                          }
                          className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-3 text-sm"
                          rows={2}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" loading={savingEdit} onClick={handleSaveEdit}>
                          Save
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setIsEditing(false)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <h3
                      data-testid="flashcard-question"
                      className="font-heading [overflow-wrap:anywhere] text-lg font-bold leading-7 text-[var(--text-primary)] sm:text-xl sm:leading-8"
                    >
                      {currentCard?.question}
                    </h3>
                  )}
                </div>

                <div className="flashcard-simple__meta flex items-center justify-between gap-2">
                  <span>{isEditing ? 'Editing card' : 'Tap to reveal answer'}</span>
                  {currentCard?.id && !isEditing && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsEditing(true);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-[var(--accent)]"
                    >
                      <Pencil size={14} /> Edit
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flashcard-simple__panel h-full">
                <div className="flex items-center justify-between gap-2">
                  <span className="flashcard-simple__label">Answer</span>
                  <button
                    type="button"
                    onClick={() => setIsFlipped(false)}
                    className="min-h-[36px] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Show question
                  </button>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto py-2 [overflow-wrap:anywhere]">
                  <p className="text-base leading-7 text-[var(--text-primary)]">
                    {currentCard?.answer}
                  </p>

                  {currentCard?.explanation && (
                    <div className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] px-3 py-2 text-left text-xs leading-6 text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">Why it works: </span>
                      {currentCard.explanation}
                    </div>
                  )}

                  {(currentCard?.sourceExcerpt || currentCard?.sourceSection) && (
                    <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-left">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                        <Quote size={12} />
                        {currentCard.sourceSection ? `From ${currentCard.sourceSection}` : 'From your notes'}
                      </div>
                      {currentCard.sourceExcerpt && (
                        <p className="mt-1 line-clamp-2 text-xs italic leading-5 text-[var(--text-secondary)]">
                          &ldquo;{currentCard.sourceExcerpt}&rdquo;
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flashcard-simple__meta flex items-center justify-between gap-2">
                  <span>Rate how well you knew it</span>
                  {currentCard?.id && (
                    <button
                      type="button"
                      onClick={handleRegenerate}
                      disabled={regenerating}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-[var(--warm)] disabled:opacity-50"
                    >
                      <RefreshCw size={14} className={regenerating ? 'animate-spin' : ''} />
                      {regenerating ? 'Remaking…' : 'Remake'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <Motion.div
            className="perspective-1000 h-full w-full cursor-pointer"
            onClick={() => {
              if (!isEditing) setIsFlipped((prev) => !prev);
            }}
          >
            <Motion.div
              className="flashcard-flipper relative h-full w-full"
              initial={false}
              animate={{ rotateY: isFlipped ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Front Face */}
              <div className="flashcard-face backface-hidden absolute flex h-full w-full flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] sm:p-8">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-medium text-[var(--text-muted)]">Question</div>
                  <button
                    type="button"
                    aria-pressed={isFavorited}
                    aria-label={isFavorited ? 'Remove favorite' : 'Favorite card'}
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleFavorite();
                    }}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text-muted)] transition-mindflow hover:bg-[var(--bg-surface)]"
                  >
                    <Star
                      size={18}
                      className={isFavorited ? 'fill-[var(--warm)] text-[var(--warm)]' : ''}
                    />
                  </button>
                </div>

                <div className="my-3 flex flex-1 flex-col overflow-y-auto text-center">
                  {isEditing ? (
                    <div
                      className="my-auto w-full space-y-2.5 text-left"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div>
                        <label
                          htmlFor="desktop-card-question"
                          className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                        >
                          Question
                        </label>
                        <textarea
                          id="desktop-card-question"
                          value={editDraft.question}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, question: e.target.value }))
                          }
                          className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-2.5 text-sm"
                          rows={2}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="desktop-card-answer"
                          className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                        >
                          Answer
                        </label>
                        <textarea
                          id="desktop-card-answer"
                          value={editDraft.answer}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, answer: e.target.value }))
                          }
                          className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-2.5 text-sm"
                          rows={2}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="desktop-card-explanation"
                          className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                        >
                          Explanation (optional)
                        </label>
                        <textarea
                          id="desktop-card-explanation"
                          value={editDraft.explanation}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, explanation: e.target.value }))
                          }
                          className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] p-2.5 text-sm"
                          rows={2}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" loading={savingEdit} onClick={handleSaveEdit}>
                          Save
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setIsEditing(false)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <h3
                      data-testid="flashcard-question"
                      className="font-heading my-auto [overflow-wrap:anywhere] text-xl font-bold leading-8 text-[var(--text-primary)] sm:text-2xl sm:leading-10 md:text-3xl"
                    >
                      {currentCard?.question}
                    </h3>
                  )}
                </div>

                <div className="flex items-center justify-between text-sm text-[var(--text-muted)]">
                  <span>{isEditing ? 'Esc to cancel editing' : 'Click or press Space to flip'}</span>
                  {currentCard?.id && !isEditing && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsEditing(true);
                        setIsFlipped(false);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-[var(--accent)]"
                    >
                      <Pencil size={14} /> Edit
                    </button>
                  )}
                </div>
              </div>

              {/* Back Face */}
              <div
                className="flashcard-face backface-hidden absolute flex h-full w-full flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-soft)] sm:p-8"
                style={{ transform: 'rotateY(180deg) translateZ(1px)' }}
              >
                <div className="flex items-center justify-between text-sm font-medium text-[var(--text-muted)]">
                  <span>Answer</span>
                  <span className="text-xs">Press Space to flip back</span>
                </div>

                <div className="my-3 flex flex-1 flex-col overflow-y-auto text-center">
                  <div className="my-auto w-full space-y-3 [overflow-wrap:anywhere]">
                    <p className="text-base leading-7 text-[var(--text-primary)] sm:text-lg sm:leading-8">
                      {currentCard?.answer}
                    </p>

                    {currentCard?.explanation && (
                      <div className="mx-auto w-full max-w-xl rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-left text-xs leading-6 text-[var(--text-secondary)]">
                        <span className="font-semibold text-[var(--text-primary)]">Explanation: </span>
                        {currentCard.explanation}
                      </div>
                    )}

                    {(currentCard?.sourceExcerpt || currentCard?.sourceSection) && (
                      <div className="mx-auto w-full max-w-xl rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-card)] px-3.5 py-2.5 text-left">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                          <Quote size={12} />
                          {currentCard.sourceSection ? `From ${currentCard.sourceSection}` : 'From your notes'}
                        </div>
                        {currentCard.sourceExcerpt && (
                          <p className="mt-1 text-xs italic leading-5 text-[var(--text-secondary)]">
                            &ldquo;{currentCard.sourceExcerpt}&rdquo;
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--text-muted)]">
                  <span>Rate recall below (1–4)</span>
                  {currentCard?.id && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRegenerate();
                      }}
                      disabled={regenerating}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-[var(--warm)] disabled:opacity-50"
                    >
                      <RefreshCw size={14} className={regenerating ? 'animate-spin' : ''} />
                      {regenerating ? 'Remaking…' : 'Remake card'}
                    </button>
                  )}
                </div>
              </div>
            </Motion.div>
          </Motion.div>
        )}
      </div>

      {isFlipped && (
        <>
          <Motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="hidden grid-cols-2 gap-3 sm:grid sm:grid-cols-4"
          >
            {ratingButtons.map(({ rating, icon: Icon, label, color, key }) => (
              <button
                key={rating}
                type="button"
                onClick={() => handleReview(rating)}
                className="glass-card flex min-h-[68px] flex-col items-center justify-center gap-2 px-3 py-3.5 transition-colors hover:bg-[var(--bg-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                style={{ borderColor: `${color}30` }}
              >
                <div className="flex items-center gap-2">
                  <Icon size={18} style={{ color }} />
                  <span className="text-sm font-semibold" style={{ color }}>
                    {label}
                  </span>
                </div>
                <kbd className="kbd-chip">{key}</kbd>
              </button>
            ))}
          </Motion.div>

          <div className="study-thumb-dock fixed inset-x-0 z-20 hidden border-t border-[var(--border)] bg-[rgba(255,255,255,0.96)] px-3 py-3 backdrop-blur-xl max-sm:block">
            <div className="mx-auto grid max-w-lg grid-cols-4 gap-2">
              {ratingButtons.map(({ rating, icon: Icon, label, color }) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => handleReview(rating)}
                  className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] active:scale-95"
                >
                  <Icon size={18} style={{ color }} />
                  <span className="text-[10px] font-semibold" style={{ color }}>
                    {label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="flex justify-center gap-3 sm:hidden">
        <button
          type="button"
          onClick={prevCard}
          disabled={currentIndex === 0}
          className="study-nav-control"
          aria-label="Previous card"
        >
          <ChevronLeft size={22} strokeWidth={2.25} />
        </button>
        <button
          type="button"
          onClick={() => setIsFlipped((prev) => !prev)}
          className="primary-button h-12 min-w-[7rem] px-4"
        >
          {isFlipped ? 'Question' : 'Flip'}
        </button>
        <button
          type="button"
          onClick={nextCard}
          className="study-nav-control"
          aria-label={currentIndex === shuffledCards.length - 1 ? 'Finish deck' : 'Next card'}
        >
          <ChevronRight size={22} strokeWidth={2.25} />
        </button>
      </div>

      <div className="hidden flex-wrap justify-center gap-3 sm:flex">
        <Motion.button
          type="button"
          aria-label="Previous card"
          onClick={prevCard}
          disabled={currentIndex === 0}
          className="secondary-button h-12 w-12 p-0 disabled:cursor-not-allowed disabled:opacity-50"
          whileHover={currentIndex !== 0 ? { scale: 1.05 } : {}}
          whileTap={currentIndex !== 0 ? { scale: 0.95 } : {}}
        >
          <ChevronLeft size={20} />
        </Motion.button>
        <Motion.button
          type="button"
          aria-label={isFlipped ? 'Show question' : 'Flip card'}
          onClick={() => setIsFlipped((prev) => !prev)}
          className="primary-button h-12 w-12 p-0"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <RotateCw size={20} />
        </Motion.button>
        <Motion.button
          type="button"
          aria-label={currentIndex === shuffledCards.length - 1 ? 'Finish deck' : 'Next card'}
          onClick={nextCard}
          className="secondary-button h-12 w-12 p-0"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <ChevronRight size={20} />
        </Motion.button>
      </div>
    </div>
  );
};

export default Flashcard;
