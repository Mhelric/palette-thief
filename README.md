# Palette Thief

Drop in an illustration, painting or film still and get its color story: palette, values, warm/cool balance and harmony. Export the palette to Procreate, Adobe, GIMP/Krita, CSS or Tailwind, or as a share card.

Everything runs on your device in a Web Worker. Nothing is uploaded.

> **Status:** v1 shipped. Palette (with a harmony read on the painter's color wheel), Values and Temperature views, palette export and a share card. Installs as an app, works offline, has keyboard shortcuts (press `?`). Read the [case study](docs/case-study.md) or watch the [63-second demo](docs/demo.mp4). See [PLAN.md](PLAN.md) for scope and milestones and [design.md](design.md) for the design rules.
> Live: [palette-thief-tau.vercel.app](https://palette-thief-tau.vercel.app) · UI mockup: [Figma](https://www.figma.com/design/tWBW5LrVRVzSBOMwxf4gyS)

![Palette Thief's Studio: the image with color pins, the palette with shares, and the harmony read](docs/studio.webp)

## Stack

React 19 · TypeScript · Vite · Tailwind CSS 4 · Comlink (Web Worker RPC) · Vitest · oxlint

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run check` | Typecheck, lint and test (what CI runs) |
| `npm run test` | Run unit tests once |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the production build locally |

## Layout

```
src/
  engine/              Color analysis, runs in a Web Worker
    color.ts           sRGB <-> OKLab/OKLCH conversions
    kmeans.ts          Seeded, weighted k-means++
    palette.ts         Backdrop detection + palette extraction (pure)
    study.ts           Value histogram and warm/cool/neutral split (pure)
    harmony.ts         Color scheme read on the red-yellow-blue wheel (pure)
    decode.ts          Decode and downscale with createImageBitmap + OffscreenCanvas
    api.ts             What the worker exposes
    analyzer.worker.ts Worker entry
    client.ts          Main-thread handle to the worker
  export/              Palette files and images
    formats.ts         Procreate .swatches, Adobe .ase, GIMP .gpl, CSS, Tailwind (pure, tested by parsing the output)
    zip.ts             Minimal stored-ZIP writer with CRC-32
    draw.ts            Palette strip PNG and share card on canvas
  app/                 State hooks: useStudio, useStudy, useImageInput (drop/paste), useCopy, useShortcuts, useIndicator
  components/          StartScreen, Studio, Canvas, SplitOverlay, Palette/Values/Temperature panels, ExportDialog
  lib/                 Helpers: formatting, clipboard, study rendering, plain-language verdicts, keyboard shortcuts
  samples.ts           Built-in sample images (public/samples), illustrations and fan art by other artists
  App.tsx              Switches between Start and Studio
  index.css            Design tokens (neutral-only, see design.md)
```

## How the palette is found

1. The image is decoded and downscaled to 512px on the long side, in the worker.
2. A flat backdrop is detected: the dominant border color, flood-filled in from the edges. Only areas connected to the edges are dropped, so a white shirt on a white page stays in the palette.
3. Pixels are binned (32 levels per channel) and each bin keeps its exact mean color in OKLab.
4. Weighted k-means++ (seeded, so results repeat) clusters the bins into the requested number of colors.
5. Each color gets its share of the image and a position where it typically appears.

## Offline and install

A service worker (vite-plugin-pwa, Workbox) precaches the app, the analysis worker, the samples and the Latin font files, so after one visit everything works with no connection. It is set up on the first tap or key press (or after 15 seconds), so its download never slows the first paint. Updates wait for a click ("A new version is ready. Reload"), because a silent reload would lose the image being studied. Installed in Chrome or Edge on desktop, it registers as a handler for PNG, JPEG, WebP and AVIF, so images can be opened with Palette Thief from the file manager.

## Design rule

The interface is pure neutral gray so it never skews how you see color. The only saturated color on screen comes from your image. Tailwind's default palette is switched off in `src/index.css` to enforce this.
