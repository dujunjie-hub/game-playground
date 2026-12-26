// The vale's named places, built from engine primitives: a clock-tower village,
// a striped lighthouse, a turning windmill, a split stone arch, a watchtower,
// a lantern harbor and a waterfall cliff. Each pulls the eye from far away.

import { shade } from './engine3d.js';
import { WORLD, groundHeight } from './world-data.js';
import { hashNoise } from './random.js';

const WALLS = [[0.97, 0.90, 0.74], [0.95, 0.80, 0.60], [0.90, 0.86, 0.78], [0.96, 0.74, 0.56], [0.88, 0.82, 0.90]];
const ROOFS = [[0.74, 0.28, 0.20], [0.48, 0.30, 0.56], [0.10, 0.46, 0.54], [0.84, 0.46, 0.20], [0.30, 0.36, 0.62]];
const TIMBER = [0.42, 0.30, 0.20];
const STONE = [0.62, 0.62, 0.66];
const WINDOW_GLOW = [1.0, 0.78, 0.42];

function house(scene, x, z, yaw, scale, seed, dusk, baseY, time = 0) {
  const y = baseY ?? groundHeight(x, z);
  const wall = WALLS[Math.floor(hashNoise(seed, 3) * WALLS.length)];
  const roof = ROOFS[Math.floor(hashNoise(seed, 9) * ROOFS.length)];
  const w = 11 * scale, d = 13 * scale, h = 8 * scale;
  scene.box(x, y - 0.4, z, w, h, d, wall, yaw);
  scene.roof(x, y + h - 0.4, z, w * 1.22, 5.6 * scale, d * 1.14, roof, yaw);
  scene.box(x, y + h + 2.6 * scale, z - d * 0.22, 1.6 * scale, 3.4 * scale, 1.6 * scale, STONE, yaw);
  // Chimney smoke: three soft puffs forever curling into the vale air.
  for (let i = 0; i < 3; i++) {
    const phase = (time * 0.14 + hashNoise(seed, i * 7) + i / 3) % 1;
    const px = x + Math.sin(phase * 5 + seed) * 1.6 + phase * 5.5;
    const py = y + h + 5.4 * scale + phase * 9;
    const pr = (0.75 + phase * 1.7) * scale;
    scene.blob(px, py, z - d * 0.22, pr, pr * 0.66, pr,
      [0.94, 0.93, 0.96], { alpha: 0.20 * (1 - phase), flat: true });
  }
  // Door and windows on the street face, lit warm as dusk falls.
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const face = (lx, ly) => [x + lx * c + (d / 2 + 0.06) * s, y + ly, z - lx * s + (d / 2 + 0.06) * c];
  const door = face(0, 0), doorTop = face(0, 4.6 * scale);
  const doorL = face(-1.3 * scale, 0), doorR = face(1.3 * scale, 0);
  scene.quad(doorL, doorR, [doorTop[0] + (doorR[0] - door[0]), doorTop[1], doorTop[2] + (doorR[2] - door[2])],
    [doorTop[0] + (doorL[0] - door[0]), doorTop[1], doorTop[2] + (doorL[2] - door[2])], TIMBER, { flat: true });
  // Timber framing on the street face: corner posts and a cross beam.
  for (const lx of [-w / 2 + 0.4, w / 2 - 0.4]) {
    const a = face(lx - 0.45 * scale, 0), b = face(lx + 0.45 * scale, 0);
    const a2 = face(lx - 0.45 * scale, h), b2 = face(lx + 0.45 * scale, h);
    scene.quad(a, b, b2, a2, TIMBER, { flat: true });
  }
  {
    const a = face(-w / 2, h - 0.9 * scale), b = face(w / 2, h - 0.9 * scale);
    const a2 = face(-w / 2, h - 0.1 * scale), b2 = face(w / 2, h - 0.1 * scale);
    scene.quad(a, b, b2, a2, TIMBER, { flat: true });
  }
  for (const lx of [-3.2 * scale, 3.2 * scale]) {
    const a = face(lx - 0.9 * scale, 3.4 * scale), b = face(lx + 0.9 * scale, 3.4 * scale);
    const a2 = face(lx - 0.9 * scale, 5.6 * scale), b2 = face(lx + 0.9 * scale, 5.6 * scale);
    scene.quad(a, b, b2, a2, WINDOW_GLOW, { flat: true, glow: 0.30 + dusk * 0.80 });
    // Shutters and a flower box under every lit window.
    for (const side of [-1, 1]) {
      const sx = lx + side * 1.45 * scale;
      const sa = face(sx - 0.5 * scale, 3.3 * scale), sb = face(sx + 0.5 * scale, 3.3 * scale);
      const sa2 = face(sx - 0.5 * scale, 5.7 * scale), sb2 = face(sx + 0.5 * scale, 5.7 * scale);
      scene.quad(sa, sb, sb2, sa2, roof, { flat: true });
    }
    const fa = face(lx - 1.3 * scale, 2.55 * scale), fb = face(lx + 1.3 * scale, 2.55 * scale);
    const fa2 = face(lx - 1.3 * scale, 3.3 * scale), fb2 = face(lx + 1.3 * scale, 3.3 * scale);
    scene.quad(fa, fb, fb2, fa2, [0.24, 0.52, 0.28], { flat: true });
    for (let i = 0; i < 3; i++) {
      const fp = face(lx + (i - 1) * 0.95 * scale, 3.45 * scale);
      scene.blob(fp[0], fp[1], fp[2], 0.42 * scale, 0.42 * scale, 0.42 * scale,
        i % 2 ? [0.95, 0.50, 0.58] : [0.98, 0.82, 0.36], { flat: true, glow: 0.15 });
    }
  }
  if (dusk > 0.25) scene.glow(x, y + 4.5 * scale, z, 13 * scale, [1, 0.72, 0.38], 0.16 * dusk);
}

