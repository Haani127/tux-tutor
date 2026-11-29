/**
 * Tracks commands typed into the interactive terminal so recent commands can be
 * surfaced for context and audit ("the user's last 10 terminal commands").
 *
 * The CheerpX shell is a single long-lived bash process, so `~/.bash_history`
 * is not flushed while the session runs. Instead we observe the keystrokes that
 * the xterm instance forwards to the VM and reconstruct committed lines.
 *
 * This is intentionally dependency-free and pure so it can be unit-tested and
 * reused outside React. Limitations: history recall (Up arrow), tab completion,
 * and line editing performed inside readline are not reconstructed; only what
 * the learner actually types is captured. That is acceptable for context tracking.
 */

const CTRL_C = '\x03';
const CTRL_U = '\x15';
const BACKSPACE = '\x7f';
const BACKSPACE_ALT = '\b';

export function createCommandHistory(limit = 10, onCommit) {
  const commands = [];
  let buffer = '';
  // Escape-sequence state: xterm sends arrows/home/end as ESC [ ... final-byte.
  let escapeState = 'normal'; // 'normal' | 'esc' | 'csi'

  const commit = () => {
    const command = buffer.trim();
    buffer = '';
    if (!command) return;
    commands.push(command);
    if (commands.length > limit) {
      commands.splice(0, commands.length - limit);
    }
    onCommit?.(command);
  };

  return {
    /**
     * Feed raw terminal input (the same string passed to the VM).
     * @param {string} data
     */
    handleInput(data) {
      if (typeof data !== 'string') return;

      for (const ch of data) {
        if (escapeState === 'esc') {
          escapeState = ch === '[' ? 'csi' : 'normal';
          continue;
        }
        if (escapeState === 'csi') {
          // Final byte of a CSI sequence is in the 0x40–0x7E range.
          if (ch >= '@' && ch <= '~') escapeState = 'normal';
          continue;
        }

        if (ch === '\x1b') {
          escapeState = 'esc';
        } else if (ch === '\r' || ch === '\n') {
          commit();
        } else if (ch === BACKSPACE || ch === BACKSPACE_ALT) {
          buffer = buffer.slice(0, -1);
        } else if (ch === CTRL_C || ch === CTRL_U) {
          buffer = '';
        } else if (ch === '\t') {
          // Ignore tab completion: the completed text is echoed by the shell
          // but not sent back through this input path.
          continue;
        } else if (ch >= ' ') {
          buffer += ch;
        }
      }
    },

    /** @returns {string[]} Most recent commands, oldest first. */
    getRecent() {
      return [...commands];
    },

    clear() {
      commands.length = 0;
      buffer = '';
      escapeState = 'normal';
    },
  };
}
