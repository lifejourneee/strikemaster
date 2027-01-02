# StrikeMaster – React migration audit and plan

The legacy app in [`dist/`](../dist) (vanilla JS, no build step, served statically) is the source of truth.
It stays untouched until the React build passes regression testing. The React app lives in `src/` and builds to `build/`.

## 1. Legacy structure

| File | Lines | Role |
| --- | --- | --- |
| `dist/engine.js` | 134 | Board model (mm), homography (`map4`), red base-circle locator (`locate`), coin detector (`detect`), pale-field fallback (`fieldOutline`), wooden-frame finder (`outerBoard`) |
| `dist/solve.js` | 51 | `solve`: direct, cut and up-to-3-cushion rebound shot search |
| `dist/aim.js` | 48 | `traceAim`, `firstEvent`: forward trace of a manually aimed striker |
| `dist/app.js` | 1629 | All UI, canvas drawing, gestures, crop dialog, playback, gallery, export |
| `dist/index.html`, `gallery.css` | – | Markup and styling (Bootstrap 6 alpha via CDN, inline CSS) |

Findings that shape the migration:

- **No OpenCV and no server.** All detection is plain JS over `ImageData`. OpenCV.js is therefore *not* needed to preserve behaviour; it is only worth adding if a replacement algorithm beats the existing one on real photos.
- **Global mutable state.** `engine.js` keeps `bw, bh, stripe, pockets, walls, baseY…` as script globals that `solve`/`traceAim`/`detect` read implicitly. `app.js` is ~60 interdependent globals (`coins`, `fixed`, `proj`, `editing`, `manual`, `area`…).
- **Fixed physical model** in millimetres (74×74 cm default; coin 31.8 mm, striker 41 mm, pockets at (22,22)…). Photo ↔ board mapping is a 4-point homography `proj`/`back`.
- **Coordinates**: coins are `{p:[x,y] board mm, dark: true|false|null}` (`null` = queen/red, detected but never targeted). Striker position is a 1-D offset `x` along the chosen baseline (`bottom|left|top|right`); `startPoint(x)` converts to board coordinates. Angles are measured from the seated player's right.
- **Animation** is a simplified timed interpolation along the solved path (`shotPath`/`shotFrame`); there is no physics.
- Tech debt: no types, no tests, imperative DOM, duplicated state in DOM and globals, `paint()` is a 150-line function mixing solver output, layout and rendering, UI copy embedded in logic.

## 2. Feature inventory (legacy → React)

Status: **done** = implemented and exercised; **partial** = implemented with noted gaps; **pending** = a later stage.

| # | Legacy feature | React implementation | Status |
| --- | --- | --- | --- |
| 1 | Upload photo (file input, drag & drop anywhere, JPEG/PNG/WebP), sample board | `uploader/UploadPrompt`, `lib/pickers`, `hooks/useFileDrop`, `store/actions#openFile/openSample` | done |
| 2 | Camera capture (`capture=environment`) | `lib/pickers#pickPhoto(true)` | done (needs a device to verify) |
| 3 | Rotate 90° ×2, straighten ±45° in 0.1° steps, re-align later with board carried over | `correction/CropDialog`, `engines/perspective/crop`, `engines/perspective/reframe` | done |
| 4 | Snip with independent draggable quad, edge/interior move, validity rules | `CropDialog`, `engines/geometry/polygon` | done |
| 5 | Auto snip (outer frame detection) | worker `frame` request → `engines/image-detection/outerBoard` | done |
| 6 | Auto-locate board from red base circles; fall back to manual area | worker `locate` → `engines/image-detection/locate`; `actions#adoptPhoto` | done |
| 7 | Manual board area: 4 corners, move, size slider, reset, cancel, apply | `board/AreaEditor`, `correction/AreaBar`, `actions#beginArea…applyArea` | done |
| 8 | Coin detection (black, white, queen), striker excluded at baseline | worker `coins` → `engines/coin-detection/detectCoins`; re-runs on baseline/size change unless coins were edited | done |
| 9 | Manual coin edit: add black/gold, remove (tool or double-tap), recolour, drag with validity checks | `correction/EditBar`, `board/PiecesLayer`, `actions#addCoin…moveCoin` | done |
| 10 | Player colour, 4 baselines, drag striker between stripes with snapping and blocked check | `layout/SettingsPanel`, `board/StrikerHandle`, `engines/geometry/board#nearestStripe` | done. The legacy slider under the board was replaced by dragging the striker |
| 11 | Board size (W×H cm, wooden strip) | `SettingsPanel` → `actions#setBoardSize` | done |
| 12 | Shot solver: direct, cut, 1–3 rebounds, blocked-path rejection, front-edge rule, ranking, target lock | `engines/shot-solver/solve`, `hooks/useShots` | done (main thread; worker in Stage 9) |
| 13 | Manual aim: live trace, angle slider, ±0.1° with hold-repeat, nearest shot, prev/next angle, angle list, status text, drag to steer | `solutions/AimPanel`, `engines/shot-solver/{trace,aim}` | done. The legacy tick-rail canvas was replaced by the angle list and prev/next |
| 14 | Solution browsing | `solutions/SolutionsPanel`, `SolutionCard`, `ShotThumbnail` (SVG), difficulty label | done. The legacy full-screen gallery/carousel is replaced by the scrollable panel with thumbnails |
| 15 | Trajectory drawing: arrows, cut/rebound labels, contact rings, pocket highlight, dashed guides (toggle, persisted) | `board/RouteOverlay`, `engines/rendering/routeView`, `store/preferencesStore` | done; angle-label toggle and show-all-solutions added |
| 16 | Strike animation (striker → coin → pocket sink / foul), stop on Esc / tap elsewhere | `board/PlaybackOverlay`, `engines/animation/shotPath` | done in simplified mode; Play/Pause/Replay/speed/progress and physics are Stage 8 |
| 17 | Save image | `board/BoardToolbar` → `lib/stageRegistry#exportBoardPng` | partial: saves the board view only (no per-solution gallery export) |
| 18 | Zoom/pan, keyboard access, responsive layout | wheel (Ctrl/⌘), pinch, buttons, drag-to-pan when zoomed | partial: in plain view mode touch scrolls the page, so touch coin-drag needs *Correct detection* |
| 19 | Local processing only; localStorage preference | no network calls; `strikemaster.preferences` (legacy guide key still read) | done |

