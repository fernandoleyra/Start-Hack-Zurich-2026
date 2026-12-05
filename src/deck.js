// Everything the audience reads before the demo starts. Edit this file only:
// the order of INTRO is the order on stage.
//
// Team photos: drop square images into public/team/ as 1.jpg, 2.jpg, 3.jpg, 4.jpg.
// Until a photo exists the card shows the member's initials.

export const TEAM = {
  name: 'Team Basil',
  members: [
    { name: 'Name Surname', title: 'Role', photo: './team/1.jpg' },
    { name: 'Name Surname', title: 'Role', photo: './team/2.jpg' },
    { name: 'Name Surname', title: 'Role', photo: './team/3.jpg' },
    { name: 'Name Surname', title: 'Role', photo: './team/4.jpg' },
  ],
};

export const INTRO = [
  {
    id: 'story', kind: 'story', nav: 'Story',
    // The story is told, not read. The screen stays almost empty for 20 seconds.
    line: 'Inside a burning building, nobody knows where you are.',
    seconds: 20,
  },
  {
    id: 'team', kind: 'team', nav: 'Team',
    kicker: 'We are', title: TEAM.name,
  },
  {
    id: 'problem', kind: 'stats', nav: 'Problem',
    kicker: 'The problem', title: 'The map stops at the door.',
    body: 'Outside, everything has a position. Inside, a crew works from an address and a radio.',
    stats: [
      { n: '89', l: 'firefighters died on duty in the US in 2023', s: 'NFPA' },
      { n: '32', l: 'of them on the fireground', s: 'NFPA' },
      { n: '20+', l: 'died lost or disoriented inside a burning building, 1997 to 2001', s: 'NIOSH review' },
    ],
  },
  {
    id: 'market', kind: 'market', nav: 'Opportunity',
    kicker: 'The opportunity', title: 'Every firefighter who goes inside.',
    stats: [
      { n: '372 400', l: 'professional firefighters in the EU, 2025', s: 'Eurostat' },
      { n: '1.2 M', l: 'fire department personnel in the US, 2024', s: 'USFA registry' },
      { n: '$328 bn', l: 'total cost of fire in the US per year, 1.9 % of GDP', s: 'NFPA, 2014' },
    ],
    model: {
      label: 'Our model',
      line: 'Module on the breathing apparatus + subscription per firefighter per year',
      sum: '€600 × 372 400 = €223 M per year',
      note: 'EU professionals only. The €600 price is our assumption.',
    },
    steps: ['Hazmat and industrial brigades', 'Building fires', 'Earthquakes and rubble'],
    payers: 'Paid by municipalities and cantons, industrial fire brigades, insurers.',
  },
  {
    id: 'idea', kind: 'idea', nav: 'Idea',
    kicker: 'What if positioning worked everywhere?', title: 'One map. No drift.',
    off: 'Today every drone builds its own map, and every one of them drifts. The maps never line up, so nothing can be shared.',
    on: 'When every drone knows where it is, camera, thermal and radar are written straight into one map. One shared memory for the whole crew.',
  },
];

// Shown in the Assumptions dialog.
export const ASSUMPTIONS = [
  ['Simulated', 'This is a scripted simulation. Positions, errors and timings are illustrative, not measured.'],
  ['Through walls', 'UWB ranging through reinforced concrete is not solved. We assume line of sight to at least one parked drone per room or stairwell, and inertial tracking in between.'],
  ['Outdoors', 'RTK GNSS at centimetre level under open sky is available today.'],
  ['Drone flight indoors', 'Autonomous flight in smoke relies on radar and thermal imaging. We assume it works in light to medium smoke.'],
  ['Price', 'The price per firefighter is our assumption and has not been tested with buyers.'],
];

export const SOURCES = [
  ['NFPA: firefighter fatalities in the US, 2023', 'https://firerescue1.com/nfpa/nfpa-report-89-firefighters-died-on-duty-in-2023'],
  ['NIOSH: firefighters lost or disoriented in structure fires', 'https://stacks.cdc.gov/view/cdc/181198'],
  ['Eurostat figures for 2025, as reported by The Brussels Times', 'https://www.brusselstimes.com/2265529/eu-employed-372400-professional-firefighters-in-2025'],
  ['USFA: National Fire Department Registry summary, 2024', 'https://www.usfa.fema.gov/downloads/pdf/registry-summary-2024.pdf'],
  ['NFPA: total cost of fire in the US', 'https://www.iafc.org/iCHIEFS/iCHIEFS-article/total-cost-of-fire-up-38-from-1980-nfpa-reports-328-billion-impact-of-fire'],
];
