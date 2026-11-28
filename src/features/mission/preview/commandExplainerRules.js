const commands = {
  pwd: 'Print the current working directory.', ls: 'List files and folders.', cd: 'Change the current directory.',
  mkdir: 'Create a directory.', touch: 'Create an empty file or update its timestamp.', cp: 'Copy files or directories.',
  mv: 'Move or rename files and directories.', rm: 'Remove files or directories.', cat: 'Print a file’s contents.',
  head: 'Print the first lines of a file.', tail: 'Print the last lines of a file.', grep: 'Search text for matching lines.',
  find: 'Search a directory tree for matching paths.', wc: 'Count lines, words, and bytes.', sort: 'Sort lines of text.',
  uniq: 'Filter adjacent duplicate lines.', cut: 'Extract selected fields or character positions.', sed: 'Transform text streams, often with substitutions.',
  awk: 'Select and process structured text fields.', chmod: 'Change file permission bits.', chown: 'Change a file’s owner and group.',
  chgrp: 'Change a file’s group.', umask: 'Set default permissions for newly created files.', ps: 'Show running processes.',
  top: 'View and monitor running processes.', kill: 'Send a signal to a process.', sleep: 'Pause for a chosen amount of time.',
  nice: 'Start a process with a selected scheduling priority.', ping: 'Check whether a host responds over the network.',
  curl: 'Transfer data to or from a URL.', ssh: 'Open a secure remote shell connection.', ss: 'Inspect socket and network information.',
  dig: 'Query DNS records.', bash: 'Run commands with the Bash shell.', echo: 'Print text or variable values.',
  printf: 'Format and print text.', tar: 'Create or inspect archive files.', stat: 'Show file metadata such as its permission mode.',
  sudo: 'Run a command with elevated privileges.', systemctl: 'Inspect or manage systemd services.',
  journalctl: 'Read logs collected by systemd.', crontab: 'View or edit scheduled cron jobs.',
};

const flags = {
  ls: { '-a': 'include hidden dotfiles', '-l': 'use a detailed list', '-h': 'show readable file sizes' },
  mkdir: { '-p': 'create parent folders as needed and do not fail if they already exist' },
  cp: { '-r': 'copy directory contents recursively', '-a': 'preserve attributes while copying recursively' },
  rm: { '-r': 'remove a directory tree recursively', '-f': 'force removal without prompting for missing files' },
  grep: { '-i': 'ignore letter case', '-n': 'show line numbers', '-r': 'search recursively', '-q': 'stay quiet and report success through the exit code' },
  find: { '-name': 'match paths by name', '-type': 'filter by file type' },
  wc: { '-l': 'count lines', '-w': 'count words', '-c': 'count bytes' },
  head: { '-n': 'choose how many starting lines to print' }, tail: { '-n': 'choose how many ending lines to print', '-f': 'watch appended lines' },
  sort: { '-r': 'reverse the sort order', '-n': 'sort numerically' }, uniq: { '-c': 'count repeated lines', '-d': 'show duplicate lines' },
  cut: { '-d': 'set the field delimiter', '-f': 'choose which fields to keep' }, chmod: { '-R': 'change permissions recursively' },
  ps: { '-e': 'include every process', '-f': 'show a full-format listing', 'aux': 'show detailed processes for all users' },
  kill: { '-9': 'send SIGKILL, stopping a process immediately without cleanup' }, ping: { '-c': 'stop after the requested number of packets' },
  curl: { '-I': 'fetch response headers only', '-L': 'follow redirects' },
  ss: { '-t': 'show TCP sockets', '-u': 'show UDP sockets', '-l': 'show listening sockets', '-p': 'show the process using a socket' },
  tar: { '-c': 'create an archive', '-x': 'extract an archive', '-z': 'use gzip compression', '-f': 'read or write the archive named next' },
  journalctl: { '-n': 'show the latest requested number of log lines', '-u': 'filter logs to a service unit' },
  crontab: { '-l': 'list the current user’s scheduled jobs' },
};

const operators = {
  '|': 'send the left command’s output into the right command as input',
  '>': 'write output to a file, replacing its previous contents',
  '>>': 'append output to a file',
  '<': 'read input from a file',
  '&&': 'run the next command only when this command succeeds',
  ';': 'run the next command after this one regardless of its result',
};

