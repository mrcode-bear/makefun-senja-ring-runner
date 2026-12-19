// Senja valley: deterministic terrain, the home runway and the ring courses.
// World units are metres. x east, z north, y up. The runway lies along z at x = 0.

export const RUNWAY = { halfWidth: 23, halfLength: 420, heading: 0 };

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Rolling hills with a river valley carved through them, flattened at the strip.
export function terrainHeight(x, z) {
  const riverX = Math.sin(z * 0.0016) * 520 + Math.sin(z * 0.00043) * 300;
  const riverDist = Math.abs(x - riverX);
  let h = 90
    + Math.sin(x * 0.0011 + 1.7) * 130
    + Math.cos(z * 0.0009 - 0.6) * 110
    + Math.sin((x + z) * 0.0028) * 46
    + Math.sin(x * 0.006) * Math.cos(z * 0.005) * 22;
  h += Math.max(0, Math.abs(x) - 1500) * 0.16;          // valley walls
  h += Math.max(0, Math.abs(z) - 2600) * 0.10;
  const valley = clamp(riverDist / 420, 0, 1);
  h = lerp(14, h, valley * valley * (3 - 2 * valley));  // smoothstep into the river
  const strip = clamp(Math.max(Math.abs(x) / 300, Math.abs(z) / 1150), 0, 1);
  h = lerp(0, h, strip * strip * (3 - 2 * strip));      // airfield plateau
  return h;
}

export function riverCenterX(z) {
  return Math.sin(z * 0.0016) * 520 + Math.sin(z * 0.00043) * 300;
}

export function onRunway(x, z) {
  return Math.abs(x) <= RUNWAY.halfWidth && Math.abs(z) <= RUNWAY.halfLength;
}

// Three sorties. Each is a list of rings to thread, then a landing back home.
export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Ring Run',
    brief: 'Thread 6 rings over the river, then land on runway 36.',
    fuel: 100,
    rings: [
      [120, 150, 900], [420, 190, 1500], [180, 240, 2150],
      [-260, 210, 2600], [-520, 160, 1900], [-240, 130, 1100],
    ],
  },
  {
    id: 'canyon-mail',
    name: 'Canyon Mail',
    brief: 'Low and fast: 7 rings hugging the valley walls.',
    fuel: 82,
    rings: [
      [-700, 170, 700], [-1150, 260, 1500], [-900, 330, 2350],
      [-200, 300, 3000], [650, 280, 2700], [1150, 220, 1800], [700, 150, 900],
    ],
  },
  {
    id: 'sunset-landing',
    name: 'Sunset Landing',
    brief: 'A short evening circuit. Grease the landing, mind the fuel.',
    fuel: 46,
    rings: [
      [0, 170, 1250], [560, 230, 1750], [240, 260, 2450], [-420, 190, 1700],
    ],
  },
];

export function makeRings(mission) {
  return mission.rings.map(([x, y, z], i) => ({
    x, y, z, radius: 34, index: i, taken: false,
  }));
}

// Scattered pines and farmhouses, seeded so every visit sees the same valley.
export function makeScenery() {
  const items = [];
  let seed = 987654321;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 900; i++) {
    const x = (rnd() - 0.5) * 5600;
    const z = (rnd() - 0.5) * 6400;
    if (Math.abs(x) < 190 && Math.abs(z) < 700) continue;      // keep the field clear
    if (Math.abs(x - riverCenterX(z)) < 90) continue;           // not in the river
    items.push({ x, z, kind: rnd() < 0.86 ? 'pine' : 'house', s: 0.7 + rnd() * 0.9, hue: rnd() });
  }
  return items;
}

export function makeClouds() {
  const clouds = [];
  let seed = 13579;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (rnd() - 0.5) * 7000,
      y: 780 + rnd() * 560,
      z: (rnd() - 0.5) * 7600,
      w: 260 + rnd() * 480,
      warm: rnd(),
    });
  }
  return clouds;
}
