// Icons: lucide-react only — do not mix libraries
import RippleButton from '../../../components/ui/RippleButton';
import Tooltip from '../../../components/ui/Tooltip';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../../../components/ui/alert-dialog';
import React, { useEffect, useRef, useState } from 'react';
import {
  RotateCcw,
  CheckSquare,
  Terminal as TermIcon,
} from 'lucide-react';
import UploadButton from './UploadButton';
import styles from './TerminalToolbar.module.css';

/**
 * TerminalToolbar — Actions for the in-browser Linux Terminal.
 * Includes Reset (with confirmation dialog) and the "Check my work"
 * validation trigger. The theme toggle lives in the page header.
 */
export default function TerminalToolbar({
  vm,
  mission,
  onCheckWork,
  onResetMission,
  onUploadSuccess,
  isChecking,
}) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetTipBlocked, setResetTipBlocked] = useState(false);
  const resetStartedRef = useRef(false);

  // Suppress the tooltip while the dialog is open and briefly after it closes,
  // so restored focus/pointer does not leave a stale tooltip behind.
  useEffect(() => {
    if (showResetConfirm || !resetTipBlocked) return undefined;
    const timer = window.setTimeout(() => setResetTipBlocked(false), 500);
    return () => window.clearTimeout(timer);
  }, [showResetConfirm, resetTipBlocked]);

  const handleConfirmReset = async () => {
    if (resetStartedRef.current) return;
    resetStartedRef.current = true;
    setIsResetting(true);
    try {
      await onResetMission();
      setShowResetConfirm(false);
    } catch (err) {
      console.error('Reset error:', err);
    } finally {
      resetStartedRef.current = false;
      setIsResetting(false);
    }
  };

  return (
    <header className={styles.toolbar} aria-label="Terminal controls">
      <div className={styles.leftGroup}>
        <span className={styles.trafficLights} aria-hidden="true">
          <span className={styles.dotRed} />
          <span className={styles.dotYellow} />
          <span className={styles.dotGreen} />
        </span>
        <div className={styles.statusIndicator}>
          <span className={styles.terminalLabel}>
            <TermIcon size={13} className={styles.termIcon} />
            user@tux
          </span>
        </div>
      </div>

      <div className={styles.rightGroup}>
        {/* Upload Button (if allowed) */}
        {mission?.allowUpload && (
          <UploadButton
            vm={vm}
            mission={mission}
            onUploadComplete={onUploadSuccess}
          />
        )}

        {/* Reset Button — COSS UI Alert Dialog */}
        <AlertDialog
          open={showResetConfirm}
          onOpenChange={(open) => {
            setShowResetConfirm(open);
            if (open) setResetTipBlocked(true);
          }}
        >
          <Tooltip
            label="Reset mission files to initial state"
            disabled={resetTipBlocked}
          >
            <AlertDialogTrigger
              render={
                <RippleButton
                  type="button"
                  className={styles.resetBtn}
                  aria-label="Reset mission files"
                />
              }
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </AlertDialogTrigger>
          </Tooltip>

          <AlertDialogPopup bottomStickOnMobile={false}>
            <AlertDialogHeader>
              <AlertDialogTitle>Reset Mission Filesystem?</AlertDialogTitle>
              <AlertDialogDescription>
                This will re-initialize your workspace files and rerun the mission
                setup script. Any unsaved changes in your home directory will be reset.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogClose
                render={
                  <RippleButton
                    type="button"
                    className={styles.cancelBtn}
                    disabled={isResetting}
                  />
                }
              >
                Cancel
              </AlertDialogClose>
              <RippleButton
                type="button"
                className={styles.confirmResetBtn}
                onClick={handleConfirmReset}
                disabled={isResetting}
              >
                {isResetting ? 'Resetting...' : 'Yes, Reset Workspace'}
              </RippleButton>
            </AlertDialogFooter>
          </AlertDialogPopup>
        </AlertDialog>

        {/* Check My Work Button — intentionally has no tooltip. */}
        <RippleButton
          type="button"
          className={styles.checkBtn}
          onClick={onCheckWork}
          disabled={isChecking}
          aria-label="Check my work"
        >
          <CheckSquare size={14} />
          <span>{isChecking ? 'Checking...' : 'Check my work'}</span>
        </RippleButton>
      </div>

    </header>
  );
}
