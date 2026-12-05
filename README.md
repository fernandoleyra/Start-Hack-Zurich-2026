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

1. **Intro** (six chapters, from the pitch deck): story with a 20 s timer, team, problem, difference, market, idea.
2. **Demo** (the mission on a timeline). Every step has its own point of view: a drone, the engine, a firefighter's shoulder, a plan view. Drag to look around; the next step takes the camera back.
3. **Close**: "So every rescuer comes home."

Four scenes, chosen with the 1 to 4 picker at the top right or the URL hash:

1. `#concept`: the first version, a schematic three-level building.
2. `#hall` (default): the photogrammetry scan of the hackathon hall, desaturated. It stays dark until a drone has seen it.
3. `#mall`: the rescue story. Night, a burning mall with one wing down, four drones with one scan colour each,
   one shared map, a person found, a green route on the tablet, a re-scan that flags a corridor before it falls,
   the crew guided on their visor, the survivor carried out.
4. `#rescue`: the same rescue story inside the scanned hall.

Keys: `←` `→` previous / next chapter (the demo steps sit between the intro and the close), `Space` play / pause (starts the 20 s timer on the story
chapter), `D` drift comparison, `M` Mayday. Drag the timeline to scrub. Click a drone or
firefighter to see how its position is held.

## Where to edit

| What | File |
| --- | --- |
| Intro and closing text, numbers, team names and titles, assumptions, sources | `src/deck.js` |
| Personal story photo (also on the closing slide) | `public/story/dad.jpg` |
| Team photos | `public/team/1.jpg` to `4.jpg` (square or portrait) |
| The mission: flight paths, timings, hazards, step texts, cameras | `src/scenario.js` |
| The scan | `public/site/hall.glb` |
| Look and layout | `src/style.css` |

Door positions, the fire and the casualty in the hall scene are placed by hand in
`src/scenario.js` (`DOOR_A`, `DOOR_B`, `HAZARDS`, `PERSON`).

## What is simulated

Everything. Positions, errors and timings are scripted and illustrative. The Assumptions
link in the app lists what the concept takes for granted, and the sources for every market figure.
