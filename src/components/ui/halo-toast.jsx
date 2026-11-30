'use client'

/**
 * Standalone Sonner-backed polished toasts: self-contained HaloCard, rim
 * variants, glyph stagger, and Sonner helpers. Mount `PolishedToaster` once in
 * the root layout.
 *
 * Official source: https://www.cult-ui.com/r/halo-toast.json (Cult UI Halo Toast).
 * Adapted for Tux Tutor: TypeScript annotations removed and Tailwind utility
 * strings expressed in `halo-toast.module.css`. Component structure, exports,
 * Sonner integration and rim variants follow the official registry item.
 *
 * For `toast.promise` etc., import `toast` from "sonner" and use `toast.custom`
 * with `PolishedToastSurface` the same way as `showPolishedToast`. Pass the
 * custom callback's `id` as `toastId` and set `closeButton` when you want an
 * explicit dismiss control (Sonner's host close button does not render inside
 * custom JSX).
 */
import { forwardRef, useContext, useEffect, useMemo, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { toast as sonnerToast, Toaster as SonnerToaster } from 'sonner';
import 'sonner/dist/styles.css';
import { XIcon } from 'lucide-react';
import { cn } from 'cn';

import { ThemeContext } from '../../context/themeContextInstance';
import styles from './halo-toast.module.css';

/* ─── Rim + card chrome (duplicated from halo-card for this module) ─── */

const paddingClass = {
  none: styles.paddingNone,
  sm: styles.paddingSm,
  md: styles.paddingMd,
  lg: styles.paddingLg,
};

const BORDER_TRAIL_LOOP_MS = 5250;

/**
 * Single source of truth for toast colours.
 *
 * Exactly three finishes exist: `success` (green), `error` (red) and `neutral`
 * (shiny charcoal-to-silver grey). All other toast types — info, warning,
 * loading and the default — resolve to `neutral`. Success and error values are
 * the original finishes and are intentionally left untouched.
 */
export const TOAST_VARIANTS = {
  neutral: {
    fill: {
      idle:
        'linear-gradient(135deg, rgba(18,20,24,0.96) 0%, rgba(37,41,47,0.94) 38%, rgba(88,95,106,0.92) 72%, rgba(165,173,184,0.9) 100%)',
      emphasis:
        'linear-gradient(135deg, rgba(28,31,36,0.97) 0%, rgba(55,60,68,0.95) 38%, rgba(112,120,132,0.93) 72%, rgba(198,205,214,0.92) 100%)',
    },
    blobs: {
      primaryBg: 'linear-gradient(90deg, #15171b, #3f454e, #8d96a3, #d6dce4)',
      secondaryBg: 'linear-gradient(90deg, #6b7280, #b8c0cc, #e8edf3)',
      tertiaryBg: 'linear-gradient(90deg, #101216, #4b515a, #9aa3ae)',
    },
    trail: {
      ambientGradient:
        'linear-gradient(90deg, transparent 0%, rgba(226,232,240,0) 6%, rgba(203,213,225,0.32) 24%, rgba(248,250,252,0.5) 50%, rgba(203,213,225,0.34) 76%, rgba(226,232,240,0) 94%, transparent 100%)',
      coreGradient:
        'linear-gradient(90deg, transparent 0%, rgba(226,232,240,0.6) 20%, rgba(255,255,255,0.9) 50%, rgba(203,213,225,0.66) 80%, transparent 100%)',
      ambientGlow:
        '0 0 22px rgba(226,232,240,0.22), 0 0 44px rgba(255,255,255,0.12), 0 0 2px rgba(255,255,255,0.1)',
      coreGlow:
        '0 0 14px rgba(226,232,240,0.28), 0 0 28px rgba(255,255,255,0.22), inset 0 0 1px rgba(255,255,255,0.3)',
    },
  },
  success: {
    blobs: {
      primaryBg:
        'linear-gradient(90deg, #047857, #059669, #10b981, #14b8a6, #0d9488)',
      secondaryBg: 'linear-gradient(90deg, #34d399, #6ee7b7, #2dd4bf, #5eead4)',
      tertiaryBg: 'linear-gradient(90deg, #065f46, #047857, #0f766e)',
    },
    trail: {
      ambientGradient:
        'linear-gradient(90deg, transparent 0%, rgba(5,150,105,0) 6%, rgba(16,185,129,0.36) 24%, rgba(20,184,166,0.48) 50%, rgba(13,148,136,0.4) 76%, rgba(13,148,136,0) 94%, transparent 100%)',
      coreGradient:
        'linear-gradient(90deg, transparent 0%, rgba(5,150,105,0.68) 20%, rgba(52,211,153,0.88) 50%, rgba(20,184,166,0.8) 80%, transparent 100%)',
      ambientGlow:
        '0 0 22px rgba(16,185,129,0.32), 0 0 44px rgba(13,148,136,0.22), 0 0 2px rgba(255,255,255,0.1)',
      coreGlow:
        '0 0 14px rgba(5,150,105,0.42), 0 0 28px rgba(20,184,166,0.4), inset 0 0 1px rgba(255,255,255,0.2)',
    },
  },
  error: {
    blobs: {
      primaryBg:
        'linear-gradient(90deg, #991b1b, #dc2626, #e11d48, #f43f5e, #be123c)',
      secondaryBg: 'linear-gradient(90deg, #fb7185, #fda4af, #f87171, #fecdd3)',
      tertiaryBg: 'linear-gradient(90deg, #7f1d1d, #b91c1c, #dc2626)',
    },
    trail: {
      ambientGradient:
        'linear-gradient(90deg, transparent 0%, rgba(220,38,38,0) 6%, rgba(220,38,38,0.4) 24%, rgba(244,63,94,0.52) 50%, rgba(190,18,60,0.44) 76%, rgba(190,18,60,0) 94%, transparent 100%)',
      coreGradient:
        'linear-gradient(90deg, transparent 0%, rgba(220,38,38,0.75) 20%, rgba(251,113,133,0.9) 50%, rgba(244,63,94,0.82) 80%, transparent 100%)',
      ambientGlow:
        '0 0 22px rgba(220,38,38,0.35), 0 0 44px rgba(244,63,94,0.24), 0 0 2px rgba(255,255,255,0.08)',
      coreGlow:
        '0 0 14px rgba(220,38,38,0.48), 0 0 28px rgba(244,63,94,0.4), inset 0 0 1px rgba(255,255,255,0.16)',
    },
  },
};

/** App-level types collapse onto one of the three visual finishes. */
const VARIANT_ALIASES = {
  default: 'neutral',
  info: 'neutral',
  warning: 'neutral',
  loading: 'neutral',
  destructive: 'error',
};

export function normalizeToastVariant(variant) {
  if (TOAST_VARIANTS[variant]) return variant;
  return VARIANT_ALIASES[variant] ?? 'neutral';
}

export const RIM_VARIANTS = Object.keys(TOAST_VARIANTS);

function ToastCardBorderTrail({ active, rimVariant = 'neutral' }) {
  const progress = useMotionValue(0);
  const offsetDistance = useTransform(progress, (v) => {
    const wrapped = ((v % 100) + 100) % 100;
    return `${wrapped}%`;
  });

  useEffect(() => {
    if (!active) return undefined;
    let rafId = 0;
    let last = performance.now();
    const tick = (now) => {
      const dt = now - last;
      last = now;
      const next = progress.get() + (dt / BORDER_TRAIL_LOOP_MS) * 100;
      progress.set(((next % 100) + 100) % 100);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, progress]);

  const pathCornerRadiusPx = 16;
  const trailLengthPx = 184;
  const trailThicknessPx = 32;

  const trailBox = {
    height: trailThicknessPx,
    offsetPath: `rect(0 auto auto 0 round ${pathCornerRadiusPx}px)`,
    width: trailLengthPx,
  };

  const trail =
    TOAST_VARIANTS[normalizeToastVariant(rimVariant)]?.trail ??
    TOAST_VARIANTS.neutral.trail;

  return (
    <div
      className={cn(
        styles.trailMask,
        active ? styles.trailActive : styles.trailInactive
      )}
    >
      <motion.div
        className={cn(styles.trailLayer, styles.trailAmbient)}
        style={{
          ...trailBox,
          filter: 'blur(12px)',
          offsetDistance,
        }}
      >
        <div
          className={styles.trailBlob}
          style={{ background: trail.ambientGradient, boxShadow: trail.ambientGlow }}
        />
      </motion.div>
      <motion.div
        className={cn(styles.trailLayer, styles.trailCore)}
        style={{
          ...trailBox,
          filter: 'blur(4px)',
          offsetDistance,
        }}
      >
        <div
          className={styles.trailBlob}
          style={{ background: trail.coreGradient, boxShadow: trail.coreGlow }}
        />
      </motion.div>
    </div>
  );
}

function toastBorderGlowConfig(translucent, rimEmphasis, rimVariant = 'neutral') {
  let idleOpacity;
  if (translucent) {
    idleOpacity = rimEmphasis ? 0.92 : 0.72;
  } else {
    idleOpacity = rimEmphasis ? 0.78 : 0.5;
  }
  const gradients =
    TOAST_VARIANTS[normalizeToastVariant(rimVariant)]?.blobs ??
    TOAST_VARIANTS.neutral.blobs;
  return {
    opacityIdle: idleOpacity,
    primaryBg: gradients.primaryBg,
    secondaryBg: gradients.secondaryBg,
    tertiaryBg: gradients.tertiaryBg,
    primaryLeft: ['-5%', '75%', '-5%'],
    secondaryLeft: ['65%', '10%', '65%'],
    tertiaryLeft: ['25%', '55%', '25%'],
    durationMain: 6,
    durationSec: 5,
    durationTer: 4,
  };
}

function ToastCardRimBlobs({ borderGlow, reduceMotion }) {
  return (
    <div className={styles.rimBlobs}>
      <motion.div
        animate={{
          opacity: reduceMotion
            ? borderGlow.opacityIdle * 0.82
            : borderGlow.opacityIdle,
        }}
        className={styles.rimBlobBand}
        transition={{ duration: 0.25, ease: 'easeOut' }}
      >
        <motion.div
          animate={{ left: borderGlow.primaryLeft }}
          className={styles.rimBlobPrimary}
          style={{ background: borderGlow.primaryBg }}
          transition={{
            duration: reduceMotion ? 0.01 : borderGlow.durationMain,
            repeat: reduceMotion ? 0 : Number.POSITIVE_INFINITY,
            ease: 'easeInOut',
          }}
        />
        <motion.div
          animate={{ left: borderGlow.secondaryLeft }}
          className={styles.rimBlobSecondary}
          style={{ background: borderGlow.secondaryBg }}
          transition={{
            duration: reduceMotion ? 0.01 : borderGlow.durationSec,
            repeat: reduceMotion ? 0 : Number.POSITIVE_INFINITY,
            ease: 'easeInOut',
          }}
        />
        <motion.div
          animate={{ left: borderGlow.tertiaryLeft }}
          className={styles.rimBlobTertiary}
          style={{ background: borderGlow.tertiaryBg }}
          transition={{
            duration: reduceMotion ? 0.01 : borderGlow.durationTer,
            repeat: reduceMotion ? 0 : Number.POSITIVE_INFINITY,
            ease: 'easeInOut',
          }}
        />
      </motion.div>
    </div>
  );
}

function toastFillBackgroundFor(translucent, interactive, rimEmphasis) {
  if (translucent) {
    if (interactive && rimEmphasis) {
      return 'linear-gradient(to bottom, color-mix(in oklch, var(--color-bg-surface) 88%, transparent) 0%, color-mix(in oklch, var(--color-bg-surface) 74%, transparent) 100%)';
    }
    return 'linear-gradient(to bottom, color-mix(in oklch, var(--color-bg-surface) 82%, transparent) 0%, color-mix(in oklch, var(--color-bg-surface) 70%, transparent) 100%)';
  }
  if (interactive && rimEmphasis) {
    return 'linear-gradient(to bottom, var(--color-bg-surface) 0%, color-mix(in oklch, var(--color-bg-surface) 90%, var(--color-bg-elevated)) 100%)';
  }
  return 'linear-gradient(to bottom, var(--color-bg-surface) 0%, color-mix(in oklch, var(--color-bg-surface) 94%, var(--color-bg-elevated)) 100%)';
}

const HaloCard = forwardRef(function HaloCard(
  {
    children,
    className,
    translucent = true,
    interactive = true,
    padding = 'md',
    rimVariant = 'default',
    'aria-label': ariaLabel = 'Card',
    onBlur,
    onFocus,
    onMouseEnter,
    onMouseLeave,
    ...props
  },
  ref
) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusedWithin, setIsFocusedWithin] = useState(false);
  const reduceMotion = useReducedMotion() ?? false;

  const rimEmphasis = interactive && (isHovered || isFocusedWithin);

  const borderGlow = useMemo(
    () => toastBorderGlowConfig(translucent, rimEmphasis, rimVariant),
    [translucent, rimEmphasis, rimVariant]
  );

  const fillBackground = useMemo(
    () => toastFillBackgroundFor(translucent, interactive, rimEmphasis),
    [translucent, interactive, rimEmphasis]
  );

  const showTrailChrome = interactive && !reduceMotion;
  const trailActive = isHovered || isFocusedWithin;

  return (
    <div
      aria-label={ariaLabel}
      className={cn(styles.card, className)}
      data-slot="toast-halo-card"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setIsFocusedWithin(false);
        onBlur?.(e);
      }}
      onFocus={(e) => {
        if (interactive) setIsFocusedWithin(true);
        onFocus?.(e);
      }}
      onMouseEnter={(e) => {
        if (interactive) setIsHovered(true);
        onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        setIsHovered(false);
        onMouseLeave?.(e);
      }}
      ref={ref}
      role="group"
      {...props}
    >
      <div className={styles.rimFrame}>
        <ToastCardRimBlobs borderGlow={borderGlow} reduceMotion={reduceMotion} />

        <div
          className={cn(
            styles.cardSurface,
            translucent && styles.translucent,
            interactive && styles.interactive,
            paddingClass[padding]
          )}
          data-slot="toast-halo-card-surface"
          style={{ background: fillBackground }}
        >
          {children}
        </div>

        {showTrailChrome ? (
          <div className={styles.trailOverlay}>
            <ToastCardBorderTrail active={trailActive} rimVariant={rimVariant} />
          </div>
        ) : null}
      </div>
    </div>
  );
});

