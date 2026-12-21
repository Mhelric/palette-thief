# Palette Thief: master plan

> Status: **proposal, nothing built yet.** Everything below is open for your sign-off. Open questions are collected at the end.

## 1. One-line pitch
Drop in a painting, illustration or film still. Palette Thief pulls out its color story (palette, values, warm/cool balance and harmony), tells you what's working, and exports the palette straight into Procreate, Photoshop or Krita.

**Who it's for:** digital artists and illustrators (you first), plus designers and film or anime fans who study color.
**What it proves in your portfolio:** real image processing (clustering in a perceptual color space), performance work (Web Workers, then WebAssembly with benchmarks), file-format engineering (binary and zip exports), offline-first architecture and tool-grade UI.

---

## 2. What kind of software is it?

| Question | Decision | Why |
|---|---|---|
| App or website? | **A web app that installs like an app** (a Progressive Web App, or PWA) | Reviewers click one link and it works, with no download. Artists can still "Install" it to their dock, home screen or iPad, and it opens in its own window. |
| Native desktop app? | **No, not in v1.** Maybe later with Tauri if there's demand. | It would double the build and testing work for no portfolio gain. The PWA already covers install and offline. |
| Online or offline? | **Offline-first.** After the first visit, everything works with no internet. | All processing happens on the user's device, so there's nothing to call a server for. |
| Is there a backend or server? | **None in v1.** Static files on Vercel. | No server means no hosting cost, nothing to hack and nothing to maintain, and the privacy promise is real. |
| Accounts or login? | **None.** | There's nothing to sync in v1. A login wall would only add friction. |
| Where are images stored? | **Nowhere off the device.** Images are processed in memory. Saved palettes (not images) go to the browser's local storage (IndexedDB). | Users can safely analyze client work, unreleased art or copyrighted stills. This is also the main selling point. |
| Cost to run | **$0** (Vercel free tier) | |

**Supported devices**
- **Desktop browsers** (Chrome, Edge, Firefox, Safari): full experience. This is the main target.
- **iPad in landscape:** full experience. Procreate users live here, so the Procreate export has to work from Safari on iPad.
- **Phones:** supported with a simplified stacked layout (image on top, palette below). Good for "I saw a frame, what are its colors?"; not meant for deep study.

---

## 3. Scope

### v1: Basic first version (the portfolio launch)
1. **Load an image** by dropping it anywhere, choosing a file, pasting from the clipboard (Ctrl/Cmd+V) or loading one of the built-in sample images.
2. **Palette extraction:** k-means clustering in the OKLab color space (it matches how people perceive color, unlike RGB). Choose 3–12 colors. Results are repeatable: the same image always gives the same palette.
   - Each swatch shows its HEX code, its share of the image (%) and its lightness/chroma/hue (OKLCH).
   - **Pins on the image** show where each color comes from. Hovering a swatch highlights the region it covers.
   - An **"Ignore background"** toggle drops flat white or black backdrops (very common in character art) so they don't swallow the palette.
3. **Value check:**
   - A grayscale view of the image.
   - **Notan bands:** a slider that cuts the image into 2–5 value bands.
   - A split slider to compare the original against the value view.
   - A value histogram, so you can see whether the piece leans dark (low-key) or light (high-key).
4. **Temperature map:** an overlay that marks each area warm, cool or neutral, with a warm/cool/neutral ratio bar.
5. **Harmony read:** the palette plotted on a color wheel, with the scheme named (complementary, analogous, triadic, split-complementary, monochrome or "no clear scheme"). Each verdict comes with a plain-language reason.
6. **Copy and export:**
   - Copy a single HEX code, or the whole palette as HEX, CSS variables or Tailwind config.
   - **Procreate `.swatches`**, **Adobe `.ase`** (Photoshop, Illustrator, Clip Studio can import it), **GIMP/Krita `.gpl`**, and a palette PNG.
7. **Share card:** a 1080×1350 PNG (Instagram portrait size) with the image, palette and key stats, ready to post.
8. **Works offline and can be installed** (PWA).

### v1.1: Right after launch *(shipped December 2026)*
- **Library:** recent palettes saved on the device, with rename, delete and re-export. Palettes only; images are not stored. *(Shipped with localStorage instead of IndexedDB, as a list rather than a grid.)*
- **Harmony suggestions:** concrete nudges such as "push this accent 15° warmer to complete the complementary pair", with a live preview swatch. *(Shipped as colors that complete each scheme around the lead hue, previewed on the wheel.)*
- **Color-blind check:** simulate how the palette reads with protanopia, deuteranopia or tritanopia. *(Shipped as the Vision view, for the image too.)*
- **Light theme.**

