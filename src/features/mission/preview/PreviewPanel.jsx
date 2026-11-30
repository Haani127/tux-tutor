// Icons: lucide-react only — do not mix libraries
import React, { useCallback, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { motion, useReducedMotion } from 'motion/react';
import { BookOpen, FolderTree, Lightbulb, ScanSearch, Sparkles } from 'lucide-react';
import TaskTab from './TaskTab';
import FilesTab from './FilesTab';
import HintsTab from './HintsTab';
import CommandExplainer from './CommandExplainer';
import AskTuxTab from './AskTuxTab';
import styles from './PreviewPanel.module.css';

const TAB_ORDER = ['task', 'files', 'hints', 'explainer', 'ask-tux'];
const INDICATOR_ID = 'terminal-tabs-indicator';

/**
 * Shared sliding active surface, matching the Motion `layoutId` indicator used
 * by the SegmentedControl on the Commands and Badges pages.
 */
function ActiveIndicator({ reduceMotion }) {
  return (
    <motion.span
      aria-hidden="true"
      className={styles.activeIndicator}
      layoutId={reduceMotion ? undefined : INDICATOR_ID}
      initial={false}
      transition={
        reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }
      }
    />
  );
}

/**
 * PreviewPanel — Left split pane housing Task, Files, Hints, and Explain tabs.
 *
 * The original Radix Tabs structure is preserved: Radix owns the WAI-ARIA
 * wiring and mounts only the selected panel. Each panel is a motion.div so
 * switching fades/slides its content in, without changing the pane layout.
 */
export default function PreviewPanel({
  mission,
  completedSteps = [],
  revealedHints = [],
  totalHints = 0,
  hintsUsed = 0,
  askTuxUsed = 0,
  onAskTux,
  onRevealHint,
  isRevealingHint = false,
  vm,
}) {
  const [activeTab, setActiveTab] = useState('task');
  const [direction, setDirection] = useState(1);
  const reduceMotion = useReducedMotion();

  const handleValueChange = useCallback(
    (next) => {
      setDirection(TAB_ORDER.indexOf(next) >= TAB_ORDER.indexOf(activeTab) ? 1 : -1);
      setActiveTab(next);
    },
    [activeTab]
  );

  const panelMotion = {
    initial: reduceMotion
      ? { opacity: 0, filter: 'blur(5px)' }
      : { opacity: 0, filter: 'blur(5px)', x: direction * 12 },
    animate: { opacity: 1, filter: 'blur(0px)', x: 0 },
    transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
  };

  return (
    <div className={styles.previewPanel} role="region" aria-label="Mission instructions and files">
      <Tabs.Root
        className={styles.tabsRoot}
        value={activeTab}
        onValueChange={handleValueChange}
      >
        {/* ── Tab Bar ──────────────────────────────────────────────────── */}
        <Tabs.List className={styles.tabBar} aria-label="Workspace tabs">
          <Tabs.Trigger value="task" className={styles.tabBtn}>
            {activeTab === 'task' && <ActiveIndicator reduceMotion={reduceMotion} />}
            <BookOpen size={14} aria-hidden="true" />
            <span>Task</span>
          </Tabs.Trigger>

          <Tabs.Trigger value="files" className={styles.tabBtn}>
            {activeTab === 'files' && <ActiveIndicator reduceMotion={reduceMotion} />}
            <FolderTree size={14} aria-hidden="true" />
            <span>Files</span>
          </Tabs.Trigger>

          <Tabs.Trigger value="hints" className={styles.tabBtn}>
            {activeTab === 'hints' && <ActiveIndicator reduceMotion={reduceMotion} />}
            <Lightbulb size={14} aria-hidden="true" />
            <span>Hints</span>
            {totalHints > 0 && (
              <span className={styles.hintsBadge}>
                {revealedHints.length}/{totalHints}
              </span>
            )}
          </Tabs.Trigger>

          <Tabs.Trigger value="explainer" className={styles.tabBtn}>
            {activeTab === 'explainer' && <ActiveIndicator reduceMotion={reduceMotion} />}
            <ScanSearch size={14} aria-hidden="true" />
            <span>Explain</span>
          </Tabs.Trigger>

          <Tabs.Trigger value="ask-tux" className={styles.tabBtn}>
            {activeTab === 'ask-tux' && <ActiveIndicator reduceMotion={reduceMotion} />}
            <Sparkles size={14} aria-hidden="true" />
            <span>Ask Tux</span>
          </Tabs.Trigger>
        </Tabs.List>

        {/* ── Tab Content — only the selected panel is mounted ────────── */}
        <Tabs.Content value="task" asChild>
          <motion.div className={styles.tabContent} {...panelMotion}>
            <TaskTab mission={mission} completedSteps={completedSteps} />
          </motion.div>
        </Tabs.Content>

        <Tabs.Content value="files" asChild>
          <motion.div className={styles.tabContent} {...panelMotion}>
            <FilesTab vm={vm} />
          </motion.div>
        </Tabs.Content>

        <Tabs.Content value="hints" asChild>
          <motion.div className={styles.tabContent} {...panelMotion}>
            <HintsTab
              mission={mission}
              revealedHints={revealedHints}
              totalHints={totalHints}
              onRevealHint={onRevealHint}
              isRevealing={isRevealingHint}
            />
          </motion.div>
        </Tabs.Content>

        <Tabs.Content value="explainer" asChild>
          <motion.div className={styles.tabContent} {...panelMotion}>
            <CommandExplainer />
          </motion.div>
        </Tabs.Content>

        <Tabs.Content value="ask-tux" asChild>
          <motion.div className={styles.tabContent} {...panelMotion}>
            <AskTuxTab
              mission={mission}
              vm={vm}
              onAskTux={onAskTux}
              askTuxUsed={askTuxUsed}
              hintsUsed={hintsUsed}
            />
          </motion.div>
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
