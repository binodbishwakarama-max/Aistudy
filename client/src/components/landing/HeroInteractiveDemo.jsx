import React, { useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { BarChart3, BookOpen, Brain, Check, RotateCw } from 'lucide-react';
import { playSound } from '../../utils/soundEngine';
import StudyTabs from '../ui/StudyTabs';

const SAMPLE_CARD = {
  question: 'What is the CAP Theorem in Distributed Systems?',
  answer:
    'Any distributed data store can simultaneously provide at most two of three guarantees: Consistency (every read receives the latest write), Availability (every request gets a non-error response), and Partition Tolerance (continues operating across network drops).',
  explanation:
    'During a network partition, a system must choose between Consistency (rejecting writes) and Availability (serving potentially stale state).',
};

const SAMPLE_QUIZ = {
  question:
    'In database systems, which ACID property guarantees that all operations within a transaction complete or none do?',
  options: ['Atomicity', 'Consistency', 'Isolation', 'Durability'],
  correctIndex: 0,
  explanation:
    "Atomicity ensures that a transaction executes as a single 'all-or-nothing' unit of work.",
};

const PREVIEW_TABS = [
  { id: 'flashcard', label: 'Cards', icon: BookOpen },
  { id: 'quiz', label: 'Quiz', icon: Brain },
  { id: 'heatmap', label: 'Heatmap', icon: BarChart3 },
];

const HeroInteractiveDemo = () => {
  const [activeTab, setActiveTab] = useState('flashcard');
  const [isFlipped, setIsFlipped] = useState(false);
  const [selectedOption, setSelectedOption] = useState(null);

  const handleFlip = () => {
    setIsFlipped((prev) => !prev);
    playSound('cardFlip');
  };

  const handleRate = (type) => {
    playSound(type === 'easy' || type === 'good' ? 'correct' : 'click');
    window.setTimeout(() => {
      setIsFlipped(false);
    }, 550);
  };

  const handleQuizOption = (idx) => {
    setSelectedOption(idx);
    playSound(idx === SAMPLE_QUIZ.correctIndex ? 'correct' : 'incorrect');
  };

  return (
    <div className="w-full overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-[var(--shadow-raised)]">
      {/* Structured Specimen Header */}
      <div className="flex flex-col gap-3 border-b border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <span>Interactive Preview</span>
          <span aria-hidden="true">·</span>
          <span className="text-[var(--text-secondary)]">Distributed Systems</span>
        </div>

        <StudyTabs
          variant="pill"
          ariaLabel="Preview study mode"
          tabs={PREVIEW_TABS}
          value={activeTab}
          onChange={(tab) => {
            setActiveTab(tab);
            playSound('click');
          }}
        />
      </div>

      {/* Main Specimen Canvas */}
      <div className="flex min-h-[270px] items-center justify-center p-4 sm:min-h-[310px] sm:p-6 md:p-7">
        <AnimatePresence mode="wait">
          {activeTab === 'flashcard' && (
            <Motion.div
              key="flashcard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-lg"
            >
              <div
                role="button"
                tabIndex={0}
                aria-label={isFlipped ? 'Flashcard answer shown, activate to flip back' : 'Flashcard question, activate to reveal answer'}
                onClick={handleFlip}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handleFlip();
                  }
                }}
                className="group cursor-pointer rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5 text-left transition-colors hover:border-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-muted)]">
                  <span>CARD 1 OF 12 · SYSTEMS</span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <RotateCw size={12} />
                    <span>{isFlipped ? 'Flip back' : 'Click to flip'}</span>
                  </span>
                </div>

                <div className="my-5 min-h-[96px]">
                  {!isFlipped ? (
                    <div>
                      <h4 className="text-base font-bold leading-snug tracking-tight text-[var(--text-primary)] sm:text-lg">
                        {SAMPLE_CARD.question}
                      </h4>
                      <p className="mt-2.5 text-xs text-[var(--text-muted)]">
                        Recall the core trade-off before flipping.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                        Answer
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--text-primary)] sm:text-sm">
                        {SAMPLE_CARD.answer}
                      </p>
                    </div>
                  )}
                </div>

                {isFlipped && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3.5"
                  >
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      RATE RECALL:
                    </span>
                    <div className="flex gap-2">
                      {[
                        {
                          label: 'Hard',
                          type: 'hard',
                          className:
                            'border-[rgba(215,0,21,0.28)] bg-[var(--danger-soft)] text-[var(--danger)]',
                        },
                        {
                          label: 'Good',
                          type: 'good',
                          className:
                            'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]',
                        },
                        {
                          label: 'Easy',
                          type: 'easy',
                          className:
                            'border-[rgba(36,138,61,0.28)] bg-[var(--success-soft)] text-[var(--success)]',
                        },
                      ].map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => handleRate(item.type)}
                          className={`min-h-[34px] rounded-full border px-3.5 py-1 text-xs font-semibold transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${item.className}`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Motion.div>
          )}

          {activeTab === 'quiz' && (
            <Motion.div
              key="quiz"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-lg space-y-4 text-left"
            >
              <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
                <span>QUIZ PREVIEW · QUESTION 1/1</span>
                <span className="font-semibold text-[var(--text-primary)]">MULTIPLE CHOICE</span>
              </div>

              <h4 className="text-sm font-bold leading-snug tracking-tight text-[var(--text-primary)] sm:text-base">
                {SAMPLE_QUIZ.question}
              </h4>

              <div role="radiogroup" aria-label="Sample quiz options" className="space-y-2">
                {SAMPLE_QUIZ.options.map((option, idx) => {
                  const isCorrect = idx === SAMPLE_QUIZ.correctIndex;
                  const isSelected = selectedOption === idx;
                  let stateStyle =
                    'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]';
                  if (selectedOption !== null) {
                    if (isCorrect) {
                      stateStyle =
                        'border-[rgba(36,138,61,0.35)] bg-[var(--success-soft)] text-[var(--text-primary)] font-semibold';
                    } else if (isSelected) {
                      stateStyle =
                        'border-[rgba(215,0,21,0.3)] bg-[var(--danger-soft)] text-[var(--danger)]';
                    } else {
                      stateStyle =
                        'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] opacity-55';
                    }
                  }

                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleQuizOption(idx)}
                      className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${stateStyle}`}
                    >
                      <span className="flex items-center gap-2.5">
                        <kbd className="kbd-chip">{idx + 1}</kbd>
                        <span>{option}</span>
                      </span>
                      {selectedOption !== null && isCorrect && (
                        <Check size={14} className="text-[var(--success)]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <p className="rounded-lg bg-[var(--bg-surface)] px-3 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Explanation:</strong>{' '}
                  {SAMPLE_QUIZ.explanation}
                </p>
              )}
            </Motion.div>
          )}

          {activeTab === 'heatmap' && (
            <Motion.div
              key="heatmap"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-lg space-y-4 text-left"
            >
              <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
                <span>STUDY HEATMAP · LAST 84 DAYS</span>
                <span className="font-bold text-[var(--text-primary)]">14 DAY STREAK</span>
              </div>

              <div className="grid grid-cols-7 gap-1 sm:grid-cols-12 sm:gap-1.5">
                {Array.from({ length: 84 }).map((_, i) => {
                  const intensity =
                    i % 7 === 0 || i % 5 === 0 ? 3 : i % 3 === 0 ? 2 : i % 2 === 0 ? 1 : 0;
                  const bgMap = [
                    'bg-[var(--bg-surface)] border border-[var(--border)]',
                    'bg-[rgba(0,113,227,0.2)]',
                    'bg-[rgba(0,113,227,0.5)]',
                    'bg-[var(--text-primary)]',
                  ];
                  return (
                    <div
                      key={i}
                      className={`h-4 w-full rounded-sm ${bgMap[intensity]}`}
                      title={`Day ${i + 1}: ${intensity * 15} cards reviewed`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 font-mono text-[11px] text-[var(--text-muted)]">
                <span>Less active</span>
                <div className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[var(--border)] bg-[var(--bg-surface)]" />
                  <span className="h-2.5 w-2.5 rounded-sm bg-[rgba(0,113,227,0.2)]" />
                  <span className="h-2.5 w-2.5 rounded-sm bg-[rgba(0,113,227,0.5)]" />
                  <span className="h-2.5 w-2.5 rounded-sm bg-[var(--text-primary)]" />
                </div>
                <span>More active</span>
              </div>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default HeroInteractiveDemo;
