import styles from './GlassPanel.module.css';

/**
 * GlassPanel — translucent frosted surface.
 * backdrop-filter: blur(20px) saturate(180%).
 *
 * @param {'sm'|'md'|'lg'} [radius='lg']
 * @param {boolean} [strong] — more opaque, for sticky bars over busy content
 */
export default function GlassPanel({
  radius = 'lg',
  strong = false,
  className = '',
  children,
  ...rest
}) {
  return (
    <div
      className={[
        styles.panel,
        styles[radius],
        strong ? styles.strong : '',
        className,
      ].filter(Boolean).join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}
