import * as React from 'react';
import {
  OTPInput,
  OTPInputContext,
  REGEXP_ONLY_DIGITS,
} from '@animate-ui/react/primitives/input-otp';
import styles from './input-otp.module.css';

/**
 * Input OTP — installed via shadcn + `animate-ui-cli animate input-otp`.
 * The OTPInput primitive supplies all official animations (glyph pop-in,
 * staggered paste, gliding focus ring, completion wave, delete exit and
 * reduced-motion behaviour). Only the Tailwind utility classes were replaced
 * with TUX TUTOR CSS Modules and design tokens.
 */
function InputOTP({ className = '', containerClassName = '', ...props }) {
  return (
    <OTPInput
      data-slot="input-otp"
      containerClassName={`${styles.container} ${containerClassName}`.trim()}
      className={`${styles.input} ${className}`.trim()}
      spellCheck={false}
      {...props}
    />
  );
}

function InputOTPGroup({ className = '', ...props }) {
  return (
    <div
      data-slot="input-otp-group"
      className={`${styles.group} ${className}`.trim()}
      {...props}
    />
  );
}

function InputOTPSlot({ index, className = '', ...props }) {
  const context = React.useContext(OTPInputContext);
  const { char, hasFakeCaret, isActive } = context?.slots[index] ?? {};

  return (
    <div
      data-slot="input-otp-slot"
      data-active={isActive}
      className={`${styles.slot} ${className}`.trim()}
      {...props}
    >
      {char}
      {hasFakeCaret && (
        <span className={styles.caret} aria-hidden="true">
          <span className={styles.caretBar} />
        </span>
      )}
    </div>
  );
}

function InputOTPSeparator({ className = '', ...props }) {
  return (
    <div
      data-slot="input-otp-separator"
      role="separator"
      className={`${styles.separator} ${className}`.trim()}
      {...props}
    />
  );
}

export {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  InputOTPSeparator,
  REGEXP_ONLY_DIGITS,
};
