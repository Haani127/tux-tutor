import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import styles from './IconHoverInteraction.module.css';

/**
 * IconHoverInteraction — the icon-only behaviour of Animata's
 * "icon / hover interaction" component, adapted to Tux Tutor.
 *
 * On hover/focus an icon appears above the interactive item and moves upward:
 * hidden { opacity: 0, y: 0, scale: .5, rotate: 100 } → visible { opacity: 1,
 * y: 13, scale: 1, rotate: 0 } on a spring (stiffness 100, damping 15), then
 * back out on leave. Text content is never animated or modified.
 *
 * Use `IconHoverLayer` + `useIconHover` when wrapping the interactive element
 * would change layout; use the default wrapper otherwise.
 */
const VARIANTS = {
  hidden: { opacity: 0, y: 0, scale: 0.5, rotate: 100 },
  visible: {
    opacity: 1,
    y: 13,
    scale: 1,
    rotate: 0,
    transition: { type: 'spring', stiffness: 100, damping: 15, duration: 0.3 },
  },
  exit: {
    opacity: 0,
    y: 13,
    scale: 0.5,
    rotate: 100,
    transition: { duration: 0.3 },
  },
};

const REDUCED = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.15 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

export function useIconHover() {
  const [isHovered, setIsHovered] = useState(false);
  return {
    isHovered,
    hoverProps: {
      onMouseEnter: () => setIsHovered(true),
      onMouseLeave: () => setIsHovered(false),
      onFocus: () => setIsHovered(true),
      onBlur: () => setIsHovered(false),
    },
  };
}

/** Only the floating icon layer. Render it inside a `position: relative` host. */
export function IconHoverLayer({ active, icon, className = '' }) {
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {active && (
        <motion.span
          aria-hidden="true"
          className={`${styles.layer} ${className}`.trim()}
          variants={reduceMotion ? REDUCED : VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          style={{ x: '-50%', originX: 0.5, originY: 1 }}
        >
          {icon}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/**
 * Polymorphic wrapper for interactive items. `as` can be any element or React
 * component (e.g. NavLink, button, a). Existing click/focus handlers are kept.
 */
export default function IconHoverInteraction({
  as: Component = 'span',
  icon,
  children,
  className = '',
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  ...rest
}) {
  const { isHovered, hoverProps } = useIconHover();

  return (
    <Component
      className={`${styles.host} ${className}`.trim()}
      onMouseEnter={(event) => {
        hoverProps.onMouseEnter();
        onMouseEnter?.(event);
      }}
      onMouseLeave={(event) => {
        hoverProps.onMouseLeave();
        onMouseLeave?.(event);
      }}
      onFocus={(event) => {
        hoverProps.onFocus();
        onFocus?.(event);
      }}
      onBlur={(event) => {
        hoverProps.onBlur();
        onBlur?.(event);
      }}
      {...rest}
    >
      {children}
      <IconHoverLayer active={isHovered} icon={icon} />
    </Component>
  );
}