export function buildVillage(scene, time, dusk) {
  const cx = 185, cz = 55;
  // Clock tower at the green's heart — the village's exclamation mark.
  const ty = groundHeight(cx, cz);
  scene.box(cx, ty - 0.5, cz, 13, 34, 13, [0.93, 0.85, 0.70]);
  scene.box(cx, ty + 17, cz, 14.2, 1.6, 14.2, TIMBER);
  scene.box(cx, ty + 33.5, cz, 15.5, 3, 15.5, TIMBER);
  scene.cone(cx, ty + 36.5, cz, 11.5, 13, [0.14, 0.42, 0.52], 4);
  // Arched glowing windows up the tower shaft and festival banners.
  for (const wy of [9, 16, 23]) {
    scene.blob(cx, ty + wy, cz + 6.6, 1.5, 2.3, 0.5, WINDOW_GLOW, { flat: true, glow: 0.35 + dusk * 0.7 });
  }
  for (const side of [-1, 1]) {
    const wave = Math.sin(time * 3.4 + side) * 0.7;
    scene.quad([cx + side * 6.8, ty + 33, cz + 4], [cx + side * 9.6, ty + 32.4 + wave, cz + 4],
      [cx + side * 9.6, ty + 26.5 + wave, cz + 4], [cx + side * 6.8, ty + 27, cz + 4],
      side < 0 ? [0.84, 0.34, 0.24] : [0.10, 0.50, 0.56], { flat: true });
  }
  scene.cylinder(cx, ty + 49, cz, 0.5, 0.5, 6, TIMBER, 5);
  scene.blob(cx, ty + 56, cz, 1.7, 1.7, 1.7, [0.95, 0.72, 0.30], { glow: 0.3 });
  // Clock face toward the road, hands turning with the day.
  const faceY = ty + 27, faceZ = cz + 6.6;
  scene.blob(cx, faceY, faceZ - 0.15, 5.3, 5.3, 0.5, [0.85, 0.62, 0.28], { flat: true, glow: 0.18 });
  scene.blob(cx, faceY, faceZ, 4.6, 4.6, 0.5, [0.99, 0.96, 0.88], { flat: true, glow: 0.12 });
  const hourAngle = (time * Math.PI * 2) - Math.PI / 2;
  scene.quad([cx - 0.35, faceY, faceZ + 0.4], [cx + 0.35, faceY, faceZ + 0.4],
    [cx + Math.cos(hourAngle) * 3.4 + 0.35, faceY + Math.sin(hourAngle) * 3.4, faceZ + 0.4],
    [cx + Math.cos(hourAngle) * 3.4 - 0.35, faceY + Math.sin(hourAngle) * 3.4, faceZ + 0.4],
    [0.16, 0.16, 0.22], { flat: true });
  scene.label(cx, ty + 62, cz, 'Hearthwick Village');
  // Houses ring the green in two streets.
  const plots = [
    [-38, -30, 0.4], [-44, 6, 1.2], [-36, 38, 2.4], [-8, 52, 3.0], [26, 48, 3.6],
    [44, 22, 4.4], [46, -16, 5.2], [30, -44, 5.9], [-4, -52, 0.1], [-58, -52, 0.8],
    [62, 44, 4.0], [-64, 30, 1.8], [58, -48, 5.5], [-52, 64, 2.8],
    [-84, -18, 1.1], [82, -6, 4.9], [14, 78, 3.3], [-30, -76, 0.5], [76, 66, 3.9],
  ];
  plots.forEach(([dx, dz, yaw], i) => house(scene, cx + dx, cz + dz, yaw, 0.85 + hashNoise(i, 21) * 0.5, i * 7 + 1, dusk, undefined, time));
  // Market stalls with striped awnings and lantern poles around the green.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.5;
    const x = cx + Math.sin(a) * 24, z = cz + Math.cos(a) * 24, y = groundHeight(x, z);
    scene.box(x, y, z, 7, 3.2, 5, TIMBER, a);
    scene.roof(x, y + 4.6, z, 8.6, 2.6, 6.4, i % 2 ? [0.78, 0.36, 0.30] : [0.94, 0.88, 0.76], a);
    scene.glow(x, y + 5.4, z, 8, [1, 0.74, 0.4], 0.10 + dusk * 0.3);
  }
  lampPosts(scene, cx, cz, 30, 6, dusk);
  // Festival bunting strung between the lamp posts around the green.
  const flagColors = [[0.88, 0.36, 0.26], [0.98, 0.76, 0.32], [0.10, 0.56, 0.60], [0.56, 0.42, 0.80]];
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2;
    const p0 = [cx + Math.sin(a0) * 30, cz + Math.cos(a0) * 30];
    const p1 = [cx + Math.sin(a1) * 30, cz + Math.cos(a1) * 30];
    for (let f = 1; f < 7; f++) {
      const t = f / 7;
      const fx = p0[0] + (p1[0] - p0[0]) * t, fz = p0[1] + (p1[1] - p0[1]) * t;
      const fy = groundHeight(fx, fz) + 8.3 - Math.sin(t * Math.PI) * 1.9
        + Math.sin(time * 4 + f + i * 3) * 0.22;
      scene.tri([fx - 1.15, fy, fz], [fx + 1.15, fy, fz], [fx, fy - 2.3, fz],
        flagColors[(f + i) % 4], { flat: true, glow: 0.10 });
    }
  }
  // The village well and picket fences along the green's edge.
  const wellY = groundHeight(cx + 13, cz + 15);
  scene.cylinder(cx + 13, wellY, cz + 15, 3.4, 3.1, 2.6, STONE, 9);
  scene.cylinder(cx + 13, wellY + 2.4, cz + 15, 2.7, 2.7, 0.5, [0.16, 0.42, 0.66], 9, { flat: true, glow: 0.15 });
  scene.roof(cx + 13, wellY + 6.4, cz + 15, 8.4, 2.8, 7.2, [0.74, 0.28, 0.20], 0.4);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    if (Math.abs(Math.sin(a)) < 0.22 && Math.cos(a) > 0) continue; // road gap
    const fx = cx + Math.sin(a) * 37, fz = cz + Math.cos(a) * 37;
    scene.box(fx, groundHeight(fx, fz), fz, 0.55, 3.1, 0.55, [0.94, 0.90, 0.80], a);
  }
}

