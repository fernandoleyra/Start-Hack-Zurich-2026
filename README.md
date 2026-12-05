# LOTSE: one map, no drift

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

1. **Intro** (five chapters): story, team, problem, opportunity, idea.
2. **Demo** (the mission on a timeline): alarm, launch, one map, briefing, anchors, entry, Mayday, replay.

Two scenes, chosen by the URL hash or the "Scene" link at the top right:

- `#hall` (default): the photogrammetry scan of the hackathon hall, desaturated. It stays dark until a drone has seen it.
- `#concept`: the first version, a schematic three-level building.

Keys: `←` `→` previous / next chapter, `Space` play / pause (starts the 20 s timer on the story
chapter), `D` drift comparison, `M` Mayday. Drag the timeline to scrub. Click a drone or
firefighter to see how its position is held.

## Where to edit

| What | File |
| --- | --- |
| Intro text, numbers, team names and titles, assumptions, sources | `src/deck.js` |
| Team photos | `public/team/1.jpg` to `4.jpg` (square or portrait) |
| The mission: flight paths, timings, hazards, step texts, cameras | `src/scenario.js` |
| The scan | `public/site/hall.glb` |
| Look and layout | `src/style.css` |

Door positions, the fire and the casualty in the hall scene are placed by hand in
`src/scenario.js` (`DOOR_A`, `DOOR_B`, `HAZARDS`, `PERSON`).

## What is simulated

Everything. Positions, errors and timings are scripted and illustrative. The Assumptions
link in the app lists what the concept takes for granted, and the sources for every market figure.
