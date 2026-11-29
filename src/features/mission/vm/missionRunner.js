/**
 * missionRunner.js — Manages mission filesystem initialization, seed files,
 * setup scripts, live step checks, and validation in the CheerpX Linux VM.
 */

/**
 * Initializes a mission environment inside the VM:
 * 1. Symlinks /home/learner -> /home/user so both paths work seamlessly.
 * 2. Writes all seedFiles into the VM.
 * 3. Executes the idempotent setupScript.
 *
 * @param {object} vm - Linux VM instance methods from useLinuxVM
 * @param {object} mission - Mission definition object
 */
export async function initializeMissionEnvironment(vm, mission) {
  if (!vm || !vm.ready) {
    throw new Error('Linux VM is not ready');
  }

  // 1. Ensure /home/user exists and create /home/learner symlink for prompt compatibility
  await vm.runCommand(
    'mkdir -p /home/user && if [ ! -e /home/learner ]; then ln -s /home/user /home/learner 2>/dev/null || true; fi'
  );

  // 2. Seed files
  if (Array.isArray(mission.seedFiles) && mission.seedFiles.length > 0) {
    for (const seed of mission.seedFiles) {
      if (seed.path && seed.content !== undefined) {
        // Map /home/learner paths to /home/user if needed
        const resolvedPath = seed.path.replace(/^\/home\/learner\b/, '/home/user');
        await vm.writeFile(resolvedPath, seed.content);
      }
    }
  }

  // 3. Run setup script if provided
  if (mission.setupScript && mission.setupScript.trim().length > 0) {
    const setupResult = await vm.runCommand(mission.setupScript);
    if (setupResult.exitCode !== 0) {
      console.warn('[MissionRunner] Setup script returned non-zero code:', setupResult);
    }
  }

  return true;
}

/**
 * Evaluates live step checklist items silently.
 * Returns an array of completed step IDs: ['s1', 's2']
 *
 * @param {object} vm - Linux VM instance methods
 * @param {Array} steps - Mission steps array [{ id, text, check }]
 * @returns {Promise<string[]>} List of passed step IDs
 */
export async function runStepChecks(vm, steps = []) {
  if (!vm || !vm.ready || !Array.isArray(steps) || steps.length === 0) {
    return [];
  }

  const passedIds = [];

  for (const step of steps) {
    if (!step.check) {
      continue;
    }

    try {
      // Execute the check script with bash under /home/user
      const res = await vm.runCommand(step.check);
      if (res.exitCode === 0) {
        passedIds.push(step.id);
      }
    } catch (err) {
      console.error(`[MissionRunner] Error running step check for ${step.id}:`, err);
    }
  }

  return passedIds;
}

/**
 * Session nonces are opaque tokens. Restrict them to characters that are inert
 * in a shell command so substitution can never inject shell syntax. The server
 * issues 64-char hex tokens; the wider pattern keeps test fixtures workable.
 */
const NONCE_FORMAT = /^[A-Za-z0-9_-]{8,128}$/;

const NONCE_PLACEHOLDER = '{{nonce}}';
const NONCE_PROOF_FILE = '/home/user/.tux_validation_nonce';

/**
 * Split a shell script on top-level `&&` separators (quote-aware) so we can
 * attribute a failed validation to the specific condition that did not hold.
 *
 * @param {string} script
 * @returns {string[]}
 */
function splitScriptOnAnd(script) {
  const parts = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < script.length; i += 1) {
    const ch = script[i];
    const next = script[i + 1];
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '\'' || ch === '"') {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '&' && next === '&') {
      parts.push(current.trim());
      current = '';
      i += 1;
      continue;
    }
    current += ch;
  }
  const tail = current.trim();
  if (tail) parts.push(tail);
  return parts.filter((p) => p.length > 0);
}

/**
 * Runs a validation script one condition at a time (split on top-level `&&`)
 * and reports the first condition that failed.
 *
 * @param {object} vm - Linux VM instance methods from useLinuxVM
 * @param {string} script - validation script
 * @returns {Promise<{ success: boolean, exitCode: number, output: string, failedCheck?: { command: string, exitCode: number }, checks: Array<{ command: string, exitCode: number, output: string }> }>}
 */