export function lampPosts(scene, cx, cz, radius, count, dusk) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const x = cx + Math.sin(a) * radius, z = cz + Math.cos(a) * radius;
    const y = groundHeight(x, z);
    scene.cylinder(x, y, z, 0.32, 0.24, 7.5, [0.22, 0.22, 0.28], 6);
    scene.blob(x, y + 8.1, z, 0.95, 1.15, 0.95, [1, 0.80, 0.45], { glow: 0.35 + dusk * 0.6, flat: true });
    scene.glow(x, y + 8.1, z, 10 + dusk * 12, [1, 0.72, 0.36], 0.12 + dusk * 0.34);
  }
}

export function buildLighthouse(scene, time, dusk) {
  const x = -430, z = 330;
  // The tower stands on a stone footing in the lake shallows, clear of the water.
  const y = Math.max(groundHeight(x, z), WORLD.waterLevel - 1.2);
  scene.cylinder(x, y - 2, z, 13, 11, 5, STONE, 10);
  const bands = [[0.94, 0.92, 0.88], [0.78, 0.30, 0.26], [0.94, 0.92, 0.88], [0.78, 0.30, 0.26], [0.94, 0.92, 0.88]];
  bands.forEach((color, i) => {
    scene.cylinder(x, y + 3 + i * 11, z, 8.6 - i * 0.85, 7.8 - i * 0.85, 11, color, 11);
  });
  scene.cylinder(x, y + 58, z, 6.4, 6.4, 2.4, [0.24, 0.26, 0.34], 11);
  scene.cylinder(x, y + 60.4, z, 4.4, 4.4, 6.5, [1, 0.84, 0.5], 9, { glow: 0.5 + dusk * 0.7, flat: true });
  scene.cone(x, y + 66.9, z, 6.2, 7.5, [0.30, 0.34, 0.46], 9);
  // The rotating beam: a bright core inside a translucent wedge, sweeping
  // the lake at dusk — visible across the whole vale, as a beam should be.
  if (dusk > 0.08) {
    const a = time * 0.55;
    const tip = [x, y + 63.5, z];
    const far = (ang, drop) => [x + Math.sin(ang) * 310, y + 30 + drop, z + Math.cos(ang) * 310];
    scene.tri(tip, far(a - 0.105, -16), far(a + 0.105, -16), [1, 0.88, 0.55], { alpha: 0.10 * dusk, flat: true, glow: 0.28 });
    scene.tri(tip, far(a - 0.045, -10), far(a + 0.045, -10), [1, 0.92, 0.66], { alpha: 0.22 * dusk, flat: true, glow: 0.45 });
    scene.tri(tip, far(a + Math.PI - 0.09, -16), far(a + Math.PI + 0.09, -16), [1, 0.88, 0.55], { alpha: 0.10 * dusk, flat: true, glow: 0.28 });
  }
  scene.glow(x, y + 63.5, z, 38 + dusk * 54, [1, 0.82, 0.46], 0.15 + dusk * 0.30);
  house(scene, x + 24, z + 12, 2.2, 0.9, 41, dusk, Math.max(groundHeight(x + 24, z + 12), WORLD.waterLevel + 0.4), time);
  scene.label(x, y + 82, z, 'Gullspire Lighthouse');
}

