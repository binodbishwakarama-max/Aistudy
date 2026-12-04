import React, { useEffect, useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  Zap,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandMark from '../components/BrandMark';
import Button from '../components/ui/Button';
import HeroInteractiveDemo from '../components/landing/HeroInteractiveDemo';
import RetentionSimulator from '../components/landing/RetentionSimulator';
import { playSound } from '../utils/soundEngine';

const TESTIMONIALS = [
  {
    quote: "Uploaded my 5th sem DBMS & Operating Systems lecture PDFs the night before CIA exams. MindFlow's active recall cards saved my internal marks!",
    name: "Rohan Sharma",
    role: "Computer Science (CSE), DSU Bangalore",
  },
  {
    quote: "The adaptive quiz engine automatically highlighted my weak Signal Processing topics before midterms. I scored 94% in my DSU semester exams.",
    name: "Ananya Deshmukh",
    role: "Electronics & Communication (ECE), DSU",
  },
  {
    quote: "No fluff or useless dashboard clutter. Just clean flashcards from our exact DSU lecture PPTs. A must-have for every engineering student.",
    name: "Karthik Venkatesh",
    role: "Data Science (B.Tech), DSU Bangalore",
  },
];

const FEATURES = [
  {
    icon: FileText,
    title: "Notes & PDFs to flashcards",
    desc: "Extracts key concepts, definitions, and examples from lecture PDFs, slides, and pasted notes.",
  },
  {
    icon: Layers,
    title: "Spaced review scheduling",
    desc: "Brings cards back right before memory fades so you review what needs work, not what you already know.",
  },
  {
    icon: Zap,
    title: "Adaptive practice quizzes",
    desc: "Multiple-choice checks adjust difficulty based on your weak topics and explain every answer.",
  },
  {
    icon: BarChart3,
    title: "Clear study momentum",
    desc: "Track daily consistency, card mastery, and quiz accuracy in one calm workspace.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Upload a PDF or paste notes",
    desc: "Add lecture slides, readings, or a DSU Hub subject outline—no manual card formatting needed.",
  },
  {
    step: "02",
    title: "Generate cards & a quiz",
    desc: "MindFlow builds ~15 flashcards with source quotes and lets you follow up with practice questions.",
  },
  {
    step: "03",
    title: "Return for due reviews",
    desc: "Rate recall with Space & 1–4 hotkeys or taps; weak cards come back tomorrow while strong ones space out.",
  },
];

const Landing = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [currentTestimonial, setCurrentTestimonial] = useState(0);
  const [navScrolled, setNavScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setNavScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!loading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[var(--bg-base)] text-[var(--text-primary)] antialiased font-sans">
      {/* 1. Translucent Navigation Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 pt-[var(--safe-area-top)] transition-all duration-300 ${
          navScrolled
            ? 'border-b border-[rgba(255,255,255,0.6)] bg-[var(--bg-base)]/85 backdrop-blur-[20px] saturate-[180%] shadow-sm py-2.5 sm:py-3'
            : 'bg-transparent py-3.5 sm:py-5'
        }`}
      >
        <div className="mx-auto max-w-7xl px-[max(0.75rem,var(--safe-area-left))] pr-[max(0.75rem,var(--safe-area-right))] sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2">
            <Link to="/" className="flex min-w-0 items-center gap-2">
              <BrandMark />
              <span className="truncate font-heading text-base font-bold tracking-tight text-[var(--text-primary)] sm:text-lg">
                MindFlow
              </span>
            </Link>

            <nav className="hidden items-center gap-6 md:flex lg:gap-8" aria-label="Landing navigation">
              <Link to="/dsu-hub" className="inline-flex min-h-[44px] items-center text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                DSU Hub
              </Link>
              <a href="#simulator" className="inline-flex min-h-[44px] items-center text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                How spacing works
              </a>
              <a href="#features" className="inline-flex min-h-[44px] items-center text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                Features
              </a>
              <a href="#how" className="inline-flex min-h-[44px] items-center text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                Workflow
              </a>
              <a href="#testimonials" className="inline-flex min-h-[44px] items-center text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                Students
              </a>
            </nav>

            <div className="flex flex-shrink-0 items-center gap-1.5 sm:gap-3">
              <Link to="/dsu-hub" className="hidden min-h-[44px] items-center px-2 text-xs font-semibold text-[var(--accent)] hover:underline min-[420px]:inline-flex md:hidden">
                DSU Hub
              </Link>
              <Link to="/login" className="inline-flex min-h-[44px] items-center whitespace-nowrap px-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:px-3">
                Sign In
              </Link>
              <Motion.div whileTap={{ scale: 0.97 }}>
                <Button size="sm" className="!px-3 whitespace-nowrap sm:!px-4" rightIcon={ArrowRight} onClick={() => navigate('/register')}>
                  Start Free
                </Button>
              </Motion.div>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section className="relative overflow-x-clip pt-[calc(5rem+var(--safe-area-top))] pb-14 sm:pt-32 sm:pb-20 md:pt-40 md:pb-28">
        <div className="mx-auto max-w-7xl px-[max(0.875rem,var(--safe-area-left))] pr-[max(0.875rem,var(--safe-area-right))] sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-12">
            {/* Hero Left Column */}
            <Motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
              className="min-w-0 space-y-5 text-left sm:space-y-6"
            >
              {/* Main Optical Headline */}
              <h1 className="font-heading text-[clamp(1.625rem,5.5vw,3.5rem)] font-extrabold leading-[1.08] tracking-tight text-[var(--text-primary)]">
                Structured Active Recall for Complex Coursework.
              </h1>

              {/* Subheadline */}
              <p className="max-w-xl text-sm text-[var(--text-secondary)] sm:text-base md:text-lg leading-relaxed">
                Upload lecture slides, PDFs, or pasted notes. MindFlow builds active-recall flashcards, checks weak spots with quizzes, and schedules due reviews.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center pt-2">
                <Motion.div whileTap={{ scale: 0.97 }} className="w-full sm:w-auto">
                  <Button size="lg" className="w-full justify-center" rightIcon={ArrowRight} onClick={() => navigate('/register')}>
                    Start Free Sprint
                  </Button>
                </Motion.div>
                <Motion.div whileTap={{ scale: 0.97 }} className="w-full sm:w-auto">
                  <Button size="lg" variant="secondary" className="w-full justify-center" onClick={() => navigate('/demo/flashcards')}>
                    Try Live Demo Deck
                  </Button>
                </Motion.div>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Studying DSU engineering exams?{' '}
                <Link to="/dsu-hub" className="inline-flex min-h-[44px] items-center font-semibold text-[var(--accent)] hover:underline">
                  Browse free DSU Hub PYQs &amp; syllabus notes →
                </Link>
              </p>
            </Motion.div>

            {/* Hero Right Column — Interactive Product Showcase */}
            <Motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.4, delay: 0.1 }}
            >
              <HeroInteractiveDemo />
            </Motion.div>
          </div>
        </div>
      </section>

      {/* 3. Scientific Ebbinghaus Retention Simulator */}
      <section id="simulator" className="py-14 sm:py-20 border-y border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
          >
            <RetentionSimulator />
          </Motion.div>
        </div>
      </section>

      {/* 4. Core Feature Pillars Bento Grid */}
      <section id="features" className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] font-mono">
              ACTIVE RECALL MECHANICS
            </span>
            <h2 className="font-heading text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Engineered For Exam Preparation.
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Grounded in neuroscience principles to maintain high retention with predictable review schedules.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:mt-16 sm:gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feat, index) => {
              const Icon = feat.icon;
              return (
                <Motion.div
                  key={feat.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.35, delay: index * 0.06 }}
                  className="rounded-[20px] border border-[var(--border)] bg-white p-6 space-y-4 shadow-[var(--shadow-soft)] transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-primary)]">
                    <Icon size={20} />
                  </div>
                  <h3 className="font-heading text-base font-bold text-[var(--text-primary)] tracking-tight">
                    {feat.title}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {feat.desc}
                  </p>
                </Motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. 3-Step Process Walkthrough */}
      <section id="how" className="py-16 sm:py-24 border-t border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] font-mono">
              WORKFLOW
            </span>
            <h2 className="font-heading text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              From PDF Source to Spaced Queue.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:mt-16 sm:gap-8 md:grid-cols-3">
            {STEPS.map((st, index) => (
              <Motion.div
                key={st.step}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ type: 'spring', bounce: 0, duration: 0.4, delay: index * 0.1 }}
                className="relative rounded-[20px] border border-[var(--border)] bg-white p-6 sm:p-8 text-left space-y-4 shadow-sm"
              >
                <span className="font-mono text-2xl font-bold text-[var(--text-muted)]">
                  {st.step}
                </span>
                <h3 className="font-heading text-lg font-bold text-[var(--text-primary)] tracking-tight">
                  {st.title}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {st.desc}
                </p>
              </Motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. DSU Student Testimonials Carousel */}
      <section id="testimonials" className="py-16 sm:py-24 border-t border-[var(--border)]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] font-mono">
            STUDENT REVIEWS
          </span>
          <h2 className="font-heading mt-2 text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Trusted by DSU Students.
          </h2>

          <div className="relative mt-8 sm:mt-12 min-h-[160px] rounded-[20px] sm:rounded-[24px] border border-[var(--border)] bg-white p-5 sm:p-8 shadow-sm">
            <AnimatePresence mode="wait">
              <Motion.div
                key={currentTestimonial}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                className="space-y-6"
              >
                <blockquote className="text-sm text-[var(--text-primary)] sm:text-base md:text-lg leading-relaxed font-medium italic">
                  "{TESTIMONIALS[currentTestimonial].quote}"
                </blockquote>

                <div className="text-center">
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      {TESTIMONIALS[currentTestimonial].name}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {TESTIMONIALS[currentTestimonial].role}
                    </div>
                </div>
              </Motion.div>
            </AnimatePresence>

            {/* Testimonial Nav Buttons */}
            <div className="mt-8 flex items-center justify-center gap-3">
              <Motion.button
                type="button"
                aria-label="Previous student review"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setCurrentTestimonial((p) => (p + TESTIMONIALS.length - 1) % TESTIMONIALS.length);
                  playSound('click');
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
              >
                <ChevronLeft size={18} />
              </Motion.button>
              <span className="font-mono text-xs text-[var(--text-muted)]">
                {currentTestimonial + 1} / {TESTIMONIALS.length}
              </span>
              <Motion.button
                type="button"
                aria-label="Next student review"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setCurrentTestimonial((p) => (p + 1) % TESTIMONIALS.length);
                  playSound('click');
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
              >
                <ChevronRight size={18} />
              </Motion.button>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Call To Action Banner */}
      <section className="py-14 sm:py-20 border-t border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="font-heading text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Start Your Next Study Sprint.
          </h2>
          <p className="max-w-xl mx-auto text-sm text-[var(--text-secondary)] leading-relaxed">
            Upload lecture notes or slide decks to generate active recall cards and Leitner spaced repetition queues.
          </p>
          <div className="pt-2 flex justify-center">
            <Motion.div whileTap={{ scale: 0.97 }}>
              <Button size="lg" rightIcon={ArrowRight} onClick={() => navigate('/register')}>
                Create Free Account
              </Button>
            </Motion.div>
          </div>
        </div>
      </section>

      {/* 8. Footer */}
      <footer className="border-t border-[var(--border)] bg-white py-12 text-xs text-[var(--text-muted)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4 mb-12 text-left">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <BrandMark />
                <span className="font-heading text-base font-bold text-[var(--text-primary)]">
                  MindFlow
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Focused flashcards, practice quizzes, and spaced review queues built for real coursework and exam prep.
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-semibold uppercase tracking-wider text-[var(--text-primary)] font-mono">
                Product
              </div>
              <ul className="space-y-1.5">
                <li><Link to="/dsu-hub" className="hover:text-[var(--text-primary)] transition-colors">DSU Hub (PYQs &amp; Notes)</Link></li>
                <li><a href="#simulator" className="hover:text-[var(--text-primary)] transition-colors">Retention Curve</a></li>
                <li><a href="#features" className="hover:text-[var(--text-primary)] transition-colors">Concept Search</a></li>
                <li><a href="#how" className="hover:text-[var(--text-primary)] transition-colors">Spaced Review Flow</a></li>
              </ul>
            </div>

            <div className="space-y-2">
              <div className="font-semibold uppercase tracking-wider text-[var(--text-primary)] font-mono">
                Study Modes
              </div>
              <ul className="space-y-1.5">
                <li><Link to="/demo/flashcards" className="hover:text-[var(--text-primary)] transition-colors">Demo Flashcards</Link></li>
                <li><Link to="/demo/quizzes" className="hover:text-[var(--text-primary)] transition-colors">Demo Quiz</Link></li>
                <li><Link to="/upload" className="hover:text-[var(--text-primary)] transition-colors">Upload PDF or Notes</Link></li>
              </ul>
            </div>

            <div className="space-y-2">
              <div className="font-semibold uppercase tracking-wider text-[var(--text-primary)] font-mono">
                Account
              </div>
              <ul className="space-y-1.5">
                <li><Link to="/login" className="hover:text-[var(--text-primary)] transition-colors">Sign In</Link></li>
                <li><Link to="/register" className="hover:text-[var(--text-primary)] transition-colors">Create Account</Link></li>
                <li><Link to="/settings" className="hover:text-[var(--text-primary)] transition-colors">Workspace Settings</Link></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              © {new Date().getFullYear()} MindFlow. Built for focused studying.
            </div>
            <div className="flex items-center gap-4 font-mono">
              <Link to="/privacy" className="hover:text-[var(--text-primary)] transition-colors">Privacy Policy</Link>
              <span>·</span>
              <Link to="/terms" className="hover:text-[var(--text-primary)] transition-colors">Terms of Service</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
