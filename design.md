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
| `text-dim` | `#B0B0B0` | Secondary text |
| `text-faint` | `#939393` | Hints and footnotes. The lowest gray that still meets WCAG AA (4.5:1) on every surface |
| `focus` | `#FFFFFF` | Focus ring / selected outline |

The light theme (v1.1) follows the same neutral rule, never a warm "paper" white: `bg` `#F1F1F1`, `surface` `#FBFBFB`, `surface-2` `#E6E6E6`, `line` `#D2D2D2`, `text` `#161616`, `text-dim` `#474747`, `text-faint` `#616161` (4.5:1 or better on every surface), `focus` `#161616`. Marks drawn on the artwork (pins, the compare handle) stay white in both themes.

## Type
- **UI:** Inter, 13px base for the tool. This is a dense workspace, not a landing page.
- **Data:** a monospace face (JetBrains Mono or IBM Plex Mono) for HEX codes, percentages and L/C/H values, so numbers line up in columns.
- **Wordmark and empty-state headline only:** a serif with character (Instrument Serif). Nowhere else.
- Sentence case everywhere. No tiny ALL-CAPS labels.

## Shape and motion
- Corner radius: 6px on controls, 10px on panels, **0px on swatches** (swatches are paint chips, and rounding them distorts edge contrast).
- 1px hairlines instead of shadows. One soft shadow is allowed on floating sheets (export, share).
- Motion is physical but quiet (added in Milestone 6):
  - **Springs, not curves.** Two springs, simulated (mass 1) and sampled into CSS `linear()` easings in `src/index.css`: `--ease-spring` (stiffness 170, damping 20, ~690ms) for things that travel, `--ease-spring-quick` (420/34, ~470ms) for press release and small pops. Overshoot stays under 3%: things settle, they never bounce.
  - **Tactile press** (`.press`): controls sink to 96% in 80ms and spring back on release. List rows and option rows sink less (`.press-soft`). Sample cards lift 3px on hover (`.lift`).
  - **Continuity:** the tab and segment pill slides between choices; the switch thumb glides and stretches while pressed; palette chips, the proportion bar, pins and wheel dots glide to their new place and color when the palette changes instead of jumping.
  - **Entrances:** dialogs rise and settle in, then drop away fast; toasts slide up; lists stagger in by 36ms per row; tab content fades.
  - Copy gives a check that pops in, a toast, and an 8ms vibration on phones that support it.
  - `prefers-reduced-motion` turns all of it off, including press and lift transforms.
  - Still banned: parallax, animated gradients, looping or attention-seeking motion, anything over ~700ms.

## Familiar layouts to follow
- **Workspace:** the editor shell artists already know from Photoshop, Clip Studio, Figma and Photopea. Top bar, a big canvas in the middle, an inspector panel on the right.
- **Swatches:** in the inspector, a proportion bar plus a list of rows (Figma inspector style). In the export sheet and share card, tall paint-chip columns in the style of Coolors.
- **Value check:** the before/after split slider from Squoosh.
- **Empty state:** "drop anywhere" with the image area as the target, as in Squoosh.

## Fit any screen (hard rule)
Every screen must fit the display it's on and adapt automatically, from a phone to a 4K monitor, including **short** screens. A laptop with Windows display scaling at 150% leaves only about 600px of height.

- The app fills exactly one viewport (`100dvh`). The page itself never scrolls on desktop or tablet. If something has to scroll, it's a panel (the inspector, a list), not the page.
- Type and spacing use the fluid tokens in `src/index.css` (`text-hero`, `text-lede`, `text-ui`, `gutter`, `page`, `stack`, `inset`, `row`). Each scales with **both** width and height via `clamp()` + `min(vw, vh)`. Avoid fixed pixel sizes for anything large.
- The canvas image always fits inside the canvas area (contain, never crop), at any window size.
- Breakpoints for the Studio: at 1024px wide and up, canvas + inspector side by side. Below that, the inspector becomes a bottom sheet over the canvas. On phones in portrait, image on top and panel below, with the panel scrolling.
- Before any UI change is called done, check it at: phone (375×812), tablet (768×1024), short laptop (1240×600), standard laptop (1440×900) and large desktop (1920×1080 or bigger).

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
- Bouncy animations (visible overshoot or wobble). Springs are fine when they settle without a bounce; see Shape and motion.
- **Project-specific:** colored UI accents (see the one rule above), rounded swatches, drop shadows on swatches, confetti or celebration effects on export
