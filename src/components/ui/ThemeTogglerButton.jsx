import React, { useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '@animate-ui/react/primitives/buttons/button';
import {
  motionTokens,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import { getStrictContext } from '@animate-ui/react/utils/strict-context';
import styles from './ThemeTogglerButton.module.css';

/**
 * ThemeTogglerButton — the Animate UI theme toggler button primitive,
 * adapted to this app's CSS Module design system.
 *
 * Theme state stays with the caller (the existing ThemeContext): each press
 * calls `setTheme` with the next entry of `modes`. The icon turns 90° as it
 * shrinks into a 2px blur and fades, and the new icon turns back in, over
 * 300ms. Presses use Animate UI's spring; reduced motion becomes a plain
 * blur crossfade with no scale.
 */

const DEFAULT_MODES = ['light', 'dark'];

const [ThemeTogglerButtonProvider, useThemeTogglerButton] =
  getStrictContext('ThemeTogglerButtonContext');

// Instant on first paint; animations only start after the first frame.
const InstantContext = React.createContext(true);

function subscribeToNothing() {
  return () => {};
}

function useIsMounted() {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}

function getNextTheme(effective, resolved, modes) {
  let index = modes.indexOf(effective);
  if (index === -1) index = modes.indexOf(resolved);
  if (index === -1) return modes[0] ?? resolved;
  return modes[(index + 1) % modes.length];
}

function IconSwap({
  swapKey,
  children,
  instant = false,
  rotate,
  transition,
  ...props
}) {
  const reduce = useShouldReduceMotion();
  const defaultTransition = useTempoTransition(
    rotate ? motionTokens.transition.spin : motionTokens.transition.swap,
  );
  const turn = reduce || !rotate ? undefined : rotate;
  const hidden = {
    opacity: 0,
    scale: motionTokens.scale.icon,
    filter: motionTokens.blur.icon,
  };
  const shown = { opacity: 1, scale: 1, filter: 'blur(0px)' };

  const entering = reduce
    ? { opacity: 0, filter: hidden.filter }
    : turn
      ? { ...hidden, rotate: -turn }
      : hidden;
  const leaving = reduce
    ? { opacity: 0, filter: hidden.filter }
    : turn
      ? { ...hidden, rotate: turn }
      : hidden;
  const visible = reduce
    ? { opacity: 1, filter: shown.filter }
    : turn
      ? { ...shown, rotate: 0 }
      : shown;

  return (
    <span className={styles.iconWrap} aria-hidden="true" {...props}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={swapKey}
          data-icon={swapKey}
          className={styles.iconLayer}
          aria-hidden="true"
          initial={instant ? false : entering}
          animate={visible}
          exit={instant ? undefined : leaving}
          transition={transition ?? defaultTransition}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function ThemeTogglerButton({
  theme,
  resolvedTheme,
  setTheme,
  modes = DEFAULT_MODES,
  onClick,
  size = 'default',
  className = '',
  children,
  ...props
}) {
  const mounted = useIsMounted();
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!mounted) return undefined;
    const frame = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(frame);
  }, [mounted]);

  const shown = mounted
    ? modes.includes('system')
      ? theme
      : resolvedTheme
    : 'light';
  const next = getNextTheme(theme, resolvedTheme, modes);

  return (
    <ThemeTogglerButtonProvider
      value={{
        theme: shown,
        effective: mounted ? theme : 'light',
        resolved: mounted ? resolvedTheme : 'light',
        next,
      }}
    >
      <InstantContext.Provider value={!settled}>
        <Button
          data-slot="theme-toggler-button"
          data-theme={shown}
          className={`${styles.root} ${styles[size] || styles.default} ${className}`.trim()}
          onClick={(event) => {
            onClick?.(event);
            if (event.defaultPrevented) return;
            setTheme(next);
          }}
          {...props}
        >
          {children}
        </Button>
      </InstantContext.Provider>
    </ThemeTogglerButtonProvider>
  );
}

export function ThemeTogglerButtonIcon({
  light,
  dark,
  system,
  rotate = motionTokens.rotate.icon,
  transition,
  ...props
}) {
  const { theme, resolved } = useThemeTogglerButton();
  const instant = useContext(InstantContext);
  const key = theme === 'system' && system === undefined ? resolved : theme;
  const icon = key === 'system' ? system : key === 'dark' ? dark : light;

  return (
    <IconSwap
      data-slot="theme-toggler-button-icon"
      swapKey={key}
      instant={instant}
      rotate={rotate}
      transition={transition}
      {...props}
    >
      {icon}
    </IconSwap>
  );
}
