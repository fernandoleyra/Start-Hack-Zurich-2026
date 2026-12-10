// Everything the audience reads before and after the demo. Edit this file only.
// INTRO is the order on stage before the demo, OUTRO is what closes it.
//
// Photos (4:5 portrait, shown in black and white):
//   src/photos/team-1.jpg to team-4.jpg   the team, in the order of TEAM.members
//   src/photos/father.jpg                 Enes' father: the story slide (grey) and the close (colour)
// Without a photo the card shows a placeholder.

import team1 from './photos/team-1.jpg';
import team2 from './photos/team-2.jpg';
import team3 from './photos/team-3.jpg';
import team4 from './photos/team-4.jpg';
import father from './photos/father.jpg';

export const BRAND = { name: 'u-save', event: 'START Hack 2026 × u-blox' };

export const TEAM = {
  name: 'Team Basil',
  members: [
    { name: 'Loris', title: 'Analyst', photo: team1 },
    { name: 'Enes', title: 'Sales & GTM', photo: team2 },
    { name: 'Constantin', title: 'R&D', photo: team3 },
    { name: 'Fernando', title: 'Innovation', photo: team4 },
  ],
};

const STORY_PHOTO = { src: father, alt: 'src/photos/father.jpg', name: 'Önder Sarituc, 52' };

// Few words. The team tells the story; the screen only holds the facts.
// Order after Davide's review: story -> problem -> bridge -> edge -> name -> DEMO ->
// service -> market -> who pays (use cases) -> close -> team (stays up during Q&A).
export const INTRO = [
  { id: 'story', kind: 'story', nav: 'Story', seconds: 20, photo: STORY_PHOTO },
  {
    id: 'problem', kind: 'problem', nav: 'Problem',
    kicker: 'The problem', title: 'They go into the unknown.',
    stats: [
      { n: '9.8%', l: 'of firefighter deaths: lost or trapped', s: 'USFA' },
      { n: '53,575', l: 'firefighter injuries, US, 2024', s: 'NFPA' },
      { n: '~17,400', l: 'fire deaths a year', s: 'CTIF' },
    ],
    line: 'After a collapse, every map is wrong. And it keeps changing.',
    tags: ['Collapsed buildings', 'Industrial accidents', 'Explosions'],
  },
  {
    id: 'bridge', kind: 'bridge', nav: 'Bridge',
    kicker: 'The map they have', title: 'The plan says one thing. The building says another.',
    before: 'The plan', after: 'After the collapse',
  },
  {
    id: 'edge', kind: 'edge', nav: 'Edge',
    kicker: 'Our edge', title: 'Reliable map of uncertain environments.',
    off: { h: 'Today', line: 'pieces · drift · out of date' },
    on: { h: 'u-save', line: '1 live map · new every ~10 s' },
  },
  { id: 'idea', kind: 'idea', nav: 'u-save', title: BRAND.name },
];

export const OUTRO = [
  {
    id: 'service', kind: 'service', nav: 'Service',
    kicker: 'What we sell', title: 'A positioning and live-map service.',
    parts: [
      { i: 'chip', h: 'Short-range chips', s: 'drone to drone, indoors' },
      { i: 'gnss', h: 'GNSS positioning', s: 'the outside anchor' },
      { i: 'cloud', h: 'Cloud positioning services', s: 'one map, shared live' },
    ],
    result: { h: 'u-save', s: 'Monthly subscription per brigade' },
    note: 'Built on all three u-blox business units.',
  },
  {
    id: 'market', kind: 'market', nav: 'Market',
    kicker: 'Market', title: 'Brigades pay. Insurers co-fund.',
    rings: [
      { k: 'TAM', n: '€750M', l: '', w: 'All fire services' },
      { k: 'SAM', n: '€115M', l: '', w: 'Industrial + city' },
      { k: 'SOM', n: '€3M', l: '', w: '~60 brigades' },
    ],
    // left graphic: the market the drones themselves sell into, growing every year
    growth: {
      h: 'Firefighting drones', unit: '$B', s: 'Market reports 2025: $1.3–2.1B, +9–12% a year. Midpoint, our projection.',
      bars: [[2025, 1.7], [2026, 1.87], [2027, 2.06], [2028, 2.26], [2029, 2.49], [2030, 2.74]],
    },
    insurance: { n: '21%', l: 'of corporate insurance losses are fire', s: 'Allianz' },
  },
  {
    id: 'usecases', kind: 'usecases', nav: 'Who pays',
    kicker: 'Who pays, every month', title: 'Wherever people must go in.',
    items: [
      { i: 'fire', h: 'Fire brigades', s: 'city and industrial' },
      { i: 'plant', h: 'Chemical and nuclear plants', s: 'special response units' },
      { i: 'crowd', h: 'Mass events', s: 'stadiums, pilgrimages' },
      { i: 'defense', h: 'Defense', s: 'building clearance' },
    ],
  },
  { id: 'close', kind: 'close', nav: 'Close', title: 'Now every hero comes back home.', note: `${BRAND.name} · ${TEAM.name}`, photo: STORY_PHOTO },
  { id: 'team', kind: 'team', nav: 'Team', kicker: BRAND.event, title: TEAM.name },
];

