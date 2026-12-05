// Everything the audience reads before and after the demo. Edit this file only.
// INTRO is the order on stage before the demo, OUTRO is what closes it.
//
// Photos (4:5 portrait, shown in black and white):
//   public/team/1.jpg to 4.jpg   the team, in the order of TEAM.members
//   public/story/father.jpg      Enes' father, firefighter: the personal story, also on the closing slide
// Without a photo the card shows a placeholder.

export const BRAND = { name: 'LOTSE', tagline: 'One shared brain for rescue drone swarms', event: 'START Hack 2026 × u-blox' };

export const TEAM = {
  name: 'Team Basil',
  members: [
    { name: 'Loris', title: 'Analyst', photo: './team/1.jpg' },
    { name: 'Enes', title: 'Sales & GTM', photo: './team/2.jpg' },
    { name: 'Constantin', title: 'R&D', photo: './team/3.jpg' },
    { name: 'Fernando', title: 'Innovation', photo: './team/4.jpg' },
  ],
};

const STORY_PHOTO = { src: './story/father.jpg', alt: 'Photo: Enes’ father in his fire brigade gear (public/story/father.jpg)' };

export const INTRO = [
  {
    id: 'story', kind: 'story', nav: 'Story', seconds: 20,
    kicker: 'Into the unknown',
    quote: 'Our drones only see the outside. Then we know nothing.',
    by: 'Enes’ father · firefighter, plant fire brigade, thyssenkrupp Rasselstein',
    photo: STORY_PHOTO,
  },
  {
    id: 'team', kind: 'team', nav: 'Team',
    kicker: `${BRAND.event}`, title: TEAM.name,
  },
  {
    id: 'problem', kind: 'problem', nav: 'Problem',
    kicker: 'Two groups with unmet needs', title: 'They go in blind.',
    groups: [
      {
        h: 'Firefighters go in blind',
        stats: [
          { n: '18.2%', l: 'of fireground deaths: lost, caught or trapped. The 2nd leading cause', s: 'USFA, 1990–2000' },
          { n: '53,575', l: 'firefighter injuries in the US in 2024', s: 'NFPA' },
        ],
        note: 'No picture of layout, people or hazards before they enter. NIST target: indoor position under 3 m, no pre-installed infrastructure. Nobody meets it reliably.',
      },
      {
        h: 'People in need wait to be found',
        stats: [{ n: '~17,400', l: 'fire deaths a year in countries covering a fifth of the world population', s: 'CTIF World Fire Statistics' }],
        note: 'Every minute of blind searching is a minute they don’t have.',
      },
    ],
    job: 'Job to be done: know what is inside before anyone goes in.',
  },
  {
    id: 'gap', kind: 'cols', nav: 'Difference',
    kicker: 'Differentiation', title: 'We see the inside.',
    cols: [
      {
        tone: 'off', h: 'Today: one drone, one local map',
        lines: [
          'Skydio R10, BRINC Lemur 2, Flyability Elios 3, Emesent Hovermap: each maps alone, in its own frame.',
          'Drones entering by different windows cannot merge their maps without a shared frame.',
          'Height (z) is easy with a barometer. Position (x, y) is the hard part.',
        ],
      },
      {
        tone: 'on', h: 'Us: one shared brain',
        lines: [
          'All drones anchored to the same GNSS frame at the window, positioned sub-meter indoors.',
          'Every measurement lands in one live, globally referenced floor plan.',
          'Others follow firefighters inside. We map the inside before anyone enters.',
        ],
      },
    ],
    foot: 'Gap: nobody merges several drones into one globally referenced map. That is us.',
  },
  {
    id: 'market', kind: 'market', nav: 'Market',
    kicker: 'Who benefits, who pays, how it scales', title: 'Brigades pay. Insurers co-fund.',
    stats: [
      { n: '~€750M', l: 'a year: all fire services in our target regions × ~€50k per customer per year', s: 'TAM, own estimate' },
      { n: '~€115M', l: 'a year: industrial and large city brigades, the services we can serve first', s: 'SAM, own estimate' },
      { n: '~€3M', l: 'ARR within 5 years', s: 'SOM, own estimate' },
    ],
    model: {
      label: 'Why it holds',
      sum: '~€50k per customer per year',
      line: 'Industrial fire brigades at chemical plants (BASF …) have the budget and the risk, with insurers behind them. Fire causes 21% of all corporate insurance losses.',
      note: 'Cross-check: 372,400 professional firefighters in the EU × €600 = €223M a year (our price assumption). Firefighting drones today: $1.3–2.1B (2025), +9–12% a year. Estimates, not validated.',
    },
    stepsLabel: 'How it scales',
    steps: ['Chemical plants and industrial sites', 'City fire departments', 'Earthquake search and rescue', 'Tunnels and mining'],
    stepsNote: 'Nothing installed in the building. Drones from partners (e.g. FireDrone), we sell the shared brain.',
  },
  {
    id: 'idea', kind: 'idea', nav: 'Idea',
    kicker: 'Our USP: one shared brain', title: 'One map. No drift.',
    off: 'Today every drone builds its own map and drifts. Drones entering by different windows cannot merge them without a shared frame, so nothing can be shared.',
    on: 'All drones are anchored to the same GNSS frame at the window and positioned sub-meter indoors. Camera, thermal and radar land in one live, globally referenced floor plan.',
  },
];

export const OUTRO = [
  {
    id: 'close', kind: 'close', nav: 'Close',
    kicker: `${BRAND.name} · ${BRAND.tagline}`, title: 'So every rescuer comes home.',
    note: `${TEAM.name} · ${BRAND.event}`,
    photo: STORY_PHOTO,
  },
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
      ['Numbers', 'TAM, SAM, SOM and the price are our own estimates. The simulation’s positions, errors and timings are illustrative.'],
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
