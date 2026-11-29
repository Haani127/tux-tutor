import styles from './Card.module.css';

/**
 * Card — white Apple surface with a hairline border and soft layered shadow.
 *
 * @param {'none'|'sm'|'md'|'lg'} [padding='md']
 * @param {boolean} [interactive] — adds hover lift + focus-within ring
 * @param {string} [as='div']
 */
export default function Card({
  as: Tag = 'div',
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...rest
}) {
  return (
    <Tag
      className={[
        styles.card,
        styles[`pad${padding[0].toUpperCase()}${padding.slice(1)}`],
        interactive ? styles.interactive : '',
        className,
      ].filter(Boolean).join(' ')}
      {...rest}
    >
      {children}
    </Tag>
  );
}
