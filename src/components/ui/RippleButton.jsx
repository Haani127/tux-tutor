import {
  RippleButton as AnimateRippleButton,
  RippleButtonRipples,
} from '@animate-ui/react/primitives/buttons/ripple';

/**
 * RippleButton — single reusable entry point for Animate UI's ripple effect.
 *
 * Sends a ripple from the pointer/tap position on click, fading out over 600ms.
 * `currentColor` makes the ripple match the button's themed text colour, so it
 * works with every existing variant in both Light and Dark Mode. Override it
 * per instance with the `--ripple-button-ripple-color` CSS custom property.
 *
 * All native button props (type, disabled, onClick, aria-*, className) pass
 * through unchanged, so existing actions and form submission keep working.
 *
 * `useCssPosition` releases Animate UI's inline `position: relative` so a
 * caller's CSS can absolutely position the button (e.g. input affixes).
 */
export default function RippleButton({
  children,
  rippleColor,
  useCssPosition = false,
  style,
  ...props
}) {
  return (
    <AnimateRippleButton
      {...props}
      style={
        useCssPosition
          ? { position: undefined, ...style }
          : style
      }
    >
      {children}
      <RippleButtonRipples
        color={rippleColor ?? 'var(--ripple-button-ripple-color, currentColor)'}
      />
    </AnimateRippleButton>
  );
}
