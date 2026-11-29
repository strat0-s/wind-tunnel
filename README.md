# wind-tunnel
 The objective is to create a fluid simulation solver, such that we can utilise it as a wind tunnel to visualise how it reacts with stationary static objects and eventually try and implement a 2D model of a car to see how wind flow would work around a car.


please refer to the master branch

## Web version

The same method runs in the browser: https://strat0-s.github.io/wind-tunnel/

- `docs/fluid.js` is Stam's stable fluids (diffuse, project, advect, project, then the dye), with the obstacle handled in the boundary step. It is drawn like the Processing sketch: black background, one square per cell, colour from the density.
- Drag the ball or block to move it. The sliders set wind, viscosity, diffusion, obstacle size and solver iterations.
- `node docs/test.mjs` runs a headless check of the solver. Serve `docs/` with any static server to try the page locally.
- `tools/make_aero.py` builds the intro background from a private reference image that is not in this repo.
