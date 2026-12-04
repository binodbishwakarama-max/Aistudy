import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Trophy,
  LayoutDashboard,
  BookOpen,
  Upload,
  BarChart3,
  GraduationCap,
  X,
} from 'lucide-react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useGamification } from '../context/GamificationContext';
import { workspaceNavigation } from '../config/workspace';
import { BRAND } from '../config/brand';
import BrandMark from './BrandMark';
import Button from './ui/Button';
import Card from './ui/Card';
import InstallPrompt from './InstallPrompt';
import DemoBanner from './DemoBanner';

const marketingRoutes = new Set(['/', '/login', '/register']);

const isDemoPath = (pathname) => pathname.startsWith('/demo');

const isPathActive = (pathname, path) => {
  if (path === '/analytics') {
    return pathname === '/analytics' || pathname === '/stats';
  }
  if (path === '/study') {
    return ['/study', '/flashcards', '/quizzes'].includes(pathname);
  }
  if (path === '/dsu-hub') {
    return pathname.startsWith('/dsu-hub');
  }
  return pathname === path;
};

const MobileBottomNav = ({ items, onOpenMenu, showMore = true }) => {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav className="mobile-bottom-nav xl:hidden" aria-label="Primary navigation">
      {items.map((item) => {
        const active = item.match(location.pathname);
        return (
          <button
            key={item.path}
            type="button"
            onClick={() => navigate(item.path)}
            className={`mobile-bottom-nav__item ${active ? 'mobile-bottom-nav__item--active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            {item.icon ? <item.icon size={20} strokeWidth={active ? 2.25 : 2} /> : null}
            <span>{item.label}</span>
          </button>
        );
      })}
      {showMore && onOpenMenu ? (
        <button
          type="button"
          onClick={onOpenMenu}
          className="mobile-bottom-nav__item"
          aria-label="Open menu"
        >
          <Menu size={20} />
          <span>Menu</span>
        </button>
      ) : null}
    </nav>
  );
};

const workspaceNavItems = [
  { path: '/dashboard', label: 'Home', icon: LayoutDashboard, match: (p) => p === '/dashboard' },
  { path: '/study', label: 'Study', icon: BookOpen, match: (p) => ['/study', '/flashcards', '/quizzes'].includes(p) },
  { path: '/upload', label: 'Upload', icon: Upload, match: (p) => p === '/upload' },
  { path: '/dsu-hub', label: 'DSU Hub', icon: GraduationCap, match: (p) => p.startsWith('/dsu-hub') },
  { path: '/analytics', label: 'Progress', icon: BarChart3, match: (p) => p === '/analytics' || p === '/stats' },
];

const Layout = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, authError } = useAuth();
  const { gameState, showLevelUp } = useGamification();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [workspaceQuery, setWorkspaceQuery] = useState('');
  const [isMobileSearchPlaceholder, setIsMobileSearchPlaceholder] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const desktopSearchRef = useRef(null);
  const searchBoxRef = useRef(null);
  const profileMenuRef = useRef(null);

  const isMarketing = marketingRoutes.has(location.pathname);
  const isPublicDoc = location.pathname === '/privacy' || location.pathname === '/terms';
  const isDsuHub = location.pathname.startsWith('/dsu-hub');
  // If user is authenticated, render DSU Hub inside the full workspace layout!
  // Unauthenticated guests see the public standalone page with Sign In link.
  const isPublic = isMarketing || (!user && (isDsuHub || isPublicDoc));
  const isDemo = isDemoPath(location.pathname);

  const userName = useMemo(() => {
    const fullName = user?.user_metadata?.full_name?.trim();
    if (fullName) return fullName;
    if (user?.email) return user.email.split('@')[0];
    return 'Student';
  }, [user]);

  const userInitials = useMemo(() => {
    const words = userName.split(' ').filter(Boolean);
    return words.slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'MF';
  }, [userName]);

  const closeOverlays = () => {
    setMobileOpen(false);
    setProfileOpen(false);
  };

  const handleNavigation = (path) => {
    closeOverlays();
    navigate(path);
  };

  const handleLogout = async () => {
    closeOverlays();
    await logout();
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const query = workspaceQuery.trim().toLowerCase();
    if (!query) return;

    const target = workspaceNavigation.find((item) => {
      const haystack = [item.label, item.description, ...(item.keywords || [])].join(' ').toLowerCase();
      return haystack.includes(query);
    });

    if (target) {
      handleNavigation(target.path);
      setWorkspaceQuery('');
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileSearchPlaceholder(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        if (!isPublic && !isDemo) {
          event.preventDefault();
          desktopSearchRef.current?.focus();
        }
        return;
      }
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setProfileOpen(false);
        setWorkspaceQuery('');
      }
    };

    const handleClickOutside = (event) => {
      if (profileOpen && profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
      if (workspaceQuery && searchBoxRef.current && !searchBoxRef.current.contains(event.target)) {
        setWorkspaceQuery('');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [profileOpen, workspaceQuery, isPublic, isDemo]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return undefined;

    const updateKeyboardState = () => {
      const isCompactViewport = window.innerWidth < 1280;
      const vpHeight = window.visualViewport.height;
      const heightCollapsed = vpHeight < window.innerHeight * 0.76;
      const tag = document.activeElement?.tagName;
      const typingFocused = tag === 'INPUT' || tag === 'TEXTAREA' || Boolean(document.activeElement?.isContentEditable);
      document.body.classList.toggle('mf-keyboard-open', Boolean(isCompactViewport && heightCollapsed && typingFocused));
    };

    window.visualViewport.addEventListener('resize', updateKeyboardState);
    document.addEventListener('focusin', updateKeyboardState);
    document.addEventListener('focusout', updateKeyboardState);

    return () => {
      window.visualViewport?.removeEventListener('resize', updateKeyboardState);
      document.removeEventListener('focusin', updateKeyboardState);
      document.removeEventListener('focusout', updateKeyboardState);
      document.body.classList.remove('mf-keyboard-open');
    };
  }, []);

  return (
    <div
      className={
        isPublic || isDemo
          ? 'relative min-h-[100dvh] overflow-x-clip text-[var(--text-primary)]'
          : 'workspace-shell relative overflow-x-clip text-[var(--text-primary)]'
      }
    >
      <AnimatePresence>
        {showLevelUp && (
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] flex items-center justify-center bg-[rgba(29,29,31,0.35)] px-4 backdrop-blur-md"
          >
            <Motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }}>
              <Card className="w-full max-w-sm p-8 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--warm-soft)] text-[var(--warm)]">
                  <Trophy className="h-7 w-7" />
                </div>
                <p className="kicker mt-5">Level up</p>
                <h2 className="font-heading mt-2 text-3xl font-bold tracking-tight">Level {gameState.level}</h2>
                <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)]">
                  Your study habit is compounding. Keep the streak going.
                </p>
              </Card>
            </Motion.div>
          </Motion.div>
        )}
      </AnimatePresence>

      {isPublic ? (
        marketingRoutes.has(location.pathname) ? (
          children
        ) : (
          <div className="min-h-[100dvh] bg-[var(--bg-base)] flex flex-col">
            <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg-base)]/90 backdrop-blur-md pt-[var(--safe-area-top)] px-[max(0.75rem,var(--safe-area-left))] pr-[max(0.75rem,var(--safe-area-right))] sm:px-8">
              <div className="mx-auto flex min-h-[3.5rem] max-w-6xl items-center justify-between gap-2 py-2">
                <Link to="/" className="flex min-w-0 items-center gap-2">
                  <BrandMark />
                  <span className="truncate font-heading text-base font-bold tracking-tight text-[var(--text-primary)]">MindFlow</span>
                </Link>
                <div className="flex flex-shrink-0 items-center gap-2 sm:gap-3">
                  <Link to="/dsu-hub" className="inline-flex min-h-[44px] items-center px-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">DSU Hub</Link>
                  {user ? (
                    <Link to="/dashboard" className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--accent)] px-3 text-xs font-bold text-white shadow-sm">Dashboard</Link>
                  ) : (
                    <Link to="/login" className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold hover:border-[var(--accent)] transition-colors">Sign In</Link>
                  )}
                </div>
              </div>
            </header>
            <main className="flex-1 pb-[var(--safe-area-bottom)]">{children}</main>
          </div>
        )
      ) : isDemo ? (
        <div className="relative min-h-[100dvh] bg-[var(--bg-base)]">
          <DemoBanner />
          <main className="mx-auto w-full max-w-5xl px-[max(0.75rem,var(--safe-area-left))] pr-[max(0.75rem,var(--safe-area-right))] py-3 pb-[max(2rem,calc(var(--safe-area-bottom)+1rem))] sm:px-6 sm:py-8">{children}</main>
        </div>
      ) : (
        <>
          <aside className="workspace-sidebar hidden xl:flex">
            <div className="flex h-full w-full min-w-0 flex-col gap-4 overflow-hidden">
              <Link to="/dashboard" className="flex items-center gap-3">
                <BrandMark />
                <div>
                  <div className="font-heading text-lg font-bold tracking-tight">MindFlow</div>
                  <div className="text-xs text-[var(--text-muted)]">{BRAND.wedge}</div>
                </div>
              </Link>

              <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center gap-3">
                  <div className="workspace-avatar">{userInitials}</div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[var(--text-primary)]">{userName}</div>
                    <div className="truncate text-xs text-[var(--text-muted)]">
                      Level {gameState.level} · {gameState.streak}d streak
                    </div>
                  </div>
                </div>
              </div>

              <nav className="space-y-1">
                {workspaceNavigation.map((item) => {
                  const active = isPathActive(location.pathname, item.path);
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => handleNavigation(item.path)}
                      className={`workspace-nav-item ${active ? 'workspace-nav-item--active' : ''}`}
                    >
                      <span className="workspace-nav-icon">
                        <item.icon size={18} />
                      </span>
                      <span className="min-w-0 text-left">
                        <span className="block text-sm font-semibold">{item.label}</span>
                        <span className="block truncate text-xs text-[var(--text-muted)]">{item.description}</span>
                      </span>
                    </button>
                  );
                })}
              </nav>

              <div className="mt-auto">
                <Button variant="secondary" className="w-full justify-center" leftIcon={LogOut} onClick={handleLogout}>
                  Log out
                </Button>
              </div>
            </div>
          </aside>

          <div className="workspace-content">
            <header className="workspace-topbar bg-white">
              <div className="workspace-topbar-inner">
                <div className="workspace-topbar-search-row relative" ref={searchBoxRef}>
                  <form onSubmit={handleSearchSubmit} className="workspace-search">
                    <Search size={16} className="flex-shrink-0 text-[var(--text-muted)]" />
                    <input
                      ref={desktopSearchRef}
                      value={workspaceQuery}
                      onChange={(event) => setWorkspaceQuery(event.target.value)}
                      className="workspace-search-input text-sm sm:text-base"
                      aria-label="Quick navigation search"
                      placeholder={
                        isMobileSearchPlaceholder
                          ? 'Search workspace...'
                          : 'Jump to Home, Study, Upload, DSU Hub, Progress...'
                      }
                    />
                    {workspaceQuery ? (
                      <button
                        type="button"
                        onClick={() => setWorkspaceQuery('')}
                        aria-label="Clear workspace search"
                        className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <X size={15} />
                      </button>
                    ) : null}
                    <kbd className="kbd-chip hidden flex-shrink-0 md:inline-flex">⌘K</kbd>
                  </form>

                  {workspaceQuery.trim() !== '' && (
                    <div className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-[60] max-w-full rounded-[var(--radius-lg)] border border-[var(--border)] bg-white p-2 shadow-[var(--shadow-raised)]">
                      {workspaceNavigation
                        .filter((item) =>
                          [item.label, item.description, ...(item.keywords || [])]
                            .join(' ')
                            .toLowerCase()
                            .includes(workspaceQuery.trim().toLowerCase())
                        )
                        .map((item) => (
                          <button
                            key={item.path}
                            type="button"
                            onClick={() => {
                              handleNavigation(item.path);
                              setWorkspaceQuery('');
                            }}
                            className="flex min-h-[44px] w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-left transition-colors hover:bg-[var(--bg-surface)]"
                          >
                            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--bg-strong)] text-[var(--accent)]">
                              <item.icon size={16} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">{item.label}</span>
                              <span className="block truncate text-xs text-[var(--text-muted)]">{item.description}</span>
                            </span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                <div className="workspace-topbar-actions">
                  <div className="relative" ref={profileMenuRef}>
                    <button
                      type="button"
                      onClick={() => setProfileOpen((prev) => !prev)}
                      aria-expanded={profileOpen}
                      aria-haspopup="menu"
                      aria-label="Workspace account menu"
                      className="workspace-profile-trigger min-h-[44px] min-w-[44px]"
                    >
                      <span className="workspace-avatar workspace-avatar--small">{userInitials}</span>
                      <span className="hidden min-w-0 text-left md:block">
                        <span className="block truncate text-sm font-semibold">{userName}</span>
                        <span className="block truncate text-xs text-[var(--text-muted)]">{user?.email || 'Workspace'}</span>
                      </span>
                      <ChevronDown size={16} className="hidden text-[var(--text-muted)] sm:block" />
                    </button>

                    <AnimatePresence>
                      {profileOpen && (
                        <Motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 8 }}
                          className="absolute right-0 top-[calc(100%+0.5rem)] z-[60] w-[min(18rem,calc(100vw-1.5rem))]"
                        >
                          <Card className="bg-white p-4 shadow-[var(--shadow-raised)]">
                            <div className="flex items-center gap-3">
                              <span className="workspace-avatar">{userInitials}</span>
                              <div className="min-w-0">
                                <div className="truncate text-sm font-semibold">{userName}</div>
                                <div className="truncate text-xs text-[var(--text-muted)]">{user?.email || 'Signed in'}</div>
                              </div>
                            </div>
                            <div className="mt-4 space-y-1" role="menu">
                              <button type="button" role="menuitem" onClick={() => handleNavigation('/settings')} className="workspace-dropdown-item min-h-[44px]">
                                Open settings
                              </button>
                              <button type="button" role="menuitem" onClick={handleLogout} className="workspace-dropdown-item min-h-[44px] text-[var(--danger)]">
                                Log out
                              </button>
                            </div>
                          </Card>
                        </Motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </header>

            <AnimatePresence>
              {mobileOpen && (
                <Motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[110] bg-[rgba(29,29,31,0.32)] backdrop-blur-sm xl:hidden"
                  onClick={closeOverlays}
                >
                  <Motion.div
                    initial={{ x: -24, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: -24, opacity: 0 }}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Workspace navigation menu"
                    className="flex h-full w-full max-w-[min(22rem,calc(100vw-0.75rem))] flex-col"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <Card
                      className="flex h-full flex-col overflow-y-auto rounded-none border-y-0 border-l-0 bg-white p-5 sm:rounded-r-[28px] sm:border sm:border-l-0 sm:p-6"
                      style={{
                        paddingTop: 'max(1.25rem, calc(var(--safe-area-top) + 0.75rem))',
                        paddingBottom: 'calc(var(--bottom-nav-h) + var(--safe-area-bottom) + 1.5rem)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <BrandMark />
                          <div className="min-w-0">
                            <div className="truncate font-heading text-lg font-bold">MindFlow</div>
                            <div className="truncate text-sm text-[var(--text-muted)]">Study workspace</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={closeOverlays}
                          aria-label="Close menu"
                          className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] flex-shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[rgba(0,0,0,0.06)] active:scale-95"
                        >
                          <X size={20} />
                        </button>
                      </div>

                      <div className="mt-6 space-y-1">
                        {workspaceNavigation.map((item) => {
                          const active = isPathActive(location.pathname, item.path);
                          return (
                            <button
                              key={item.path}
                              type="button"
                              onClick={() => handleNavigation(item.path)}
                              className={`workspace-nav-item ${active ? 'workspace-nav-item--active' : ''}`}
                            >
                              <span className="workspace-nav-icon">
                                <item.icon size={18} />
                              </span>
                              <span className="min-w-0 text-left">
                                <span className="block text-sm font-semibold">{item.label}</span>
                                <span className="block truncate text-xs text-[var(--text-muted)]">{item.description}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-auto rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-surface)] p-4">
                        <div className="flex items-center gap-3">
                          <span className="workspace-avatar">{userInitials}</span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">{userName}</div>
                            <div className="truncate text-xs text-[var(--text-muted)]">{user?.email || 'Signed in'}</div>
                          </div>
                        </div>
                        <Button variant="secondary" className="mt-4 w-full justify-center" leftIcon={LogOut} onClick={handleLogout}>
                          Log out
                        </Button>
                      </div>
                    </Card>
                  </Motion.div>
                </Motion.div>
              )}
            </AnimatePresence>

            <main className="workspace-main">
              <div className="workspace-main-inner">
                {authError && (
                  <div className="mb-5 flex items-start gap-3 rounded-[var(--radius-md)] border border-[rgba(215,0,21,0.2)] bg-[var(--danger-soft)] px-4 py-3 text-sm">
                    <AlertTriangle size={18} className="mt-0.5 flex-shrink-0 text-[var(--danger)]" />
                    <span>{authError}</span>
                  </div>
                )}
                {children}
              </div>
            </main>
            <MobileBottomNav items={workspaceNavItems} onOpenMenu={() => setMobileOpen(true)} />
            <InstallPrompt />
          </div>
        </>
      )}
    </div>
  );
};

export default Layout;
