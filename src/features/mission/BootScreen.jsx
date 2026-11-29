// Icons: lucide-react only — do not mix libraries
import RippleButton from '../../components/ui/RippleButton';
import React from 'react';
import { AlertTriangle, RefreshCw, Terminal } from 'lucide-react';
import TuxModel from '../../components/TuxModel';
import ProgressBar from '../../components/ui/ProgressBar';
import styles from './BootScreen.module.css';
import { useTheme } from '../../context/useTheme';

/**
 * BootScreen — Editorial loading screen during CheerpX VM boot.
 * Displays thinking Tux, a live progress indicator, or error guidance with retry.
 *
 * @param {string} [progress] — current boot stage label
 * @param {{title?: string, message: string, hint?: string, details?: string[]}} [error]
 * @param {() => void} [onRetry]
 * @param {string} [retryLabel='Retry Machine Boot']
 * @param {number} [value] — 0–100 when a real percentage is known; omit for an
 *   indeterminate sweeping bar
 */
export default function BootScreen({
  progress,
  error,
  onRetry,
  retryLabel = 'Retry Machine Boot',
  value,
}) {
  const isError = Boolean(error);
  const hasPercentage = typeof value === 'number' && Number.isFinite(value);
  const { theme } = useTheme();

  return (
    <div
      className={styles.bootScreen}
      data-theme={theme === 'dark' ? 'workspace' : 'workspace-light'}
      role="status"
      aria-live="polite"
      aria-label={isError ? 'Virtual machine boot error' : 'Starting Linux virtual machine'}
    >
      <div className={styles.container}>
        {/* Tux Mascot */}
        <div className={styles.mascotWrap}>
          <TuxModel size={110} animate={!isError} locked={isError} />
        </div>

        {/* Header */}
        <div className={styles.header}>
          <span className={styles.eyebrow}>
            <Terminal size={14} className={styles.eyebrowIcon} />
            Tux Tutor Linux Runtime
          </span>
          <h2 className={styles.title}>
            {isError ? error.title || 'Boot Failed' : 'Starting your Linux machine'}
          </h2>
        </div>

        {/* Content State */}
        {isError ? (
          <div className={styles.errorBox}>
            <div className={styles.errorMessage}>
              <AlertTriangle size={18} className={styles.errorIcon} />
              <span>{error.message}</span>
            </div>

            {error.details && (
              <div className={styles.detailsList}>
                <span className={styles.detailsLabel}>Missing Required Headers:</span>
                <ul>
                  {error.details.map((d, i) => (
                    <li key={i}>
                      <code>{d}</code>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {error.hint && <p className={styles.errorHint}>{error.hint}</p>}

            <RippleButton
              type="button"
              className={styles.retryBtn}
              onClick={onRetry}
              aria-label={retryLabel}
            >
              <RefreshCw size={14} />
              <span>{retryLabel}</span>
            </RippleButton>
          </div>
        ) : (
          <div className={styles.loadingBox}>
            <p className={styles.progressText}>{progress || 'Initializing environment...'}</p>
            <div className={styles.progressTrackWrap}>
              <ProgressBar
                value={hasPercentage ? value : 0}
                max={100}
                size="md"
                label="Machine Boot Progress"
                tone="accent"
                indeterminate={!hasPercentage}
              />
            </div>
            <span className={styles.infoNote}>
              Client-side x86 Linux virtualization via CheerpX. No remote servers involved.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
