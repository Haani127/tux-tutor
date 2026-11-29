import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/useTheme';
import styles from './ThemeToggle.module.css';

export default function ThemeToggle({ compact = false, menuItem = false }) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  const Icon = dark ? Sun : Moon;
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <button
      type="button"
      className={`${styles.toggle} ${compact ? styles.compact : ''} ${menuItem ? styles.menuItem : ''}`}
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={dark}
      title={label}
    >
      <Icon size={18} aria-hidden="true" />
      {!compact && <span>{dark ? 'Light' : 'Dark'} mode</span>}
    </button>
  );
}
