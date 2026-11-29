import React, { useEffect, useRef, useState } from 'react';
import { useXterm } from './useXterm';
import TerminalToolbar from './TerminalToolbar';
import { findTerminalErrorTip, shouldShowTerminalTip } from './errorTipRules';
import styles from './TerminalPanel.module.css';

/**
 * TerminalPanel — Integrates xterm.js with CheerpX Linux VM.
 * Pure black background, themed block cursor, toolbar with Upload, Reset, Check my work.
 */
export default function TerminalPanel({
  vm,
  mission,
  onCheckWork,
  onResetMission,
  onUploadSuccess,
  isChecking,
}) {
  const { containerRef, termRef } = useXterm();
  const detachRef = useRef(null);
  const outputTailRef = useRef('');
  const lastShownRef = useRef(new Map());
  const [tip, setTip] = useState(null);
  const [tipsEnabled] = useState(() => {
    try { return localStorage.getItem('tux_terminal_tips_enabled') !== 'false'; }
    catch { return true; }
  });
  const subscribeOutput = vm.subscribeOutput;

  useEffect(() => {
    if (!tipsEnabled || !subscribeOutput) return undefined;
    return subscribeOutput((chunk) => {
      outputTailRef.current = `${outputTailRef.current}${chunk}`.slice(-2400);
      const match = findTerminalErrorTip(outputTailRef.current);
      if (!match || !shouldShowTerminalTip(lastShownRef.current.get(match.id))) return;
      lastShownRef.current.set(match.id, Date.now());
      setTip(match);
    });
  }, [tipsEnabled, subscribeOutput]);

  useEffect(() => {
    if (!tip) return undefined;
    const timer = window.setTimeout(() => setTip(null), 7000);
    return () => window.clearTimeout(timer);
  }, [tip]);

  // Bind xterm to CheerpX custom console input/output
  useEffect(() => {
    if (!termRef.current || !vm.ready) return;

    detachRef.current = vm.attachTerminal(termRef.current);

    return () => {
      if (detachRef.current) {
        detachRef.current();
        detachRef.current = null;
      }
    };
  }, [vm, termRef]);

  // Reset the emulator alongside the workspace: xterm keeps its own buffer
  // and scrollback, which the shell's filesystem reset never touches.
  const handleResetMission = async () => {
    await onResetMission?.();

    const term = termRef.current;
    if (term) {
      // CSI 2 J clears the visible screen, CSI 3 J clears scrollback, and
      // CSI H returns the cursor home. term.clear() drops xterm's buffer too.
      term.clear();
      term.write('\x1b[2J\x1b[3J\x1b[H');
      term.scrollToTop();

      // Keep the existing shell session and ask it for a fresh prompt.
      vm.sendTerminalInput?.('\r');
      term.focus();
      requestAnimationFrame(() => term.scrollToBottom());
    }

    outputTailRef.current = '';
    lastShownRef.current.clear();
    setTip(null);
  };

  // Handle keyboard focus escape mechanism (Section 11 Accessibility)
  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      containerRef.current?.blur();
    }
  };

  return (
    <div
      className={styles.terminalPanel}
      role="region"
      aria-label="Linux Interactive Terminal"
    >
      <TerminalToolbar
        vm={vm}
        mission={mission}
        onCheckWork={onCheckWork}
        onResetMission={handleResetMission}
        onUploadSuccess={onUploadSuccess}
        isChecking={isChecking}
      />

      <div
        className={styles.terminalContainer}
        ref={containerRef}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        aria-label="Interactive Linux Shell. Press Escape then Tab to exit terminal focus."
      />

      {tip && (
        <div className={styles.terminalTip} role="status" aria-live="polite">
          <strong>Tux tip</strong>
          <span>{tip.message}</span>
        </div>
      )}

      <footer className={styles.terminalFooter}>
        <span className={styles.kbNotice}>
          Accessibility: Press <kbd>Esc</kbd> then <kbd>Tab</kbd> to leave terminal
        </span>
        <span className={styles.creditLine}>
          Terminal powered by{' '}
          <a
            href="https://cheerpx.io"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.creditLink}
          >
            CheerpX
          </a>
        </span>
      </footer>
    </div>
  );
}