export function buildWindmill(scene, time, dusk) {
  const x = 60, z = -300, y = groundHeight(x, z);
  scene.cylinder(x, y - 1, z, 11, 7.5, 30, [0.90, 0.84, 0.72], 10);
  scene.cone(x, y + 29, z, 9.6, 10, [0.66, 0.34, 0.22], 10);
  scene.box(x, y, z + 10.4, 4.4, 7, 1, TIMBER);
  // Four lattice sails turning in the valley wind, facing the road.
  const hub = [x, y + 27, z + 9.2];
  for (let i = 0; i < 4; i++) {
    const a = time * 0.7 + i * Math.PI / 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    const px = -dy, py = dx;
    const tip = [hub[0] + dx * 21, hub[1] + dy * 21, hub[2]];
    const mid = [hub[0] + dx * 6, hub[1] + dy * 6, hub[2]];
    scene.quad(
      [mid[0] + px * 0.5, mid[1] + py * 0.5, hub[2]],
      [mid[0] - px * 0.5, mid[1] - py * 0.5, hub[2]],
      [tip[0] - px * 0.5, tip[1] - py * 0.5, hub[2]],
      [tip[0] + px * 0.5, tip[1] + py * 0.5, hub[2]], TIMBER, { flat: true });
    scene.quad(
      [hub[0] + dx * 8 + px * 0.6, hub[1] + dy * 8 + py * 0.6, hub[2] - 0.2],
      [hub[0] + dx * 8 + px * 5.4, hub[1] + dy * 8 + py * 5.4, hub[2] - 0.2],
      [hub[0] + dx * 20 + px * 5.4, hub[1] + dy * 20 + py * 5.4, hub[2] - 0.2],
      [hub[0] + dx * 20 + px * 0.6, hub[1] + dy * 20 + py * 0.6, hub[2] - 0.2],
      [0.96, 0.92, 0.82], { flat: true });
  }
  scene.blob(hub[0], hub[1], hub[2] + 0.8, 1.8, 1.8, 1.2, TIMBER);
  // Wheat-gold field rows below the mill.
  for (let i = 0; i < 26; i++) {
    const fx = x - 70 + hashNoise(i, 4) * 140, fz = z + 34 + hashNoise(i, 8) * 66;
    const fy = groundHeight(fx, fz);
    scene.cone(fx, fy, fz, 3.4, 3.2, [0.86, 0.70, 0.34], 6);
  }
  // Round hay bales and a split-rail fence across the wheat field.
  for (let i = 0; i < 7; i++) {
    const hx = x - 58 + hashNoise(i, 23) * 118, hz = z + 46 + hashNoise(i, 29) * 58;
    const hy = groundHeight(hx, hz);
    scene.cylinder(hx, hy + 0.2, hz, 3.1, 3.1, 3.6, [0.90, 0.72, 0.34], 9);
    scene.blob(hx, hy + 4.0, hz, 3.0, 0.8, 3.0, [0.96, 0.80, 0.42]);
  }
  for (let i = 0; i < 12; i++) {
    const fx = x - 66 + i * 11, fz = z + 40 + Math.sin(i * 0.8) * 3;
    scene.box(fx, groundHeight(fx, fz), fz, 0.7, 3.6, 0.7, TIMBER, 0.2);
    if (i < 11) {
      const gx = fx + 5.5, gz = fz + Math.sin((i + 1) * 0.8) * 1.5;
      scene.box(gx, groundHeight(gx, gz) + 2.2, gz, 11, 0.55, 0.55, [0.56, 0.42, 0.28], Math.PI / 2 + 0.06);
    }
  }
  scene.label(x, y + 52, z, 'Barleywind Mill');
}

