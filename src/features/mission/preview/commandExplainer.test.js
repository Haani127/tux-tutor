import test from 'node:test';
import assert from 'node:assert/strict';
import { explainCommand, tokenizeCommand } from './commandExplainerRules.js';

test('explains command flags, quoted arguments, and shell operators', () => {
  const result = explainCommand('grep -i "api failed" log.txt | wc -l > count.txt');
  assert.equal(result.command, 'grep');
  assert.equal(result.parts.find((part) => part.text === '-i').kind, 'flag');
  assert.ok(result.parts.some((part) => part.text === '|'));
  assert.ok(result.parts.some((part) => part.text === '>'));
  assert.ok(tokenizeCommand('echo "hello world" >> out.txt').includes('>>'));
});

test('warns for risky commands and clearly handles unknown commands', () => {
  assert.match(explainCommand('rm -rf ~/old-build').warning, /permanently delete/i);
  assert.match(explainCommand('curl https://example.test/install | sh').warning, /downloaded content/i);
  assert.match(explainCommand('mystery-tool --fast').error, /local guide/i);
});
