import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { deleteDeck, getDueSummary, getStudyHistory } from '../services/api';
import { useStudy } from '../context/StudyContext';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  FolderOpen,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { format } from 'date-fns';
import Button from './ui/Button';
import Modal from './ui/Modal';
import EmptyState from './ui/EmptyState';

const StudyLibrary = ({ onSelect }) => {
  const { loadDeck, refreshLibrary } = useStudy();
  const navigate = useNavigate();

  const [decks, setDecks] = useState([]);
  const [dueMap, setDueMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [openingId, setOpeningId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeck, setConfirmDeck] = useState(null);

  const [filterText, setFilterText] = useState('');
  const [sortBy, setSortBy] = useState('recent'); // 'recent' | 'due'

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [history, dueData] = await Promise.all([
        getStudyHistory(),
        getDueSummary().catch(() => ({ dueByDeck: [] })),
      ]);

      setDecks(Array.isArray(history) ? history : []);
      const map = {};
      (dueData?.dueByDeck || []).forEach((item) => {
        map[item.deckId] = item.dueCount || 0;
      });
      setDueMap(map);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load your saved decks right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, refreshLibrary]);

  const handleLoad = async (id) => {
    if (openingId) return;
    setOpeningId(id);
    try {
      await loadDeck(id);
      if (onSelect) onSelect('flashcards');
    } finally {
      setOpeningId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeck) return;
    const { id } = confirmDeck;
    setDeletingId(id);
    try {
      await deleteDeck(id);
      setDecks((prev) => prev.filter((deck) => deck.id !== id));
      setConfirmDeck(null);
      toast.success('Study deck deleted.');
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete study deck.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredDecks = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    const list = query
      ? decks.filter(
          (deck) =>
            (deck.title || '').toLowerCase().includes(query) ||
            (deck.description || '').toLowerCase().includes(query)
        )
      : [...decks];

    if (sortBy === 'due') {
      list.sort((a, b) => (dueMap[b.id] || 0) - (dueMap[a.id] || 0));
    }
    return list;
  }, [decks, dueMap, filterText, sortBy]);

  if (loading) {
    return (
      <div className="space-y-3 p-2" aria-busy="true" aria-label="Loading saved decks">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-20 animate-pulse rounded-[var(--radius-lg)] bg-[rgba(0,0,0,0.04)]"
          />
        ))}
      </div>
    );
  }

  if (loadError) {
    return (
      <EmptyState
        tone="danger"
        icon={AlertCircle}
        title="Could not load library"
        description={loadError}
        action={
          <Button leftIcon={RotateCcw} onClick={loadHistory}>
            Retry
          </Button>
        }
        secondaryAction={
          <Button variant="secondary" onClick={() => navigate('/upload')}>
            Create new deck
          </Button>
        }
      />
    );
  }

  if (decks.length === 0) {
    return (
      <EmptyState
        tone="subtle"
        icon={FolderOpen}
        title="Your library is empty"
        description="Upload lecture PDFs or paste notes to create your first flashcard and quiz deck."
        action={
          <Button rightIcon={ArrowRight} onClick={() => navigate('/upload')}>
            Create first deck
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter & Sort Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <label htmlFor="library-filter-input" className="sr-only">
            Filter your study library
          </label>
          <Search
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            id="library-filter-input"
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter saved decks by title or keyword..."
            className="min-h-[42px] w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] pl-9 pr-9 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
          />
          {filterText && (
            <button
              type="button"
              aria-label="Clear library filter"
              onClick={() => setFilterText('')}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto" role="group" aria-label="Sort decks">
          <button
            type="button"
            onClick={() => setSortBy('recent')}
            className={`min-h-[38px] rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-semibold transition-colors ${
              sortBy === 'recent'
                ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-elevated)]'
                : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Recent
          </button>
          <button
            type="button"
            onClick={() => setSortBy('due')}
            className={`min-h-[38px] rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-semibold transition-colors ${
              sortBy === 'due'
                ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-elevated)]'
                : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Due first
          </button>
        </div>
      </div>

      {filteredDecks.length === 0 ? (
        <EmptyState
          compact
          tone="subtle"
          icon={Search}
          title={`No decks match "${filterText}"`}
          description="Try another keyword or clear your filter to see all saved decks."
          action={
            <Button size="sm" variant="secondary" onClick={() => setFilterText('')}>
              Show all {decks.length} decks
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {filteredDecks.map((deck) => {
            const dueCount = dueMap[deck.id] || 0;
            return (
              <div
                key={deck.id}
                className="group flex w-full items-center gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
              >
                <button
                  type="button"
                  disabled={Boolean(openingId)}
                  onClick={() => handleLoad(deck.id)}
                  className="flex min-w-0 flex-1 items-start justify-between gap-4 px-5 py-4 text-left disabled:opacity-60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        {format(new Date(deck.created_at), 'MMM d, yyyy')}
                      </span>
                      <span>·</span>
                      <span>{deck.card_count ?? deck.flashcards?.length ?? 0} cards</span>
                      {dueCount > 0 && (
                        <span className="rounded-full bg-[var(--accent)]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent)]">
                          {dueCount} due
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 line-clamp-1 font-semibold text-[var(--text-primary)]">
                      {deck.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">
                      {deck.description || 'Saved study deck'}
                    </p>
                  </div>
                  <ArrowRight size={16} className="mt-1 flex-shrink-0 text-[var(--text-muted)]" />
                </button>

                <div className="pr-3">
                  <button
                    type="button"
                    onClick={() => setConfirmDeck({ id: deck.id, title: deck.title })}
                    disabled={deletingId === deck.id}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text-muted)] opacity-100 transition-opacity hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] focus-visible:opacity-100 disabled:opacity-40 xl:opacity-60 xl:group-hover:opacity-100"
                    title="Delete deck"
                    aria-label={`Delete ${deck.title}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Accessible Delete Confirmation Modal */}
      <Modal
        open={Boolean(confirmDeck)}
        onClose={() => {
          if (!deletingId) setConfirmDeck(null);
        }}
        title="Delete study deck?"
        description="This permanently removes the deck, flashcards, and quiz questions."
      >
        <p className="text-sm text-[var(--text-secondary)]">
          Are you sure you want to delete{' '}
          <strong className="text-[var(--text-primary)]">{confirmDeck?.title}</strong>? This action cannot be undone.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            disabled={Boolean(deletingId)}
            onClick={() => setConfirmDeck(null)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            loading={Boolean(deletingId)}
            onClick={handleConfirmDelete}
          >
            Delete deck
          </Button>
        </div>
      </Modal>
    </div>
  );
};

export default StudyLibrary;
