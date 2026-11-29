import { useLayoutEffect, useRef, useState } from 'react';
import styles from './Progress.module.css';

/**
 * Progress — Animata "graphs/progress" component, adapted to the app's CSS
 * Module design system. The bar graph measures its own width, splits it into
 * 2px bars, and lights up `progress` percent of them with a staggered delay.
 *
 * Unlike the Tailwind original, colors come from the app's theme tokens:
 * crimson accent for the filled bars and a neutral track for the rest, so it
 * works in both Light and Dark Mode without any extra configuration.
 */
export default function Progress({ progress = 0, className = '', ariaLabel }) {
  const [width, setWidth] = useState(0);
  const containerRef = useRef(null);

  const barWidth = 2;
  const gap = 2;
  const bars = Math.floor(width / (barWidth + gap));

  useLayoutEffect(() => {
    const host = containerRef.current;
    if (!host) return undefined;

    const measure = () => setWidth(host.offsetWidth ?? 0);
    measure();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  // Delay the first reveal so the bars visibly animate on mount.
  const [shouldUseValue, setShouldUseValue] = useState(false);
  useLayoutEffect(() => {
    const timeout = setTimeout(() => setShouldUseValue(true), 250);
    return () => clearTimeout(timeout);
  }, []);

  const value = Math.max(0, Math.min(100, Number(progress) || 0));

  return (
    <div
      ref={containerRef}
      className={`${styles.root} ${className}`.trim()}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      aria-label={ariaLabel}
    >
      {Array.from({ length: bars }, (_, index) => {
        const highlight = shouldUseValue ? index / bars < value / 100 : false;
        return (
          <span
            key={`bar_${index}`}
            className={highlight ? styles.barHighlight : styles.bar}
            style={{ transitionDelay: highlight ? `${index * 6}ms` : '0ms' }}
          />
        );
      })}
    </div>
  );
}
