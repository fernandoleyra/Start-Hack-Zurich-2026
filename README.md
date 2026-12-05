# u-save

Interactive 3D pitch environment for the u-blox challenge at START Hack Zurich 2026:
*What would you build if positioning worked everywhere?*

A drone swarm launches with the fire alarm, maps the building into one shared map before the
engine arrives, then parks as positioning anchors so firefighters keep their position indoors
and can always be shown the safest way out.

## Run

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

## What is on screen

1. **Intro**: story (photo only, Space starts a 20 s timer), problem, team, edge, market (TAM/SAM/SOM), u-save.
2. **Demo** (the mission on a timeline). Every step has its own point of view: a drone, the engine, a firefighter's shoulder, a plan view. Drag to look around; the next step takes the camera back.
3. **Close**: "So every hero comes back home." (photo in colour, name underneath)

The demo is the swarm film (default): ten chapters after the storyboard video, in a three-level
mall (garage, level 1, level 2). Incident, alarm (city view: hub, mall, fire station), entry
through the door with live tracking, the drone and what it carries, four drones writing one
shared map (one colour per drone), thermal + radar detection cross-checked by several drones,
briefing on the tablet with route in and way out, re-scan that flags a moving corridor and
reroutes, rescue, summary.

Earlier versions are hidden from the interface but still open by URL hash:
`#old-concept`, `#old-hall`, `#old-mall`, `#old-rescue`.

The slides use one screen-relative unit (`--u` in `src/style.css`), so they fill laptops,
phones in either orientation and projectors (4:3, 16:9, 4K) without separate layouts.

Speed: each step has its own pace (fast while searching, slow at the drone close-up); the 1× button or `F` sets 1×, 1.5× or 2× on top.

Keys: `←` `→` previous / next chapter (the demo steps sit between the intro and the close), `Space` play / pause (starts the 20 s timer on the story
chapter), `D` drift comparison, `M` Mayday. Drag the timeline to scrub. Click a drone or
firefighter to see how its position is held.

## Present offline (Mac)

`export/u-save.html` is the whole presentation in one file: code, fonts and photos inside, no
internet needed.

1. Copy `u-save.html` to the Mac and double-click it (Chrome or Safari).
2. Press `P` for full screen (`Esc` leaves). The cursor hides after two seconds.
3. `→` / `←` or a presenter clicker (Page Down / Page Up) moves between slides and demo steps.
   `Space` starts the story timer, and plays / pauses the demo. `F` sets demo speed 1×, 1.5×, 2×.

After changing anything, rebuild the file:

```bash
npm run export
```

## Where to edit

| What | File |
| --- | --- |
| Intro and closing text, numbers, team names and titles, assumptions, sources | `src/deck.js` |
| Story photo, Enes' father (grey on the first slide, colour on the last) | `src/photos/father.jpg` |
| Team photos | `src/photos/team-1.jpg` to `team-4.jpg` (4:5 portrait) |
| The mission: flight paths, timings, hazards, step texts, cameras | `src/scenario.js` (`swarm()` for the film) |
| Film-only visuals: city, hero drone, detections, station, pinned captions | `src/swarm.js` |
| The scan | `public/site/hall.glb` |
| Look and layout | `src/style.css` |

Door positions, the fire and the casualty in the hall scene are placed by hand in
`src/scenario.js` (`DOOR_A`, `DOOR_B`, `HAZARDS`, `PERSON`).

## What is simulated

Everything. Positions, errors and timings are scripted and illustrative. The Assumptions
link in the app lists what the concept takes for granted, and the sources for every market figure.
