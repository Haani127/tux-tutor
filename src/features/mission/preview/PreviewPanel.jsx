// Icons: lucide-react only — do not mix libraries
import React from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { BookOpen, FolderTree, Lightbulb, MessageCircle, ScanSearch } from 'lucide-react';
import TaskTab from './TaskTab';
import FilesTab from './FilesTab';
import HintsTab from './HintsTab';
import AskTuxTab from './AskTuxTab';
import CommandExplainer from './CommandExplainer';
import styles from './PreviewPanel.module.css';

/**
 * PreviewPanel — Left split pane housing Task, Files, Hints, and Ask Tux tabs.
 *
 * Tabs are built on Radix UI primitives, which supply the full WAI-ARIA tabs
 * pattern for free: correct role/aria wiring, roving tabindex, and
 * ArrowLeft/ArrowRight/Home/End keyboard navigation. Styling stays in
 * PreviewPanel.module.css so the visual design is unchanged.
 */
export default function PreviewPanel({
  mission,
  completedSteps = [],
  revealedHints = [],
  totalHints = 0,
  askTuxUsed = 0,
  onRevealHint,
  isRevealingHint = false,
  onAskTux,
  isAskingTux = false,
  vm,
}) {
  return (
    <div className={styles.previewPanel} role="region" aria-label="Mission instructions and files">
      <Tabs.Root className={styles.tabsRoot} defaultValue="task">
        {/* ── Tab Bar ──────────────────────────────────────────────────── */}
        <Tabs.List className={styles.tabBar} aria-label="Workspace tabs">
          <Tabs.Trigger value="task" className={styles.tabBtn}>
            <BookOpen size={14} aria-hidden="true" />
            <span>Task</span>
          </Tabs.Trigger>

          <Tabs.Trigger value="files" className={styles.tabBtn}>
            <FolderTree size={14} aria-hidden="true" />
            <span>Files</span>
          </Tabs.Trigger>

          <Tabs.Trigger value="hints" className={styles.tabBtn}>
            <Lightbulb size={14} aria-hidden="true" />
            <span>Hints</span>
            {totalHints > 0 && (
              <span className={styles.hintsBadge}>
                {revealedHints.length}/{totalHints}
              </span>
            )}
          </Tabs.Trigger>

          <Tabs.Trigger value="ask-tux" className={styles.tabBtn}>
            <MessageCircle size={14} aria-hidden="true" />
            <span>Ask Tux</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="explainer" className={styles.tabBtn}>
            <ScanSearch size={14} aria-hidden="true" />
            <span>Explain</span>
          </Tabs.Trigger>
        </Tabs.List>

        {/* ── Tab Content ──────────────────────────────────────────────── */}
        <Tabs.Content value="task" className={styles.tabContent}>
          <TaskTab mission={mission} completedSteps={completedSteps} />
        </Tabs.Content>

        <Tabs.Content value="files" className={styles.tabContent}>
          <FilesTab vm={vm} />
        </Tabs.Content>

        <Tabs.Content value="hints" className={styles.tabContent}>
          <HintsTab
            mission={mission}
            revealedHints={revealedHints}
            totalHints={totalHints}
            askTuxUsed={askTuxUsed}
            onRevealHint={onRevealHint}
            isRevealing={isRevealingHint}
          />
        </Tabs.Content>

        <Tabs.Content value="ask-tux" className={styles.tabContent}>
          <AskTuxTab
            onAskTux={onAskTux}
            getCommands={vm?.getRecentCommands}
            assistCount={askTuxUsed + revealedHints.length}
            isAsking={isAskingTux}
          />
        </Tabs.Content>

        <Tabs.Content value="explainer" className={styles.tabContent}>
          <CommandExplainer />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
