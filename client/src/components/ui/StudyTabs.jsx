import React, { useId, useRef, useState } from 'react';
import { cn } from '../../utils/cn';

/**
 * Accessible tab strip with roving focus and arrow-key navigation.
 * Adapted from 21st.dev (@haassiib/tabs-roving-focus, MIT License) for MindFlow.
 */
const StudyTabs = ({
  tabs = [],
  value,
  defaultValue,
  onChange,
  ariaLabel = 'Section tabs',
  variant = 'underline', // 'underline' | 'pill'
  className = '',
  tabListClassName = '',
  children,
}) => {
  const baseId = useId();
  const [internalValue, setInternalValue] = useState(defaultValue ?? tabs[0]?.id);
  const activeId = value !== undefined ? value : internalValue;
  const tabRefs = useRef({});

  const selectTab = (id) => {
    if (value === undefined) {
      setInternalValue(id);
    }
    onChange?.(id);
  };

  const handleKeyDown = (event) => {
    const enabledTabs = tabs.filter((tab) => !tab.disabled);
    if (enabledTabs.length === 0) return;

    const currentIndex = enabledTabs.findIndex((tab) => tab.id === activeId);
    if (currentIndex === -1) return;

    let nextIndex = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % enabledTabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + enabledTabs.length) % enabledTabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = enabledTabs.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = enabledTabs[nextIndex];
    selectTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  const isPill = variant === 'pill';

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={handleKeyDown}
        className={cn(
          isPill
            ? 'inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[var(--border)] bg-[var(--bg-surface)] p-1'
            : 'flex items-center gap-1 overflow-x-auto border-b border-[var(--border)]',
          tabListClassName
        )}
      >
        {tabs.map((tab) => {
          const isSelected = tab.id === activeId;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={children ? `${baseId}-panel-${tab.id}` : undefined}
              tabIndex={isSelected ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => selectTab(tab.id)}
              className={cn(
                'inline-flex flex-shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40',
                isPill
                  ? cn(
                      'min-h-[38px] rounded-full px-3.5 py-1.5 text-xs',
                      isSelected
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm ring-1 ring-[var(--border)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    )
                  : cn(
                      '-mb-px min-h-[44px] border-b-2 px-4 py-2.5 text-xs uppercase tracking-wider',
                      isSelected
                        ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                    )
              )}
            >
              {Icon && <Icon size={14} aria-hidden="true" />}
              <span>{tab.label}</span>
              {tab.badge != null && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none',
                    isSelected
                      ? 'bg-[var(--bg-strong)] text-[var(--accent)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {children && (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${activeId}`}
          aria-labelledby={`${baseId}-tab-${activeId}`}
          className="min-h-0 flex-1 pt-5 focus:outline-none"
        >
          {children(activeId)}
        </div>
      )}
    </div>
  );
};

export default StudyTabs;