HaloCard.displayName = 'HaloCard';

/* ─── Toast copy + Sonner ─── */

const GLYPH_STAGGER_SEC = 0.018;
const GLYPH_DURATION_SEC = 0.16;

function StaggeredGlyphLine({
  as: Tag = 'span',
  className,
  delayChildrenSec = 0,
  messageKey,
  reduceMotion,
  text,
}) {
  const chars = useMemo(() => {
    const counts = new Map();
    return Array.from(text, (char) => {
      const count = counts.get(char) ?? 0;
      counts.set(char, count + 1);
      return { char, key: `${char}-${count}` };
    });
  }, [text]);

  if (reduceMotion) return <Tag className={className}>{text}</Tag>;

  const MotionOuter = Tag === 'p' ? motion.p : motion.span;

  return (
    <MotionOuter
      animate="visible"
      className={cn(Tag === 'p' && styles.glyphBlock, className)}
      initial="hidden"
      key={`${messageKey}-${text}`}
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren: delayChildrenSec,
            staggerChildren: GLYPH_STAGGER_SEC,
          },
        },
      }}
    >
      {chars.map((glyph) => (
        <motion.span
          className={styles.glyph}
          key={glyph.key}
          transition={{ duration: GLYPH_DURATION_SEC, ease: 'easeOut' }}
          variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
        >
          {glyph.char}
        </motion.span>
      ))}
    </MotionOuter>
  );
}

