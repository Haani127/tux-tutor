import React, { useState } from 'react';
import { AlertCircle, LoaderCircle, MessageCircle, Send, Sparkles } from 'lucide-react';
import styles from './AskTuxTab.module.css';

function getNextMultiplier(assistCount) {
  if (assistCount === 0) return '80%';
  if (assistCount === 1) return '60%';
  return '40%';
}

export default function AskTuxTab({ onAskTux, getCommands, assistCount = 0, isAsking = false }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanQuestion = question.trim();
    if (!cleanQuestion || isAsking || !onAskTux) return;

    setError('');
    setAnswer('');
    try {
      const response = await onAskTux(cleanQuestion, getCommands?.() || []);
      setAnswer(response);
      setQuestion('');
    } catch (err) {
      setError(err?.message || 'Tux could not answer just now. Please try again.');
    }
  };

  return (
    <section className={styles.askTab} aria-label="Ask Tux for a mission hint">
      <header className={styles.header}>
        <div className={styles.iconBadge} aria-hidden="true">
          <MessageCircle size={18} />
        </div>
        <div>
          <h2 className={styles.title}>Ask Tux</h2>
          <p className={styles.subtitle}>Get a small nudge based on your mission and recent commands.</p>
        </div>
      </header>

      <div className={styles.guidance}>
        <Sparkles size={15} aria-hidden="true" />
        <p>Tux will point you in the right direction without giving away the solution.</p>
      </div>

      {answer && (
        <div className={styles.answerCard} aria-live="polite">
          <span className={styles.answerLabel}>Tux’s hint</span>
          <p>{answer}</p>
        </div>
      )}

      {error && (
        <div className={styles.error} role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.label} htmlFor="ask-tux-question">What are you stuck on?</label>
        <textarea
          id="ask-tux-question"
          className={styles.input}
          value={question}
          onChange={(event) => setQuestion(event.target.value.slice(0, 500))}
          placeholder="Ask about a command, flag, or mission step…"
          maxLength={500}
          rows={4}
          required
          disabled={isAsking}
        />
        <div className={styles.formFooter}>
          <span className={styles.counter}>{question.length}/500</span>
          <button className={styles.submitBtn} type="submit" disabled={!question.trim() || isAsking}>
            {isAsking ? <LoaderCircle size={15} className={styles.spinner} /> : <Send size={14} />}
            <span>{isAsking ? 'Thinking…' : 'Ask Tux'}</span>
          </button>
        </div>
      </form>

      <p className={styles.penalty}>
        Each question counts as a hint. Your completion reward will be {getNextMultiplier(assistCount)} of base XP after this question.
      </p>
    </section>
  );
}
