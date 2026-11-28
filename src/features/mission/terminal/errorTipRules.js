const rules = [
  {
    id: 'command-not-found',
    pattern: /(?:bash|sh):[^\n]*command not found|command not found/i,
    message: 'That command was not found. Check the spelling, then use `help` or `--help` to find the right tool.',
  },
  {
    id: 'cd-into-file',
    pattern: /(?:cd:.*not a directory|not a directory)/i,
    message: 'You tried to enter a file as a folder. Use `ls -l` to inspect it, or `cd` into a directory.',
  },
  {
    id: 'recursive-directory',
    pattern: /(?:omitting directory|is a directory)/i,
    message: 'This command found a directory. Add its recursive option (`-r`) when you mean to work through its contents.',
  },
  {
    id: 'permission-denied',
    pattern: /(?:permission denied|operation not permitted)/i,
    message: 'The file is not available with your current permissions. Check its owner and mode with `ls -l` before changing access.',
  },
  {
    id: 'missing-path',
    pattern: /(?:no such file or directory|cannot stat|does not exist)/i,
    message: 'That path could not be found. Check where you are with `pwd`, then confirm the name with `ls`.',
  },
];

export function findTerminalErrorTip(output) {
  if (typeof output !== 'string' || !output) return null;
  const ansiEscape = new RegExp(`${String.fromCharCode(27)}\\[[0-?]*[ -/]*[@-~]`, 'g');
  const clean = output.replace(ansiEscape, '');
  return rules.find((rule) => rule.pattern.test(clean)) ?? null;
}

export function shouldShowTerminalTip(lastShownAt, now = Date.now(), cooldownMs = 30_000) {
  return !lastShownAt || now - lastShownAt >= cooldownMs;
}

export const TERMINAL_TIP_RULES = rules;
