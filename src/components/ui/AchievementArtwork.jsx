import {
  Ban,
  Bird,
  Bug,
  Check,
  Cog,
  Crown,
  Egg,
  Flame,
  Gem,
  Globe2,
  KeyRound,
  Lock,
  LockKeyhole,
  Medal,
  MoonStar,
  ScrollText,
  Shield,
  Skull,
  Star,
  Target,
  Terminal,
  TriangleAlert,
  WandSparkles,
  Zap,
} from 'lucide-react';
import styles from './AchievementArtwork.module.css';

/**
 * AchievementArtwork — the shared badge icon for the collection, featured
 * section, detail dialog and profile. Identity and unlock rules live in
 * badgeData.js; this component only maps a badge id to a meaningful Lucide
 * glyph and renders a restrained, rarity-tinted icon tile.
 */
const ICONS = {
  hatchling: Egg,
  'penguin-jr': Bird,
  'tux-warrior': Shield,
  'shell-god': Crown,
  'shell-starter': Terminal,
  'file-wizard': WandSparkles,
  'permission-lord': LockKeyhole,
  'process-master': Cog,
  'net-ninja': Globe2,
  'script-sorcerer': ScrollText,
  'first-flame': Flame,
  'on-fire': Flame,
  unstoppable: Zap,
  legendary: Star,
  'bug-slayer': Bug,
  'dragon-tamer': Flame,
  'boss-destroyer': Skull,
  'no-hints': Ban,
  'speed-runner': Zap,
  perfectionist: Target,
  'xp-hoarder': Gem,
  'sudo-make-me': KeyRound,
  'rm-rf-whoops': TriangleAlert,
  'night-owl': MoonStar,
};

const SIZES = {
  xs: 34,
  sm: 40,
  md: 48,
  lg: 56,
  xl: 64,
};

export default function AchievementArtwork({
  badge,
  earned = true,
  size = 'md',
  showStatus = true,
  className = '',
}) {
  const Icon = ICONS[badge?.id] ?? Medal;
  const px = SIZES[size] ?? SIZES.md;
  const rarity = badge?.rarity ?? 'common';

  return (
    <span
      className={[
        styles.art,
        styles[rarity] ?? styles.common,
        earned ? styles.earned : styles.locked,
        className,
      ].filter(Boolean).join(' ')}
      style={{ '--art-size': `${px}px` }}
      aria-hidden="true"
    >
      <Icon size={Math.round(px * 0.5)} strokeWidth={1.8} className={styles.glyph} />
      {showStatus && (
        <span className={`${styles.status} ${earned ? styles.statusEarned : ''}`}>
          {earned
            ? <Check size={Math.max(9, Math.round(px * 0.28))} strokeWidth={2.5} />
            : <Lock size={Math.max(9, Math.round(px * 0.28))} strokeWidth={2.2} />}
        </span>
      )}
    </span>
  );
}