### v2: Stretch goals (each one becomes its own case-study section)
- **WebAssembly engine:** port k-means to Rust compiled to WASM. Benchmark it against the JavaScript version and publish the numbers.
- **Compare mode:** two images side by side, for example your painting next to the film still you used as reference. The palettes are matched color for color, with the differences explained.
- **Frame from a video:** load a short clip, scrub to a frame and analyze it.
- **Meru Art Studio link:** a client can attach a palette to their commission brief.

### Out of scope (deliberate limits)
- **No image editing.** No recoloring, filters or painting. It's an analysis tool, not Photoshop.
- **No AI image generation** and no "AI palette generator." The analysis is plain math, which is a selling point.
- **No accounts, cloud sync, social feed or comments.**
- **No print-accurate CMYK or Pantone matching.** Those need color profiles and licensed data. The app will say so clearly instead of pretending.
- **No Clip Studio native palette export in v1.** Its format isn't publicly documented. `.ase` covers it for now.

---

## 4. Known limitations (stated honestly in the app and the case study)

| Limitation | Effect | How we handle it |
|---|---|---|
| Analysis runs on a downscaled copy (~512px on the long side) | Tiny details under ~0.5% of the image can get merged into neighboring colors | That's the right speed/accuracy trade. *(v1 ships without the planned 1024px "Detail" setting.)* |
| Browsers clamp images to the sRGB color space | Wide-gamut (Display P3) images lose some saturation | *(Not built in v1: no P3 note yet.)* |
| HEIC/HEIF photos (iPhone) | Only browsers that can decode them (Safari) can open them | A clear error elsewhere, with a "convert to JPG" tip. |
| Very large images (over ~40 MP) | Can run out of memory on phones and tablets | Downscaled on load. A 64 MP JPEG opened fine on a laptop (about 3 s). *(No size limit or phone-specific message yet.)* |
| "Warm/cool" and harmony names are rules of thumb | Artists may disagree at the edges, for example yellow-green | The rules are documented and the verdicts are phrased as observations, not grades. |
| Procreate `.swatches` holds at most 30 colors | Not a real problem, since the palette tops out at 12 | |
| Copyright | Users will analyze other people's art and film stills | Everything stays local and nothing is uploaded. The share card credits "Image: [user-entered credit]". |
| Name | "Palette Thief" is close to **Color Thief**, an existing JavaScript color library | Fine for a portfolio piece. Check the name before any public launch, or keep it as a working title. |

---

## 5. Tech stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | React 19 + TypeScript + Vite | Same as your other projects, so effort goes into the color work |
| Styling | Tailwind CSS with design tokens from `design.md` | Consistent with your stack; the tokens keep the neutral-gray rule enforced |
| State | Zustand | Small and simple; fits a single-workspace app |
| Image pipeline | `createImageBitmap` + `OffscreenCanvas` in a **Web Worker** | Analysis never freezes the UI |
| Color math | `culori` (OKLab/OKLCH conversions) + our own k-means++ | The clustering is the code you want to show, so we write it ourselves |
| Exports | JSZip (Procreate), a hand-written binary writer (`.ase`), plain text (`.gpl`, CSS) | |
| Offline/install | `vite-plugin-pwa` (Workbox) | |
| Local storage | localStorage (palettes are tiny) | Saved palettes (v1.1) |
| Testing | Vitest for the color math and file formats; Playwright for drop → analyze → export | The export files will be checked against real Procreate/Photoshop imports |
| Hosting | Vercel (static) | |

**Performance budget**
- Palette ready in **under 300 ms** for 8 colors on a mid-range laptop. This number goes in the case study.
- First load **under 150 KB** of gzipped JavaScript; Lighthouse 95+ in every category.
- Interactions (sliders, tabs) stay at 60 fps, because heavy work is cached per image.

**Accessibility (ironic to get wrong in a color tool)**
- Never color-only: every swatch has a visible HEX code and every chart has text values.
- Full keyboard control: arrow keys move between swatches, C copies.
- WCAG AA contrast for all UI text. Honors the reduced-motion setting.

---

## 6. Screens

1. **Start (empty state):** "Drop an image anywhere", three sample images, and a one-line privacy promise.
2. **Studio, Palette tab:** the image with color pins in the middle; on the right, the swatch strip, the color-count slider, the ignore-background toggle and the harmony summary.
3. **Studio, Values tab:** the original/value split slider, notan band control and histogram.
4. **Studio, Temperature tab:** the warm/cool overlay and ratio bar.
5. **Export sheet:** format list with a short note on where each format opens.
6. **Share card:** preview and download.
7. *(v1.1)* **Library:** saved palettes in a grid.

