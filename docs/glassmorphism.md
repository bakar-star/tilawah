# Tilawah glass surfaces

Based on the Glassmorphism guidance by typeui.sh (MIT), adapted for Quran reading and existing Tilawah workflows. The aim is layered, high-contrast navigation without reducing the legibility of scripture.

## Foundations

- Daylight: canvas `#f4f7ff`, surface `#ffffff`, text `#141414`, secondary text `#3a344e`, accent `#1856ff` with white text (5.51:1). Use `--bg-*`, `--text-*` and `--accent-*` tokens rather than hardcoded values.
- Success `#07ca6b`, warning `#e89558`, danger `#ea2143` and info `#1856ff` are semantic base colors, not automatically accessible text colors. Pair each actual foreground/background combination with a tested contrast-compliant color; never rely on hue alone.
- Interface and display use Plus Jakarta Sans; figures may use JetBrains Mono. Quran text retains its dedicated reading fonts. Use the existing 4px spacing rhythm, 44px minimum touch targets and 8–16px control and card radii.
- `.glass-surface` uses a high-opacity surface with 18px blur where supported. It falls back to an opaque surface without backdrop-filter, and to an opaque, stronger-bordered surface under `prefers-contrast: more`. Regular cards are translucent without per-card blur to limit rendering cost.

## Components and states

- Apply glass to navigational chrome and a small number of major panels, not individual verses or every row. Keep text on a stable high-opacity surface.
- Use accent-filled primary actions, neutral bordered secondary actions and a surface change plus text or icon for selection. Hover must not be the only indication of an action. `:focus-visible` must have an identifiable 2px outline; disabled and loading states must prevent duplicate actions and remain legible.
- Wrap long labels instead of clipping essential information; allow segmented controls to scroll or wrap on small screens. Keep bottom navigation and audio controls above safe-area insets. Use `.liquid-control` for short press feedback and disable motion when reduced motion is requested. Empty and error states must explain the next action.
- Buttons must work with Enter and Space; links with Enter. Touch targets should be at least 44×44 CSS pixels and not overlap.

## Acceptance and migration

- Normal text must reach 4.5:1 contrast and large text 3:1 against the effective composite background; meaningful controls and focus indicators must reach 3:1 against adjacent colors. Check each theme and image-backed state, not just token pairs.
- Test keyboard operation and visible focus, 200% text zoom, 320px layouts, reduced motion, `prefers-contrast: more` and a browser without backdrop-filter. Keep Quran text unblurred, unanimated and in reading fonts.
- Replace one-off translucent styling with semantic tokens and `.glass-surface` only when the result remains readable. Avoid nested backdrop filters, bright borders without contrast, decorative looping motion, and fixed-height text containers.
- Copy stays short and specific: “Save offline”, not “Seamlessly unlock offline magic”. Errors say what failed and what the user can do next.

## Code review checklist

- [ ] Semantic tokens and consistent 4px spacing are used
- [ ] Default, hover, focus, active, disabled, loading and error states are covered where relevant
- [ ] Text, control and focus contrast are measured over the actual background
- [ ] Keyboard, touch, narrow viewport, zoom, reduced-motion and high-contrast behavior work
- [ ] Glass has an opaque fallback and is not applied to scripture
- [ ] No extra network call, motion loop or unsupported feature is implied
