import React from 'react';
import { cn } from '../../utils/cn';

const HEADING_TAGS = {
  1: 'h1',
  2: 'h2',
  3: 'h3',
  4: 'h4',
  5: 'h5',
  6: 'h6',
};

const TONE_CLASSES = {
  default: 'border border-[var(--border)] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)]',
  subtle: 'border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]',
  danger: 'border border-[rgba(215,0,21,0.22)] bg-[var(--bg-elevated)] shadow-[var(--shadow-soft)]',
};

const ICON_TONE_CLASSES = {
  default: 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--accent)]',
  subtle: 'border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
  danger: 'border border-[rgba(215,0,21,0.2)] bg-[var(--danger-soft)] text-[var(--danger)]',
};

/**
 * Structured empty and recovery state container.
 * Adapted from 21st.dev (@sudharshanpanidev/empty-state, MIT License) for MindFlow.
 */
const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  headingLevel = 3,
  tone = 'default', // 'default' | 'subtle' | 'danger'
  compact = false,
  className = '',
}) => {
  const Heading = HEADING_TAGS[headingLevel] || 'h3';

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--radius-xl)] text-center',
        compact ? 'px-5 py-8 sm:px-6 sm:py-10' : 'px-6 py-12 sm:px-8 sm:py-14',
        TONE_CLASSES[tone] || TONE_CLASSES.default,
        className
      )}
    >
      {Icon && (
        <div
          aria-hidden="true"
          className={cn(
            'mb-4 flex h-12 w-12 items-center justify-center rounded-2xl',
            ICON_TONE_CLASSES[tone] || ICON_TONE_CLASSES.default
          )}
        >
          {React.isValidElement(Icon) ? Icon : <Icon size={22} />}
        </div>
      )}

      <Heading
        className={cn(
          'font-heading font-bold tracking-tight text-[var(--text-primary)]',
          compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
        )}
      >
        {title}
      </Heading>

      {description && (
        <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
          {description}
        </p>
      )}

      {(action || secondaryAction) && (
        <div className="mt-6 flex w-full flex-col items-center justify-center gap-2.5 sm:w-auto sm:flex-row">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
};

export default EmptyState;
