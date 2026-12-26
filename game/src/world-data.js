// The vale itself: one heightfield, five landmarks, a road that threads them
// together, and everything scattered across it. Pure data and math — the
// renderer and the player both read the ground through groundHeight().

import { clamp, hashNoise, lerp, smoothstep } from './random.js';

export const WORLD = {
  half: 620,          // the vale spans [-620, 620] on both axes
  waterLevel: 2.2,    // Mirror Lake surface height
  spawn: { x: 150, z: 120 },
};

/** Named places. Shrines are the courier's delivery stops, in route order. */
export const LANDMARKS = [
  { id: 'village', name: 'Hearthwick Village', kind: 'village', x: 185, z: 55 },
  { id: 'lighthouse', name: 'Gullspire Lighthouse', kind: 'lighthouse', x: -430, z: 330 },
  { id: 'windmill', name: 'Barleywind Mill', kind: 'windmill', x: 60, z: -300 },
  { id: 'arch', name: 'The Split Arch', kind: 'arch', x: -180, z: -160 },
  { id: 'tower', name: 'Emberwatch Tower', kind: 'tower', x: 420, z: -380 },
  { id: 'harbor', name: 'Lantern Harbor', kind: 'harbor', x: -330, z: 470 },
  { id: 'falls', name: 'Veilwater Falls', kind: 'falls', x: 470, z: 300 },
];

export const SHRINES = [
  { id: 'shrine-village', name: 'Hearthwick Shrine', x: 215, z: 20, landmark: 'village' },
  { id: 'shrine-mill', name: 'Barleywind Shrine', x: 95, z: -265, landmark: 'windmill' },
  { id: 'shrine-arch', name: 'Split Arch Shrine', x: -145, z: -125, landmark: 'arch' },
  { id: 'shrine-lake', name: 'Mirror Lake Shrine', x: -215, z: 205, landmark: 'lighthouse' },
  { id: 'shrine-tower', name: 'Emberwatch Shrine', x: 385, z: -345, landmark: 'tower' },
];

/** The courier road: a Catmull-Rom spline through the vale's named places. */
export const ROAD_POINTS = [
  [150, 150], [190, 60], [150, -60], [110, -180], [80, -285],
  [-40, -250], [-160, -150], [-215, -20], [-230, 130], [-215, 215],
  [-320, 300], [-420, 335], [-360, 440], [-180, 470], [40, 430],
  [240, 380], [420, 310], [455, 120], [430, -80], [405, -260], [390, -350],
];

function gaussian(x, z, cx, cz, radius, height) {
  const dx = x - cx, dz = z - cz;
  return height * Math.exp(-(dx * dx + dz * dz) / (radius * radius));
}

/** Rolling hills, a lake basin, flat village green, and rim mountains. */
export function groundHeight(x, z) {
  let h = 7
    + 5.5 * Math.sin(x * 0.008 + 1.7) * Math.cos(z * 0.007 - 0.6)
    + 3.2 * Math.sin(x * 0.021 - z * 0.013)
    + 1.4 * Math.cos(z * 0.033 + x * 0.011);
  h += gaussian(x, z, 470, 300, 190, 46);    // Veilwater cliff
  h += gaussian(x, z, 430, -390, 210, 40);   // Emberwatch rise
  h += gaussian(x, z, -450, -330, 240, 44);  // south-west highlands
  h += gaussian(x, z, -180, -170, 150, 22);  // Split Arch knoll
  h += gaussian(x, z, 60, -310, 170, 16);    // Barleywind hill
  h -= gaussian(x, z, -300, 300, 215, 15);   // Mirror Lake basin
  h -= gaussian(x, z, -390, 520, 260, 12);   // harbor bay
  // Flatten the village green and the harbor quay so buildings sit level.
  const village = smoothstep(120, 45, Math.hypot(x - 185, z - 55));
  h = lerp(h, 8.5, village * 0.92);
  const quay = smoothstep(95, 40, Math.hypot(x + 330, z - 470));
  h = lerp(h, 4.6, quay * 0.9);
  // Rim mountains close the world in every direction.
  const rim = Math.max(Math.abs(x), Math.abs(z));
  h += smoothstep(470, 640, rim) ** 2 * 95;
  return h;
}

export function isWater(x, z) {
  return groundHeight(x, z) < WORLD.waterLevel;
}

/** Distance to the road spline, sampled — used to paint the dirt track. */
const roadSamples = (() => {
  const pts = [];
  const P = ROAD_POINTS;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let t = 0; t < 1; t += 0.04) {
      const t2 = t * t, t3 = t2 * t;
      pts.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return pts;
})();

/** The sampled road centreline, for painting the dirt ribbon with ruts. */
export function roadCenterline() {
  return roadSamples;
}

