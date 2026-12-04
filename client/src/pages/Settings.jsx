import React, { useMemo, useState } from 'react';
import { Info, MoonStar, UserRound, Volume2, VolumeX } from 'lucide-react';
import { motion as Motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import Card from '../components/ui/Card';
import {
  getSoundEnabled,
  getSoundVolume,
  playSound,
  setSoundEnabled,
  setSoundVolume,
} from '../utils/soundEngine';

const FOCUS_MODE_STORAGE_KEY = 'mindflow_focus_mode';

const ToggleRow = ({ icon: Icon, title, description, enabled, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={enabled}
    onClick={onToggle}
    className="flex min-h-[44px] w-full items-start justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-surface)] px-5 py-4 text-left transition-colors hover:border-[var(--border-strong)] sm:items-center"
  >
    <div className="flex items-start gap-4">
      <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-strong)] text-[var(--accent)]">
        <Icon size={18} />
      </div>
      <div>
        <div className="text-sm font-semibold text-[var(--text-primary)]">{title}</div>
        <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">{description}</p>
      </div>
    </div>
    <span
      className={`relative inline-flex h-7 w-12 flex-shrink-0 items-center rounded-full transition-colors ${
        enabled ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

const Settings = () => {
  const { user } = useAuth();
  const [soundEnabled, setSoundEnabledState] = useState(getSoundEnabled);
  const [soundVolume, setSoundVolumeState] = useState(getSoundVolume);
  const [focusDefault, setFocusDefault] = useState(() => {
    try {
      return localStorage.getItem(FOCUS_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const userName = useMemo(() => {
    const fullName = user?.user_metadata?.full_name?.trim();
    if (fullName) return fullName;
    return user?.email?.split('@')[0] || 'Student';
  }, [user]);

  const handleSoundToggle = () => {
    const next = !soundEnabled;
    setSoundEnabledState(next);
    setSoundEnabled(next);
    if (next) playSound('click');
  };

  const handleVolumeChange = (e) => {
    const val = parseFloat(e.target.value);
    setSoundVolumeState(val);
    setSoundVolume(val);
    playSound('click');
  };

  const handleFocusToggle = () => {
    const next = !focusDefault;
    setFocusDefault(next);
    try {
      localStorage.setItem(FOCUS_MODE_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <Motion.header initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <p className="kicker">Settings</p>
        <h1 className="font-heading mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Preferences
        </h1>
        <p className="mt-3 max-w-xl text-base leading-7 text-[var(--text-secondary)]">
          Manage your study layout and local audio feedback preferences saved on this device.
        </p>
      </Motion.header>

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 }}
        >
          <Card className="p-6 sm:p-8">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-strong)] text-[var(--accent)]">
                <UserRound size={24} />
              </div>
              <div className="min-w-0">
                <div className="text-xl font-semibold text-[var(--text-primary)]">{userName}</div>
                <div className="truncate text-sm text-[var(--text-muted)]">
                  {user?.email || 'Account connected'}
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {[
                { label: 'Workspace access', value: 'Free Workspace' },
                { label: 'Audio feedback', value: 'Browser Web Audio (local)' },
                { label: 'Motion setting', value: 'Follows system Reduced Motion preference' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3"
                >
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {item.label}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </Motion.section>

        <Motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="space-y-6"
        >
          <Card className="p-6 sm:p-8">
            <h2 className="font-heading text-2xl font-bold tracking-tight">Study Controls</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Saved locally in your browser so your study workspace stays consistent.
            </p>
            <div className="mt-6 space-y-4">
              <ToggleRow
                icon={MoonStar}
                title="Hide side notes by default in Study"
                description="Opens Flashcards and Quizzes in a calmer single-column layout. You can still toggle notes back anytime."
                enabled={focusDefault}
                onToggle={handleFocusToggle}
              />

              <ToggleRow
                icon={soundEnabled ? Volume2 : VolumeX}
                title="Audio Feedback"
                description="Gentle synthesized chimes for card ratings, quiz answers, and deck completions."
                enabled={soundEnabled}
                onToggle={handleSoundToggle}
              />

              {soundEnabled && (
                <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-surface)] p-5">
                  <div>
                    <label
                      htmlFor="sound-volume-slider"
                      className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                    >
                      Master Volume ({Math.round(soundVolume * 100)}%)
                    </label>
                    <input
                      id="sound-volume-slider"
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={soundVolume}
                      onChange={handleVolumeChange}
                      className="mt-3 w-full cursor-pointer accent-[var(--accent)]"
                    />
                  </div>

                  <div className="border-t border-[var(--border)] pt-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Preview sound effects
                    </span>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => playSound('cardFlip')}
                        className="min-h-[36px] rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
                      >
                        Card Flip
                      </button>
                      <button
                        type="button"
                        onClick={() => playSound('correct')}
                        className="min-h-[36px] rounded-md border border-[rgba(24,128,56,0.3)] bg-[rgba(24,128,56,0.08)] px-3 py-1.5 text-xs font-semibold text-[var(--success)]"
                      >
                        Correct Chime
                      </button>
                      <button
                        type="button"
                        onClick={() => playSound('incorrect')}
                        className="min-h-[36px] rounded-md border border-[rgba(217,48,37,0.3)] bg-[rgba(217,48,37,0.08)] px-3 py-1.5 text-xs font-semibold text-[var(--danger)]"
                      >
                        Incorrect Tone
                      </button>
                      <button
                        type="button"
                        onClick={() => playSound('achievement')}
                        className="min-h-[36px] rounded-md border border-[rgba(0,113,227,0.3)] bg-[var(--bg-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)]"
                      >
                        Completion Chime
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-start gap-3">
              <Info size={18} className="mt-0.5 flex-shrink-0 text-[var(--text-muted)]" />
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Reminders &amp; Account Sync
                </h2>
                <p className="mt-1 text-xs leading-6 text-[var(--text-secondary)]">
                  Scheduled email/push review reminders and cross-device preference sync are not yet supported on the backend, so only controls that take effect immediately on this browser are shown above.
                </p>
              </div>
            </div>
          </Card>
        </Motion.section>
      </div>
    </div>
  );
};

export default Settings;
