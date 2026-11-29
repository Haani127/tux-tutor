// Adapted from ReactBits "Count Up" (https://reactbits.dev), count mode.
// Original uses motion/react; the Tailwind utility classes were replaced with
// a plain className so it works in this CSS Modules project.
import { animate, useInView } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

export default function CountUp({
  to = 0,
  duration = 1.1,
  className = '',
  prefix = '',
  suffix = '',
  separator = '',
}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [display, setDisplay] = useState(reduceMotion ? to : 0);

  useEffect(() => {
    if (!inView || reduceMotion) return undefined;

    const controls = animate(0, to, {
      duration,
      ease: 'easeOut',
      onUpdate: (value) => setDisplay(Math.round(value)),
    });
    return () => controls.stop();
  }, [inView, to, duration, reduceMotion]);

  const formatted = Math.round(display)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, separator);

  return (
    <span ref={ref} className={className} aria-label={`${prefix}${to}${suffix}`}>
      {prefix}{formatted}{suffix}
    </span>
  );
}