The Figma mockup covers screens 1, 2, 3, 5 and 6: [Palette Thief — UI mockup v0.1](https://www.figma.com/design/tWBW5LrVRVzSBOMwxf4gyS). All numbers in it are real, computed from the Velimer commission.

---

## 7. UI/UX inspiration (what to borrow from each)

| Reference | What to borrow | What to avoid |
|---|---|---|
| **[Squoosh](https://squoosh.app)** (Google) | The "drop anywhere" empty state, the before/after **split slider** (used for the Values tab) and proof that everything runs on your device | Its playful colored panels |
| **[Coolors](https://coolors.co)** | Tall **paint-chip swatch columns** with the HEX at the bottom; copy/lock actions shown on hover; keyboard-first use | The ad-heavy layout and pushy upgrade prompts |
| **[Adobe Color](https://color.adobe.com/create/image)**, "Extract Theme" | **Pins on the image** showing where each color comes from; the **harmony wheel**; mood presets (Colorful, Bright, Muted, Deep, Dark) | It's tied to an Adobe login; the layout is cramped |
| **[Photopea](https://www.photopea.com)** / Photoshop / Clip Studio | The **editor shell** artists already know: top bar, central canvas, inspector panel on the right; neutral gray chrome so color judgment isn't skewed | Menu overload; ours has about 5 controls |
| **[Lospec Palette List](https://lospec.com/palette-list)** | Clear, plain **export format list** (.gpl, .ase, .pal, PNG); a palette page that works as something to share | The pixel-art-specific features |
| **[Figma](https://www.figma.com)** inspector panel | Dense, calm right panel: sections with hairline dividers, values in tidy rows | |
| **Procreate's palette panel** (on iPad) | Swatch size and touch targets; what an iPad artist expects a palette to feel like | |
| **Lightroom's histogram** | The value histogram style: thin, quiet, sitting in the panel | |

Familiar patterns, used on purpose:
- An editor shell instead of a landing page; the tool *is* the homepage.
- Tabs for the analysis views (Palette / Values / Temperature), like the view modes in any editor.
- A bottom-sheet export dialog in the style of the macOS/iPad share sheet.

---

## 8. Milestones (part-time, evenings and weekends)

| # | Milestone | Done when | Estimate |
|---|---|---|---|
| 0 | Setup | Vite + TS + Tailwind tokens, worker plumbing, CI, Vercel preview | 2 evenings |
| 1 | Engine | Image decode → downscale → k-means++ in OKLab inside a worker; unit tests; sample images | 1 weekend |
| 2 | Studio: Palette | Image with pins, swatch strip, count slider, ignore-background, copy | 1 weekend |
| 3 | Values + Temperature | Notan bands, split slider, histogram, warm/cool overlay | 1 weekend |
| 4 | Harmony | Wheel plot and scheme naming, with tests on known palettes | 3 evenings |
| 5 | Exports + share card | `.swatches`, `.ase`, `.gpl`, CSS/Tailwind, PNG card; checked by importing into real apps | 1 weekend |
| 6 | PWA + polish | Offline, install, keyboard shortcuts, accessibility pass, Lighthouse 95+ | 3 evenings |
| 7 | Ship | Case study write-up, portfolio entry, demo video | 2 evenings |

**v1 total: about 5–6 weekends.** v1.1 is about 2 more; v2 items are about 1 weekend each.

---

## 9. Portfolio angle (what the case study will claim)
- "Built a perceptual color-analysis engine (k-means++ in OKLab) that runs fully on the user's device, in under X ms, in a Web Worker."
- "Wrote binary and zip exporters for Procreate, Adobe and GIMP/Krita palettes, checked by importing them into the real apps."
- "Offline-first PWA, $0 hosting, no data leaves the device."
- v2: "Ported the engine to Rust/WASM: X× faster, with published benchmarks."

---

## 10. Open questions for you
1. **Name:** keep "Palette Thief" (see the Color Thief note), or pick another?
2. **Analytics:** none at all, or cookieless Vercel Analytics so you have usage numbers for the case study? *(Decided: Vercel Web Analytics, page views only.)*
3. **Sample images:** use your own artwork (it doubles as promotion for Meru) or public-domain paintings? *(Decided: Meru's own drawings.)*
4. **Theme:** dark only for v1, or dark + light from the start? *(Light theme added in v1.1.)*
5. **iPad:** is Procreate export a must-have for v1 (as planned), or can it move to v1.1?
