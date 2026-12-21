# Palette Thief: case study

**A color-story analyzer for artists.** Drop in an illustration, painting or film still and see its palette, its values, its warm/cool balance and the color scheme it follows. Then take the palette into Procreate, Adobe apps, GIMP/Krita or code.

- Live: [palette-thief-tau.vercel.app](https://palette-thief-tau.vercel.app)
- Code: [github.com/Mhelric/palette-thief](https://github.com/Mhelric/palette-thief)
- Demo video (68 s): [demo.mp4](demo.mp4)

![The Studio: the image with color pins on the left, the palette, its shares and the harmony read on the right](studio.webp)

---

## The problem

I draw, and when a piece's colors work I want to know *why*. Which colors are there, and how much of each? Is the picture mostly dark or mostly light? Is it warm with cool accents? Does it follow a scheme?

Most palette pickers stop at "here are five swatches." They also tend to:

- choose colors in RGB, so the swatches don't match what the eye sees;
- count the flat white backdrop behind character art as the "main color";
- hand back HEX codes, when painting apps want `.swatches`, `.ase` or `.gpl` files;
- upload the image to a server, which isn't fine for client work under NDA.

## What I built

A single-page studio with four views of the same image:

| View | What it shows |
|---|---|
| **Palette** | 3 to 12 colors with their share of the image. Pins show where each color lives. A harmony read places the palette on the painter's color wheel, names the scheme it follows, and suggests colors that would complete each classic scheme. |
| **Values** | The image cut into 2 to 5 lightness bands (a notan study), with a histogram and a split slider to compare against the original. |
| **Temperature** | A warm/cool/neutral map of the image and the balance between them. |
| **Vision** | The image and palette as seen with red-, green- or blue-blindness, and which palette colors blur together. |

Exports: Procreate `.swatches`, Adobe Swatch Exchange `.ase`, GIMP/Krita `.gpl`, CSS variables, a Tailwind v4 theme, a palette PNG, and a 1080×1350 share card with the artist's credit.

Palettes can be saved to a library in the browser and downloaded again later in any format. There is a light and a dark theme.

It is a PWA. It installs, works offline after one visit, and nothing is ever uploaded.

## My role

I worked on it alone, from first plan to launch: scope and milestones, the design (a Figma mockup first, then a written design system with a "Stop using" list), the color engine, the UI, the file writers, testing and deployment.

## How it works

### The engine runs off the main thread

Images are decoded with `createImageBitmap` and downscaled to a 512 px copy on an `OffscreenCanvas` inside a Web Worker. The UI talks to the worker through Comlink, so sliders keep working while a palette is computed. The engine itself is pure TypeScript with no DOM. The same code runs in the worker and in the unit tests.

### Clustering in a perceptual color space

1. **Drop the backdrop.** If a flat color touches the image edges and covers enough of them, those pixels are skipped. That is the white behind character art or the paper around a scan. The UI says what was skipped and how much, and a switch turns it off.
2. **Bin before clustering.** The remaining pixels go into bins of 32 levels per channel. Each bin keeps its *exact* mean color in OKLab and how many pixels it stands for. Clustering a few thousand weighted bins instead of up to ~260,000 pixels is where the speed comes from. Since each bin is a true mean, shares and colors lose no precision.
3. **Weighted k-means++ in OKLab.** OKLab is built so that equal distances look like equal differences, so clusters group colors the way an eye does. Seeding is k-means++ with a fixed seed, so the same image always gives the same palette.
4. **Describe each color.** Every swatch gets its share of the image, its OKLCH lightness, chroma and hue, and a pixel where it sits, for the pins.

### Harmony on the wheel painters use

Perceptual color wheels put cyan opposite red. Painters learn on the red-yellow-blue wheel, where green is opposite red. A palette that any painter would call complementary would read as "no scheme" on a perceptual wheel. So hues are mapped from OKLCH onto the artist's wheel, piecewise-linearly between landmarks measured from pure sRGB colors. Each scheme (analogous, complementary, split-complementary, triadic, monochromatic) is a template of hue sectors. Every rotation of every template is tried, and the simplest scheme that holds most of the colored area wins. Neutrals sit in the middle and don't vote.

The verdicts are written as observations ("neighboring hues, centered on red-oranges"), not grades. Harmony and warm/cool are rules of thumb, and the app says so.

Suggestions work the other way round. They take the lead hue (the biggest colored area), place each scheme's other hues on the same wheel, and map them back to OKLCH at the lead color's lightness and chroma. A suggestion outside sRGB loses chroma until it fits, so it keeps its hue instead of shifting the way a per-channel clamp would. Hovering a suggestion shows it on the wheel.

### Color-blind check

The Vision view applies the Machado, Oliveira and Fernandes (2009) matrices to linear-light RGB, for the image (with a split slider against the original) and for the palette. Pairs of palette colors that look clearly different normally (OKLab distance 0.08 or more) but nearly the same once simulated (under 0.05) are listed, with the advice that value differences survive every kind of color blindness.

![The Vision view: the image split between normal and red-blind vision, with the palette pairs that blur together](vision.webp)

### File formats

- **Procreate `.swatches`:** a ZIP holding `Swatches.json` with colors in HSB, capped at Procreate's 30 colors.
- **Adobe `.ase`:** a hand-written big-endian binary writer with a named group of RGB colors and UTF-16 names.
- **GIMP/Krita `.gpl`,** CSS custom properties, and a Tailwind v4 `@theme` block.

All are byte-for-byte repeatable and covered by unit tests against each format's structure.

## Results (measured December 2026)

| | |
|---|---|
| Palette time | **28–33 ms** median for 8 colors from the 512 px copy, across the five sample images, on an AMD Ryzen 5 7520U laptop. The goal was under 300 ms. The app shows the time for every image. |
| First load | **99 KB** of gzipped JavaScript (budget 150 KB) |
| Lighthouse | Mobile: 95–96 Performance, 100 Accessibility, 100 Best Practices, 100 SEO. Desktop: 100 in all four. |
| Tests | **100** unit tests across the color math, clustering, harmony and suggestions, color-blind simulation, value/temperature studies, the palette library and file writers. CI runs typecheck, lint and tests on every push. A headless-Chrome end-to-end script covers opening, copying, every view, every export and the edge-case files. |
| Cost | $0. Static hosting on Vercel, no backend, no uploads. Page views are counted with cookieless Vercel Web Analytics. |

## Decisions and trade-offs

- **Analyze a 512 px copy, not the full image.** It is about 16× less work than a 2048 px image. Details under ~0.5% of the picture can merge into a neighbor, which is fine for a palette.
- **Neutral-gray chrome.** The only saturated color on screen comes from the user's image, so the UI never fights the art it is analyzing. Contrast tokens were tuned until every text color passes WCAG AA on every surface.
- **Never color-only.** Every swatch shows its HEX and its share, and every chart has text values. A color tool that colorblind users can't read would be an odd thing to ship.
- **A library without a backend.** Saved palettes go in localStorage, not IndexedDB: a palette is a few hundred bytes, and a synchronous read keeps the code small. The list is capped at 200, an identical palette is updated instead of saved twice, and deletes can be undone.
- **Two themes, one rule.** The light theme keeps the neutral-only rule with its own contrast-checked grays. Marks drawn on the artwork (pins, the compare handle) stay white in both themes. The theme is set by a tiny inline script before first paint, so a light-theme visit never flashes dark.
- **Updates wait for a click.** The service worker never reloads the page by itself, since that would throw away the image being studied. It is also set up on the first tap or key press, not during load, so its ~850 KB offline download never competes with the first paint on a slow phone.
- **Springs, not bounces.** Motion uses two damped springs, sampled into CSS `linear()` easings, that overshoot by less than 3%. Things settle instead of bouncing. All of it turns off with the system's reduced-motion setting.

## What I'd do next

- Confirm each export by importing it into Procreate, Photoshop and Krita by hand. Today the files are checked by unit tests, not by the real apps.
- Port the clustering to Rust/WebAssembly and publish before/after benchmarks.
- Picking a frame from a short video clip, and a compare mode for two images side by side.
