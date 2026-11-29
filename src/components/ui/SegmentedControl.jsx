import { Tabs, TabsList, TabsTrigger } from './Tabs';
import styles from './SegmentedControl.module.css';

/**
 * SegmentedControl — Apple segmented picker / tab strip, now animated by
 * Motion's shared-layout indicator.
 *
 * Keeps the original controlled API so every page that uses it stays unchanged.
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
    <Tabs value={value} onValueChange={onChange} variant="pill">
      <TabsList ariaLabel={ariaLabel} className={`${styles.track} ${className}`}>
        {options.map((option) => (
          <TabsTrigger
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            title={option.title}
            className={styles.segment}
          >
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
