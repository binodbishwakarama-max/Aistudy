import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Layers, HelpCircle, UserPlus } from 'lucide-react';
import { BRAND } from '../config/brand';
import BrandMark from './BrandMark';
import Button from './ui/Button';

const DemoBanner = () => {
  const location = useLocation();
  const isCardsActive = location.pathname === '/demo/flashcards' || location.pathname === '/demo';
  const isQuizActive = location.pathname === '/demo/quizzes';

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg-elevated)]/95 pt-[var(--safe-area-top)] px-[max(0.75rem,var(--safe-area-left))] pr-[max(0.75rem,var(--safe-area-right))] backdrop-blur-md sm:px-6">
      <div className="mx-auto flex min-h-[3.5rem] max-w-6xl items-center justify-between gap-2 py-2 sm:gap-4">
        {/* Left: Brand & Demo Indicator */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link to="/" className="flex min-h-[44px] min-w-0 items-center gap-2">
            <BrandMark />
            <span className="truncate font-heading text-base font-bold tracking-tight text-[var(--text-primary)]">
              MindFlow
            </span>
          </Link>
          <span className="rounded-full bg-[var(--bg-strong)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)] sm:px-2.5 sm:text-xs">
            Demo
          </span>
        </div>

        {/* Navigation Links (desktop & tablet inline, compact segmented row on narrow <480px) */}
        <nav className="flex flex-shrink-0 items-center gap-1 sm:gap-3" aria-label="Demo navigation">
          <Link
            to="/demo/flashcards"
            className={`hidden min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors min-[480px]:inline-flex ${
              isCardsActive
                ? 'bg-[var(--bg-strong)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
            }`}
          >
            <Layers size={14} />
            <span>Cards</span>
          </Link>

          <Link
            to="/demo/quizzes"
            className={`hidden min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors min-[480px]:inline-flex ${
              isQuizActive
                ? 'bg-[var(--bg-strong)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
            }`}
          >
            <HelpCircle size={14} />
            <span>Quiz</span>
          </Link>

          <Link to="/register" className="ml-0.5 sm:ml-2">
            <Button size="sm" rightIcon={UserPlus} className="!px-3 shadow-sm sm:!px-4">
              Sign up
            </Button>
          </Link>
        </nav>
      </div>

      {/* Narrow-viewport (<480px) top mode switcher avoids bottom bar covering study controls */}
      <nav
        className="mx-auto flex max-w-6xl gap-1.5 border-t border-[var(--border)] py-1.5 min-[480px]:hidden"
        aria-label="Demo mode switcher"
      >
        <Link
          to="/demo/flashcards"
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors ${
            isCardsActive
              ? 'bg-[var(--bg-strong)] text-[var(--accent)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
          }`}
        >
          <Layers size={14} />
          <span>Flashcards</span>
        </Link>
        <Link
          to="/demo/quizzes"
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors ${
            isQuizActive
              ? 'bg-[var(--bg-strong)] text-[var(--accent)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
          }`}
        >
          <HelpCircle size={14} />
          <span>Quiz</span>
        </Link>
      </nav>
    </header>
  );
};

export default DemoBanner;
