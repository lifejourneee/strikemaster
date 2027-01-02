# StrikeMaster

StrikeMaster is a carrom shot finder. Upload or capture a photo of a real board, confirm the detected board area and coins, pick a coin, and see the possible shots with trajectories, angles and a strike animation.

Everything runs in the browser. There is no backend, database or account, and photos never leave your device.

The repository holds two versions of the app:

| Version | Location | Stack |
| --- | --- | --- |
| React app (current, migration in progress) | `src/` | React, TypeScript, Vite, Tailwind, Konva, Zustand |
| Original app (kept until the migration passes regression testing) | `dist/` | Vanilla JavaScript, no build step |

See [docs/MIGRATION.md](docs/MIGRATION.md) for the feature inventory and migration status.

## Run the React app

### Requirements

- Node.js 20.19 or newer (developed on Node 26) and npm
- A modern browser (Chrome, Edge, Safari or Firefox)

### Steps

1. Open a terminal in the project folder.
2. Install dependencies (first time only, and after `package.json` changes):

       npm install

3. Start the development server:

       npm run dev

4. Open the URL it prints, normally http://localhost:5173.
5. Choose **Try the sample board** to see it working at once, or **Upload photo** / **Take photo**. You can also drop an image anywhere on the page.

The dev server listens on `0.0.0.0`, so a phone on the same Wi-Fi can open it. Use the **Network** address Vite prints (for example `http://192.168.1.20:5173`). If the page does not load, allow Node.js through your computer's firewall. The photo upload, crop, board and animation all work over plain HTTP, but the **Take photo** camera button needs HTTPS on most phones, so use **Upload photo** (which can still open the camera app) or the production build on an HTTPS host.

### Other commands

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks and writes the static site to `build/` |
| `npm run preview` | Serves the `build/` output locally (run `npm run build` first) |
| `npm test` | Runs the test suite, including regression tests against the original `dist/*.js` engines |
| `npm run test:watch` | Runs the tests in watch mode |
| `npm run lint` | Lints `src` and `tests` |

### Deploy

`npm run build` produces a fully static site in `build/`. Publish that folder on any static host (HTTPS is needed for camera capture on phones). Advertising is not wired up yet: the ad placeholder components only reserve space when `VITE_ADSENSE_CLIENT` is set in a `.env` file at build time, and render nothing otherwise. The AdSense script itself still has to be added.

## Using the app

1. **Upload Board.** Add a photo showing the whole board from your side with all eight red base circles visible. In *Align & Snip* rotate or straighten the photo and drag the orange corners around the board, or use **Auto snip**. Then drag the four corners onto the playing area and choose **Use board** (the sample board is calibrated automatically).
2. **Choose Coin.** Set which colour you play and which baseline you sit on. Tap one of your coins to target it. Drag the yellow striker along any baseline to change its position. Use **Correct detection** (pencil icon) to add, recolour, remove or drag coins, then **Find shots**.
3. **View Solutions.** Pick a solution card to see its trajectory, cut and rebound angles, and press **Watch Strike** to animate it. **Aim manually** gives a live aim with an angle slider, 0.1° steps and a *Nearest shot* button.

Tips:

- Zoom with the zoom buttons, pinch, or Ctrl/⌘ + mouse wheel. Drag to pan when zoomed in.
- In the settings panel under the board you can toggle the white dashed alignment guides, angle labels and *Show all solutions*, and set the board size if it is not 74 × 74 cm.
- Press Esc or tap elsewhere to stop the strike animation.

Predictions are estimates and can vary with speed, spin and cushion response. They consider direct shots and up to three ideal cushion rebounds, and do not model combinations, coin banks or spin.

## Project layout

```
src/
  app/            App shell
  components/     layout, board (Konva), uploader, correction, solutions, ui (shadcn)
  engines/        React-free logic: geometry, perspective, image-detection,
                  coin-detection, shot-solver, rendering, animation
  workers/        detection.worker.ts (board and coin detection off the main thread)
  store/          Zustand stores and the actions that coordinate them
  hooks/ lib/ types/ utils/
tests/            engine regression tests (run the original dist/*.js in a vm and compare)
docs/MIGRATION.md audit, feature inventory and stage status
dist/             original vanilla app
```

## Run the original app

No install or build step is needed. From the project folder run

    python3 -m http.server 8000 --directory dist

(on Windows use `py` instead of `python3`) and visit http://localhost:8000. For mobile access, publish the contents of `dist` on an HTTPS static host.

The original files are `index.html` and `gallery.css` (interface), `app.js` (photos, controls, drawing, export), `engine.js`, `solve.js` and `aim.js` (geometry, shot calculation, manual aim) and `example.webp` (sample board).

Original source revision 6eafd15f1851afeafb1d41b979a16ef7328afc1b
