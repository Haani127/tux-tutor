import { useState } from 'react';
import { AlertTriangle, ScanSearch } from 'lucide-react';
import Button from '../../../components/ui/Button';
import { explainCommand } from './commandExplainerRules';
import styles from './CommandExplainer.module.css';

export default function CommandExplainer() {
  const [command, setCommand] = useState('');
  const [result, setResult] = useState(null);

  const explain = (event) => {
    event.preventDefault();
    setResult(explainCommand(command));
  };

  return (
    <section className={styles.panel} aria-labelledby="command-explainer-title">
      <div className={styles.heading}>
        <span className={styles.icon} aria-hidden="true"><ScanSearch size={17} /></span>
        <div>
          <h2 id="command-explainer-title">Command Explainer</h2>
          <p>Break down a command using the local Linux guide.</p>
        </div>
      </div>

      <form className={styles.form} onSubmit={explain}>
        <label htmlFor="command-to-explain">Linux command</label>
        <div className={styles.inputRow}>
          <input
            id="command-to-explain"
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            placeholder="e.g. grep -i tux notes.txt"
            autoComplete="off"
            spellCheck="false"
          />
          <Button size="sm" type="submit" className={styles.explainBtn}>Explain</Button>
        </div>
      </form>

      {result?.error && <p className={styles.message} role="status">{result.error}</p>}
      {result?.parts && (
        <div className={styles.result} aria-live="polite">
          <p className={styles.summary}>{result.summary}</p>
          <ol className={styles.parts}>
            {result.parts.map((part, index) => (
              <li key={`${part.text}-${index}`}>
                <code>{part.text}</code>
                <span>{part.explanation}</span>
              </li>
            ))}
          </ol>
          {result.warning && (
            <div className={styles.warning} role="alert">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{result.warning}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
