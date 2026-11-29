import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import Tooltip from './Tooltip';
import { useTheme } from '../../context/useTheme';
import styles from './ThemeToggle.module.css';

/**
 * ThemeToggle — Animate UI style theme toggler button.
 *
 * The icon swaps with a rotating/blurring turn (the old one turns 90° as it
 * shrinks to half size into a 2px blur and fades, the new one turns in from
 * -90° and grows out of the blur), on a 300ms ease-out. Pressing scales the
 * button to 0.97 on a spring. Nothing animates on first paint, and reduced
 * motion turns it into a plain blur crossfade without rotation or scaling.
 */
const ICON_TRANSITION = { duration: 0.3, ease: [0.23, 1, 0.32, 1] };
const PRESS_TRANSITION = { type: 'spring', stiffness: 550, damping: 30, restSpeed: 10 };

function AnimatedIcon({ dark, reduceMotion, animateSwap }) {
  const transition = animateSwap ? ICON_TRANSITION : { duration: 0 };
  const icon = dark ? (
    <Moon size={18} aria-hidden="true" />
  ) : (
    <Sun size={18} aria-hidden="true" />
  );

  return (
    <span className={styles.iconWrap} aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.span
          key={dark ? 'dark' : 'light'}
          className={styles.iconLayer}
          initial={
            reduceMotion || !animateSwap
              ? { opacity: 0, filter: 'blur(2px)' }
              : { opacity: 0, scale: 0.5, rotate: -90, filter: 'blur(2px)' }
          }
          animate={
            reduceMotion || !animateSwap
              ? { opacity: 1, filter: 'blur(0px)' }
              : { opacity: 1, scale: 1, rotate: 0, filter: 'blur(0px)' }
          }
          exit={
            reduceMotion || !animateSwap
              ? { opacity: 0, filter: 'blur(2px)' }
              : { opacity: 0, scale: 0.5, rotate: 90, filter: 'blur(2px)' }
          }
          transition={transition}
        >
          {icon}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export default function ThemeToggle({ compact = false, menuItem = false }) {
  const { theme, toggleTheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const [hasInteracted, setHasInteracted] = useState(false);
  const dark = theme === 'dark';
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  const modeLabel = dark ? 'Dark mode' : 'Light mode';

  const handleClick = () => {
    setHasInteracted(true);
    toggleTheme();
  };

  return (
    <Tooltip
      label={label}
      placement="right"
      className={menuItem ? styles.menuTooltipWrap : ''}
    >
      <motion.button
        type="button"
        className={`${styles.toggle} ${compact ? styles.compact : ''} ${menuItem ? styles.menuItem : ''}`}
        onClick={handleClick}
        aria-label={label}
        aria-pressed={dark}
        whileTap={reduceMotion ? undefined : { scale: 0.97 }}
        transition={PRESS_TRANSITION}
      >
        <AnimatedIcon
          dark={dark}
          reduceMotion={reduceMotion}
          animateSwap={hasInteracted}
        />
        {!compact && <span className={styles.modeLabel}>{modeLabel}</span>}
      </motion.button>
    </Tooltip>
  );
}
