import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { useTheme } from '../../../context/useTheme';

/**
 * Reads CSS token variables from an element at runtime.
 * The terminal lives inside [data-theme="workspace"], so tokens must be read
 * from the host element — not documentElement — to pick up the dark palette.
 */
function getCssColor(el, varName, fallback) {
  if (typeof window === 'undefined' || !el) return fallback;
  const val = getComputedStyle(el).getPropertyValue(varName).trim();
  return val || fallback;
}

function getTerminalTheme(host) {
  const isLightWorkspace = Boolean(host?.closest('[data-theme="workspace-light"]'));
  const bg = getCssColor(host, '--color-terminal-bg', isLightWorkspace ? '#FFFFFF' : '#121011');
  const fg = getCssColor(host, '--color-terminal-text', isLightWorkspace ? '#1D1D1F' : '#F4EEEC');
  const cursor = getCssColor(host, '--color-primary', isLightWorkspace ? '#DC2626' : '#E8B44A');
  const selection = getCssColor(host, '--color-dark-burgundy', isLightWorkspace ? '#FEE2E2' : '#3A3132');
  const textSec = getCssColor(host, '--color-text-secondary', isLightWorkspace ? '#6E6E73' : '#B9ABA7');
  const secRed = getCssColor(host, '--color-secondary-red', isLightWorkspace ? '#B91C1C' : '#F2C766');
  const surface = getCssColor(host, '--color-terminal-bar', isLightWorkspace ? '#F2F2F5' : '#1E1A1A');

  return {
    background: bg,
    foreground: fg,
    cursor,
    cursorAccent: bg,
    selectionBackground: selection,
    black: isLightWorkspace ? '#1D1D1F' : bg,
    red: isLightWorkspace ? '#B91C1C' : cursor,
    green: isLightWorkspace ? '#15803D' : fg,
    yellow: isLightWorkspace ? '#A16207' : secRed,
    blue: isLightWorkspace ? '#1D4ED8' : textSec,
    magenta: isLightWorkspace ? '#A21CAF' : cursor,
    cyan: isLightWorkspace ? '#0E7490' : textSec,
    white: isLightWorkspace ? '#6E6E73' : fg,
    brightBlack: surface,
    brightRed: isLightWorkspace ? '#991B1B' : secRed,
    brightGreen: isLightWorkspace ? '#166534' : fg,
    brightYellow: isLightWorkspace ? '#854D0E' : secRed,
    brightBlue: isLightWorkspace ? '#1E40AF' : textSec,
    brightMagenta: isLightWorkspace ? '#86198F' : cursor,
    brightCyan: isLightWorkspace ? '#155E75' : textSec,
    brightWhite: fg,
  };
}

/**
 * Hook to manage xterm.js instance with strict dark editorial theme tokens.
 */
export function useXterm() {
  const { theme, terminalFontSize } = useTheme();
  const containerRef = useRef(null);
  const termRef = useRef(null);
  const fitAddonRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const host = containerRef.current;

    const mono = getCssColor(host, '--font-mono', "'JetBrains Mono', monospace");

    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: 'block',
      fontFamily: mono,
      fontSize: terminalFontSize,
      lineHeight: 1.4,
      letterSpacing: 0,
      scrollback: 2000,
      theme: getTerminalTheme(host),
      convertEol: true,
      allowTransparency: false,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);

    term.open(containerRef.current);

    // Initial fit
    requestAnimationFrame(() => {
      try {
        fitAddon.fit();
      } catch {
        // ignore layout race
      }
    });

    termRef.current = term;
    fitAddonRef.current = fitAddon;

    // Resize observer to auto-fit terminal when panel is resized
    const resizeObserver = new ResizeObserver(() => {
      requestAnimationFrame(() => {
        try {
          if (containerRef.current && fitAddonRef.current) {
            fitAddonRef.current.fit();
          }
        } catch {
          // container not ready
        }
      });
    });

    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      term.dispose();
      termRef.current = null;
      fitAddonRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!containerRef.current || !termRef.current) return;
    termRef.current.options.theme = getTerminalTheme(containerRef.current);
  }, [theme]);

  useEffect(() => {
    if (!termRef.current) return;
    termRef.current.options.fontSize = terminalFontSize;
    requestAnimationFrame(() => {
      try {
        fitAddonRef.current?.fit();
      } catch {
        // The terminal may be between layout states while the setting changes.
      }
    });
  }, [terminalFontSize]);

  return {
    containerRef,
    termRef,
    fitAddonRef,
  };
}
