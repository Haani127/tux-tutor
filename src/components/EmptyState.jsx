import TuxMood from './TuxMood';
import styles from './EmptyState.module.css';

/**
 * EmptyState — reusable "nothing here yet" block for empty lists, feeds,
 * and data sections. Renders the bored Tux mood plus an optional overline
 * chip, oversized code figure, title, description, and action buttons.
 *
 * Layout-neutral by design (no min-height/padding of its own): drop it
 * inside any container. Full-page usage composes with StatusPage's
 * `.statusState` wrapper (see EmptyStatePage).
 *
 * @param {string}            [title]
 * @param {string}            [titleAs='h3']    — heading tag (h1-h4) for the title
 * @param {string}            [description]
 * @param {React.ReactNode}   [action]          — primary CTA node (button/Link)
 * @param {React.ReactNode}   [secondaryAction] — secondary CTA node
 * @param {string}            [overline]        — small uppercase chip label
 * @param {React.Component}   [icon]            — lucide icon rendered inside the overline chip
 * @param {string|number}     [code]            — oversized dimmed figure (e.g. "0"); omitted when falsy
 * @param {string}            [mood='bored']    — TuxMood pose
 * @param {number}            [size=140]        — TuxMood size in px
 * @param {string}            [className]
 */
export default function EmptyState({
  title = 'Nothing here yet.',
  titleAs = 'h3',
  description,
  action = null,
  secondaryAction = null,
  overline = '',
  icon: OverlineIcon = null,
  code,
  mood = 'bored',
  size = 140,
  className = '',
}) {
  const TitleTag = titleAs;

  return (
    <section className={`${styles.emptyState} ${className}`.trim()}>
      <div className={styles.canvas}>
        <TuxMood mood={mood} size={size} />
      </div>
      {overline ? (
        <span className={styles.overline}>
          {OverlineIcon ? <OverlineIcon size={13} aria-hidden="true" /> : null}
          {overline}
        </span>
      ) : null}
      {code ? (
        <p className={styles.code} aria-hidden="true">
          {code}
        </p>
      ) : null}
      <TitleTag className={styles.title}>{title}</TitleTag>
      {description ? <p className={styles.description}>{description}</p> : null}
      {action || secondaryAction ? (
        <div className={styles.actions}>
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </section>
  );
}
