import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useGamification } from '../context/GamificationContext';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Brain,
  Check,
  ChevronDown,
  Clock,
  Layers,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Tag,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { generateAdaptiveQuiz, submitAdaptiveResults } from '../services/api';
import { toast } from 'react-hot-toast';
import { getFriendlyErrorMessage } from '../utils/errorHandler';
import { playSound } from '../utils/soundEngine';
import ProgressiveLoader from './ui/ProgressiveLoader';

const DIFFICULTY_COLORS = {
  foundational: {
    bg: 'rgba(24,128,56,0.08)',
    border: 'rgba(24,128,56,0.25)',
    text: 'var(--success)',
    label: 'Foundational',
  },
  balanced: {
    bg: 'rgba(66,133,244,0.08)',
    border: 'rgba(66,133,244,0.25)',
    text: 'var(--accent)',
    label: 'Balanced',
  },
  advanced: {
    bg: 'rgba(234,134,0,0.08)',
    border: 'rgba(234,134,0,0.25)',
    text: 'var(--warm)',
    label: 'Advanced',
  },
};

const CONSECUTIVE_WRONG_THRESHOLD = 3;

const AdaptiveQuiz = ({ onReviewFlashcards = null }) => {
  const [phase, setPhase] = useState('idle'); // idle | loading | playing | adapting | results
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [loadError, setLoadError] = useState(null);

  const [consecutiveWrong, setConsecutiveWrong] = useState(0);
  const [difficultyShifts, setDifficultyShifts] = useState(0);
  const [currentDifficulty, setCurrentDifficulty] = useState('balanced');

  const [submissionResult, setSubmissionResult] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [questionTimes, setQuestionTimes] = useState([]);
  const startTimeRef = useRef(null);
  const adaptingTimerRef = useRef(null);

  const { addXP, updateStreak } = useGamification();
  const currentQuestion = questions[currentIndex];

  useEffect(() => () => {
    if (adaptingTimerRef.current) {
      window.clearTimeout(adaptingTimerRef.current);
    }
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    startTimeRef.current = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [currentIndex, phase]);

  const startQuiz = async () => {
    setLoadError(null);
    setPhase('loading');
    try {
      const data = await generateAdaptiveQuiz(10);
      setQuestions(data.questions || []);
      setCurrentIndex(0);
      setScore(0);
      setAnswers([]);
      setConsecutiveWrong(0);
      setDifficultyShifts(0);
      setCurrentDifficulty('balanced');
      setQuestionTimes([]);
      setSelectedOption(null);
      setIsAnswered(false);
      setElapsedSeconds(0);
      setPhase('playing');
    } catch (error) {
      const message = getFriendlyErrorMessage(
        error,
        'Failed to generate adaptive quiz. Make sure you have saved flashcards first.'
      );
      setLoadError(message);
      toast.error(message);
      setPhase('idle');
    }
  };

  const handleOptionClick = useCallback((index) => {
    if (isAnswered || !currentQuestion) return;

    const timeTaken = elapsedSeconds;
    const isCorrect = index === currentQuestion.correctIndex;

    setQuestionTimes((prev) => [...prev, timeTaken]);
    setSelectedOption(index);
    setIsAnswered(true);

    const answer = {
      topic: currentQuestion.topic || 'General',
      correct: isCorrect,
      difficulty: currentQuestion.difficulty || 'balanced',
    };
    setAnswers((prev) => [...prev, answer]);

    if (isCorrect) {
      setScore((prev) => prev + 1);
      setConsecutiveWrong(0);
      addXP(15);
      playSound('correct');
    } else {
      addXP(3);
      playSound('incorrect');
      const newStreak = consecutiveWrong + 1;
      setConsecutiveWrong(newStreak);

      if (newStreak >= CONSECUTIVE_WRONG_THRESHOLD && currentDifficulty !== 'foundational') {
        setDifficultyShifts((prev) => prev + 1);
        setCurrentDifficulty((prev) => (prev === 'advanced' ? 'balanced' : 'foundational'));
        setPhase('adapting');
        if (adaptingTimerRef.current) {
          window.clearTimeout(adaptingTimerRef.current);
        }
        adaptingTimerRef.current = window.setTimeout(() => setPhase('playing'), 1600);
      }
    }
  }, [isAnswered, currentQuestion, elapsedSeconds, addXP, consecutiveWrong, currentDifficulty]);

  const nextQuestion = useCallback(async () => {
    if (currentIndex < questions.length - 1) {
      setElapsedSeconds(0);
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      setIsAnswered(false);
      return;
    }

    setPhase('loading');
    updateStreak();

    try {
      const result = await submitAdaptiveResults(answers);
      setSubmissionResult(result);
      addXP(result.xpEarned || 50);

      if (result.accuracy >= 70) {
        confetti({ particleCount: 150, spread: 100, origin: { y: 0.6 } });
      }
    } catch {
      toast.error('Unable to sync results to server right now, showing your local score.');
      setSubmissionResult({
        accuracy: Math.round((score / Math.max(1, questions.length)) * 100),
        xpEarned: 50,
        topicScores: [],
        summary: {
          totalQuestions: questions.length,
          correctAnswers: score,
          topicsUpdated: 0,
        },
      });
    }
    setPhase('results');
  }, [currentIndex, questions.length, updateStreak, answers, addXP, score]);

  useEffect(() => {
    if (phase !== 'playing') return undefined;

    const handleKeyDown = (event) => {
      const target = event.target;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT'
      ) {
        return;
      }

      if (!isAnswered && event.key >= '1' && event.key <= '4') {
        const optionIndex = Number(event.key) - 1;
        if (optionIndex < (currentQuestion?.options?.length || 0)) {
          event.preventDefault();
          handleOptionClick(optionIndex);
        }
        return;
      }

      if (isAnswered && (event.key === 'Enter' || event.key === 'ArrowRight')) {
        event.preventDefault();
        nextQuestion();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, isAnswered, currentQuestion, handleOptionClick, nextQuestion]);

  if (phase === 'idle') {
    return (
      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex min-h-[420px] flex-col items-center justify-center px-2 text-center"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[rgba(66,133,244,0.1)]">
          <Brain size={30} className="text-[var(--accent)]" />
        </div>
        <h2 className="font-heading mt-6 text-2xl font-bold tracking-tight sm:text-3xl">
          Adaptive Practice Drill
        </h2>
        <p className="mt-3 max-w-lg text-sm leading-7 text-[var(--text-secondary)] sm:text-base">
          Generates 10 targeted multiple-choice questions weighted toward weaker topics in your saved library and steps difficulty down if you miss several in a row.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {Object.entries(DIFFICULTY_COLORS).map(([key, val]) => (
            <span
              key={key}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
              style={{ background: val.bg, border: `1px solid ${val.border}`, color: val.text }}
            >
              {val.label}
            </span>
          ))}
        </div>

        {loadError && (
          <div
            role="alert"
            className="mt-5 flex max-w-md items-start gap-2 rounded-[var(--radius-md)] border border-[rgba(215,0,21,0.2)] bg-[var(--danger-soft)] px-4 py-3 text-left text-xs text-[var(--danger)]"
          >
            <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        <button
          type="button"
          onClick={startQuiz}
          className="primary-button mt-7 justify-center px-8"
        >
          {loadError ? <RotateCcw size={16} /> : <Zap size={18} />}
          <span>{loadError ? 'Retry adaptive quiz' : 'Start adaptive quiz (10 questions)'}</span>
        </button>
      </Motion.div>
    );
  }

  if (phase === 'loading') {
    return (
      <ProgressiveLoader
        title="Generating Adaptive Quiz"
        estimatedTimeMs={14000}
        steps={[
          'Checking weak topics and due weights in your library...',
          'Selecting targeted concepts for practice...',
          'Writing active-recall questions across difficulty tiers...',
          'Ordering your 10-question adaptive drill...',
        ]}
      />
    );
  }

  if (phase === 'adapting') {
    return (
      <Motion.div
        role="status"
        aria-live="polite"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex min-h-[420px] flex-col items-center justify-center text-center"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[rgba(234,134,0,0.1)]">
          <ChevronDown size={32} className="text-[var(--warm)]" />
        </div>
        <h3 className="font-heading mt-5 text-2xl font-bold">Adjusting difficulty</h3>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Shifting to <strong>{currentDifficulty}</strong> questions to reinforce fundamentals.
        </p>
      </Motion.div>
    );
  }

  if (phase === 'results' && submissionResult) {
    const { accuracy, xpEarned, topicScores, summary } = submissionResult;
    const totalTime = questionTimes.reduce((sum, v) => sum + v, 0);
    const avgTime = questionTimes.length ? Math.floor(totalTime / questionTimes.length) : 0;

    return (
      <Motion.div
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="mx-auto max-w-lg"
      >
        <div className="space-y-5">
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--warm-soft)] text-[var(--warm)]">
              <Trophy size={30} />
            </div>
            <h2 className="font-heading mt-5 text-2xl font-bold">Adaptive drill complete</h2>
            <div className="mt-3 text-5xl font-semibold tracking-tight text-[var(--accent)]">
              {accuracy}%
            </div>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {summary.correctAnswers} of {summary.totalQuestions} correct · +{xpEarned} XP earned
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[var(--bg-elevated)] p-3 text-center">
              <div className="text-xs text-[var(--text-muted)]">Time</div>
              <div className="mt-1 text-sm font-semibold">
                {Math.floor(totalTime / 60)}m {totalTime % 60}s
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--bg-elevated)] p-3 text-center">
              <div className="text-xs text-[var(--text-muted)]">Avg/Q</div>
              <div className="mt-1 text-sm font-semibold">{avgTime}s</div>
            </div>
            <div className="rounded-2xl bg-[var(--bg-elevated)] p-3 text-center">
              <div className="text-xs text-[var(--text-muted)]">Shifts</div>
              <div className="mt-1 text-sm font-semibold">{difficultyShifts}</div>
            </div>
          </div>

          {topicScores && topicScores.length > 0 && (
            <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <BarChart3 size={16} className="text-[var(--accent)]" />
                Topic mastery
              </div>
              <div className="mt-3 space-y-2.5">
                {topicScores.map((ts) => (
                  <div key={ts.topic}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-secondary)]">{ts.topic}</span>
                      <span className="font-mono font-medium text-[var(--text-primary)]">
                        {Math.round(ts.score * 100)}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.round(ts.score * 100)}%`,
                          background:
                            ts.score >= 0.7
                              ? 'var(--success)'
                              : ts.score >= 0.4
                                ? 'var(--accent)'
                                : 'var(--danger)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                setPhase('idle');
                setSubmissionResult(null);
              }}
              className="primary-button flex-1 justify-center"
            >
              <RefreshCw size={16} />
              <span>Run another drill</span>
            </button>
            {onReviewFlashcards && (
              <button
                type="button"
                onClick={onReviewFlashcards}
                className="secondary-button flex-1 justify-center"
              >
                <Layers size={16} />
                <span>Review flashcards</span>
              </button>
            )}
          </div>
        </div>
      </Motion.div>
    );
  }

  if (!currentQuestion) return null;

  const progress = ((currentIndex + 1) / questions.length) * 100;
  const diffStyle = DIFFICULTY_COLORS[currentQuestion.difficulty] || DIFFICULTY_COLORS.balanced;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
            style={{ background: diffStyle.bg, border: `1px solid ${diffStyle.border}`, color: diffStyle.text }}
          >
            <Sparkles size={12} />
            {diffStyle.label}
          </span>
          {currentQuestion.topic && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
              <Tag size={12} />
              {currentQuestion.topic}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="info-chip font-mono">
            {currentIndex + 1} / {questions.length}
          </div>
          <div className="info-chip">
            <Clock size={14} className="text-[var(--accent)]" />
            <span className="font-mono">{elapsedSeconds}s</span>
          </div>
          <div className="hidden items-center gap-1.5 text-xs text-[var(--text-muted)] sm:flex">
            <kbd className="kbd-chip">1–4</kbd>
            <span>answer</span>
            <span>·</span>
            <kbd className="kbd-chip">↵</kbd>
            <span>next</span>
          </div>
        </div>
      </div>

      <div
        className="h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]"
        role="progressbar"
        aria-label="Adaptive quiz progress"
        aria-valuemin={1}
        aria-valuemax={questions.length}
        aria-valuenow={currentIndex + 1}
      >
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      {consecutiveWrong > 0 && consecutiveWrong < CONSECUTIVE_WRONG_THRESHOLD && (
        <Motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 rounded-xl border border-[rgba(234,134,0,0.2)] bg-[rgba(234,134,0,0.06)] px-3 py-2 text-xs text-[var(--warm)]"
        >
          <Zap size={14} />
          <span>
            {CONSECUTIVE_WRONG_THRESHOLD - consecutiveWrong} more miss
            {CONSECUTIVE_WRONG_THRESHOLD - consecutiveWrong > 1 ? 'es' : ''} will step difficulty down
          </span>
        </Motion.div>
      )}

      <AnimatePresence mode="wait">
        <Motion.div
          key={currentIndex}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
        >
          <h3 className="font-heading [overflow-wrap:anywhere] text-lg font-bold leading-7 text-[var(--text-primary)] sm:text-2xl sm:leading-10">
            {currentQuestion.question}
          </h3>

          <div role="radiogroup" aria-label="Answer options" className="mt-5 space-y-2.5">
            {currentQuestion.options.map((option, index) => {
              const isSelected = selectedOption === index;
              const isCorrectChoice = index === currentQuestion.correctIndex;
              let stateStyles =
                'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]';

              if (isAnswered) {
                if (isCorrectChoice) {
                  stateStyles =
                    'border-[rgba(36,138,61,0.35)] bg-[var(--success-soft)] text-[var(--text-primary)]';
                } else if (isSelected) {
                  stateStyles =
                    'border-[rgba(215,0,21,0.3)] bg-[var(--danger-soft)] text-[var(--danger)]';
                } else {
                  stateStyles = 'border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-muted)] opacity-65';
                }
              }

              return (
                <button
                  key={index}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => handleOptionClick(index)}
                  disabled={isAnswered}
                  className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:px-4 sm:py-3.5 ${stateStyles}`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <kbd className="kbd-chip mt-0.5 flex-shrink-0">{index + 1}</kbd>
                    <span className="min-w-0 [overflow-wrap:anywhere] text-sm font-medium leading-6 sm:text-base">{option}</span>
                  </div>
                  {isAnswered && isCorrectChoice && (
                    <Check className="flex-shrink-0 text-[var(--success)]" size={18} />
                  )}
                  {isAnswered && isSelected && !isCorrectChoice && (
                    <X className="flex-shrink-0 text-[var(--danger)]" size={18} />
                  )}
                </button>
              );
            })}
          </div>

          {isAnswered && currentQuestion.explanation && (
            <Motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-5 rounded-2xl bg-[var(--bg-elevated)] p-4"
            >
              <p className="text-sm leading-7 text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">Explanation: </span>
                {currentQuestion.explanation}
              </p>
            </Motion.div>
          )}
        </Motion.div>
      </AnimatePresence>

      {isAnswered && (
        <Motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex justify-end"
        >
          <Motion.button
            type="button"
            onClick={nextQuestion}
            className="primary-button w-full justify-center px-6 sm:w-auto"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {currentIndex < questions.length - 1 ? 'Next question' : 'See results'}
            <ArrowRight size={18} />
          </Motion.button>
        </Motion.div>
      )}
    </div>
  );
};

export default AdaptiveQuiz;
