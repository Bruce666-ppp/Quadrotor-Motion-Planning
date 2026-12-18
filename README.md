# Quadrotor Motion Planning

Boyang Wan · The University of Hong Kong · IDAT7213, UAV Design, Navigation and Control

This bilingual engineering portfolio replays a recorded Simulink lap. It includes a rotatable course, a comparison of the grid path, nominal plan and simulated flight, a controller tuning study, and a synchronised analysis of two terminal approaches.

## Local preview

Open [site/index.html](site/index.html) directly, or serve the site under its GitHub Pages path. There is no application build or package installation. Node.js 22 or newer is recommended for the preview server and automated checks.

```sh
node tools/serve.mjs
```

Open [the local preview](http://127.0.0.1:4173/Quadrotor-Motion-Planning/). Use Ctrl+C to stop the server. Set the PORT environment variable to choose another port.

## Explore the evidence

- **Replay** starts paused. Play the 7.5 s lap or choose the full 30 s log. Select a checkpoint number or a jump in Replay guide. Drag to orbit, scroll or pinch to zoom, and use Layers to compare the nominal plan with the flight. Top view preserves the course axes. Follow camera centres the vehicle.
- **Keyboard** controls include Tab to move between controls, Space to play or pause while the view has focus, arrows to orbit, +/− to zoom and Home to reset. Each timeline supports arrow keys. Charts show values on hover, tap and keyboard navigation. Escape dismisses the active chart tooltip or menu.
- **Methodology** has six expandable steps. The first three show switchable planning layers. Later steps display horizontal speed, the final descent and the bounds for ten course objects.
- **Experiments** compares one intermediate stage with the selected run. The final sweep chart shows the first entry of all 23 trials. A separate comparison replays Trial 4 and Trial 3 at 0.25× from 6.30 s to 8.20 s.
- **Language** defaults to English. The language control stores the preference in local storage when the browser permits it. The technical brief follows the language selection. The [English brief](site/brief-en.pdf) and [Chinese brief](site/brief-zh.pdf) are newly written summaries.
- **Rendering** uses WebGL 2 when available and falls back to a scaled 2D top view. Rendering is event-driven when paused. Leaving the viewport pauses playback. The page observes the reduced-motion preference and has no autoplay or analytics.

## What the results mean

The selected flight is Trial 3 from the final sweep. Checkpoint times use interpolated plane crossings. The return time uses the first logged sample after Gate 2 satisfying all three strict inequalities.

| Event | Time (s) |
| --- | ---: |
| Ring 1 | 1.106 |
| Gate 1 | 1.638 |
| Ring 2 | 2.840 |
| Ring 3 | 4.117 |
| Gate 2 | 5.099 |
| First recorded return, held through 30 s | 6.900 |

The box is defined by `abs(x) < 0.10 m`, `abs(y) < 0.10 m` and `0 < z < 0.10 m`. The first inside point was (0.09986, 0.05804, 0.06218) m. All 2,311 samples from entry through 30 s were inside. The final five seconds had a maximum position norm of 0.332 mm and a peak adjacent-sample speed of 0.314 mm/s.

The gain-tuned run first entered at 12.33 s and left at 12.51 s. Trial 4 entered at 6.48 s and left at 6.54 s. Only Trials 1 and 3 passed the final selection checks. Trial 3 was the faster of those two.

The frame and panel clearance lower bounds are 38.16 mm at Ring 3 and 78.44 mm at Panel 5, conservatively truncated to hundredths of a millimetre. The test uses a point mass, thin geometry and piecewise-linear motion between samples. The 0.20 m planning buffer and the 2 m/s horizontal speed limit belong to the nominal plan. The course supplied the Simulink dynamics and protected subsystem. There were no physical UAV experiments.

## Files and data conventions

| File | Role |
| --- | --- |
| `site/index.html`, `site/style.css`, `site/quad.svg` | Bilingual layout, navigation, design tokens and mark |
| `site/js/ui.js` | Language selection, accessible labels and icons |
| `site/js/replay.js`, `site/js/scene.js` | Playback clock, position interpolation, camera, course, drone and 2D fallback |
| `site/js/charts.js`, `site/js/study.js` | Responsive SVG plots, experiment comparisons and explanatory content |
| `site/data/lap.js` | Selected positions, crossing coordinates and times, course geometry, distance bounds and a sampled nominal reference |
| `site/data/study.js` | Grid points, comparison traces, the Trial 4 terminal interval and summary values from the 23 trials |
| `site/vendor/` | Local rendering library, two fonts and their licences |
| `tools/`, `tests/` | Local preview server and verification tools |

The coordinates are right-handed metres throughout, with z up. The 3D scene uses the same numerical axes as the logs. A gate is a 0.5 m radius circle or a 1 m square in an x–z plane. Panels 1–4 are parallel to x–z. Panel 5 is parallel to y–z. The green box is the actual return volume. Frame thickness, vehicle size and rotor motion are visual aids. Orientation was not logged.

The selected series retains all 3,001 position triples at original precision. Time is the zero-based sample index divided by 100. The player uses linear interpolation and estimates 3D speed across a ±0.01 s window, shortened at the endpoints. The separate settling statistic uses consecutive samples. The nominal reference keeps every fourth knot sample, including gate centres and endpoints, rounded to seven decimal places. Intermediate charts keep every fifth 100 Hz sample plus the 12–13 s window, recorded entries, first exits and altitude minima. Their positions are rounded to seven decimal places. The Trial 4 comparison retains the complete 100 Hz terminal interval. Speed in the nominal chart is a finite-difference estimate.

The site contains no learned commands, MATLAB solution, protected model, assignment brief, original report or unprocessed CSV downloads. All playback occurs in the browser. The page cannot run a new Simulink experiment.

## Verification

Run the dependency-free checks from the repository root.

```sh
node --test tests/site.test.mjs
```

The tests cover the replay annotations, return and settling criteria, failure case, bounds, public asset list, local links, and Pages subpath. The optional browser suite uses Playwright. If Playwright and its Chromium browser are installed, run the following command.

```sh
node tests/browser.cjs
```

For a fresh test environment, install Playwright locally with `npm install --no-save --package-lock=false playwright` and install its browser with `npx playwright install chromium`. Alternatively, set CHROME_BIN to an existing Chromium-based browser executable. The test saves screenshots and a QA report in the ignored test-results folder. Set SHOT_DIR to write them elsewhere.

## GitHub Pages

The public repository link points to [Bruce666-ppp/Quadrotor-Motion-Planning](https://github.com/Bruce666-ppp/Quadrotor-Motion-Planning). The [deployment workflow](.github/workflows/pages.yml) runs manually on main. A push alone does not start this workflow.

1. Review the tracked files, including both PDF summaries. Keep private project material outside the repository.
2. When approved for publication, put the reviewed repository on the main branch. In Settings → Pages choose GitHub Actions as the source.
3. Under Actions, select **Deploy portfolio to Pages** and run the workflow on main. The checks run before the workflow uploads only the site directory.
4. Verify the URL from the deployment job, both languages, the full replay and the PDF downloads on the deployed host.

See [GitHub’s Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) for the hosting settings.

## Third-party assets

Three.js r180 is bundled locally under the MIT licence. Space Grotesk and JetBrains Mono use the SIL Open Font License 1.1. All licence texts are in the vendor directory. The design follows the author’s [QingToDo](https://bruce666-ppp.github.io/QingToDo/) and [KneeUp](https://bruce666-ppp.github.io/KneeUp/) project pages.
