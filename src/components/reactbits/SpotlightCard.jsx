// Adapted from ReactBits "Spotlight Card" (https://reactbits.dev).
// Original is a Tailwind-styled div with a large pointer/rAF engine. This
// keeps the spotlight interaction but uses CSS Modules and CSS variables,
// so no Tailwind or extra dependency is needed.
import React, { useRef } from 'react';
import styles from './SpotlightCard.module.css';

export default function SpotlightCard({
  as: Tag = 'div',
  className = '',
  spotlightColor = 'var(--color-accent)',
  children,
  style,
  ...rest
}) {
  const ref = useRef(null);

  const setLight = (event, opacity) => {
    const node = ref.current;
    if (!node) return;
    const bounds = node.getBoundingClientRect();
    node.style.setProperty('--spot-x', `${event.clientX - bounds.left}px`);
    node.style.setProperty('--spot-y', `${event.clientY - bounds.top}px`);
    node.style.setProperty('--spot-opacity', String(opacity));
  };

  const handleMove = (event) => setLight(event, 1);
  const handleLeave = (event) => setLight(event, 0);

  return (
    <Tag
      ref={ref}
      className={`${styles.spotlight} ${className}`}
      style={{ '--spot-color': spotlightColor, ...style }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      {...rest}
    >
      <span className={styles.light} aria-hidden="true" />
      <span className={styles.content}>{children}</span>
    </Tag>
  );
}
