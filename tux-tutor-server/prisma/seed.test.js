const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { WORLDS, assertMissionsAreValidatable, withNonceProof, NONCE_PLACEHOLDER } = require('./seed');
const BASH = process.env.BASH || 'bash';

function run(script, home) {
  const result = spawnSync(BASH, ['-lc', script], {
    encoding: 'utf8',
    env: { ...process.env, HOME: home, USER: 'learner' },
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `script failed (${result.status}): ${result.stderr || result.stdout}\n${script}`);
  return result.stdout;
}

test('all seed missions have complete workspace content and boss stages', () => {
  assert.doesNotThrow(() => assertMissionsAreValidatable(WORLDS));
  for (const world of WORLDS) {
    for (const mission of world.missions) {
      assert.ok(mission.steps.length >= 3 && mission.steps.length <= 5, `${mission.title} steps`);
      assert.ok(mission.seedFiles && Array.isArray(mission.seedFiles), `${mission.title} seed files`);
      assert.ok(mission.hints.length >= 2 && mission.hints.length <= 3, `${mission.title} hints`);
      if (mission.type === 'boss') assert.ok(mission.steps.length >= 3, `${mission.title} stages`);
    }
  }
});

test('each mission setup is safe to repeat and its reference solution passes validation', (t) => {
  const bashCheck = spawnSync(BASH, ['--version'], { stdio: 'ignore' });
  if (bashCheck.error?.code === 'ENOENT' || bashCheck.status !== 0) {
    t.skip('Bash is required; this mission script suite runs in Linux CI.');
    return;
  }
  for (const world of WORLDS) {
    for (const mission of world.missions) {
      awaitMission(t, world, mission);
    }
  }
});

function awaitMission(t, world, mission) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'tux-mission-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));

  for (const seed of mission.seedFiles) {
    const seedPath = seed.path.replace(/^\/home\/(?:user|learner)\//, `${home}${path.sep}`);
    fs.mkdirSync(path.dirname(seedPath), { recursive: true });
    fs.writeFileSync(seedPath, seed.content, 'utf8');
  }

  try {
    run(mission.setupScript, home);
    run(mission.setupScript, home);
    run(mission.fastForwardScript, home);
    const validator = withNonceProof(mission.validateScript).replaceAll(NONCE_PLACEHOLDER, 'ab12cd34');
    run(validator, home);
  } catch (error) {
    error.message = `World ${world.id}, mission ${mission.orderIndex} (${mission.title}): ${error.message}`;
    throw error;
  }
}
