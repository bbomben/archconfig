# Shed 01 Configurator

**Live page:** https://bbomben.github.io/archconfig/

Interactive 3D configurator for a small modern shed. Customers orbit the model, pick a starting look, then change size, roof, cladding, colours, door, windows, use and extras. The model updates live. Explode mode pulls the building apart, and each assembly (roof, walls, floor, foundation) can be isolated and split into its real construction layers.

All geometry is placeholder, generated in code to real dimensions. It is built to be swapped for your own designed components later.

Version 0.5 — matches the Design canvas version as of 12 Nov 2026.

## Run it

Needs [Node.js](https://nodejs.org) 18 or newer.

Open a terminal in this folder (in File Explorer, click the address bar, type `cmd`, press Enter), then:

```
npm install
npm run dev
```

`npm install` is only needed the first time. `npm run dev` starts a local server at http://localhost:5173 and opens it in your browser. Edits to any file in `src/` show up immediately.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the finished site into `dist/`, ready to upload to any static host (Netlify, Vercel, Cloudflare Pages, your own server). |
| `npm run preview` | Serves the built `dist/` folder locally to check it before uploading. |
| `npm run build:canvas` | Rebuilds `design-canvas/shed-viewer.bundle.js` from `src/viewer/shed-viewer.js`, for updating the Claude Design canvas version. |

URL options: `?look=nordic` (or `monolith`, `workshop`, `pavilion`) sets the starting look, and `?units=metric` starts in metres.

## Folder map

```
index.html                 Page shell: fonts and the root element
src/
  main.js                  Starts the app, reads the URL options
  configurator.js          State, option logic, phone scroll behaviour, viewer sync
  catalog.js               Every option the customer can pick (edit this to add or rename options)
  template.js              Page markup (lit-html)
  styles.css               All styling; desktop first, phone layout in the @media blocks
  viewer/
    shed-viewer.js         three.js scene: geometry, materials, lighting, camera, explode, plan view
public/
  models/                  Put your own 3D files here (see the README inside)
design-canvas/             The Claude Design canvas version, kept for reference
  Main.dc.html             Canvas component (same page, canvas format)
  canvas.json              Canvas index
  shed-viewer.bundle.js    Prebuilt viewer script the canvas loads
tools/
  estimate/est.py          Materials cost estimate (Canadian 2026 supply prices)
```

## How it fits together

1. `catalog.js` lists the options. Option ids (like `vboard`, `gable`, `french`) are shared with the viewer.
2. `configurator.js` keeps the current choices in `state`. `renderVals()` turns state into the labels, pressed states and click handlers the page needs, and `template.js` draws them. Any `setState()` redraws the page and calls `viewer.set(...)` with the new configuration.
3. In `shed-viewer.js`, colour, cladding and trim changes only swap materials, while size, roof, door, window and extras rebuild the model. It draws a new frame only when something moves or changes, which keeps it light on phones.

To add a new option, for example a seventh colour: add it to `colours` in `catalog.js`, then add the same id with its hex colour to `FINISH` near the top of `shed-viewer.js`.

## Swapping in your own components

Each part of the building comes from a builder method in `src/viewer/shed-viewer.js`:

| Part | Where |
| --- | --- |
| Overall building, walls, roof, floor, piles | `build()` |
| Doors and windows | `buildOpening(o)` |
| Heat pump and hydro meter | `buildServices(defs)` |
| Wall light | `buildSconce(s)` |
| Pot lights | `buildPot(x, y, z)` |
| Solar array | `buildSolar(size)` |
| Exploded layer views | `detailWall`, `detailRoof`, `detailFloor`, `detailFoundation` |
| Sizes and layer thicknesses | `SIZES`, `WL` (wall), `RF` (roof), `FL` (floor) constants at the top |
| Colours and cladding looks | `FINISH`, `TRIM`, `CLAD` constants |
| Lighting moods | `MODES`; camera views are in `VIEWS` |

To use a modelled part, export it as `.glb` (Rhino and Blender export it directly), put it in `public/models/`, load it with three.js `GLTFLoader`, and add it in place of the placeholder mesh at the same position. Keep the model in metres with Y up.

## Notes

- Lighting uses four HDRI environment maps from Poly Haven (CC0) through `@pmndrs/assets`. They are bundled into the script, which is why the build is about 1.4 MB (750 KB gzipped).
- `[BRAND]` in the header and `[PRICE]` in the footer are placeholders in `src/template.js`.
- "Request a quote" has no action yet. Hook it up in `src/template.js` (the `cta` button).
- Phone layout: below 960 px wide the viewer sits on top and shrinks as you scroll to the options. That logic is `bindScroll()` in `configurator.js` and the `@media` blocks in `styles.css`. Desktop is unaffected by it.
- Cost estimate: run `python tools/estimate/est.py` for the line items behind the 8 × 10, 10 × 10 and 10 × 12 materials estimates. Prices are pre tax CAD and should be rechecked with suppliers before quoting.
