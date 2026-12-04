import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Clock,
  Loader2,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { getDueSummary, getStudyHistory, searchFlashcards } from '../services/api';
import { BRAND } from '../config/brand';
import { useAuth } from '../context/AuthContext';
import { useGamification } from '../context/GamificationContext';
import { useStudy } from '../context/StudyContext';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';

const formatDate = (value) => {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const Dashboard = () => {
  const { user } = useAuth();
  const { gameState } = useGamification();
  const { loadDeck } = useStudy();
  const navigate = useNavigate();

  const [history, setHistory] = useState([]);
  const [dueSummary, setDueSummary] = useState({ dueCount: 0, dueTomorrow: 0, dueByDeck: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [dueWarning, setDueWarning] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchError, setSearchError] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [openingDeckId, setOpeningDeckId] = useState(null);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults(null);
      setSearchError(null);
      setIsSearching(false);
      return undefined;
    }

    let cancelled = false;
    const handler = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const res = await searchFlashcards(trimmed);
        if (!cancelled) {
          setSearchResults(res.results || []);
        }
      } catch (err) {
        if (!cancelled) {
          setSearchResults([]);
          setSearchError(err?.message || 'Concept search is temporarily unavailable.');
        }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(handler);
    };
  }, [searchQuery]);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setDueWarning(false);

    try {
      const historyData = await getStudyHistory();
      setHistory(Array.isArray(historyData) ? historyData : []);

      try {
        const dueData = await getDueSummary();
        setDueSummary(dueData || { dueCount: 0, dueTomorrow: 0, dueByDeck: [] });
      } catch {
        setDueWarning(true);
        setDueSummary({ dueCount: 0, dueTomorrow: 0, dueByDeck: [] });
      }
    } catch (error) {
      setLoadError(error?.message || 'Could not load your study library right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Student';
  const totalCards = useMemo(
    () =>
      history.reduce(
        (sum, session) => sum + (session.flashcards?.length || session.card_count || 0),
        0
      ),
    [history]
  );

  const dueDecks = useMemo(
    () => (dueSummary.dueByDeck || []).filter((deck) => (deck.dueCount || 0) > 0),
    [dueSummary.dueByDeck]
  );

  const topDueDeck = dueDecks[0];
  const continueDeck = topDueDeck
    ? history.find((session) => session.id === topDueDeck.deckId) || {
        id: topDueDeck.deckId,
        title: topDueDeck.title,
      }
    : history[0];

  const openSession = async (sessionId) => {
    if (!sessionId || openingDeckId) return;
    setOpeningDeckId(sessionId);
    try {
      await loadDeck(sessionId);
      navigate('/flashcards');
    } finally {
      setOpeningDeckId(null);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setSearchResults(null);
    setSearchError(null);
  };

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Loading dashboard">
        <div className="h-10 w-48 rounded-lg bg-[rgba(0,0,0,0.06)]" />
        <div className="h-28 rounded-[var(--radius-xl)] bg-[rgba(0,0,0,0.04)]" />
        <div className="h-48 rounded-[var(--radius-xl)] bg-[rgba(0,0,0,0.04)]" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <EmptyState
          headingLevel={1}
          tone="danger"
          icon={AlertCircle}
          title="Couldn't load your study library"
          description={loadError}
          action={
            <Button leftIcon={RotateCcw} onClick={fetchDashboard}>
              Retry
            </Button>
          }
          secondaryAction={
            <Button variant="secondary" leftIcon={Upload} onClick={() => navigate('/upload')}>
              Upload notes
            </Button>
          }
        />
      </div>
    );
  }

  if (history.length === 0 && !searchQuery.trim()) {
    return (
      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mx-auto max-w-xl py-8 text-center sm:py-16"
      >
        <p className="kicker">{getGreeting()}</p>
        <h1 className="font-heading mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
          Welcome, {userName}
        </h1>
        <p className="mt-4 text-base leading-7 text-[var(--text-secondary)]">
          {BRAND.shortSubline} Want a preview first?{' '}
          <button
            type="button"
            className="font-semibold text-[var(--accent)] underline"
            onClick={() => navigate('/demo/flashcards')}
          >
            Try the sample deck
          </button>
          .
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button size="lg" leftIcon={Upload} onClick={() => navigate('/upload')}>
            Upload your first notes
          </Button>
          <Button size="lg" variant="secondary" onClick={() => navigate('/dsu-hub')}>
            Browse DSU Hub
          </Button>
        </div>
      </Motion.div>
    );
  }

  return (
    <div className="min-w-0 max-w-full space-y-8 overflow-x-hidden">
      <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-[var(--text-muted)]">{getGreeting()}</p>
          <h1 className="font-heading mt-1 break-words text-3xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">
            {userName}
          </h1>
        </div>

        <div className="relative w-full min-w-0 sm:max-w-md">
          <label htmlFor="dashboard-concept-search" className="sr-only">
            Search concepts across your saved decks
          </label>
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[var(--text-muted)]">
            <Search size={18} />
          </div>
          <input
            id="dashboard-concept-search"
            type="text"
            className="h-12 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-11 pr-11 text-base text-[var(--text-primary)] shadow-[var(--shadow-soft)] transition-shadow focus:border-[var(--accent)] focus:outline-none focus:ring-4 focus:ring-[var(--accent-glow)] sm:text-sm"
            placeholder="Search concepts across your decks…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                clearSearch();
              }
            }}
          />
          {isSearching ? (
            <div className="absolute inset-y-0 right-0 flex items-center pr-4 text-[var(--accent)]">
              <Loader2 size={18} className="animate-spin" />
            </div>
          ) : searchQuery ? (
            <button
              type="button"
              aria-label="Clear concept search"
              onClick={clearSearch}
              className="absolute inset-y-0 right-1 flex w-10 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X size={16} />
            </button>
          ) : null}

          <AnimatePresence>
            {(searchResults !== null || searchError) && searchQuery.trim() !== '' && (
              <>
                <Motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[100] bg-[rgba(29,29,31,0.25)]"
                  onClick={clearSearch}
                />
                <Motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="absolute left-0 right-0 top-full z-[110] mt-2"
                >
                  <Card className="overflow-hidden p-0 shadow-[var(--shadow-raised)]">
                    <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 sm:px-5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {searchError ? 'Search error' : `Matches (${searchResults?.length || 0})`}
                      </span>
                      <button
                        type="button"
                        onClick={clearSearch}
                        className="min-h-[36px] px-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        Clear
                      </button>
                    </div>
                    {searchError ? (
                      <div className="p-5 text-sm [overflow-wrap:anywhere] text-[var(--danger)]">{searchError}</div>
                    ) : searchResults && searchResults.length > 0 ? (
                      <div className="max-h-[min(50dvh,22rem)] divide-y divide-[var(--border)] overflow-y-auto">
                        {searchResults.map((card) => (
                          <div key={card.id} className="flex items-start justify-between gap-3 p-3.5 sm:gap-4 sm:p-4">
                            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                              {typeof card.similarity === 'number' && (
                                <span className="text-[10px] font-semibold text-[var(--accent)]">
                                  {Math.round(card.similarity * 100)}% match
                                </span>
                              )}
                              <div className="mt-1 text-sm font-semibold">{card.front}</div>
                              <div className="mt-1 text-xs text-[var(--text-secondary)]">
                                {card.back}
                              </div>
                            </div>
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={openingDeckId === card.deck_id}
                              onClick={() => openSession(card.deck_id)}
                            >
                              Open
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-6 text-center text-sm text-[var(--text-muted)]">
                        No matches for &ldquo;{searchQuery}&rdquo;
                      </div>
                    )}
                  </Card>
                </Motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Up next hero */}
      <Motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="min-w-0 max-w-full rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] sm:p-8"
      >
        <p className="kicker">Up next</p>
        {dueSummary.dueCount > 0 && continueDeck ? (
          <>
            <h2 className="font-heading mt-2 break-words text-2xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
              {dueSummary.dueCount} card{dueSummary.dueCount === 1 ? '' : 's'} due · review &ldquo;
              {continueDeck.title}&rdquo;
            </h2>
            <p className="mt-2 max-w-xl break-words text-sm leading-7 text-[var(--text-secondary)]">
              {dueSummary.dueTomorrow > 0
                ? `${dueSummary.dueTomorrow} more scheduled for tomorrow.`
                : 'Finish due cards now to stay ahead of tomorrow’s review queue.'}
            </p>
          </>
        ) : continueDeck ? (
          <>
            <h2 className="font-heading mt-2 break-words text-2xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
              Continue &ldquo;{continueDeck.title}&rdquo;
            </h2>
            <p className="mt-2 max-w-xl break-words text-sm leading-7 text-[var(--text-secondary)]">
              {dueWarning
                ? 'Due counts could not be refreshed, but your saved decks are ready.'
                : continueDeck.created_at
                  ? `Last opened ${formatDate(continueDeck.created_at)}. You're caught up on due cards.`
                  : 'Pick up flashcards or test yourself with a quiz.'}
            </p>
          </>
        ) : (
          <>
            <h2 className="font-heading mt-2 break-words text-2xl font-bold tracking-tight sm:text-3xl">
              Start a study session
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-7 text-[var(--text-secondary)]">
              Upload material or open your library to begin.
            </p>
          </>
        )}

        <div className="mt-6 flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap">
          {continueDeck && (
            <Button
              size="lg"
              className="w-full max-w-full justify-center whitespace-normal text-center sm:w-auto"
              loading={openingDeckId === continueDeck.id}
              rightIcon={ArrowRight}
              onClick={() => openSession(continueDeck.id)}
            >
              {dueSummary.dueCount > 0 ? 'Review due cards' : 'Continue studying'}
            </Button>
          )}
          <Button
            size="lg"
            className="w-full max-w-full justify-center sm:w-auto"
            variant="secondary"
            leftIcon={Upload}
            onClick={() => navigate('/upload')}
          >
            Upload notes
          </Button>
          <Button
            size="lg"
            className="w-full max-w-full justify-center sm:w-auto"
            variant="ghost"
            leftIcon={BookOpen}
            onClick={() => navigate('/study')}
          >
            Open library
          </Button>
        </div>

        {/* All decks with due cards */}
        {dueDecks.length > 0 && (
          <div className="mt-6 border-t border-[var(--border)] pt-5">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Clock size={13} className="flex-shrink-0" />
              <span>
                Due Across {dueDecks.length} Deck{dueDecks.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {dueDecks.slice(0, 6).map((deck) => (
                <button
                  key={deck.deckId}
                  type="button"
                  onClick={() => openSession(deck.deckId)}
                  className="flex min-h-[44px] w-full min-w-0 max-w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-left text-xs transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]"
                >
                  <span className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)]">
                    {deck.title}
                  </span>
                  <span className="flex-shrink-0 rounded-full bg-[var(--accent)]/10 px-2 py-0.5 font-mono font-semibold text-[var(--accent)]">
                    {deck.dueCount} due
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </Motion.section>

      <div className="grid min-w-0 gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="min-w-0 max-w-full rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow-soft)] sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Library Overview
          </p>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <div>
              <div className="text-2xl font-bold tabular-nums">{history.length}</div>
              <div className="mt-1 text-sm text-[var(--text-muted)]">Decks</div>
            </div>
            <div>
              <div className="text-2xl font-bold tabular-nums">{totalCards}</div>
              <div className="mt-1 text-sm text-[var(--text-muted)]">Cards</div>
            </div>
            <div>
              <div className="text-2xl font-bold tabular-nums">{dueSummary.dueCount}</div>
              <div className="mt-1 text-sm text-[var(--text-muted)]">Due now</div>
            </div>
            <div>
              <div className="text-2xl font-bold tabular-nums">{gameState.streak}d</div>
              <div className="mt-1 text-sm text-[var(--text-muted)]">Streak</div>
            </div>
          </div>
          <Button
            variant="ghost"
            className="mt-6 px-0"
            rightIcon={ArrowRight}
            onClick={() => navigate('/analytics')}
          >
            View study analytics
          </Button>
        </section>

        <section className="min-w-0 max-w-full">
          <div className="mb-4 flex min-w-0 items-center justify-between gap-2">
            <h2 className="font-heading min-w-0 truncate text-xl font-bold tracking-tight">Recent decks</h2>
            <Button variant="ghost" size="sm" className="flex-shrink-0 px-2.5" onClick={() => navigate('/study')}>
              View all ({history.length})
            </Button>
          </div>
          <div className="space-y-2">
            {history.slice(0, 5).map((session) => {
              const dueInDeck = dueDecks.find((d) => d.deckId === session.id)?.dueCount || 0;
              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => openSession(session.id)}
                  className="flex min-h-[44px] w-full min-w-0 max-w-full items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3.5 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)] sm:px-5 sm:py-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="min-w-0 max-w-full break-words font-semibold [overflow-wrap:anywhere]">{session.title}</span>
                      {dueInDeck > 0 && (
                        <span className="flex-shrink-0 rounded-full bg-[var(--accent)]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent)]">
                          {dueInDeck} due
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">
                      {formatDate(session.created_at)} ·{' '}
                      {session.card_count ?? session.flashcards?.length ?? 0} cards
                    </div>
                  </div>
                  <ArrowRight size={16} className="flex-shrink-0 text-[var(--text-muted)]" />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
