import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import styles from './Tooltip.module.css';

/**
 * Tooltip — shared hover/focus tooltip extracted from the Ranking page design.
 *
 * Rendered through a portal so no parent `overflow: hidden` can clip it. It
 * measures itself against the viewport, flips top/bottom when space is tight,
 * and clamps horizontally so the full text stays visible near screen edges.
 *
 * Styling (8px radius, 6px/9px padding, 11px text, soft shadow, 160ms
 * fade + float) is unchanged from the Ranking page reference.
 */
const GAP = 9;
const EDGE = 8;

export default function Tooltip({
  label,
  children,
  className = '',
  placement = 'top',
  disabled = false,
}) {
  const id = useId();
  const triggerRef = useRef(null);
  const tipRef = useRef(null);
  // A click/keyboard activation dismisses the tooltip. Focus restored by a
  // closing dialog must not immediately re-open it; genuine focus navigation
  // clears this flag on blur.
  const suppressFocusRef = useRef(false);
  const [active, setActive] = useState(false);
  const [position, setPosition] = useState(null);
  const [side, setSide] = useState(placement);

  const measure = useCallback(() => {
    const trigger = triggerRef.current;
    const tip = tipRef.current;
    if (!trigger || !tip) return;

    const rect = trigger.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

    let nextSide = placement;
    let left;
    let top;

    if (placement === 'right' || placement === 'left') {
      top = clamp(
        rect.top + rect.height / 2 - tipRect.height / 2,
        EDGE,
        window.innerHeight - EDGE - tipRect.height
      );
      if (placement === 'right') {
        left = rect.right + GAP;
        if (left + tipRect.width > window.innerWidth - EDGE) {
          nextSide = 'left';
          left = rect.left - GAP - tipRect.width;
        }
      } else {
        left = rect.left - GAP - tipRect.width;
        if (left < EDGE) {
          nextSide = 'right';
          left = rect.right + GAP;
        }
      }
      left = clamp(left, EDGE, window.innerWidth - EDGE - tipRect.width);
    } else {
      if (placement === 'bottom') {
        top = rect.bottom + GAP;
        if (top + tipRect.height > window.innerHeight - EDGE) {
          nextSide = 'top';
          top = rect.top - GAP - tipRect.height;
        }
      } else {
        top = rect.top - GAP - tipRect.height;
        if (top < EDGE) {
          nextSide = 'bottom';
          top = rect.bottom + GAP;
        }
      }
      left = clamp(
        rect.left + rect.width / 2,
        EDGE + tipRect.width / 2,
        window.innerWidth - EDGE - tipRect.width / 2
      );
    }

    setSide(nextSide);
    setPosition({ left, top });
  }, [placement]);

  const visible = active && !disabled;

  useLayoutEffect(() => {
    if (visible) measure();
  }, [visible, measure, label]);

  useEffect(() => {
    if (!visible) return undefined;

    const hide = () => setActive(false);
    const onDocumentPointerDown = (event) => {
      // Dialogs, focus moves and fast pointer exits can suppress mouseleave on
      // the trigger. Dismiss as soon as a pointer goes down anywhere else.
      if (!triggerRef.current?.contains(event.target)) hide();
    };
    const onDocumentKeyDown = (event) => {
      if (event.key === 'Escape') hide();
    };
    const onVisibilityChange = () => {
      if (document.hidden) hide();
    };

    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    window.addEventListener('blur', hide);
    document.addEventListener('pointerdown', onDocumentPointerDown, true);
    document.addEventListener('keydown', onDocumentKeyDown, true);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('blur', hide);
      document.removeEventListener('pointerdown', onDocumentPointerDown, true);
      document.removeEventListener('keydown', onDocumentKeyDown, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [visible, measure]);

  const trigger =
    label && isValidElement(children)
      ? cloneElement(children, {
          'aria-describedby': children.props['aria-describedby'] ?? id,
        })
      : children;

  return (
    <>
      <span
        ref={triggerRef}
        className={`${styles.wrap} ${className}`.trim()}
        onMouseEnter={() => {
          if (!disabled) setActive(true);
        }}
        onMouseLeave={() => setActive(false)}
        onPointerDown={() => {
          suppressFocusRef.current = true;
          setActive(false);
        }}
        onFocus={() => {
          if (!disabled && !suppressFocusRef.current) setActive(true);
        }}
        onBlur={(event) => {
          suppressFocusRef.current = false;
          if (!event.currentTarget.contains(event.relatedTarget)) setActive(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            suppressFocusRef.current = true;
            setActive(false);
          }
        }}
      >
        {trigger}
      </span>

      {visible && label
        ? createPortal(
            <span
              id={id}
              role="tooltip"
              ref={tipRef}
              data-visible={position ? 'true' : 'false'}
              className={`${styles.tooltip} ${styles[side] ?? styles.top}`}
              style={
                position
                  ? { left: `${position.left}px`, top: `${position.top}px` }
                  : { left: '-9999px', top: '-9999px' }
              }
            >
              {label}
            </span>,
            document.body
          )
        : null}
    </>
  );
}
