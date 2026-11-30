// Icons: lucide-react only — do not mix libraries
import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, AlertCircle, Terminal } from 'lucide-react';
import RippleButton from '../../../components/ui/RippleButton';
import TuxModel from '../../../components/TuxModel';
import styles from './AskTuxTab.module.css';

const MAX_QUESTION_CHARS = 500;

const QUICK_PROMPTS = [
  "Why didn't my last command work?",
  'What command or concept should I look at?',
  'Am I missing a flag or redirection?',
];

/**
 * Renders plain prose with inline `code` segments styled as monospace badges.
 */
function renderInlineCode(text) {
  const parts = String(text || '').split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className={styles.inlineCode}>
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * AskTuxTab — LeetCode-style Socratic AI tutor tab powered by Gemini.
 * Inspects recent terminal commands and mission context to give targeted
 * nudges without spoiling the exact solution.
 */
export default function AskTuxTab({
  mission,
  vm,
  onAskTux,
  askTuxUsed = 0,
  hintsUsed = 0,
}) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const threadEndRef = useRef(null);

  // Reset conversation when switching missions
  useEffect(() => {
    setMessages([]);
    setQuestion('');
    setError(null);
  }, [mission?.id]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isLoading]);

  const submitQuestion = async (rawText) => {
    const trimmed = (rawText ?? question).trim();
    if (!trimmed || isLoading || !onAskTux) return;

    setError(null);
    setQuestion('');

    const recentCommands = vm?.getRecentCommands?.() ?? [];
    const userMsg = {
      id: `${Date.now()}-q`,
      role: 'user',
      text: trimmed,
      commandCount: recentCommands.length,
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const result = await onAskTux(trimmed, recentCommands);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: 'tux',
          text: result.answer,
          xpMultiplier: result.xpMultiplier,
        },
      ]);
    } catch (err) {
      setError(err?.message || 'Tux could not answer right now. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submitQuestion(question);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitQuestion(question);
    }
  };

  const assistCount = hintsUsed + askTuxUsed;

  return (
    <div className={styles.askTuxTab} role="region" aria-label="Ask Tux AI tutor">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className={styles.header}>
        <div className={styles.mascotArea}>
          <TuxModel size={52} animate className={styles.tuxMascot} />
          <div className={styles.headerText}>
            <div className={styles.titleRow}>
              <h3 className={styles.title}>Ask Tux</h3>
              <span className={styles.aiBadge}>
                <Sparkles size={11} aria-hidden="true" />
                AI Tutor
              </span>
            </div>
            <p className={styles.subtitle}>
              Stuck? Ask Tux for a nudge. Tux sees your recent terminal commands and
              guides you toward the answer without spoiling it.
            </p>
          </div>
        </div>

        <div className={styles.xpNotice}>
          <AlertCircle size={13} className={styles.xpIcon} aria-hidden="true" />
          <span>
            Each question counts toward the same XP assist scale as curated hints
            {assistCount > 0 ? ` (${assistCount} assist${assistCount === 1 ? '' : 's'} used)` : ''}.
          </span>
        </div>
      </div>

      {/* ── Conversation Thread ────────────────────────────────────────── */}
      <div className={styles.thread}>
        {messages.length === 0 ? (
          <div className={styles.emptyState}>
            <p className={styles.emptyTitle}>Try asking Tux about your progress:</p>
            <div className={styles.quickPrompts}>
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className={styles.promptChip}
                  onClick={() => submitQuestion(prompt)}
                  disabled={isLoading}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={msg.role === 'user' ? styles.userBubble : styles.tuxBubble}
            >
              <div className={styles.bubbleMeta}>
                <span className={styles.bubbleAuthor}>
                  {msg.role === 'user' ? 'You' : 'Tux'}
                </span>
                {msg.role === 'user' && msg.commandCount > 0 && (
                  <span className={styles.cmdContextTag}>
                    <Terminal size={10} aria-hidden="true" />
                    {msg.commandCount} recent cmd{msg.commandCount === 1 ? '' : 's'}
                  </span>
                )}
              </div>
              <p className={styles.bubbleText}>
                {msg.role === 'tux' ? renderInlineCode(msg.text) : msg.text}
              </p>
            </div>
          ))
        )}

        {isLoading && (
          <div className={styles.tuxBubble} aria-live="polite">
            <div className={styles.bubbleMeta}>
              <span className={styles.bubbleAuthor}>Tux</span>
            </div>
            <p className={styles.thinkingText}>Thinking about your commands…</p>
          </div>
        )}

        {error && (
          <div className={styles.errorBanner} role="alert">
            <AlertCircle size={14} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div ref={threadEndRef} />
      </div>

      {/* ── Input Composer ─────────────────────────────────────────────── */}
      <form className={styles.composer} onSubmit={handleSubmit}>
        <textarea
          className={styles.input}
          value={question}
          onChange={(e) => setQuestion(e.target.value.slice(0, MAX_QUESTION_CHARS))}
          onKeyDown={handleKeyDown}
          placeholder="Ask Tux what you're stuck on… (Enter to send)"
          rows={2}
          maxLength={MAX_QUESTION_CHARS}
          disabled={isLoading}
          aria-label="Question for Tux"
        />
        <div className={styles.composerFooter}>
          <span className={styles.charCount}>
            {question.length}/{MAX_QUESTION_CHARS}
          </span>
          <RippleButton
            type="submit"
            className={styles.sendBtn}
            disabled={isLoading || !question.trim()}
          >
            <Send size={13} aria-hidden="true" />
            <span>{isLoading ? 'Asking…' : 'Ask Tux'}</span>
          </RippleButton>
        </div>
      </form>
    </div>
  );
}