export function roadDistance(x, z) {
  let best = Infinity;
  for (const [rx, rz] of roadSamples) {
    const d = (x - rx) ** 2 + (z - rz) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

export function nearestRoadPoint(x, z) {
  let best = Infinity, point = roadSamples[0];
  for (const p of roadSamples) {
    const d = (x - p[0]) ** 2 + (z - p[1]) ** 2;
    if (d < best) { best = d; point = p; }
  }
  return point;
}

/** Biome colour for a terrain vertex, before sun shading and fog. */
export function terrainColor(x, z, h, slope) {
  const n = hashNoise(Math.round(x / 9), Math.round(z / 9));
  let r, g, b;
  if (h < WORLD.waterLevel + 0.7) { r = 0.85; g = 0.74; b = 0.52; }            // shore sand
  else if (h > 52) { r = 0.93; g = 0.95; b = 0.98; }                            // snowcap
  else if (slope > 0.55 || h > 38) { r = 0.52; g = 0.50; b = 0.54; }            // bare rock
  else {
    const dry = smoothstep(14, 34, h);
    r = lerp(0.20, 0.58, dry); g = lerp(0.58, 0.60, dry); b = lerp(0.22, 0.28, dry);
    // Patchwork farm fields in the low vale: wheat gold, lavender, deep
    // clover and young green blocks, so the land reads worked and vast.
    const field = hashNoise(Math.round(x / 118) * 3 + 11, Math.round(z / 118) * 5 - 7);
    if (h < 27) {
      if (field > 0.80) { r = 0.88; g = 0.68; b = 0.30; }                       // wheat
      else if (field > 0.68) { r = 0.56; g = 0.46; b = 0.78; }                  // lavender
      else if (field > 0.52) { r = 0.16; g = 0.50; b = 0.26; }                  // clover
      else if (field < 0.16) { r = 0.42; g = 0.72; b = 0.30; }                  // young crop
    }
    // Broad two-tone meadow drifts so the grass reads as fields, not a slab.
    const drift = hashNoise(Math.round(x / 46), Math.round(z / 46));
    if (drift > 0.62) { r = lerp(r, 0.44, 0.40); g = lerp(g, 0.70, 0.40); b = lerp(b, 0.24, 0.40); }
    else if (drift < 0.30) { r = lerp(r, 0.16, 0.40); g = lerp(g, 0.46, 0.40); b = lerp(b, 0.28, 0.40); }
    if (n > 0.82) { r = 0.40; g = 0.70; b = 0.26; }                             // meadow patches
  }
  // Dirt track under the painted ribbon: pale crown, darker worn edges.
  const roadDist = roadDistance(x, z);
  const road = smoothstep(8.5, 4.6, roadDist);
  if (road > 0 && h > WORLD.waterLevel + 0.4) {
    const crown = smoothstep(4.6, 1.6, roadDist);
    const dirt = [lerp(0.58, 0.78, crown), lerp(0.45, 0.63, crown), lerp(0.30, 0.42, crown)];
    r = lerp(r, dirt[0], road * 0.88); g = lerp(g, dirt[1], road * 0.88); b = lerp(b, dirt[2], road * 0.88);
  }
  const shade = 0.92 + n * 0.16;
  return [clamp(r * shade, 0, 1), clamp(g * shade, 0, 1), clamp(b * shade, 0, 1)];
}

/** Deterministic scatter: pine forest, round trees, rocks, flower drifts. */
export function scatterProps() {
  const trees = [], rocks = [], flowers = [], bushes = [];
  for (let gx = -600; gx <= 600; gx += 17) {
    for (let gz = -600; gz <= 600; gz += 17) {
      const jx = gx + hashNoise(gx, gz) * 13, jz = gz + hashNoise(gz, gx) * 13;
      const h = groundHeight(jx, jz);
      const roll = hashNoise(gx * 3 + 7, gz * 5 - 2);
      const nearRoad = roadDistance(jx, jz) < 15;
      const inVillage = Math.hypot(jx - 185, jz - 55) < 88;
      const inClearing = Math.hypot(jx - WORLD.spawn.x, jz - WORLD.spawn.z) < 30
        || SHRINES.some((sh) => Math.hypot(jx - sh.x, jz - sh.z) < 20);
      if (h > WORLD.waterLevel + 1.2 && h < 46 && !nearRoad && !inVillage && !inClearing && roll < 0.49) {
        trees.push({
          x: jx, z: jz, h, pine: roll < 0.32,
          size: 0.8 + hashNoise(gx, gz * 2) * 0.9,
          lean: hashNoise(gz, gx * 2) * 0.5,          // autumn band for round trees
          tint: hashNoise(gx * 7 + 3, gz * 3 - 5),    // per-tree foliage variation
        });
      } else if (h > WORLD.waterLevel + 0.5 && roll > 0.93) {
        rocks.push({ x: jx, z: jz, h, size: 0.7 + roll * 2.2, seed: roll * 40 });
      }
      if (h > WORLD.waterLevel + 1 && h < 26 && hashNoise(gx - 31, gz + 17) > 0.72) {
        flowers.push({ x: jx, z: jz, h, hue: hashNoise(gx + 5, gz - 9) });
      }
      // Berry bushes and fern clumps fill the middle layer between grass
      // and canopy, especially along the road where the courier rides.
      if (h > WORLD.waterLevel + 0.8 && h < 40 && !inVillage
        && hashNoise(gx * 7 - 13, gz * 11 + 4) > 0.66) {
        bushes.push({ x: jx, z: jz, h, seed: hashNoise(gx - 3, gz + 19) });
      }
    }
  }
  return { trees, rocks, flowers, bushes };
}

/** Firefly motes drifting over meadows and the lake shore, collected for score. */
export function scatterFireflies(random) {
  const motes = [];
  while (motes.length < 60) {
    const x = (random() * 2 - 1) * 520, z = (random() * 2 - 1) * 520;
    const h = groundHeight(x, z);
    if (h < WORLD.waterLevel - 1 || h > 34) continue;
    motes.push({ x, z, y: Math.max(h, WORLD.waterLevel) + 2.4, phase: random() * 6.28, taken: false });
  }
  return motes;
}
