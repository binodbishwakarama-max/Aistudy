import React, { useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import Steps from './Steps';

const STUDY_TIPS = [
  'Testing yourself builds stronger recall than re-reading highlighted notes.',
  'Short, spaced review sessions help transfer key facts into long-term memory.',
  'Explaining why an answer is right strengthens exam recall under pressure.',
  'Reviewing missed cards sooner keeps weak topics from piling up.',
];

const ProgressiveLoader = ({
  title = 'Generating Study Set',
  subtitle = '',
  steps = [
    'Analyzing study notes and key terms...',
    'Extracting core concepts and definitions...',
    'Drafting active-recall items and distractors...',
    'Preparing your study session...',
  ],
  estimatedTimeMs = 15000,
  children,
}) => {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  const [tipIndex, setTipIndex] = useState(0);

  const safeSteps = Array.isArray(steps) && steps.length > 0 ? steps : ['Preparing study session...'];

  useEffect(() => {
    const tickTimer = window.setInterval(() => {
      setNow(Date.now());
    }, 250);

    const tipTimer = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % STUDY_TIPS.length);
    }, 5000);

    return () => {
      window.clearInterval(tickTimer);
      window.clearInterval(tipTimer);
    };
  }, []);

  const elapsedMs = Math.max(0, now - startedAt);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const ratio = Math.min(1, elapsedMs / Math.max(4000, estimatedTimeMs));
  const easedProgress = ratio < 1
    ? 8 + 84 * (1 - Math.pow(1 - ratio, 2))
    : 92 + Math.min(4, Math.floor((elapsedMs - estimatedTimeMs) / 4000));
  const progress = Math.min(96, Math.round(easedProgress));

  const currentStepIndex = Math.min(
    safeSteps.length - 1,
    Math.floor(Math.min(0.999, ratio) * safeSteps.length)
  );

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center space-y-6 py-6 sm:py-8"
    >
      <div className="w-full">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs font-semibold text-[var(--text-muted)]">
          <span className="uppercase tracking-wider text-[var(--text-primary)]">{title}</span>
          <span>
            {elapsedSeconds}s elapsed · {progress}%
          </span>
        </div>

        {subtitle && (
          <p className="mb-2.5 truncate text-xs text-[var(--text-secondary)]">
            {subtitle}
          </p>
        )}

        <div
          className="h-1.5 w-full overflow-hidden rounded-full border border-[var(--border)] bg-[var(--bg-surface)]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label={title}
        >
          <Motion.div
            className="h-full rounded-full bg-[var(--text-primary)]"
            initial={{ width: '8%' }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          />
        </div>
      </div>

      <div className="w-full rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] sm:p-6">
        <div className="mb-4 flex items-center justify-between border-b border-[var(--border)] pb-3 text-xs text-[var(--text-muted)]">
          <span className="font-medium text-[var(--text-primary)]">
            {safeSteps[currentStepIndex]}
          </span>
          <span className="font-mono">
            Step {currentStepIndex + 1}/{safeSteps.length}
          </span>
        </div>

        <Steps
          items={safeSteps.map((stepText) => ({ title: stepText }))}
          current={currentStepIndex}
          orientation="vertical"
          ariaLabel={`${title} progress steps`}
          className="mb-5"
        />

        {children || (
          <div className="space-y-3 border-t border-[var(--border)] pt-4" aria-hidden="true">
            <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--border)]" />
            <div className="h-3.5 w-1/2 animate-pulse rounded bg-[var(--border)] opacity-60" />
            <div className="grid gap-2 pt-2 sm:grid-cols-2">
              <div className="h-10 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)]" />
              <div className="h-10 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)]" />
            </div>
          </div>
        )}
      </div>

      <div className="w-full px-4 text-center">
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          {elapsedSeconds >= 18
            ? 'Larger notes can take up to 30 seconds while cards are structured and saved.'
            : STUDY_TIPS[tipIndex]}
        </p>
      </div>
    </div>
  );
};

export default ProgressiveLoader;