export function buildArch(scene, dusk) {
  const x = -180, z = -160, y = groundHeight(x, z);
  const rock = [0.58, 0.54, 0.52];
  // Two leaning pillars and a cracked lintel — the road passes beneath.
  scene.box(x - 15, y - 2, z, 11, 34, 13, rock, 0.16);
  scene.box(x + 15, y - 2, z, 11, 38, 13, shade(rock, 0.92), -0.12);
  scene.box(x - 8, y + 31, z, 24, 8, 13.5, shade(rock, 1.04), 0.05);
  scene.box(x + 13, y + 34, z, 17, 7, 13.5, shade(rock, 0.96), -0.14);
  scene.blob(x - 26, y + 2, z + 9, 6, 4.5, 5, shade(rock, 0.85));
  scene.blob(x + 27, y + 1.5, z - 7, 5, 3.6, 4.4, shade(rock, 0.9));
  scene.blob(x, y + 41, z, 2.2, 2.6, 2.2, [0.42, 0.62, 0.34]);
  scene.glow(x, y + 20, z, 30, [0.65, 0.85, 1], 0.05 + dusk * 0.14);
  scene.label(x, y + 52, z, 'The Split Arch');
}

export function buildWatchtower(scene, time, dusk) {
  const x = 420, z = -380, y = groundHeight(x, z);
  scene.cylinder(x, y - 3, z, 14, 10.5, 44, [0.66, 0.62, 0.60], 10);
  scene.cylinder(x, y + 41, z, 13.4, 13.4, 3.4, [0.50, 0.46, 0.46], 10);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    scene.box(x + Math.sin(a) * 12.4, y + 44.4, z + Math.cos(a) * 12.4, 3.4, 4.4, 3.4, [0.56, 0.52, 0.52], a);
  }
  scene.cone(x, y + 47, z, 11, 15, [0.40, 0.30, 0.40], 8);
  // Ember brazier on the parapet, banner snapping in the wind.
  scene.blob(x, y + 45.6, z + 9, 2.6, 1.8, 2.6, [1, 0.55, 0.22], { glow: 0.8, flat: true });
  scene.glow(x, y + 46, z + 9, 34 + dusk * 40, [1, 0.58, 0.24], 0.22 + dusk * 0.36);
  const wave = Math.sin(time * 3.2) * 1.6;
  scene.quad([x, y + 61, z], [x + 13, y + 59.4 + wave, z], [x + 13, y + 54.6 + wave, z], [x, y + 56, z],
    [0.78, 0.34, 0.26], { flat: true });
  scene.label(x, y + 72, z, 'Emberwatch Tower');
}