export function tokenizeCommand(input) {
  const tokens = [];
  let token = '';
  let quote = '';
  let escaped = false;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (escaped) { token += char; escaped = false; continue; }
    if (char === '\\' && quote !== "'") { escaped = true; token += char; continue; }
    if (quote) { token += char; if (char === quote) quote = ''; continue; }
    if (char === '"' || char === "'") { quote = char; token += char; continue; }
    const operator = ['&&', '>>', '|', '>', '<', ';'].find((item) => input.startsWith(item, index));
    if (operator) {
      if (token.trim()) tokens.push(token.trim());
      token = '';
      tokens.push(operator);
      index += operator.length - 1;
    } else if (/\s/.test(char)) {
      if (token.trim()) tokens.push(token.trim());
      token = '';
    } else token += char;
  }
  if (token.trim()) tokens.push(token.trim());
  return tokens;
}

function riskWarning(input) {
  if (/(?:^|[;&|]\s*)sudo\s+rm\s+-[^\s]*r[^\s]*f|(?:^|[;&|]\s*)rm\s+-[^\s]*r[^\s]*f/i.test(input)) return 'This can permanently delete a directory tree without asking. Check every path and avoid running it on important files.';
  if (/(?:^|[;&|]\s*)mkfs(?:\s|$)|\bdd\s+if=/.test(input)) return 'This can overwrite a disk or filesystem. Verify the target device before running it.';
  if (/chmod\s+-R\s+777/.test(input)) return 'This gives everyone broad access throughout a directory tree. Prefer the narrowest permissions needed.';
  if (/\bcurl\b[^|]*\|\s*(?:sudo\s+)?(?:ba)?sh\b/i.test(input)) return 'This runs downloaded content as a shell script. Review the source before executing it.';
  return null;
}

export function explainCommand(input) {
  const commandText = typeof input === 'string' ? input.trim() : '';
  if (!commandText) return { error: 'Enter a Linux command to see its parts.' };
  const tokens = tokenizeCommand(commandText);
  const first = tokens.find((token) => !operators[token]);
  const command = first?.split('/').pop();
  if (!commands[command]) return { error: `I don’t have a local guide for “${command || commandText}” yet. Try a command covered by your missions.` };

  const parts = [];
  let expectsOperand = false;
  let activeCommand = command;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (operators[token]) {
      parts.push({ text: token, explanation: operators[token], kind: 'operator' });
      expectsOperand = ['>', '>>', '<'].includes(token);
      if (['|', '&&', ';'].includes(token)) activeCommand = tokens.slice(index + 1).find((item) => !operators[item])?.split('/').pop() || activeCommand;
      continue;
    }
    if (token === command && !parts.some((part) => part.kind === 'command')) {
      parts.push({ text: token, explanation: commands[command], kind: 'command' });
    } else if (expectsOperand) {
      parts.push({ text: token, explanation: `the file or value used by ${tokens[index - 1]}`, kind: 'argument' });
      expectsOperand = false;
    } else if (/^-[a-zA-Z]{2,}$/.test(token) && !flags[activeCommand]?.[token]) {
      const shortFlags = [...token.slice(1)].map((letter) => `-${letter}`);
      if (shortFlags.every((flag) => flags[activeCommand]?.[flag])) {
        shortFlags.forEach((flag) => parts.push({ text: flag, explanation: flags[activeCommand][flag], kind: 'flag' }));
      } else {
        parts.push({ text: token, explanation: 'a flag combination not covered in this local guide', kind: 'unknown-flag' });
      }
    } else if (token.startsWith('-') && flags[activeCommand]?.[token]) {
      parts.push({ text: token, explanation: flags[activeCommand][token], kind: 'flag' });
    } else if (token.startsWith('-')) {
      parts.push({ text: token, explanation: 'a flag not covered in this local guide', kind: 'unknown-flag' });
    } else if (commands[token] && !parts.some((part) => part.text === token && part.kind === 'command')) {
      activeCommand = token;
      parts.push({ text: token, explanation: commands[token], kind: 'command' });
    } else parts.push({ text: token, explanation: 'an argument supplied to the command', kind: 'argument' });
  }

  return { command, summary: commands[command], parts, warning: riskWarning(commandText) };
}
