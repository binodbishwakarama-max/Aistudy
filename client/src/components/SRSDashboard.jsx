import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '../services/supabaseClient';
import { AlertCircle, Brain, Calendar, Clock, RotateCcw, TrendingUp } from 'lucide-react';

const SRSDashboard = () => {
  const [stats, setStats] = useState({
    total: 0,
    due: 0,
    mastered: 0,
    learning: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!supabase) {
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error: queryError } = await supabase
        .from('flashcards')
        .select('id, srs_interval, next_review_at')
        .not('next_review_at', 'is', null);

      if (queryError) throw queryError;

      const now = new Date();
      const total = (data || []).length;
      const due = (data || []).filter((c) => new Date(c.next_review_at) <= now).length;
      const mastered = (data || []).filter((c) => c.srs_interval > 21).length;
      const learning = total - mastered;

      setStats({ total, due, mastered, learning });
    } catch (err) {
      setError(err?.message || 'Unable to load review schedule stats.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loading) {
    return (
      <div className="p-4 text-center">
        <div className="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]" />
        <span className="text-xs text-[var(--text-muted)]">Loading review stats...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 text-xs text-[var(--text-secondary)]">
        <div className="flex items-start gap-2">
          <AlertCircle size={15} className="mt-0.5 flex-shrink-0 text-[var(--danger)]" />
          <div className="space-y-1.5">
            <p>{error}</p>
            <button
              type="button"
              onClick={fetchStats}
              className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)] underline"
            >
              <RotateCcw size={12} />
              <span>Retry</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const items = [
    { icon: Brain, label: 'Total Cards', value: stats.total, color: 'var(--accent)' },
    {
      icon: Clock,
      label: 'Due Today',
      value: stats.due,
      color: stats.due > 0 ? 'var(--warning)' : 'var(--success)',
    },
    { icon: TrendingUp, label: 'Learning', value: stats.learning, color: 'var(--text-secondary)' },
    { icon: Calendar, label: 'Mastered', value: stats.mastered, color: 'var(--success)' },
  ];

  return (
    <div className="space-y-3">
      <h3 className="px-1 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Review Overview
      </h3>
      {items.map(({ icon: Icon, label, value, color }) => (
        <div key={label} className="glass-card flex items-center gap-3 rounded-xl p-3">
          <div
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)', color }}
          >
            <Icon size={16} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-mono text-lg font-bold text-[var(--text-primary)]">{value}</div>
            <div className="text-[11px] font-medium text-[var(--text-muted)]">{label}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default SRSDashboard;
