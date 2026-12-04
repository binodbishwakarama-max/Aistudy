import React, { useState } from 'react';
import { Brain, RotateCcw, Zap } from 'lucide-react';
import { playSound } from '../../utils/soundEngine';

const RetentionSimulator = () => {
  const [days, setDays] = useState(7);
  const [reviewCount, setReviewCount] = useState(1);

  const passiveRetention = Math.round(100 * Math.exp(-days / 4));
  const srsRetention = Math.min(
    98,
    Math.round(100 * Math.exp(-days / (15 * (reviewCount + 1)))) + reviewCount * 5
  );

  const handleSimulateReview = () => {
    setReviewCount((prev) => prev + 1);
    playSound('correct');
  };

  const handleReset = () => {
    setDays(7);
    setReviewCount(1);
    playSound('click');
  };

  return (
    <div className="w-full space-y-5 rounded-[var(--radius-xl)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5 text-left shadow-[var(--shadow-soft)] sm:space-y-6 sm:p-8">
      <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Brain size={18} className="text-[var(--text-primary)]" />
            <h3 className="font-heading text-base font-bold tracking-tight text-[var(--text-primary)] sm:text-lg">
              Forgetting Curve &amp; Spaced Review Simulator
            </h3>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Compare passive cramming against short spaced review checkpoints over 30 days.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[38px] items-center gap-1.5 self-start rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] sm:self-auto"
        >
          <RotateCcw size={12} />
          <span>Reset</span>
        </button>
      </div>

      {/* Range Slider */}
      <div className="space-y-3">
        <div className="flex items-center justify-between font-mono text-xs">
          <label
            htmlFor="retention-days-slider"
            className="font-semibold uppercase tracking-tight text-[var(--text-muted)]"
          >
            Time Elapsed: {days} Days
          </label>
          <span className="font-bold text-[var(--accent)]">
            {reviewCount} Spaced Review{reviewCount === 1 ? '' : 's'}
          </span>
        </div>

        <input
          id="retention-days-slider"
          type="range"
          min="1"
          max="30"
          value={days}
          onChange={(e) => {
            setDays(parseInt(e.target.value, 10));
            playSound('click');
          }}
          className="w-full cursor-pointer accent-[var(--text-primary)]"
        />

        <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
          <span>Day 1 (Lecture)</span>
          <span>Day 15 (Midterm)</span>
          <span>Day 30 (Final)</span>
        </div>
      </div>

      {/* Retention Comparison */}
      <div className="grid gap-3 pt-1 sm:grid-cols-2 sm:gap-4">
        <div className="space-y-2 rounded-[var(--radius-lg)] border border-[rgba(215,0,21,0.2)] bg-[var(--danger-soft)] p-4 sm:p-5">
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--danger)]">
            Passive Reading Only
          </div>
          <div className="font-heading text-3xl font-extrabold tracking-tight text-[var(--danger)] sm:text-4xl">
            {passiveRetention}%{' '}
            <span className="text-xs font-normal text-[var(--text-secondary)]">retained</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            By Day {days}, ~{100 - passiveRetention}% of raw notes are forgotten without recall practice.
          </p>
        </div>

        <div className="space-y-2 rounded-[var(--radius-lg)] border border-[rgba(36,138,61,0.22)] bg-[var(--success-soft)] p-4 sm:p-5">
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--success)]">
            Spaced Recall Reviews
          </div>
          <div className="font-heading text-3xl font-extrabold tracking-tight text-[var(--success)] sm:text-4xl">
            {srsRetention}%{' '}
            <span className="text-xs font-normal text-[var(--text-secondary)]">retained</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Rating hard cards brings them back sooner while mastered concepts space further out.
          </p>
        </div>
      </div>

      <div className="flex flex-col items-center justify-between gap-4 border-t border-[var(--border)] pt-4 sm:flex-row">
        <p className="font-mono text-xs text-[var(--text-muted)]">
          Add another spaced review checkpoint:
        </p>

        <button
          type="button"
          onClick={handleSimulateReview}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--text-primary)] px-6 py-2.5 text-xs font-semibold text-[var(--bg-elevated)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <Zap size={14} className="text-[var(--accent-light)]" />
          <span>Add Review Session</span>
        </button>
      </div>
    </div>
  );
};

export default RetentionSimulator;