export function buildHarbor(scene, time, dusk) {
  const x = -330, z = 470, y = groundHeight(x, z);
  // Timber dock reaching into the bay, lantern string overhead.
  for (let i = 0; i < 7; i++) {
    const dz = i * 9;
    scene.box(x, 3.4, z + 14 + dz, 9, 0.9, 9.4, [0.55, 0.42, 0.30]);
    scene.cylinder(x - 4.6, 0.4, z + 14 + dz, 0.55, 0.55, 4.4, TIMBER, 6);
    scene.cylinder(x + 4.6, 0.4, z + 14 + dz, 0.55, 0.55, 4.4, TIMBER, 6);
  }
  for (let i = 0; i < 6; i++) {
    const lz = z + 16 + i * 11, sway = Math.sin(time * 1.6 + i) * 0.5;
    scene.blob(x + sway, 11.5 - Math.abs(i - 2.5) * 0.5, lz, 1.05, 1.3, 1.05,
      i % 2 ? [1, 0.62, 0.34] : [1, 0.82, 0.44], { glow: 0.55 + dusk * 0.6, flat: true });
    scene.glow(x + sway, 11.5, lz, 11 + dusk * 10, [1, 0.70, 0.36], 0.10 + dusk * 0.20);
  }
  // Two fishing boats bobbing at anchor, sails furled.
  for (const [bx, bz, yaw, hull] of [[-368, 528, 0.7, [0.55, 0.34, 0.24]], [-296, 548, -0.5, [0.32, 0.44, 0.52]]]) {
    const bob = Math.sin(time * 1.3 + bx) * 0.45;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (lx, ly, lz) => [bx + lx * c + lz * s, 2.6 + bob + ly, bz - lx * s + lz * c];
    scene.quad(pt(-3.4, 1.6, -11), pt(3.4, 1.6, -11), pt(2.2, -0.6, -6), pt(-2.2, -0.6, -6), hull);
    scene.quad(pt(3.4, 1.6, -11), pt(0, 2.4, 13), pt(0, 0.2, 8), pt(2.2, -0.6, -6), shade(hull, 0.9));
    scene.quad(pt(0, 2.4, 13), pt(-3.4, 1.6, -11), pt(-2.2, -0.6, -6), pt(0, 0.2, 8), shade(hull, 0.78));
    scene.cylinder(bx, 3.4 + bob, bz, 0.4, 0.3, 17, TIMBER, 6);
    scene.quad(pt(0.4, 16.4, 0), pt(0.4, 5.5, 0), pt(0.4, 6.5, -8.5), pt(0.4, 14.5, -5),
      [0.95, 0.90, 0.80], { flat: true });
    scene.blob(bx, 6.4 + bob, bz + 8, 0.9, 1.1, 0.9, [1, 0.80, 0.45], { glow: 0.6, flat: true });
  }
  house(scene, x - 30, z - 16, 0.9, 1.0, 61, dusk, undefined, time);
  house(scene, x + 30, z - 20, -0.7, 0.9, 67, dusk, undefined, time);
  house(scene, x + 4, z - 42, 0.1, 1.1, 71, dusk, undefined, time);
  scene.label(x, y + 30, z, 'Lantern Harbor');
}

