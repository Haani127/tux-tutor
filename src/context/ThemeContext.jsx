import { useEffect, useMemo, useState } from 'react';
import { ThemeContext } from './themeContextInstance';
const STORAGE_KEY = 'tux-theme';
const TERMINAL_FONT_KEY = 'tux-terminal-font-size';

function getInitialTerminalFontSize() {
  try {
    const size = Number(localStorage.getItem(TERMINAL_FONT_KEY));
    return [12, 14, 16, 18, 20].includes(size) ? size : 14;
  } catch {
    return 14;
  }
}

function getInitialTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getInitialTheme);
  const [terminalFontSize, setTerminalFontSize] = useState(getInitialTerminalFontSize);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // The selected theme remains active for this session if storage is disabled.
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(TERMINAL_FONT_KEY, String(terminalFontSize));
    } catch {
      // The selected size remains active for this session if storage is disabled.
    }
  }, [terminalFontSize]);

  const value = useMemo(() => ({
    theme,
    setTheme,
    terminalFontSize,
    setTerminalFontSize,
    toggleTheme: () => setTheme((current) => (current === 'dark' ? 'light' : 'dark')),
  }), [theme, terminalFontSize]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