async function runScriptWithChecks(vm, script) {
  const checks = [];
  let exitCode = 0;
  let output = '';

  for (const part of splitScriptOnAnd(script)) {
    const res = await vm.runCommand(part);
    checks.push({ command: part, exitCode: res?.exitCode ?? 0, output: res?.stdout || '' });

    if ((res?.exitCode ?? 0) !== 0) {
      // For content checks (grep), read the file so failures can be reported
      // with expected vs actual values instead of a bare exit code.
      let actual;
      const grepMatch = part.match(/^grep\s+(?:-i)?\s+["']?([^"']+)["']?\s+(.+)$/);
      if (grepMatch) {
        const file = (grepMatch[2] || '').replace(/^["']|[""]$/g, '').trim();
        try {
          actual = await vm.readFile(file);
        } catch {
          actual = '(unreadable)';
        }
      }
      console.debug('[MissionRunner] Validation check failed:', {
        command: part,
        exitCode: res?.exitCode ?? 0,
        expected: grepMatch ? grepMatch[1] : part,
        actual,
      });

      exitCode = res?.exitCode ?? 1;
      output = res?.stdout || '';
      break;
    }
  }

  const failedCheck = exitCode !== 0 ? checks.find((c) => c.exitCode !== 0) ?? null : null;
  return {
    success: exitCode === 0,
    exitCode,
    output,
    failedCheck: failedCheck ? { command: failedCheck.command, exitCode: failedCheck.exitCode } : null,
    checks,
  };
}

/**
 * Executes the final validation script of the mission.
 * Exit code 0 indicates success.
 *
 * The server-issued session nonce is substituted for `{{nonce}}`, and the
 * script echoes it to NONCE_PROOF_FILE. We then read that file back so
 * completion can be bound to a real validator run. Scripts seeded before the
 * placeholder existed get the proof appended here, so legacy missions keep
 * working until the database is reseeded.
 *
 * Fail-closed: a mission without an explicit `validateScript` never succeeds.
 * There is deliberately no `'true'` fallback.
 *
 * @param {object} vm - Linux VM instance methods
 * @param {object} mission - Mission object with validateScript
 * @param {{ nonce?: string }} [options] - Session nonce from POST /start
 * @returns {Promise<{ success: boolean, exitCode: number, output: string, nonce?: string }>}
 */
export async function runValidation(vm, mission, { nonce } = {}) {
  if (!vm || !vm.ready) {
    return { success: false, exitCode: -1, output: 'VM is not ready.' };
  }

  const template =
    typeof mission?.validateScript === 'string' ? mission.validateScript.trim() : '';

  if (!template) {
    return {
      success: false,
      exitCode: -1,
      output: 'This mission has no validator configured (missing validateScript).',
    };
  }

  const sessionNonce = typeof nonce === 'string' ? nonce.trim() : '';
  if (!NONCE_FORMAT.test(sessionNonce)) {
    return {
      success: false,
      exitCode: -1,
      output: 'Mission session has no valid validation nonce. Reload the mission and try again.',
    };
  }

  const script = template.includes(NONCE_PLACEHOLDER)
    ? template.split(NONCE_PLACEHOLDER).join(sessionNonce)
    : `${template} && echo '${sessionNonce}' > ${NONCE_PROOF_FILE}`;

  // Clear any stale proof before running so an old file cannot pass validation.
  const res = await vm.runCommand(`rm -f ${NONCE_PROOF_FILE}; ${script}`);

  if (res.exitCode !== 0) {
    // Attribute the failure to the specific condition that did not hold.
    const result = await runScriptWithChecks(vm, script);
    console.debug('[MissionRunner] Final validation failed:', {
      script,
      checks: result.checks,
      failedCheck: result.failedCheck,
    });
    return {
      success: false,
      exitCode: res.exitCode,
      output: res.stdout || result.output || '',
      failedCheck: result.failedCheck || null,
      checks: result.checks,
    };
  }

  const proofRes = await vm.runCommand(`cat ${NONCE_PROOF_FILE}`);
  const writtenNonce = (proofRes.stdout || '').trim();

  if (proofRes.exitCode !== 0 || writtenNonce !== sessionNonce) {
    return {
      success: false,
      exitCode: res.exitCode,
      output: 'Mission validator did not write the expected validation proof.',
    };
  }

  return {
    success: true,
    exitCode: res.exitCode,
    output: res.stdout || '',
    nonce: writtenNonce,
  };
}

/**
 * Fast-forwards the VM state (e.g. if previous mission prerequisite is needed).
 */
export async function runFastForward(vm, mission) {
  if (!vm || !vm.ready || !mission.fastForwardScript) {
    return false;
  }
  const res = await vm.runCommand(mission.fastForwardScript);
  return res.exitCode === 0;
}
