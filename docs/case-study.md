# Palette Thief: case study

**A color-story analyzer for artists.** Drop in an illustration, painting or film still and see its palette, its values, its warm/cool balance and the color scheme it follows. Then take the palette into Procreate, Adobe apps, GIMP/Krita or code.

- Live: [palette-thief-tau.vercel.app](https://palette-thief-tau.vercel.app)
- Code: [github.com/Mhelric/palette-thief](https://github.com/Mhelric/palette-thief)
- Demo video (63 s): [demo.mp4](demo.mp4)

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

A single-page studio with three views of the same image:

| View | What it shows |
|---|---|
| **Palette** | 3 to 12 colors with their share of the image. Pins show where each color lives. A harmony read places the palette on the painter's color wheel and names the scheme it follows. |
| **Values** | The image cut into 2 to 5 lightness bands (a notan study), with a histogram and a split slider to compare against the original. |
| **Temperature** | A warm/cool/neutral map of the image and the balance between them. |

Exports: Procreate `.swatches`, Adobe Swatch Exchange `.ase`, GIMP/Krita `.gpl`, CSS variables, a Tailwind v4 theme, a palette PNG, and a 1080×1350 share card with the artist's credit.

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

### File formats

- **Procreate `.swatches`:** a ZIP holding `Swatches.json` with colors in HSB, capped at Procreate's 30 colors.
- **Adobe `.ase`:** a hand-written big-endian binary writer with a named group of RGB colors and UTF-16 names.
- **GIMP/Krita `.gpl`,** CSS custom properties, and a Tailwind v4 `@theme` block.

All are byte-for-byte repeatable and covered by unit tests against each format's structure.

## Results (measured December 2026)

| | |
|---|---|
| Palette time | **21–38 ms** median for 8 colors from the 512 px copy, across the four sample images, on an AMD Ryzen 5 7520U laptop. The goal was under 300 ms. The app shows the time for every image. |
| First load | **92 KB** of gzipped JavaScript (budget 150 KB) |
| Lighthouse | Mobile: 95–96 Performance, 100 Accessibility, 100 Best Practices, 100 SEO. Desktop: 100 in all four. |
| Tests | **85** unit tests across the color math, clustering, harmony, value/temperature studies and file writers. CI runs typecheck, lint and tests on every push. |
| Cost | $0. Static hosting on Vercel, no backend, no uploads. |

## Decisions and trade-offs

- **Analyze a 512 px copy, not the full image.** It is about 16× less work than a 2048 px image. Details under ~0.5% of the picture can merge into a neighbor, which is fine for a palette.
- **Neutral-gray chrome.** The only saturated color on screen comes from the user's image, so the UI never fights the art it is analyzing. Contrast tokens were tuned until every text color passes WCAG AA on every surface.
- **Never color-only.** Every swatch shows its HEX and its share, and every chart has text values. A color tool that colorblind users can't read would be an odd thing to ship.
- **Updates wait for a click.** The service worker never reloads the page by itself, since that would throw away the image being studied. It is also set up on the first tap or key press, not during load, so its ~850 KB offline download never competes with the first paint on a slow phone.
- **Springs, not bounces.** Motion uses two damped springs, sampled into CSS `linear()` easings, that overshoot by less than 3%. Things settle instead of bouncing. All of it turns off with the system's reduced-motion setting.

## What I'd do next

- Confirm each export by importing it into Procreate, Photoshop and Krita by hand. Today the files are checked by unit tests, not by the real apps.
- Port the clustering to Rust/WebAssembly and publish before/after benchmarks.
- Saved palettes (IndexedDB), and picking a frame from a short video clip.