// Backup answers for Q&A: in the Assumptions dialog, not a slide.
export const FAQ = [
      { i: 'problem', q: 'What problem are you solving?', a: 'Crews arrive without knowing who is trapped, where the fire is or which routes are safe. The swarm finds out while they drive, and keeps the map updated.' },
      { i: 'swarm', q: 'Why a swarm, not one drone?', a: 'Many angles at once, so faster. Roles are interchangeable: if one drone has a problem, another takes its place.' },
      { i: 'anchor', q: 'How does positioning work indoors?', a: 'One drone stays outside with GNSS as the signal anchor; the drones inside position against it over short-range links. When the truck arrives, it takes over as anchor.' },
      { i: 'relay', q: 'What if the connection drops?', a: 'Drones relay through each other back to the outside anchor. How robust this is in a fire is still to be tested.' },
      { i: 'map', q: 'How do separate views become one map?', a: 'Every observation carries an accurate position and time, so it lands directly in one live 3D map. Indoor accuracy is the key assumption to test.' },
      { i: 'heat', q: 'Smoke and heat?', a: 'Thermal and radar see through smoke; the drones are heat-shielded and caged. Performance in real fires is not proven yet.' },
      { i: 'battery', q: 'How long can it operate?', a: 'Minutes for a building fire, hours for rubble search, with drones swapping out to recharge. Endurance is not tested yet.' },
      { i: 'diff', q: 'What is different from existing drones?', a: 'Others give one view. We build the complete picture: one shared live map, hazards and safe routes.' },
];

// Shown in the Assumptions dialog.
export const ASSUMPTIONS = [
  {
    h: 'Built, simulated, assumed',
    rows: [
      ['Sensors', 'Thermal, radar (through smoke), camera/LiDAR, gas. Simulated.'],
      ['Positioning', 'Shared GNSS frame anchored at the window, sub-meter x, y, z inside. Assumed.'],
      ['Shared brain', 'Every measurement written into one 3D map. Built.'],
      ['Route and change engine', 'Fastest paths, re-scan detects changes. Built.'],
      ['Delivery', 'Briefing on tablet and watch built in the demo. The mesh link out of the building is assumed.'],
    ],
  },
  {
    h: 'Our assumptions',
    rows: [
      ['Sub-meter', 'We claim sub-meter, not centimeter, in one shared GNSS frame. Not solved by us.'],
      ['Through walls', 'Ranging through reinforced concrete is not solved. We assume line of sight to at least one parked drone per room or stairwell, and inertial tracking in between.'],
      ['Flight in heat', 'Drones can fly indoors in smoke and heat (FireDrone: up to 200 °C for 10+ min).'],
      ['Data link', 'A link out of the building exists (mesh between drones).'],
    ],
  },
  {
    h: 'What does not work yet',
    rows: [
      ['Smoke', 'Smoke blinds cameras and LiDAR, so thermal and radar are needed. Autonomous flight in smoke is research.'],
      ['Operations', 'Short flight time in heat. Hazmat sites need ATEX certification. Drone flight needs approval.'],
      ['Detection', 'Person detection will have false alarms and misses.'],
      ['Validation', 'Validated with one plant firefighter so far, not a study.'],
      ['Numbers', 'TAM, SAM and SOM are our own estimates. The simulation’s positions, errors and timings are illustrative.'],
    ],
  },
];

// [label, url or null]
export const SOURCES = [
  ['USFA, firefighter fatalities 1990–2000', null],
  ['NFPA, US Firefighter Injuries 2024', null],
  ['CTIF, World Fire Statistics', null],
  ['NIST PSCR, indoor positioning for first responders', null],
  ['Empa / FireDrone press release, January 2026', null],
  ['Allianz Global Claims Review', null],
  ['Firefighting drone market reports, 2025', null],
  ['Eurostat figures for 2025, as reported by The Brussels Times (372,400 professional firefighters in the EU)', 'https://www.brusselstimes.com/2265529/eu-employed-372400-professional-firefighters-in-2025'],
];