export function buildFalls(scene, time, dusk) {
  const x = 470, z = 300;
  const topY = groundHeight(x, z);
  // Twin ribbons of falling water over the cliff face, mist at the plunge pool.
  for (const [dx, width, alpha] of [[-7, 9, 0.78], [6, 6.5, 0.66]]) {
    const segments = 7;
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments, t1 = (i + 1) / segments;
      const y0 = topY - 4 - t0 * 44, y1 = topY - 4 - t1 * 44;
      const zOff0 = -6 - t0 * 26, zOff1 = -6 - t1 * 26;
      const shimmer = 0.86 + 0.14 * Math.sin(time * 5 + i * 1.7 + dx);
      scene.quad(
        [x + dx - width / 2, y0, z + zOff0], [x + dx + width / 2, y0, z + zOff0],
        [x + dx + width / 2, y1, z + zOff1], [x + dx - width / 2, y1, z + zOff1],
        [0.72 * shimmer, 0.86 * shimmer, 0.98], { alpha, flat: true, glow: 0.08 });
    }
  }
  const poolY = groundHeight(x, z - 40);
  for (let i = 0; i < 5; i++) {
    const mx = x - 14 + i * 7, pulse = 0.8 + 0.25 * Math.sin(time * 2.2 + i * 1.9);
    scene.blob(mx, poolY + 4.5, z - 38, 8 * pulse, 3.6 * pulse, 6, [0.92, 0.96, 1], { alpha: 0.34, flat: true });
  }
  scene.label(x, topY + 16, z, 'Veilwater Falls');
}

