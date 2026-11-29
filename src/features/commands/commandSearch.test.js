import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMANDS } from './commandData.js';
import { searchCommands, findRelatedMissions, commandHaystack } from './commandSearch.js';

test('search matches command names case-insensitively', () => {
  const results = searchCommands('GrEp');
  assert.ok(results.some((command) => command.name === 'grep'));
  assert.ok(results.every((command) => command.name !== 'pwd'));
});

test('search matches keywords, topics and real-world use cases', () => {
  const byTopic = searchCommands('permissions execute');
  assert.ok(byTopic.some((command) => command.name === 'chmod'));
  const byCase = searchCommands('troubleshoot log');
  assert.ok(byCase.some((command) => command.name === 'tail'));
});

test('search matches flags and examples, and requires every word', () => {
  assert.ok(searchCommands('-lah').some((command) => command.name === 'ls'));
  const combined = searchCommands('grep recursive');
  assert.ok(combined.some((command) => command.name === 'grep'));
  assert.equal(searchCommands('grep potato').length, 0);
});

test('category filter limits results to one category', () => {
  const results = searchCommands('', 'networking');
  assert.ok(results.length > 0);
  assert.ok(results.every((command) => command.category === 'networking'));
});

test('all commands expose the required reference fields', () => {
  for (const command of COMMANDS) {
    assert.ok(command.name && command.description && command.syntax, `${command.name} core fields`);
    assert.ok(Array.isArray(command.flags) && Array.isArray(command.examples) && Array.isArray(command.useCases));
    assert.ok(command.topics.length > 0 && commandHaystack(command).includes(command.name));
  }
});

test('related missions come from live curriculum data and use word boundaries', () => {
  const worlds = [{
    name: 'Linux Basics',
    missions: [
      { id: 41, title: 'Explore Your Terminal: pwd & ls', command: 'pwd > where.txt', status: 'completed' },
      { id: 42, title: 'False positives', command: 'echo false', status: 'locked' },
    ],
  }];
  const pwd = COMMANDS.find((command) => command.name === 'pwd');
  const ls = COMMANDS.find((command) => command.name === 'ls');
  assert.deepEqual(findRelatedMissions(pwd, worlds).map((mission) => mission.id), [41]);
  assert.deepEqual(findRelatedMissions(ls, worlds).map((mission) => mission.id), [41]);
});
