# u-save

**A reliable map of uncertain environments.**
A drone swarm that maps a collapsed or burning building into **one shared map**, in real time,
before the first firefighter goes in, and keeps it up to date while they are inside.

*START Hack Zurich 2026 · u-blox challenge: "What would you build if positioning worked everywhere?"*
*Team Basil: Loris (Analyst), Enes (Sales & GTM), Constantin (R&D), Fernando (Innovation)*

![Drones leave the fire station with the truck, fly straight and arrive first](docs/img/race.gif)

**Try it:** open [`export/u-save.html`](export/u-save.html) (download, double-click, works offline),
or run it locally (see [Run](#run)).

---

## The problem

![They go into the unknown](docs/img/01-problem.jpg)

After a fire, an earthquake or a collapse, every floor plan is wrong, and the building keeps changing.
Firefighters still go in without knowing the layout, where people are, or what is about to fall.

- **9.8 %** of firefighter deaths: lost or trapped (USFA)
- **53,575** firefighter injuries in the US in 2024 (NFPA)
- **~17,400** fire deaths a year (CTIF)

The same blind spot exists in caves, earthquake rubble, tunnels and war zones.

## Our idea

![Today: 4 drones, 4 maps, drift. u-save: 4 drones, 1 map, movement = danger](docs/img/02-edge.jpg)

Drones that map indoors today each build **their own map**, in their own coordinate frame.
Their position drifts, so the maps never line up and can't be merged.

**u-save assumes what the u-blox challenge asks for: seamless, accurate positioning everywhere.**
If every drone knows exactly where it is, indoors and out, three things become possible:

1. **One shared map, written at the same time by every drone.** Every measurement (camera, thermal,
   radar) lands in one map with an accurate place and time. Nothing to merge, so the search is faster.
2. **The map heals itself.** Drones re-check walls, ceilings and heat on every pass.
3. **Movement shows up as danger.** If a re-scan doesn't match the stored map, something moved:
   a sagging ceiling, a shifted wall. The corridor is flagged and the route is recalculated
   before anyone walks into it.

## The demo, step by step

The demo is an interactive 3D simulation in ten steps, in a three-level shopping mall.

| | |
|---|---|
| ![The call](docs/img/10-call.jpg) | **01–02 · Incident and call.** Fires on three levels, one collapse. A 112 call comes in. |
| ![The race](docs/img/11-race.jpg) | **02 · Truck and drones leave together.** The drones fly straight over the city and arrive first; the truck is still in traffic. |
| ![The drone](docs/img/12-drone.jpg) | **04 · Inside every drone.** The position chip (blinking red, tracked live), sensors (camera, thermal, radar), data link, heat-proof cage. |
| ![Shared map](docs/img/13-shared-map.jpg) | **05 · One shared map.** Four drones, one colour each, all writing into the same map at once. No merging, no drift. |
| ![Merged model](docs/img/14-merged-model.jpg) | **05 · One model.** The scans become one clay model. From now on only what changes gets colour. |
| ![Found](docs/img/15-found.jpg) | **06 · Found.** Thermal + radar, cross-checked by two drones: a hot pipe is rejected, a person is confirmed alive. |
| ![Briefing](docs/img/16-briefing.jpg) | **07 · Map before arrival.** Live in the truck: fire spots, the person, the route in and the way out. |
| ![Reroute](docs/img/17-reroute.jpg) | **08 · The building moves.** A re-scan finds a shifted ceiling. The old route turns red, a new one is pushed to the team. |
| ![Rescue](docs/img/18-rescue.jpg) | **09 · Rescue.** The crew follows the line on their visor. The flagged corridor collapses; nobody was in it. |
| ![Summary](docs/img/19-summary.jpg) | **10 · u-save.** Less risk for firefighters. Faster action plan. Safe routes updated live. |

## The service

We sell a **positioning and live-map service**, not hardware: brigades pay a monthly subscription.
It runs on all three u-blox business units: short-range chips (drone to drone indoors),
GNSS positioning (the outside anchor) and cloud positioning services (one map, shared live).

## Market

![Market](docs/img/03-market.jpg)

| | | |
|---|---|---|
| **TAM** | €750M / year | fire services in our target regions × ~€50k per customer per year |
| **SAM** | €115M / year | industrial plant brigades and large city brigades |
| **SOM** | €3M ARR | within 5 years (~60 customers) |

Brigades pay, insurers co-fund: fire causes 21 % of corporate insurance losses (Allianz).
We start with chemical and industrial plants, then city fire departments, then earthquake
search and rescue, tunnels and mining. Drones come from partners (e.g. FireDrone); we build the
shared map. All market figures are our own estimates.

## What is real, what is assumed

| | |
|---|---|
| **Built** | The shared 3D map, change detection, route planning and the interactive demo. |
| **Simulated** | Sensors (thermal, radar, camera), drone flights, positions, timings. |
| **Assumed** | Exact positioning indoors in one shared GNSS-anchored frame (the challenge premise); a data link out of the building; drones that fly in smoke and heat. |
| **Not solved yet** | Smoke blinds cameras and LiDAR (thermal and radar needed); flight time in heat; ATEX certification on hazmat sites; false positives in person detection. |

The Assumptions button in the app lists the same points and the sources for every figure.

---

## Run

```bash
npm install
```

```bash
npm run dev
```

## Present offline (Mac)

[`export/u-save.html`](export/u-save.html) is the whole presentation in one file: code, fonts and
photos inside, no internet needed.

1. Copy `u-save.html` to the Mac and double-click it (Chrome or Safari).
2. Press `P` for full screen (`Esc` leaves). The cursor hides after two seconds.
3. `→` / `←` or a presenter clicker (Page Down / Page Up) moves between slides and demo steps.
   `Space` starts the story timer and plays / pauses the demo. `F` sets demo speed 1×, 1.5×, 2×.
   Drag in the 3D view to look around; the next step brings the camera back.

After changing anything, rebuild the file:

```bash
npm run export
```

## Render the demo video

One command renders the whole presentation (slides, the full demo at its real pace, the close)
to `export/u-save-demo.mp4`, about 80 seconds, frame by frame so it is always smooth.

Needs [ffmpeg](https://ffmpeg.org) (Mac: `brew install ffmpeg`) and Google Chrome.

```bash
npm install
```

```bash
npm run video
```

Full HD instead of 1280×720:

```bash
WIDTH=1920 HEIGHT=1080 npm run video
```

Without Google Chrome, install Playwright's browser once with `npx playwright install chromium`.

## How it is built

- **three.js** (WebGL) for the 3D scene, **Vite** for the build, plain JavaScript, no framework.
- The whole mission is a function of one timeline value, so every step can be scrubbed, replayed and
  paced (fast while searching, slow at the drone close-up).
- The shared map is a point cloud where every point stores when it was first seen and by which drone;
  it fades into a clay model once the map is complete, and only changed areas keep colour.
- Routes are planned on a graph of the building (corridors, stairs, exits) and re-planned when a
  re-scan blocks a corridor.
- The slides scale from one screen-relative unit, so they fill phones, laptops and projectors.
- `npm run export` packs everything into one HTML file for offline presenting.

## Where to edit

| What | File |
| --- | --- |
| Slide text, numbers, team, assumptions, sources | `src/deck.js` |
| Photos | `src/photos/` |
| The mission: flight paths, timings, hazards, captions, cameras | `src/scenario.js` (`swarm()`) |
| Film visuals: city, drone close-up, detections, captions in the scene | `src/swarm.js` |
| 3D figures: drone, truck, firefighter, person, flames | `src/figures.js` |
| Look and layout | `src/style.css` |

Earlier prototypes are still in the code and open with `#old-concept`, `#old-hall`, `#old-mall`
or `#old-rescue` after the URL.
