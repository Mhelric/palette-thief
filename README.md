# Palette Thief

Drop in an illustration, painting or film still and get its color story: palette, values, warm/cool balance and harmony. Export the palette to Procreate, Adobe, GIMP/Krita or CSS.

Everything runs on your device in a Web Worker. Nothing is uploaded.

> **Status:** Milestone 0 (foundation). See [PLAN.md](PLAN.md) for scope and milestones and [design.md](design.md) for the design rules.
> Live: [palette-thief-tau.vercel.app](https://palette-thief-tau.vercel.app) · UI mockup: [Figma](https://www.figma.com/design/tWBW5LrVRVzSBOMwxf4gyS)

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
    api.ts             Engine functions (pure, unit-tested)
    analyzer.worker.ts Exposes the api inside the worker
    client.ts          Main-thread handle to the worker
  App.tsx              App shell
  index.css            Design tokens (neutral-only, see design.md)
```

## Design rule

The interface is pure neutral gray so it never skews how you see color. The only saturated color on screen comes from your image. Tailwind's default palette is switched off in `src/index.css` to enforce this.
