import styles from './SegmentedControl.module.css';

/**
 * SegmentedControl — Apple segmented picker / tab strip.
 *
 * @param {{ value: string, label: string, disabled?: boolean, title?: string }[]} options
 * @param {string} value
 * @param {(value: string) => void} [onChange]
 * @param {string} [ariaLabel='View options']
 */
export default function SegmentedControl({
  options = [],
  value,
  onChange,
  ariaLabel = 'View options',
  className = '',
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={`${styles.track} ${className}`}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            disabled={option.disabled}
            title={option.title}
            tabIndex={selected ? 0 : -1}
            className={`${styles.segment} ${selected ? styles.active : ''}`}
            onClick={() => onChange?.(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
