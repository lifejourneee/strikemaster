# StrikeMaster v17

Extract the ZIP and open a terminal in StrikeMaster-v17. Run

    python3 -m http.server 8000 --directory dist

Visit http://localhost:8000 in your browser. On Windows you can use py instead of python3.
No package installation, build step or backend is required. For mobile access, publish the contents of dist on an HTTPS static host.

Use the sample board, upload an image or tap Take photo on a supported mobile device. Check the detected pieces and choose your baseline. Drag the yellow striker to position it. Select Aim manually and drag the slim teal arrow to aim, or tap a gold tick to select a calculated shot.

In Align & snip, drag the yellow corners independently to select a quadrilateral. Drag an edge or the interior to move it. The snip masks the area outside the selection without changing the photo's perspective.

## Included files

- index.html and gallery.css define the interface and styling.
- app.js handles photos, controls, drawing and image export.
- engine.js, solve.js and aim.js implement board geometry, shot calculation and manual aiming.
- example.webp is the sample board.

Photos are processed locally. Predictions are estimates and can vary with speed, spin and cushion response.

Source revision 6eafd15f1851afeafb1d41b979a16ef7328afc1b
# strikemaster
