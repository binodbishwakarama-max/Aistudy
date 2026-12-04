import React from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { cn } from '../../utils/cn';

const STATUS_SR_LABEL = {
  complete: 'Completed',
  current: 'Current step',
  upcoming: 'Not started',
  error: 'Failed',
};

/**
 * Multi-step progress indicator with filled connectors and semantic status labels.
 * Adapted from 21st.dev (@adit-firdaus/steps, MIT License) for MindFlow.
 */
const Steps = ({
  items = [],
  current = 0,
  orientation = 'horizontal', // 'horizontal' | 'vertical'
  ariaLabel = 'Progress',
  className = '',
}) => {
  const getStatus = (index) =>
    items[index]?.status ||
    (index < current ? 'complete' : index === current ? 'current' : 'upcoming');

  const isVertical = orientation === 'vertical';

  return (
    <ol
      aria-label={ariaLabel}
      data-orientation={orientation}
      className={cn(
        'm-0 flex list-none p-0',
        isVertical ? 'flex-col' : 'flex-row items-start',
        className
      )}
    >
      {items.map((item, index) => {
        const status = getStatus(index);
        const isLast = index === items.length - 1;
        const isComplete = status === 'complete';
        const isCurrent = status === 'current';
        const isError = status === 'error';

        return (
          <li
            key={item.id || `${index}-${String(item.title)}`}
            aria-current={isCurrent ? 'step' : undefined}
            className={cn(
              'relative flex min-w-0',
              isVertical ? 'gap-3 pb-4 last:pb-0' : 'flex-1 flex-col items-start pr-2 last:pr-0'
            )}
          >
            {/* Track connector */}
            {!isLast && (
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none transition-colors duration-300',
                  isVertical
                    ? 'absolute bottom-0 left-[11px] top-6 w-[2px]'
                    : 'absolute left-6 right-0 top-[11px] h-[2px]',
                  isComplete ? 'bg-[var(--text-primary)]' : 'bg-[var(--border-strong)]'
                )}
              />
            )}

            {/* Step row */}
            <div className={cn('relative z-10 flex items-center gap-2.5', !isVertical && 'w-full')}>
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-all',
                  isComplete && 'bg-[var(--success)] text-white',
                  isCurrent &&
                    'bg-[var(--text-primary)] text-[var(--bg-elevated)] ring-4 ring-[var(--accent-glow)]',
                  isError && 'bg-[var(--danger)] text-white',
                  status === 'upcoming' &&
                    'border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                )}
              >
                {item.icon ? (
                  item.icon
                ) : isComplete ? (
                  <Check size={12} strokeWidth={2.5} />
                ) : isError ? (
                  <AlertCircle size={12} />
                ) : (
                  index + 1
                )}
              </span>

              {isVertical && (
                <div className="min-w-0">
                  <div
                    className={cn(
                      'text-xs font-medium leading-snug',
                      isCurrent || isComplete
                        ? 'text-[var(--text-primary)]'
                        : isError
                          ? 'text-[var(--danger)]'
                          : 'text-[var(--text-muted)]'
                    )}
                  >
                    {item.title}
                  </div>
                  {item.description && (
                    <div className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                      {item.description}
                    </div>
                  )}
                </div>
              )}
            </div>

            {!isVertical && (
              <div className="mt-2 pr-1 sm:pr-2">
                <div
                  className={cn(
                    'text-[10px] font-semibold leading-tight [overflow-wrap:anywhere] sm:text-[11px]',
                    isCurrent || isComplete
                      ? 'text-[var(--text-primary)]'
                      : isError
                        ? 'text-[var(--danger)]'
                        : 'text-[var(--text-muted)]'
                  )}
                >
                  {item.title}
                </div>
                {item.description && (
                  <div className="mt-0.5 hidden text-[11px] leading-snug text-[var(--text-muted)] sm:block">
                    {item.description}
                  </div>
                )}
              </div>
            )}

            <span className="sr-only">{STATUS_SR_LABEL[status] || STATUS_SR_LABEL.upcoming}</span>
          </li>
        );
      })}
    </ol>
  );
};

export default Steps;
