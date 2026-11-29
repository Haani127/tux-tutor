import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Input from './Input';
import RippleButton from './RippleButton';
import Tooltip from './Tooltip';
import styles from './PasswordInput.module.css';

/**
 * PasswordInput — labelled password field with its own show/hide control.
 *
 * Each instance owns its visibility state, so toggling one field never
 * affects another. The eye icons and toggle styling mirror the Login,
 * Sign-up and Reset-password fields.
 */
export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  const action = visible ? 'Hide password' : 'Show password';

  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={(
        <Tooltip label={action} placement="top">
          <RippleButton
            type="button"
            className={styles.toggle}
            aria-label={action}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? (
              <EyeOff size={18} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Eye size={18} strokeWidth={2} aria-hidden="true" />
            )}
          </RippleButton>
        </Tooltip>
      )}
    />
  );
}
