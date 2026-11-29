// Icons: lucide-react only — do not mix libraries
import React from 'react';
import { Zap, ShieldAlert, Award } from 'lucide-react';
import StepChecklist from './StepChecklist';
import TuxModel from '../../../components/TuxModel';
import styles from './TaskTab.module.css';

/**
 * Inline markdown-lite: bold (`**text**`) and code (`code`).
 */
function renderInline(text) {
  const boldParts = String(text ?? '').split(/(\*\*[^*]+\*\*)/g);
  return boldParts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={`b${i}`}>{part.slice(2, -2)}</strong>;
    }
    const codeParts = part.split(/(`[^`]+`)/g);
    return codeParts.map((codePart, j) => {
      if (codePart.startsWith('`') && codePart.endsWith('`') && codePart.length > 2) {
        return <code key={`c${i}-${j}`}>{codePart.slice(1, -1)}</code>;
      }
      return <React.Fragment key={`t${i}-${j}`}>{codePart}</React.Fragment>;
    });
  });
}

function isListBlock(lines) {
  return lines.some((line) => /^\s*[-*]\s+/.test(line));
}

/**
 * Renders markdown-ish instruction blocks: `###` headings, bullet lists
 * (including one nesting level) and paragraphs, with inline bold/code.
 */
function renderInstructionBlocks(markdown) {
  const blocks = String(markdown ?? '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  const rendered = [];

  blocks.forEach((block, idx) => {
    const lines = block.split('\n').map((l) => l.replace(/\s+$/, ''));
    let key = idx;

    if (lines[0].startsWith('### ')) {
      rendered.push({
        key: `h${idx}`,
        node: (
          <h3 key={key} className={styles.instructionHeading}>
            {renderInline(lines[0].slice(4))}
          </h3>
        ),
      });
      return;
    }

    if (isListBlock(lines)) {
      const listLines = lines.filter((l) => /^\s*[-*]\s+/.test(l));
      const topItems = [];
      listLines.forEach((line) => {
        const match = line.match(/^(\s*)[-*]\s+(.*)$/);
        const indent = (match?.[1] || '').length;
        const content = match?.[2] || '';
        if (indent === 0) {
          topItems.push({ content, subs: [] });
        } else if (topItems.length > 0) {
          topItems[topItems.length - 1].subs.push(content);
        }
      });

      rendered.push({
        key: `ul${idx}`,
        node: (
          <ul className={styles.instructionList}>
            {topItems.map((item, i) => (
              <li key={i}>
                {renderInline(item.content)}
                {item.subs.length > 0 && (
                  <ul className={styles.instructionSubList}>
                    {item.subs.map((sub, j) => (
                      <li key={j}>{renderInline(sub)}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        ),
      });
      return;
    }

    rendered.push({
      key: `p${idx}`,
      node: (
        <p key={`p${idx}`} className={styles.instructionParagraph}>
          {renderInline(lines.join(' '))}
        </p>
      ),
    });
  });

  return rendered;
}

/**
 * TaskTab — Main instructions, goal card, live step checklist, XP reward.
 */
export default function TaskTab({ mission, completedSteps = [] }) {
  if (!mission) return null;

  const isBoss = mission.type === 'boss';
  const totalSteps = mission.steps?.length || 0;
  const doneCount = completedSteps.length;
  const isAllDone = totalSteps > 0 && doneCount >= totalSteps;

  return (
    <div className={styles.taskTab}>
      {/* ── Mission Header ────────────────────────────────────────────── */}
      <div className={styles.header}>
        <div className={styles.eyebrowRow}>
          <span className={styles.eyebrow}>
            World {mission.worldOrderIndex || 1} · {mission.worldName}
          </span>
          <div className={styles.xpBadge} aria-label={`${mission.xpReward} XP reward`}>
            <Zap size={12} className={styles.xpIcon} />
            <span>+{mission.xpReward} XP</span>
          </div>
        </div>

        <h1 className={styles.missionTitle}>
          {isBoss && <ShieldAlert size={24} className={styles.bossIcon} />}
          {mission.title}
        </h1>

        {isBoss && (
          <div className={styles.bossBanner}>
            <Award size={16} />
            <span>Boss Challenge — Complete all stages to prove your command-line mastery</span>
          </div>
        )}
      </div>

      {/* ── One-Sentence Goal ─────────────────────────────────────────── */}
      {mission.goal && (
        <div className={styles.goalCard}>
          <div className={styles.goalLabel}>Mission Goal</div>
          <p className={styles.goalText}>{mission.goal}</p>
        </div>
      )}

      {isBoss && (
        <div className={styles.stageProgress} aria-label={`Boss stage progress: ${doneCount} of ${totalSteps} complete`}>
          <div className={styles.stageProgressLabel}><span>Boss stages</span><span>{doneCount} of {totalSteps}</span></div>
          <div className={styles.stageTrack} role="progressbar" aria-valuemin={0} aria-valuemax={totalSteps} aria-valuenow={doneCount}>
            <span style={{ width: `${totalSteps ? (doneCount / totalSteps) * 100 : 0}%` }} />
          </div>
        </div>
      )}

      {/* ── Formatted Instructions ────────────────────────────────────── */}
      <div className={styles.instructionsContainer}>
        {mission.instructions ? (
          <div className={styles.instructionsContent}>
            {renderInstructionBlocks(mission.instructions).map(({ key, node }) => (
              <React.Fragment key={`block-${key}`}>{node}</React.Fragment>
            ))}
          </div>
        ) : (
          <p className={styles.instructionParagraph}>{mission.description}</p>
        )}
      </div>

      {/* ── Live Step Checklist ───────────────────────────────────────── */}
      <StepChecklist steps={mission.steps} completedSteps={completedSteps} />

      {/* ── Footer Progress Stat & Mascot ─────────────────────────────── */}
      <div className={styles.footerRow}>
        <div className={styles.mascotWrap}>
          <TuxModel
            size={48}
            animate
            interactive={isAllDone}
            className={styles.tuxMascot}
          />
          <div className={styles.progressText}>
            <span className={styles.progressLabel}>
              {doneCount} of {totalSteps} objectives met
            </span>
            <span className={styles.progressSubtext}>
              {isAllDone
                ? 'All objectives satisfied! Click "Check my work" to finish.'
                : 'Follow the steps in your Linux terminal to complete the mission.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
