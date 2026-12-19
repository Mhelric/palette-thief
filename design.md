# Palette Thief: design rules

Read this before designing or styling any screen. These rules decide what the UI may look like.

## The one rule that drives everything
**The chrome stays neutral so the artwork stays honest.** People use Palette Thief to judge color. Any tinted UI color next to their image would change how they see it (simultaneous contrast). So:

- Every surface, border and text color is a **true neutral gray** (R = G = B). No blue-tinted "dark mode" grays.
- The **only saturated color on screen comes from the user's image and its palette.**
- Selection, focus and active states use **white or near-white** (outline or underline), not an accent hue.
- Destructive or error states are the one exception: a muted red, only on text and icons, never as a fill.

## Tokens (draft)
| Token | Value | Use |
|---|---|---|
| `bg` | `#161616` | App background, the "canvas desk" |
| `surface` | `#1F1F1F` | Panels |
| `surface-2` | `#2A2A2A` | Inputs, hover |
| `line` | `#333333` | Hairline borders (1px) |
| `text` | `#EDEDED` | Primary text |
| `text-dim` | `#9B9B9B` | Secondary text |
| `text-faint` | `#6B6B6B` | Hints, disabled |
| `focus` | `#FFFFFF` | Focus ring / selected outline |

A light theme can come later under the same neutral rule: `#F2F2F2`, not a warm "paper" white.

## Type
- **UI:** Inter, 13px base for the tool. This is a dense workspace, not a landing page.
- **Data:** a monospace face (JetBrains Mono or IBM Plex Mono) for HEX codes, percentages and L/C/H values, so numbers line up in columns.
- **Wordmark and empty-state headline only:** a serif with character (Instrument Serif). Nowhere else.
- Sentence case everywhere. No tiny ALL-CAPS labels.

## Shape and motion
- Corner radius: 6px on controls, 10px on panels, **0px on swatches** (swatches are paint chips, and rounding them distorts edge contrast).
- 1px hairlines instead of shadows. One soft shadow is allowed on floating sheets (export, share).
- Motion is short and functional: 120–180ms ease-out on panel and tab changes. No bouncing, no parallax, no animated gradients.

## Familiar layouts to follow
- **Workspace:** the editor shell artists already know from Photoshop, Clip Studio, Figma and Photopea. Top bar, a big canvas in the middle, an inspector panel on the right.
- **Swatches:** in the inspector, a proportion bar plus a list of rows (Figma inspector style). In the export sheet and share card, tall paint-chip columns in the style of Coolors.
- **Value check:** the before/after split slider from Squoosh.
- **Empty state:** "drop anywhere" with the image area as the target, as in Squoosh.

## Stop using
- Purple or any gradients in the chrome, gradient text, glow effects, glossy blobs
- Emoji in the nav or headings
- A pill or badge above the headline
- Hype words ("supercharge", "unleash", "magic", "AI-powered")
- Centering everything. The workspace is left-aligned and tool-like.
- Fake reviews, testimonials or user counts
- Pill-shaped corners on everything
- Stat banners ("10k palettes extracted!")
- Tiny ALL-CAPS labels
- Icon boxes (grids of icon + title + blurb cards)
- Bouncing or springy animations
- **Project-specific:** colored UI accents (see the one rule above), rounded swatches, drop shadows on swatches, confetti or celebration effects on export