## 3. Reuse vs refactor

- **Reused verbatim as algorithms** (same numerics, typed, state passed explicitly): `map4`, `locate`, `detect`, `fieldOutline`, `outerBoard`, `solve`, `traceAim`/`firstEvent`, `shotPath`/`shotFrame`, crop geometry.
- **Refactored**: module-level globals → immutable `Board` value (`createBoard(w,h,stripe)`) passed to every engine function. No behaviour change.
- **Rewritten (UI only)**: all DOM/canvas code in `app.js`, replaced by React components + Zustand. Drawing will be re-implemented with Konva/SVG using the same coordinates and colours.
- **Left for later, documented, not replaced**: coin detection is threshold-based (ring-contrast at fixed 11/21 mm radii) and sensitive to lighting; the locator needs all eight red base circles. Improvements (OpenCV.js Hough circles / contour board detection) must be validated against the legacy output first and shipped alongside, not instead of, the existing code.

## 4. Architecture

```
src/
  app/            App shell
  components/     layout/, ads/, ui/ (shadcn); board/, uploader/, correction/, solutions/ … per stage
  engines/        React-free, pure TypeScript
    geometry/       vec, board (Board model, baseline maths), polygon
    perspective/    homography (map4), crop (rotation / crop maths)
    image-detection/  locate, outerBoard
    coin-detection/   detectCoins
    shot-solver/      solve, trace
    animation/        shotPath (simplified playback timing)
    physics/          (Stage 8)
  workers/        detection / solver / physics workers (Stage 9)
  store/          Zustand slices (workflow, preferences; photo, board, coins, solutions, animation per stage)
  types/          shared interfaces (Coin, Shot, AimTrace, Side)
tests/            regression suite comparing the TS engines to dist/*.js
```

Engines only depend on `types/` and each other. Large image buffers and per-frame physics state stay out of Zustand.

## 5. Risks

1. **Numerical drift** from porting – mitigated by `tests/regression.test.ts`, which executes the original `dist` scripts in a `vm` context and requires identical output for 48 random solver scenarios (4 baselines × 2 board sizes × 6 seeds), aim traces (4 baselines × 3 striker positions × 50 angles), image detection on `example.webp`, homography, crop validation and playback timing.
2. **Browser vs Node pixels**: the sample test decodes with `sharp`; real-browser canvas resampling differs slightly. Both implementations see identical pixels in the test, so it proves parity, not detection quality.
3. **Touch gesture conflicts** (coin drag vs page scroll vs zoom/pan) – the legacy `dragZones` trick must be reproduced in Konva.
4. **Performance** of `solve` on full baseline sweeps (~20 s for the whole regression suite in legacy speed) – move to a worker in Stage 9.
5. **OpenCV.js size** (~8 MB) – only lazy-loaded if adopted.
6. **Camera capture** requires HTTPS on mobile.

## 6. Stage status

| Stage | State |
| --- | --- |
| 1 Audit | done |
| 2 React foundation | done |
| 3 Business logic migration | done |
| 4 UI migration | done: guided workflow, uploader, crop/align, board-area and coin correction, settings, solutions panel, manual aim |
| 5 Board rendering | done: Konva layers (photo, overlay, playback), projected coins, trajectories and labels, zoom/pan/pinch, SVG thumbnails |
| 6 Image detection | done: detection runs in a Web Worker (`workers/detection.worker.ts`, `lib/detectionClient.ts`) through one pure entry point, `engines/image-detection/detection.ts`; working photos are capped at 1000 px and released when replaced. The original algorithms are kept unchanged; OpenCV.js was not adopted |
| 7 Shot solver validation | pending (parity with the original is covered by tests; real-photo validation still needed) |
| 8 Physics and animation | pending (Matter.js not installed yet) |
| 9 Performance | partial: Konva is lazy-loaded; solver still runs on the main thread |
| 10 Testing and deployment | pending: 82 automated tests (engine parity, detection, UI maths). Device, camera and browser-compatibility testing are still open |
