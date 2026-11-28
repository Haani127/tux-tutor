import { setConsoleFunction } from 'three';

/* ══════════════════════════════════════════════════════════════════════
   three.js r183+ deprecates `THREE.Clock` in favour of `THREE.Timer`,
   but @react-three/fiber (≤9.8.x) still constructs a Clock internally
   for every canvas — so each TuxModel canvas logs a deprecation warning
   we can't fix from our code.

   three exposes an official hook (`setConsoleFunction`) for redirecting
   its log/warn/error output, so we install a narrow filter that drops
   only this known-internal deprecation and forwards everything else
   (real warnings and errors) to the console untouched.
   ══════════════════════════════════════════════════════════════════════ */

setConsoleFunction((level, message, ...rest) => {
  if (
    level === 'warn' &&
    typeof message === 'string' &&
    message.startsWith('THREE.Clock:') &&
    message.includes('deprecated')
  ) {
    return;
  }
  console[level](message, ...rest);
});
