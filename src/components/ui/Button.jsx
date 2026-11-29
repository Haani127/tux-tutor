import RippleButton from './RippleButton';
import styles from './Button.module.css';

/**
 * Button — Apple-style pill control.
 *
 * @param {'primary'|'secondary'|'ghost'} [variant='primary']
 * @param {'sm'|'md'|'lg'} [size='md']
 * @param {boolean} [fullWidth]
 * @param {'button'|'submit'|'reset'} [type='button']
 */
export default function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  type = 'button',
  className = '',
  children,
  ...rest
}) {
  return (
    <RippleButton
      type={type}
      className={[
        styles.btn,
        styles[variant],
        styles[size],
        fullWidth ? styles.fullWidth : '',
        className,
      ].filter(Boolean).join(' ')}
      {...rest}
    >
      {children}
    </RippleButton>
  );
}