/** A courier shrine: vermilion gate, stone lanterns, a beacon when unlit. */
export function buildShrine(scene, shrine, lit, isTarget, time, dusk) {
  const { x, z } = shrine;
  // The Mirror Lake shrine rises from the shallows on its stone footing.
  const y = Math.max(groundHeight(x, z), WORLD.waterLevel + 0.4);
  const vermilion = [0.84, 0.28, 0.20];
  scene.cylinder(x - 7.2, y - 0.5, z, 1.35, 1.1, 17.5, vermilion, 8);
  scene.cylinder(x + 7.2, y - 0.5, z, 1.35, 1.1, 17.5, vermilion, 8);
  scene.box(x, y + 16.6, z, 21.5, 2.0, 3.0, vermilion);
  scene.box(x, y + 13.0, z, 17.5, 1.5, 2.4, shade(vermilion, 0.9));
  scene.box(x, y + 14.4, z, 1.8, 2.6, 2.0, shade(vermilion, 0.85));
  // Stone steps up to the gate and a string of small lanterns beneath
  // the top beam, lit once the shrine burns.
  for (let i = 0; i < 3; i++) {
    scene.box(x, y - 0.3 + i * 0.55, z + 9.5 - i * 2.6, 13 - i * 2.4, 0.8, 3.0, STONE);
  }
  for (let i = 0; i < 5; i++) {
    const lx = x - 7.6 + i * 3.8;
    const ly = y + 15.2 - Math.sin((i / 4) * Math.PI) * 1.1 + Math.sin(time * 2 + i * 1.8 + x) * 0.18;
    scene.blob(lx, ly, z + 1.9, 0.85, 1.05, 0.85,
      lit ? [1, 0.78, 0.42] : [0.72, 0.68, 0.62], { flat: true, glow: lit ? 0.8 : 0.05 });
  }
  // Stone lantern pair flanking the approach.
  for (const side of [-1, 1]) {
    const lx = x + side * 10.5, lz = z + 7, ly = Math.max(groundHeight(lx, lz), WORLD.waterLevel + 0.4);
    scene.cylinder(lx, ly, lz, 0.8, 0.6, 4.6, STONE, 7);
    scene.blob(lx, ly + 5.6, lz, 1.25, 1.45, 1.25,
      lit ? [1, 0.80, 0.45] : [0.55, 0.56, 0.60], { glow: lit ? 0.75 : 0.05, flat: true });
    scene.cone(lx, ly + 6.9, lz, 2.1, 1.8, STONE, 7);
    if (lit) scene.glow(lx, ly + 5.6, lz, 17 + dusk * 16, [1, 0.72, 0.36], 0.2 + dusk * 0.34);
  }
  // The great lantern hanging in the gate: dark until the courier lights it.
  const sway = Math.sin(time * 1.4 + x) * 0.35;
  scene.blob(x + sway, y + 9.4, z, 2.5, 3.1, 2.5,
    lit ? [1, 0.76, 0.40] : [0.62, 0.58, 0.54], { glow: lit ? 0.95 : 0.04, flat: true });
  if (lit) scene.glow(x + sway, y + 9.4, z, 26 + dusk * 30, [1, 0.70, 0.34], 0.16 + dusk * 0.26);
  if (lit) {
    // A lit shrine keeps a soft pillar of its own, so a dusk frame shows
    // the whole round's progress standing over the vale.
    scene.cylinder(x, y, z, 2.4, 4.2, 120, [1, 0.80, 0.44], 9,
      { alpha: 0.05 + dusk * 0.05, flat: true, glow: 0.35 });
  }
  if (isTarget && !lit) {
    // A pillar of light marks the current delivery across the whole vale:
    // a soft outer shaft around a bright core, pulsing like a heartbeat.
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6);
    scene.cylinder(x, y, z, 3.8, 6.4, 155, [1, 0.80, 0.42], 10,
      { alpha: 0.08 + pulse * 0.05, flat: true, glow: 0.40 });
    scene.cylinder(x, y, z, 1.7, 2.8, 155, [1, 0.88, 0.55], 8,
      { alpha: 0.13 + pulse * 0.08, flat: true, glow: 0.55 });
    scene.glow(x, y + 12, z, 30 + pulse * 8, [1, 0.78, 0.40], 0.10);
    scene.label(x, y + 24, z, shrine.name, '#ffd98a');
  }
}

export function buildAllLandmarks(scene, time, dusk) {
  buildVillage(scene, time, dusk);
  buildLighthouse(scene, time, dusk);
  buildWindmill(scene, time, dusk);
  buildArch(scene, dusk);
  buildWatchtower(scene, time, dusk);
  buildHarbor(scene, time, dusk);
  buildFalls(scene, time, dusk);
}
