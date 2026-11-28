import test from 'node:test';
import assert from 'node:assert/strict';
import { findTerminalErrorTip, shouldShowTerminalTip } from './errorTipRules.js';

test('maps common terminal errors to concise tips', () => {
  assert.equal(findTerminalErrorTip('bash: sl: command not found').id, 'command-not-found');
  assert.equal(findTerminalErrorTip('cd: reports.csv: Not a directory').id, 'cd-into-file');
  assert.equal(findTerminalErrorTip('rm: cannot remove folder: Is a directory').id, 'recursive-directory');
  assert.equal(findTerminalErrorTip('cat: secret: Permission denied').id, 'permission-denied');
  assert.equal(findTerminalErrorTip('cp: cannot stat file: No such file or directory').id, 'missing-path');
  assert.equal(findTerminalErrorTip('command completed successfully'), null);
});

test('removes ANSI sequences and suppresses repeat tips during the cooldown', () => {
  assert.equal(findTerminalErrorTip('\u001b[31mbash: sl: command not found\u001b[0m').id, 'command-not-found');
  assert.equal(shouldShowTerminalTip(10_000, 20_000), false);
  assert.equal(shouldShowTerminalTip(10_000, 50_000), true);
});
