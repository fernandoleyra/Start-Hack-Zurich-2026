# Lotse — swarm-first incident map

Interactive 3D demo for the u-blox challenge at START Hack Zurich 2026:
*What would you build if positioning worked everywhere?*

A drone swarm leaves the fire station with the alarm, maps the burning building from outside
and inside into **one shared map**, parks as **UWB anchors** at the door and stair landings, and
gives every firefighter a position, a briefing before arrival and a safest way out on Mayday.

"Lotse" is a working name (German for a harbour pilot). Change it in `index.html` and `src/scenario.js`.

## Run

```bash
npm install
```

```bash
npm run dev
```

`npm run build` writes a static site to `dist/` that runs from any static host or folder.

## Using it in the pitch

- **Space** play / pause, **← →** previous / next step, **1–9** jump to a step, **M** Mayday.
- Drag the timeline to scrub. Everything (map, hazards, routes, positions) is a function of time.
- Click a unit in the list or in the scene to follow it. The *Position* card shows which sources
  carry its fix and the expected error; watch it change as a firefighter walks through the door.
- **Local maps, today** shows the same scan without a shared frame: one drifting map per drone.
- **Mayday** computes the safest way out for the selected firefighter from the current map.
- **Assumptions and limits** separates what runs, what is simulated and what we assume.

## Putting in the real site (photogrammetry)

Drop a `.glb`, `.gltf`, `.obj` or `.ply` onto the page, or use **Load site model**. To load it on
start, put the file in `public/site/` and add `public/site/site.json`:

```json
{ "file": "site.glb", "scale": 1, "zUp": false, "rotateY": 0, "offset": [0, 0, 0] }
```

The model replaces the placeholder shell, every material is made unlit and desaturated (the
*Site colour* slider brings the original colours back), and the shared map is re-sampled from its
surface. The schematic interior, flight paths and hazards live in `src/scenario.js` and
`src/site.js` and are authored for the placeholder footprint (40 × 24 m, 3 levels): re-fit them
to the real building once the model is in.

## What is real and what is not

| | |
|---|---|
| **Runs in the demo** | Shared map written by position-stamped scans, hazard-weighted routing (Dijkstra, `src/egress.js`), change detection that re-routes, full timeline replay |
| **Simulated** | Drone flights, crew movement, fire scenario, sensor readings, the positioning error model (`fixAt` in `src/scenario.js`) |
| **Assumed** | RTK GNSS outdoors (2–5 cm), drones indoors 0.1–0.45 m (vision + inertial + UWB to the door anchor), firefighters 0.3 m with two anchors in view and 0.6 m with one, level from barometer |
| **Known limits** | Concrete and steel block UWB, so accuracy drops without an anchor in view (shown as a growing ring); smoke blinds cameras; drones can fail in heat |

## Code map

- `src/scenario.js` — phases, flight and walking paths, hazards, briefing, positioning model
- `src/site.js` — placeholder building, schematic interior, model loading, desaturation
- `src/cloud.js` — the shared map as a point cloud with per-point observation time and author
- `src/actors.js` — drones, crew, engine, hazards, anchors, UWB links, tracks, ways out
- `src/egress.js` — building graph and safest-way-out routing
- `src/main.js` — renderer, camera direction, timeline and interface
