import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import styles from './Tabs.module.css';

/**
 * Tabs — Motion-powered, WAI-ARIA compliant tabs.
 *
 * Animation model follows Animate UI's Tabs:
 *  - one indicator slides between triggers on a spring (stiffness 300,
 *    damping 30) via Motion's shared `layoutId`;
 *  - panels change sequentially (AnimatePresence mode="wait"): the outgoing
 *    one fades out into a 5px blur over 150ms, then the incoming one fades in
 *    from the blur over 300ms, sliding 12px in the tab-order direction;
 *  - a shared panels host glides its height (spring 660/52, no overshoot);
 *  - nothing animates on first paint, and reduced motion drops the slide
 *    while keeping the sequential blur fade.
 */
const TabsContext = createContext(null);

function useTabsContext(component) {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error(`${component} must be rendered inside <Tabs>.`);
  }
  return context;
}

export function Tabs({
  value,
  defaultValue,
  onValueChange,
  orientation = 'horizontal',
  variant = 'pill',
  className = '',
  children,
  ...rest
}) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;
  const [direction, setDirection] = useState(1);
  const baseId = useId();
  const rootRef = useRef(null);

  const select = useCallback(
    (next) => {
      if (next === currentValue) return;

      if (rootRef.current) {
        const triggers = [...rootRef.current.querySelectorAll('[data-tab-value]')];
        const from = triggers.findIndex((el) => el.dataset.tabValue === currentValue);
        const to = triggers.findIndex((el) => el.dataset.tabValue === next);
        if (from !== -1 && to !== -1) setDirection(to >= from ? 1 : -1);
      }

      if (!isControlled) setInternalValue(next);
      onValueChange?.(next);
    },
    [currentValue, isControlled, onValueChange]
  );

  const items = Children.toArray(children);
  const panels = items.filter((child) => isValidElement(child) && child.type === TabsContent);
  const siblings = items.filter((child) => !panels.includes(child));
  const visiblePanels = panels.filter(
    (panel) => panel.props.value === currentValue || panel.props.forceMount
  );

  return (
    <TabsContext.Provider value={{ value: currentValue, onValueChange: select, orientation, variant, baseId, direction }}>
      <div
        ref={rootRef}
        className={`${styles.root} ${className}`}
        data-orientation={orientation}
        {...rest}
      >
        {siblings}
      </div>

      {/* Shared host: one panel at a time, so its height can glide between
          panels instead of jumping. */}
      <motion.div
        layout
        className={styles.panels}
        transition={{ layout: { type: 'spring', stiffness: 660, damping: 52 } }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {visiblePanels.map((panel) => cloneElement(panel, { key: panel.props.value }))}
        </AnimatePresence>
      </motion.div>
    </TabsContext.Provider>
  );
}

export function TabsList({
  children,
  className = '',
  'aria-label': ariaLabel,
  ariaLabel: ariaLabelCamel,
  ...rest
}) {
  const label = ariaLabel ?? ariaLabelCamel;
  const { orientation, variant } = useTabsContext('TabsList');
  const listRef = useRef(null);

  const handleKeyDown = (event) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
    if (!keys.includes(event.key)) return;

    const tabs = Array.from(
      listRef.current?.querySelectorAll('[role="tab"]:not(:disabled)') ?? []
    );
    if (!tabs.length) return;

    const currentIndex = tabs.findIndex(
      (tab) => tab.getAttribute('aria-selected') === 'true'
    );
    const vertical = orientation === 'vertical';
    let nextIndex = currentIndex;

    if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else if ((!vertical && event.key === 'ArrowRight') || (vertical && event.key === 'ArrowDown'))
      nextIndex = (currentIndex + 1) % tabs.length;
    else if ((!vertical && event.key === 'ArrowLeft') || (vertical && event.key === 'ArrowUp'))
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else return;

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    nextTab?.focus();
    nextTab?.click();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      aria-orientation={orientation}
      data-variant={variant}
      className={`${styles.list} ${styles[variant]} ${className}`}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      {children}
    </div>
  );
}

export function TabsTrigger({ value, children, className = '', disabled = false, ...rest }) {
  const { value: currentValue, onValueChange, baseId } = useTabsContext('TabsTrigger');
  const reduceMotion = useReducedMotion();
  const selected = value === currentValue;
  const indicatorId = `${baseId}-indicator`;

  return (
    <button
      type="button"
      role="tab"
      id={`${baseId}-tab-${value}`}
      aria-controls={`${baseId}-panel-${value}`}
      aria-selected={selected}
      data-state={selected ? 'active' : 'inactive'}
      data-tab-value={value}
      disabled={disabled}
      tabIndex={selected ? 0 : -1}
      className={`${styles.trigger} ${className}`}
      onClick={() => onValueChange(value)}
      {...rest}
    >
      {selected && (
        <motion.span
          aria-hidden="true"
          className={styles.indicator}
          layoutId={reduceMotion ? undefined : indicatorId}
          transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}
        />
      )}
      {children}
    </button>
  );
}

export function TabsContent({ value, children, className = '', ...rest }) {
  const { value: currentValue, baseId, direction } = useTabsContext('TabsContent');
  const reduceMotion = useReducedMotion();
  const active = value === currentValue;
  const shift = direction * 12;

  const initial = reduceMotion
    ? { opacity: 0, filter: 'blur(5px)' }
    : { opacity: 0, filter: 'blur(5px)', x: shift };
  const animate = reduceMotion
    ? { opacity: 1, filter: 'blur(0px)', transition: { duration: 0.2 } }
    : { opacity: 1, filter: 'blur(0px)', x: 0, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } };
  const exit = reduceMotion
    ? { opacity: 0, filter: 'blur(5px)', pointerEvents: 'none', transition: { duration: 0.15 } }
    : {
        opacity: 0,
        filter: 'blur(5px)',
        x: -shift,
        pointerEvents: 'none',
        transition: { duration: 0.15, ease: [0, 0, 0.2, 1] },
      };

  return (
    <motion.div
      id={`${baseId}-panel-${value}`}
      role="tabpanel"
      aria-labelledby={`${baseId}-tab-${value}`}
      data-state={active ? 'active' : 'inactive'}
      tabIndex={0}
      className={`${styles.content} ${className}`}
      initial={initial}
      animate={animate}
      exit={exit}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export default Tabs;
