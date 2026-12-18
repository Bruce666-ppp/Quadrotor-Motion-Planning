# Quadrotor Motion Planning

**Boyang Wan** · Individual project · The University of Hong Kong

IDAT7213 · UAV Design, Navigation and Control

**[Open the interactive 3D flight replay ↗](https://bruce666-ppp.github.io/Quadrotor-Motion-Planning/)** &nbsp;·&nbsp; [Compare the two returns](https://bruce666-ppp.github.io/Quadrotor-Motion-Planning/#failure) &nbsp;·&nbsp; [English brief](site/brief-en.pdf) &nbsp;·&nbsp; [中文简报](site/brief-zh.pdf)

[![The interactive flight replay showing the five checkpoints, simulated trajectory, obstacles and return region](docs/flight-replay.png)](https://bruce666-ppp.github.io/Quadrotor-Motion-Planning/)

## Project overview

I developed a motion planning and control pipeline for a simulated quadrotor that had to cross five gates in order, return to the start and stay there. The challenge was braking. A fast approach could take the vehicle straight through the return region and out the other side.

**Trial 3 returned in 6.90 s** and stayed inside for all 2,311 remaining samples, counting the entry itself. The bilingual site replays recorded Simulink positions. Drag to orbit the course, select a numbered gate to jump to its crossing, or use **Layers** to compare the plan with the simulated flight.

## Key experimental results

Only two of the 23 trials in the final sweep met the selection criteria. The [synchronised comparison](https://bruce666-ppp.github.io/Quadrotor-Motion-Planning/#failure) shows how first entry and sustained return differ.

| Final trial | First entry | What happened next |
| --- | ---: | --- |
| 4 | 6.48 s | Crossed the negative x boundary at 6.54 s and failed the hold condition |
| **3** | **6.90 s** | **Stayed inside through 30 s and had the larger clearance bound of the two accepted runs** |
| 1 | 6.94 s | Stayed inside through 30 s |

After the last gate, a sample counts as inside when `abs(x) < 0.10 m`, `abs(y) < 0.10 m` and `0 < z < 0.10 m`. Trial 3 reached (0.09986, 0.05804, 0.06218) m at 6.90 s. The return time uses the first qualifying sample. Gate times use linear interpolation across the gate planes.

| Measurement for Trial 3 | Result |
| --- | --- |
| Ordered crossings | Ring 1 at 1.106 s, Gate 1 at 1.638 s, Ring 2 at 2.840 s, Ring 3 at 4.117 s, Gate 2 at 5.099 s |
| Minimum clearance bounds | 38.16 mm at Ring 3 and 78.44 mm at Panel 5 |
| Peak position error over the last 5 s | 0.332 mm |
| Peak adjacent-sample speed over the last 5 s | 0.314 mm/s |
| Recorded positions | 3,001 samples at 100 Hz over 30 s |

## My contributions

- **Algorithm development** — I implemented gate direction selection, grid search, constrained spline fitting and time parameterisation of the 3D reference.
- **Control and optimisation** — I tested 32 horizontal and 20 vertical gain pairs, estimated the response to command pulses and refined the final turn, descent and braking commands.
- **Experimental validation** — I wrote independent checks for ordered crossings, frame and panel clearance, continuous occupancy of the return region and end-of-run settling.
- **Interactive visualisation** — I built the 3D replay and experiment charts, then aligned Trials 3 and 4 on a common timeline so their terminal approaches can be inspected frame by frame.

The course supplied the Simulink dynamics model and protected subsystem. Both remained unchanged. This repository contains the portfolio, processed visualisation data, original public summaries and tests. The coursework submission, protected models, MATLAB solution, learned commands and raw CSV files are excluded.

## Technical methodology

1. **Represent the course.** I discretised the horizontal plane on a 0.05 m grid, expanded obstacles by 0.20 m for planning and blocked the gate lines between crossings.
2. **Choose crossing directions.** Dynamic programming compared six candidates per gate. Octile distances provided lower bounds on link costs. Eight-neighbour A* evaluated links on the leading candidate and cached the results.
3. **Smooth and time the trajectory.** A constrained cubic B-spline preserved gate centres and crossing tangents. Horizontal path length fell from 13.5347 m to 13.1700 m. I used curvature to cap speed, then applied forward and backward passes to limit acceleration and braking. Quintic ramps handled take-off and descent.
4. **Refine tracking.** The gain-tuned run entered at 12.33 s but left at 12.51 s. I held the gains fixed and applied weighted least-squares command updates using the measured simulation response, penalising changes in acceleration and jerk.
5. **Evaluate each run.** I interpolated plane crossings, bounded distances along the 3D segments and checked every sample after return. The [experiment charts](https://bruce666-ppp.github.io/Quadrotor-Motion-Planning/#experiments) show the intermediate runs and all 23 final trials.

## Simulation limitations

These results come from one simulated course. The search compares discretised candidates and the 6.90 s result is the fastest accepted run in this sweep. The study does not establish global time optimality or physical flight performance.

Clearance assumes a point mass, thin frames and panels, and straight motion between samples. The lower bounds are rounded down to 0.01 mm and exclude the airframe and rotor envelope. The nominal 0.20 m planning buffer and 2 m/s speed cap do not guarantee tracking clearance. No physical UAV was flown.

The browser replays stored positions and cannot run a live Simulink experiment. Attitude was not recorded. Vehicle orientation, rotor motion and scale are illustrative.

## Technical stack

| Area | Tools |
| --- | --- |
| Planning, control and recorded experiments | MATLAB R2024b, Simulink, fixed-step ode4 at 0.01 s |
| Replay | Three.js r180, WebGL 2, Canvas 2D fallback |
| Interface and charts | HTML, CSS, JavaScript, SVG, English and Simplified Chinese |
| Verification and hosting | Node.js test runner, Playwright, GitHub Actions, GitHub Pages |

## Local development

The portfolio is a static site with local fonts, scripts and data. For a quick preview, open `site/index.html` after downloading the repository. To reproduce the Pages subpath, use Node.js 22 or newer and run the following commands.

```sh
git clone https://github.com/Bruce666-ppp/Quadrotor-Motion-Planning.git
cd Quadrotor-Motion-Planning
node tools/serve.mjs
```

Open [the local preview](http://127.0.0.1:4173/Quadrotor-Motion-Planning/). Set `PORT` to change the port. Press Ctrl+C to stop the server. The preview requires no build, package installation or MATLAB licence.

### Verification

Run the evidence and site checks from the repository root. They cover the crossing times, return and settling criteria, clearance bounds, public asset list, links and Pages subpath.

```sh
node --test tests/site.test.mjs
```

For optional browser tests, install Playwright and Chromium locally.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
```

Set `CHROME_BIN` to use an existing Chromium executable. The suite saves screenshots and a report under `test-results/` unless `SHOT_DIR` is set.

<details>
<summary>Repository layout and data conventions</summary>

| Path | Contents |
| --- | --- |
| `site/index.html`, `site/style.css`, `site/js/ui.js` | Page layout, translation, navigation and accessible controls |
| `site/js/replay.js`, `site/js/scene.js` | Timeline, interpolation, camera, course, vehicle and 2D fallback |
| `site/js/charts.js`, `site/js/study.js` | Interactive plots, method steps and comparisons |
| `site/data/lap.js` | Selected positions, crossings, course geometry, clearance bounds and sampled plan |
| `site/data/study.js` | Grid path, intermediate traces, Trial 4 terminal interval and final sweep summaries |
| `site/vendor/` | Rendering library, fonts and licence texts |
| `tools/`, `tests/` | Preview server and verification suites |

Coordinates are right-handed metres with z up. The full selected series retains the original precision of each position. The sample index divided by 100 gives time in seconds. The replay linearly interpolates positions and estimates speed over a ±0.01 s window, shortened at the endpoints. The settling check uses consecutive samples.

The nominal reference keeps every fourth knot sample plus gate centres and endpoints. Intermediate plots keep every fifth sample plus the 12–13 s window, entries, first exits and altitude minima. These two sets are rounded to seven decimal places. The synchronised comparison retains the full 100 Hz interval from 6.30 s to 8.20 s.

</details>

### Deployment and licences

The [Pages workflow](.github/workflows/pages.yml) runs manually on `main`. It tests the evidence and uploads only `site/`. The screenshot in `docs/` is for this README.

Three.js is distributed under the MIT licence. Space Grotesk and JetBrains Mono use the SIL Open Font License 1.1. The [vendor directory](site/vendor/) contains the licence texts.
