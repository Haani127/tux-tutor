import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  TerminalSquare,
  Map,
  Trophy,
  Zap,
  Check,
  ChevronRight,
} from 'lucide-react';
import TuxModel from '../components/TuxModel';
import TuxMood from '../components/TuxMood';
import styles from './LandingPage.module.css';

const FEATURES = [
  {
    icon: TerminalSquare,
    title: 'Interactive Lessons',
    desc: 'Type real commands in a safe, simulated Linux terminal and watch each new concept come to life.',
  },
  {
    icon: Map,
    title: 'Guided Learning Paths',
    desc: 'A structured route from your very first command to shell scripting, permissions, and beyond.',
  },
  {
    icon: Trophy,
    title: 'XP, Streaks & Badges',
    desc: 'Every lesson earns experience. Keep your daily streak alive and collect badges as you level up.',
  },
  {
    icon: Zap,
    title: 'Quizzes & Challenges',
    desc: 'Quick knowledge checks and boss-level challenges lock each concept in for good.',
  },
];

const STEPS = [
  {
    title: 'Create your free account',
    desc: 'Sign up with email or Google in seconds — no credit card, no setup, no catch.',
  },
  {
    title: 'Follow the guided path',
    desc: 'Start with the essentials and move through lessons that build on each other in order.',
  },
  {
    title: 'Practice & level up',
    desc: 'Run real commands, pass the quizzes, and watch your XP, streak, and badges grow.',
  },
];

// Computed once at module load — keeps the render pure (oxlint react/purity)
const CURRENT_YEAR = new Date().getFullYear();

export default function LandingPage() {
  const navigate = useNavigate();

  /* Defense-in-depth for the OAuth hand-off: the backend now redirects
     straight to /login#auth_token=…, but if an old redirect (or a stale
     bookmark) lands on "/" carrying auth params, forward them intact so
     the sign-in screen can consume the token instead of dropping it. */
  useEffect(() => {
    const { hash } = window.location;
    if (hash.includes('auth_token=') || hash.includes('auth_error=')) {
      navigate({ pathname: '/login', hash }, { replace: true });
    }
  }, [navigate]);

  return (
    <div className={styles.page}>
      {/* ── Navbar ──────────────────────────────────────────────────── */}
      <header className={styles.nav}>
        <div className={styles.navInner}>
          <Link to="/" className={styles.brand} aria-label="Tux Tutor home">
            <TuxModel size={36} animate={false} />
            <span className={styles.brandTitle}>
              <span className={styles.brandTux}>TUX</span>{' '}
              <span className={styles.brandTutor}>TUTOR</span>
            </span>
          </Link>
          <nav className={styles.navActions} aria-label="Account">
            <Link to="/login" className={`apple-btn-secondary ${styles.navSecondary}`}>
              Login
            </Link>
            <Link to="/register" className="apple-btn-primary">
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* ── Hero ────────────────────────────────────────────────────── */}
        <section className={styles.hero}>
          <div className={styles.heroInner}>
            <div className={styles.heroCopy}>
              <span className="apple-eyebrow">Linux Learning Platform</span>
              <h1 className={styles.heroHeadline}>
                <span className="headline-accent">Learn Linux.</span>{' '}
                <span className="headline-rest">The right way.</span>
              </h1>
              <p className={styles.heroLead}>
                Tux-Tutor turns the command line into a game. Master real Linux
                skills through interactive lessons, guided paths, and a terminal
                that is always ready for your next command.
              </p>
              <div className={styles.heroActions}>
                <Link to="/register" className="apple-btn-primary">
                  Start Learning Free
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/login" className="apple-btn-secondary">
                  Login
                </Link>
              </div>
              <p className={styles.heroHint}>
                <Check size={14} aria-hidden="true" />
                Free forever · No credit card required
              </p>
            </div>

            <div className={styles.heroVisual}>
              <div className={styles.heroTux}>
                <TuxModel size={240} animate />
              </div>
              {/* Terminal mockup — global .terminal-* classes, mono only here */}
              <div className="terminal-window">
                <div className="terminal-header">
                  <span className="terminal-dot active" />
                  <span className="terminal-dot" />
                  <span className="terminal-dot" />
                  <span className="terminal-title">tux@tutor: ~/lessons</span>
                </div>
                <div className="terminal-body">
                  <div>
                    <span className="terminal-prompt">$</span>
                    whoami
                  </div>
                  <div className={styles.termMuted}>future-linux-ninja</div>
                  <div>
                    <span className="terminal-prompt">$</span>
                    ./start --lesson shell-basics
                  </div>
                  <div className={styles.termSuccess}>
                    ✔ Navigating the filesystem · +20 XP
                  </div>
                  <div className={styles.termSuccess}>
                    ✔ Quiz: paths & permissions · +15 XP
                  </div>
                  <div>
                    <span className="terminal-prompt">$</span>
                    <span className={styles.termCursor} aria-hidden="true">
                      &nbsp;
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Features ────────────────────────────────────────────────── */}
        <section className={styles.section}>
          <div className={`${styles.sectionInner} ${styles.sectionInnerWide}`}>
            <div className={styles.sectionHeader}>
              <span className="apple-eyebrow">Why Tux-Tutor</span>
              <h2>Everything you need to go from beginner to confident.</h2>
              <p className={styles.sectionLead}>
                No walls of documentation. Just short, hands-on lessons that
                meet you where you are and move at your pace.
              </p>
            </div>
            <div className={styles.featureGrid}>
              {FEATURES.map(({ icon: Icon, title, desc }) => (
                <article key={title} className={styles.featureCard}>
                  <span className={styles.featureIcon}>
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── How it works ────────────────────────────────────────────── */}
        <section className={styles.sectionAlt}>
          <div className={styles.sectionInner}>
            <div className={styles.sectionHeader}>
              <span className="apple-eyebrow">How it works</span>
              <h2>Three steps. That's it.</h2>
            </div>
            <ol className={styles.stepsGrid}>
              {STEPS.map((step, idx) => (
                <li key={step.title} className={styles.step}>
                  <span className={styles.stepChip}>Step {idx + 1}</span>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── CTA banner ──────────────────────────────────────────────── */}
        <section className={styles.section}>
          <div className={styles.sectionInner}>
            <div className={`panel-burgundy ${styles.ctaBanner}`}>
              <div className={styles.ctaMood} aria-hidden="true">
                <TuxMood mood="happy" size={170} />
              </div>
              <div className={styles.ctaCopy}>
                <h2>Your terminal is waiting.</h2>
                <p>
                  Join Tux-Tutor and make your first command today. It takes
                  less than a minute — and it's free.
                </p>
                <div className={styles.ctaActions}>
                  <Link to="/register" className="apple-btn-primary">
                    Start Learning Free
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                  <Link to="/login" className="apple-btn-secondary">
                    I already have an account
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ────────────────────────────────────────────────────── */}
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <TuxModel size={28} animate={false} />
            <span className={styles.brandTitle}>
              <span className={styles.brandTux}>TUX</span>{' '}
              <span className={styles.brandTutor}>TUTOR</span>
            </span>
          </div>
          <nav className={styles.footerLinks} aria-label="Footer">
            <Link to="/login" className="apple-link">
              Login
            </Link>
            <Link to="/register" className="apple-link">
              Get Started
            </Link>
            <Link to="/about" className="apple-link">
              About
            </Link>
          </nav>
          <p className={styles.footerCopy}>
            © {CURRENT_YEAR} Tux-Tutor · Learn Linux, the fun way.
          </p>
        </div>
      </footer>
    </div>
  );
}
