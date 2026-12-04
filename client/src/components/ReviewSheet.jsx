import React from 'react';
import { FileText, HelpCircle, Layers, Quote } from 'lucide-react';
import Button from './ui/Button';
import EmptyState from './ui/EmptyState';

const ReviewSheet = ({ flashcards, onStartFlashcards, onStartQuiz }) => {
  if (!flashcards || flashcards.length === 0) {
    return (
      <EmptyState
        tone="subtle"
        icon={FileText}
        title="No content to review yet"
        description="Generate flashcards first to build a structured question-and-answer review sheet."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-4 rounded-[24px] bg-[var(--bg-elevated)] p-6 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-xl font-semibold text-[var(--text-primary)]">
            <FileText size={20} className="text-[var(--accent)]" />
            Quick review sheet ({flashcards.length})
          </h3>
          <p className="mt-1.5 text-sm leading-6 text-[var(--text-secondary)]">
            Scan key questions, answers, and explanations before testing yourself.
          </p>
        </div>

        {(onStartFlashcards || onStartQuiz) && (
          <div className="flex flex-wrap gap-2">
            {onStartFlashcards && (
              <Button size="sm" leftIcon={Layers} onClick={onStartFlashcards}>
                Study flashcards
              </Button>
            )}
            {onStartQuiz && (
              <Button size="sm" variant="secondary" leftIcon={HelpCircle} onClick={onStartQuiz}>
                Take quiz
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-3">
        {flashcards.map((card, index) => (
          <div key={card.id || index} className="glass-card p-5">
            <div className="flex items-start gap-4">
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-sm font-semibold text-[var(--text-secondary)]">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-2.5">
                <h4 className="text-base font-semibold text-[var(--text-primary)]">
                  {card.question}
                </h4>
                <div className="border-l-2 border-[var(--border-accent)] pl-4 text-sm leading-7 text-[var(--text-secondary)]">
                  {card.answer}
                </div>
                {card.explanation && (
                  <p className="rounded-[var(--radius-md)] bg-[var(--bg-surface)] px-3 py-2 text-xs leading-6 text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">Why it matters: </span>
                    {card.explanation}
                  </p>
                )}
                {(card.sourceSection || card.sourceExcerpt) && (
                  <div className="flex items-start gap-2 pt-1 text-xs text-[var(--text-muted)]">
                    <Quote size={12} className="mt-1 flex-shrink-0 text-[var(--accent)]" />
                    <div>
                      {card.sourceSection && (
                        <span className="font-medium text-[var(--accent)]">
                          {card.sourceSection}
                          {card.sourceExcerpt ? ': ' : ''}
                        </span>
                      )}
                      {card.sourceExcerpt && <span className="italic">&ldquo;{card.sourceExcerpt}&rdquo;</span>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ReviewSheet;