function approximatePriorLineStaggerEndSec(text, reduceMotion) {
  if (reduceMotion || text.length === 0) return 0;
  const n = text.length;
  const gapCount = Math.max(0, n - 1);
  return gapCount * GLYPH_STAGGER_SEC + GLYPH_DURATION_SEC;
}

/**
 * Card + staggered title/body — for Sonner `toast.custom`. For a close control,
 * pass `toastId` from the custom renderer and `closeButton` (see
 * `showPolishedToast`).
 */
export function PolishedToastSurface({
  title,
  description,
  messageKey: messageKeyProp,
  politeness = 'status',
  translucent = true,
  rimVariant = 'default',
  toastId,
  closeButton = false,
  className,
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const messageKey = messageKeyProp ?? `${title}\0${description ?? ''}`;

  const bodyDelaySec = useMemo(
    () => approximatePriorLineStaggerEndSec(title, reduceMotion) * 0.35,
    [title, reduceMotion]
  );

  const ariaLive = politeness === 'alert' ? 'assertive' : 'polite';

  return (
    <div
      aria-live={ariaLive}
      className={cn(styles.surface, className)}
      role={politeness === 'alert' ? 'alert' : 'status'}
    >
      <HaloCard
        aria-label={politeness === 'alert' ? 'Alert' : 'Notification'}
        className={styles.cardAlignLeft}
        interactive
        padding="sm"
        rimVariant={rimVariant}
        translucent={translucent}
      >
        <div className={styles.contentRow}>
          <div className={styles.textContent}>
            <StaggeredGlyphLine
              as="p"
              className={styles.title}
              messageKey={messageKey}
              reduceMotion={reduceMotion}
              text={title}
            />
            {description ? (
              <StaggeredGlyphLine
                as="p"
                className={styles.description}
                delayChildrenSec={bodyDelaySec}
                messageKey={messageKey}
                reduceMotion={reduceMotion}
                text={description}
              />
            ) : null}
          </div>
          {closeButton && toastId != null ? (
            <button
              className={styles.closeButton}
              onClick={() => sonnerToast.dismiss(toastId)}
              type="button"
              aria-label="Dismiss notification"
            >
              <XIcon className={styles.closeIcon} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </HaloCard>
    </div>
  );
}

/**
 * Push a Halo Toast. `rimVariant` accepts the official values
 * "default" | "success" | "destructive"; `politeness` controls the ARIA role.
 */
export function showPolishedToast(options) {
  const {
    title,
    description,
    messageKey,
    politeness = 'status',
    rimVariant = 'default',
    duration,
    closeButton = true,
    className: toastClassName,
    ...rest
  } = options;

  const mk = messageKey ?? `${title}\0${description ?? ''}`;

  return sonnerToast.custom(
    (id) => (
      <PolishedToastSurface
        closeButton={closeButton}
        description={description}
        messageKey={mk}
        politeness={politeness}
        rimVariant={rimVariant}
        title={title}
        toastId={id}
      />
    ),
    {
      duration: duration ?? 4000,
      ...rest,
      className: cn(styles.toastItem, toastClassName),
    }
  );
}

/**
 * Sonner host for polished custom toasts and standard `toast()` calls.
 * Mount once in the root layout. The active Tux Tutor theme is forwarded to
 * Sonner so light/dark styling stays in sync.
 */
export function PolishedToaster({ className, ...props }) {
  const themeContext = useContext(ThemeContext);
  const theme = themeContext?.theme === 'dark' ? 'dark' : 'light';

  return (
    <SonnerToaster
      className={cn(styles.toaster, styles.polishedSonner, className)}
      closeButton
      gap={12}
      position="bottom-right"
      theme={theme}
      {...props}
    />
  );
}
