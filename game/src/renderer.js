// Painting the vale each frame: gradient sky and sun, the heightfield mesh,
// Mirror Lake, forests and flower drifts, the glowing courier route, and the
// courier herself — on foot with her lantern, or riding the sail cart.

import { Scene, rgba, shade } from './engine3d.js';
import { WORLD, groundHeight, terrainColor, roadCenterline } from './world-data.js';
import { buildAllLandmarks, buildShrine } from './landmarks.js';
import { clamp, hashNoise, lerp } from './random.js';

const DAY = {
  skyTop: [0.16, 0.44, 0.90], skyMid: [0.42, 0.68, 0.97], skyLow: [0.86, 0.91, 0.97],
  fog: [0.70, 0.80, 0.92], sun: [1, 0.97, 0.90], ambient: 0.54,
};
const DUSK = {
  skyTop: [0.10, 0.13, 0.40], skyMid: [0.42, 0.30, 0.58], skyLow: [1.0, 0.54, 0.30],
  fog: [0.60, 0.48, 0.60], sun: [1, 0.70, 0.44], ambient: 0.36,
};

function mixColor(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Day fraction 0..1 (0.25 = noon) mapped to a dusk amount 0..1. */
export function duskAmount(dayFraction) {
  const sunHeight = Math.sin(dayFraction * Math.PI * 2 - Math.PI / 2);
  return clamp(1 - (sunHeight + 0.55) / 1.1, 0, 1);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const heightCache = new Map();
  const colorCache = new Map();

  function cachedHeight(gx, gz) {
    const key = gx * 4096 + gz;
    let h = heightCache.get(key);
    if (h === undefined) { h = groundHeight(gx, gz); heightCache.set(key, h); }
    return h;
  }
  function cachedColor(gx, gz, h, slope) {
    const key = gx * 4096 + gz;
    let c = colorCache.get(key);
    if (c === undefined) { c = terrainColor(gx, gz, h, slope); colorCache.set(key, c); }
    return c;
  }

  function paintSky(state, dusk) {
    const { width, height } = canvas;
    const top = mixColor(DAY.skyTop, DUSK.skyTop, dusk);
    const mid = mixColor(DAY.skyMid, DUSK.skyMid, dusk);
    const low = mixColor(DAY.skyLow, DUSK.skyLow, dusk);
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, rgba(top));
    grad.addColorStop(0.42, rgba(mid));
    grad.addColorStop(0.72, rgba(mixColor(mid, low, 0.72)));
    grad.addColorStop(1, rgba(low));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    // The sun has a real bearing in the vale: it swings east to west over
    // the round, so turning the camera moves it across the sky honestly.
    const sunBearing = -1.62 + state.dayFraction * 6.7;
    let rel = sunBearing - state.camera.yaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const sunAngle = state.dayFraction * Math.PI * 2 - Math.PI / 2;
    const elevation = Math.sin(sunAngle); // -1..1, peaks near dayFraction .5
    const focal = height * 0.92;
    const sunX = width / 2 + Math.tan(clamp(rel, -1.15, 1.15)) * focal;
    const sunY = height * (0.60 - elevation * 0.46);
    if (Math.abs(rel) < 1.25 && sunY < height * 0.94) {
      const warm = Math.round(196 - dusk * 60);
      const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, height * 0.34);
      halo.addColorStop(0, `rgba(255,${warm + 34},${Math.round(150 - dusk * 60)},0.80)`);
      halo.addColorStop(0.16, `rgba(255,${warm},110,0.34)`);
      halo.addColorStop(0.45, 'rgba(255,190,110,0.12)');
      halo.addColorStop(1, 'rgba(255,180,100,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);
      // Small hot core inside a golden disc — never a flat white plate.
      const disc = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, height * 0.034);
      disc.addColorStop(0, '#fffbe8');
      disc.addColorStop(0.45, dusk > 0.5 ? '#ffb254' : '#ffd970');
      disc.addColorStop(1, dusk > 0.5 ? 'rgba(255,122,44,0.95)' : 'rgba(255,176,64,0.97)');
      ctx.fillStyle = disc;
      ctx.beginPath(); ctx.arc(sunX, sunY, height * 0.034, 0, Math.PI * 2); ctx.fill();
    }
    // A crescent moon climbs opposite the sun as dusk deepens.
    if (dusk > 0.35) {
      let mRel = sunBearing + Math.PI - state.camera.yaw;
      while (mRel > Math.PI) mRel -= Math.PI * 2;
      while (mRel < -Math.PI) mRel += Math.PI * 2;
      if (Math.abs(mRel) < 1.1) {
        const mx = width / 2 + Math.tan(mRel) * focal;
        const my = height * (0.16 + (1 - dusk) * 0.10);
        ctx.fillStyle = `rgba(246,242,222,${(dusk - 0.35) * 1.5})`;
        ctx.beginPath(); ctx.arc(mx, my, 17, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgba(mixColor(top, mid, 0.35), (dusk - 0.35) * 1.5);
        ctx.beginPath(); ctx.arc(mx + 9, my - 5, 14.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Stars prick through the dusk, brighter and denser than before.
    if (dusk > 0.32) {
      for (let i = 0; i < 170; i++) {
        const tw = 0.55 + 0.45 * Math.sin(state.time * 2.4 + i * 1.7);
        ctx.fillStyle = `rgba(255,252,238,${(dusk - 0.32) * 1.9 * tw})`;
        const sx = hashNoise(i, 77) * width, sy = hashNoise(i, 131) * height * 0.46;
        const r = hashNoise(i, 57) > 0.88 ? 2.6 : 1.6;
        ctx.fillRect(sx, sy, r, r);
      }
    }
    paintSkyClouds(state, dusk);
    paintHorizonRidges(state, dusk);
  }

  /** Soft cloud rafts drifting across the sky, blushing pink at dusk. */
  function paintSkyClouds(state, dusk) {
    const { width, height } = canvas;
    const tint = mixColor([1, 0.99, 0.97], [1.0, 0.66, 0.54], dusk);
    for (let i = 0; i < 11; i++) {
      const drift = state.time * (3 + hashNoise(i, 17) * 4) - state.camera.yaw * 380;
      const cx = ((i * 317 + drift) % (width + 520) + width + 520) % (width + 520) - 260;
      const cy = height * (0.07 + hashNoise(i, 29) * 0.27);
      const scale = 0.7 + hashNoise(i, 43) * 0.9;
      for (const [ox, oy, rx, ry, alpha] of [[0, 0, 118, 24, 0.72], [-74, 8, 78, 17, 0.60], [80, 7, 86, 18, 0.60], [6, -16, 70, 19, 0.68], [-32, -10, 56, 15, 0.62], [44, -9, 60, 15, 0.62]]) {
        const grad = ctx.createRadialGradient(cx + ox * scale, cy + oy * scale, 0,
          cx + ox * scale, cy + oy * scale, rx * scale);
        grad.addColorStop(0, rgba(tint, alpha));
        grad.addColorStop(0.55, rgba(tint, alpha * 0.72));
        grad.addColorStop(1, rgba(tint, 0));
        ctx.fillStyle = grad;
        ctx.save();
        ctx.translate(cx + ox * scale, cy + oy * scale);
        ctx.scale(1, ry / rx);
        ctx.beginPath(); ctx.arc(0, 0, rx * scale, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  }

  /**
   * Two silhouette ridge lines beyond the vale's rim — violet far peaks with
   * pale caps, then a nearer blue-green shoulder — so the horizon always has
   * depth. They parallax slowly as the camera turns; terrain paints over
   * their feet.
   */
  function paintHorizonRidges(state, dusk) {
    const { width, height } = canvas;
    const focal = height * 0.92;
    const horizonY = height / 2 + Math.tan(state.camera.pitch) * focal;
    const ridge = (phase, amp, base, color, alpha, capColor) => {
      const peakAt = (x) => {
        const t = x / width * 5.2 + phase;
        return base - amp * (0.55
          + 0.30 * Math.sin(t * 1.7 + 1.3)
          + 0.22 * Math.sin(t * 3.9 + 4.1)
          + 0.14 * Math.sin(t * 8.3 + 0.7));
      };
      ctx.fillStyle = rgba(color, alpha);
      ctx.beginPath();
      ctx.moveTo(-8, height);
      for (let x = -8; x <= width + 8; x += 14) ctx.lineTo(x, peakAt(x));
      ctx.lineTo(width + 8, height);
      ctx.closePath();
      ctx.fill();
      if (capColor) {
        // Pale caps where the far ridge crests highest.
        ctx.fillStyle = rgba(capColor, alpha * 0.85);
        for (let x = 6; x < width; x += 14) {
          const y = peakAt(x);
          if (y < peakAt(x - 14) && y < peakAt(x + 14) && y < base - amp * 0.70) {
            ctx.beginPath();
            ctx.moveTo(x - 17, y + 15);
            ctx.lineTo(x, y - 1);
            ctx.lineTo(x + 17, y + 15);
            ctx.lineTo(x + 6, y + 10);
            ctx.lineTo(x, y + 14);
            ctx.lineTo(x - 7, y + 9);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    };
    const yaw = state.camera.yaw;
    ridge(yaw * 2.6, height * 0.165, horizonY + height * 0.070,
      mixColor([0.42, 0.44, 0.70], [0.26, 0.20, 0.46], dusk), 0.78,
      mixColor([0.95, 0.96, 1.0], [0.98, 0.76, 0.66], dusk));
    ridge(yaw * 4.4 + 9.0, height * 0.095, horizonY + height * 0.085,
      mixColor([0.26, 0.46, 0.50], [0.16, 0.20, 0.38], dusk), 0.85, null);
  }

  function buildTerrain(scene, cam, time, dusk) {
    const step = 11, radius = 372;
    const cx = Math.round(cam.x / step) * step, cz = Math.round(cam.z / step) * step;
    const n = Math.ceil(radius / step);
    for (let i = -n; i < n; i++) {
      for (let j = -n; j < n; j++) {
        const x = cx + i * step, z = cz + j * step;
        const dx = x - cam.x, dz = z - cam.z;
        if (dx * dx + dz * dz > radius * radius) continue;
        const h00 = cachedHeight(x, z), h10 = cachedHeight(x + step, z);
        const h01 = cachedHeight(x, z + step), h11 = cachedHeight(x + step, z + step);
        const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / step;
        const color = shade(cachedColor(x, z, (h00 + h11) / 2, slope), 0.93 + hashNoise(x * 7 + 3, z * 5 - 2) * 0.14);
        scene.quad([x, h00, z], [x + step, h10, z], [x + step, h11, z + step], [x, h01, z + step], color);
        // Lake surface cells wherever the basin dips below the waterline:
        // animated glints by day, a dusk-orange sheen as the sun goes down.
        if (h00 < WORLD.waterLevel + 1.6) {
          const glint = hashNoise(x * 3 + 11, z * 3 - 7);
          const shimmer = 0.97 + 0.05 * Math.sin(time * 2.1 + glint * 23);
          const dayWater = [0.10 * shimmer, 0.42 * shimmer, 0.72];
          const duskWater = [0.44 * shimmer, 0.33 * shimmer, 0.47];
          const water = mixColor(dayWater, duskWater, dusk);
          scene.quad(
            [x, WORLD.waterLevel, z], [x + step, WORLD.waterLevel, z],
            [x + step, WORLD.waterLevel, z + step], [x, WORLD.waterLevel, z + step],
            water, { alpha: 0.94, flat: true, glow: glint > 0.78 ? 0.16 + dusk * 0.22 : 0.03 });
        }
      }
    }
  }

  /**
   * The courier road as a painted ribbon over the terrain: pale packed dirt,
   * two darker cart ruts, and a worn edge — readable from any hilltop.
   */
  function buildRoadRibbon(scene, cam) {
    const line = roadCenterline();
    // One averaged normal per centreline sample, so strips bend smoothly
    // around corners instead of leaving notched plank joints.
    const normals = line.map((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      return [-dz / len, dx / len];
    });
    const corner = (i, offset, lift) => {
      const x = line[i][0] + normals[i][0] * offset;
      const z = line[i][1] + normals[i][1] * offset;
      return [x, Math.max(groundHeight(x, z), WORLD.waterLevel) + lift, z];
    };
    const strip = (i, offset, halfWidth, lift, color) => {
      scene.quad(
        corner(i, offset - halfWidth, lift), corner(i + 1, offset - halfWidth, lift),
        corner(i + 1, offset + halfWidth, lift), corner(i, offset + halfWidth, lift), color);
    };
    for (let i = 0; i < line.length - 1; i++) {
      const mx = (line[i][0] + line[i + 1][0]) / 2, mz = (line[i][1] + line[i + 1][1]) / 2;
      const dx = mx - cam.x, dz = mz - cam.z;
      if (dx * dx + dz * dz > 470 * 470) continue;
      if (groundHeight(mx, mz) < WORLD.waterLevel + 0.25) continue; // causeway dips under
      strip(i, 0, 4.3, 0.30, [0.64, 0.50, 0.34]);
      strip(i, -2.0, 0.58, 0.38, [0.52, 0.40, 0.26]);
      strip(i, 2.0, 0.58, 0.38, [0.52, 0.40, 0.26]);
      strip(i, 0, 0.8, 0.38, [0.69, 0.56, 0.39]);
    }
  }

  function buildProps(scene, props, cam, time, dusk = 0) {
    const view2 = 430 * 430;
    for (const tree of props.trees) {
      const dx = tree.x - cam.x, dz = tree.z - cam.z;
      const dist2 = dx * dx + dz * dz;
      if (dist2 > view2) continue;
      // Canopy fades out as it nears the lens, so a foreground tree can
      // never wall off the courier or the road.
      const fade = clamp((Math.sqrt(dist2) - 19) / 7, 0, 1);
      if (fade < 0.05) continue;
      const fadeOpt = fade < 1 ? { alpha: fade } : undefined;
      const s = tree.size * 0.57;
      scene.cylinder(tree.x, tree.h - 0.4, tree.z, 0.55 * s, 0.4 * s, 4.6 * s, [0.40, 0.29, 0.20], 6, fadeOpt);
      if (tree.pine) {
        // Pines run blue-green to yellow-green so the forest has depth.
        const green = mixColor([0.12, 0.33, 0.29], [0.22, 0.46, 0.23], tree.tint ?? 0.5);
        scene.cone(tree.x, tree.h + 3.4 * s, tree.z, 4.6 * s, 8.5 * s, green, 8, fadeOpt);
        scene.cone(tree.x, tree.h + 7.6 * s, tree.z, 3.4 * s, 7.4 * s, shade(green, 1.12), 8, fadeOpt);
        scene.cone(tree.x, tree.h + 11.6 * s, tree.z, 2.1 * s, 5.6 * s, shade(green, 1.24), 8, fadeOpt);
      } else {
        // Round trees turn with the season: green, gold, ember orange, russet.
        const leaf = tree.lean < 0.17 ? [0.32, 0.56, 0.27]
          : tree.lean < 0.29 ? [0.86, 0.63, 0.24]
            : tree.lean < 0.40 ? [0.85, 0.47, 0.20]
              : [0.72, 0.31, 0.22];
        scene.blob(tree.x, tree.h + 8.6 * s, tree.z, 5.2 * s, 4.4 * s, 5.2 * s, leaf, fadeOpt);
        scene.blob(tree.x + 2.6 * s, tree.h + 6.4 * s, tree.z + 1.4 * s, 3.4 * s, 2.9 * s, 3.4 * s, shade(leaf, 1.14), fadeOpt);
        scene.blob(tree.x - 2.8 * s, tree.h + 6.9 * s, tree.z - 1.2 * s, 3.0 * s, 2.6 * s, 3.0 * s, shade(leaf, 0.9), fadeOpt);
      }
    }
    for (const rock of props.rocks) {
      const dx = rock.x - cam.x, dz = rock.z - cam.z;
      if (dx * dx + dz * dz > view2) continue;
      scene.blob(rock.x, rock.h + rock.size * 0.32, rock.z, rock.size, rock.size * 0.72, rock.size * 0.85,
        [0.56, 0.56, 0.60]);
    }
    // Flower drifts read as confetti at courier height.
    const petalColors = [[0.95, 0.55, 0.62], [0.98, 0.85, 0.40], [0.72, 0.60, 0.95], [0.97, 0.94, 0.90]];
    for (const flower of props.flowers) {
      const dx = flower.x - cam.x, dz = flower.z - cam.z;
      if (dx * dx + dz * dz > 190 * 190) continue;
      const color = petalColors[Math.floor(flower.hue * 4) % 4];
      for (let i = 0; i < 7; i++) {
        const fx = flower.x + (hashNoise(flower.x + i, flower.z) - 0.5) * 9;
        const fz = flower.z + (hashNoise(flower.z + i, flower.x) - 0.5) * 9;
        scene.blob(fx, groundHeight(fx, fz) + 0.9, fz, 0.8, 0.62, 0.8, color, { flat: true, glow: 0.14 });
      }
    }
    // Grass tufts and fern blades carpeting the near ground.
    {
      const gx0 = Math.round(cam.x / 8) * 8, gz0 = Math.round(cam.z / 8) * 8;
      for (let gx = gx0 - 96; gx <= gx0 + 96; gx += 8) {
        for (let gz = gz0 - 96; gz <= gz0 + 96; gz += 8) {
          const roll = hashNoise(gx * 3 + 5, gz * 7 - 3);
          if (roll < 0.42) continue;
          const tx = gx + hashNoise(gx, gz) * 6, tz = gz + hashNoise(gz, gx) * 6;
          const th = groundHeight(tx, tz);
          if (th < WORLD.waterLevel + 0.5 || th > 34) continue;
          const dx = tx - cam.x, dz = tz - cam.z;
          if (dx * dx + dz * dz < 18 * 18) continue;
          const blade = mixColor([0.16, 0.52, 0.26], [0.46, 0.74, 0.30], roll);
          scene.cone(tx, th - 0.2, tz, 0.85 + roll * 0.7, 1.35 + roll * 1.1, blade, 5);
          if (roll > 0.86) {
            scene.blob(tx, th + 1.9, tz, 0.42, 0.42, 0.42,
              roll > 0.93 ? [0.96, 0.56, 0.62] : [0.98, 0.86, 0.42], { flat: true, glow: 0.16 });
          }
        }
      }
    }
    // Berry bushes: dark green mounds dotted with red and gold fruit.
    for (const bush of props.bushes ?? []) {
      const dx = bush.x - cam.x, dz = bush.z - cam.z;
      const dist2 = dx * dx + dz * dz;
      if (dist2 > 260 * 260 || dist2 < 12 * 12) continue;
      const bs = 1.5 + bush.seed * 1.6;
      const green = mixColor([0.14, 0.42, 0.24], [0.30, 0.56, 0.24], bush.seed);
      scene.blob(bush.x, bush.h + bs * 0.75, bush.z, bs * 1.5, bs, bs * 1.5, green);
      scene.blob(bush.x + bs * 0.8, bush.h + bs * 0.55, bush.z + bs * 0.5, bs, bs * 0.7, bs, shade(green, 1.15));
      for (let i = 0; i < 4; i++) {
        const bx = bush.x + (hashNoise(bush.x + i * 3, bush.z) - 0.5) * bs * 2.2;
        const bz = bush.z + (hashNoise(bush.z + i * 5, bush.x) - 0.5) * bs * 2.2;
        scene.blob(bx, bush.h + bs * (0.9 + hashNoise(i, bush.x) * 0.7), bz, 0.34, 0.34, 0.34,
          i % 2 ? [0.86, 0.24, 0.28] : [0.98, 0.72, 0.30], { flat: true, glow: 0.18 });
      }
    }
    // Sky lanterns drifting over the vale on the evening wind — the round's
    // namesakes, faint by day and a constellation of embers at dusk.
    for (let i = 0; i < 16; i++) {
      const drift = (time * (2.2 + hashNoise(i, 31) * 2.4) + i * 173) % 1150 - 575;
      const lx = drift + Math.sin(time * 0.4 + i * 2.1) * 9;
      const lz = Math.sin(i * 2.39) * 430 + Math.cos(time * 0.23 + i) * 14;
      const ly = 58 + hashNoise(i, 47) * 46 + Math.sin(time * 0.8 + i * 1.6) * 3;
      const dx = lx - cam.x, dz = lz - cam.z;
      if (dx * dx + dz * dz > 620 * 620) continue;
      const warm = i % 3 === 0 ? [1, 0.62, 0.34] : [1, 0.80, 0.46];
      scene.blob(lx, ly, lz, 1.25, 1.65, 1.25, warm,
        { flat: true, glow: 0.25 + dusk * 0.5, alpha: 0.45 + dusk * 0.55 });
      scene.glow(lx, ly, lz, 13, warm, 0.04 + dusk * 0.12);
    }
    // Swallows stitching the sky in loose flocks.
    for (let flock = 0; flock < 4; flock++) {
      const fx = Math.sin(time * 0.11 + flock * 2.2) * 330;
      const fz = Math.cos(time * 0.09 + flock * 2.2) * 330;
      for (let i = 0; i < 9; i++) {
        const bx = fx + (hashNoise(i, flock) - 0.5) * 44 + Math.sin(time * 2 + i) * 3;
        const by = 62 + hashNoise(i, flock + 9) * 16 + Math.sin(time * 3.1 + i * 1.7) * 1.6;
        const bz = fz + (hashNoise(flock, i) - 0.5) * 44;
        const flap = Math.sin(time * 11 + i * 2.3) * 1.5;
        scene.tri([bx - 2.4, by + flap, bz], [bx, by, bz], [bx, by - 0.5, bz + 2.2], [0.22, 0.24, 0.36], { flat: true });
        scene.tri([bx + 2.4, by + flap, bz], [bx, by - 0.5, bz + 2.2], [bx, by, bz], [0.22, 0.24, 0.36], { flat: true });
      }
    }
  }

  /** Glowing route breadcrumbs from the courier to the current shrine. */
  function buildRoute(scene, state, time) {
    const target = state.quest.currentTarget();
    if (!target) return;
    const from = { x: state.player.x, z: state.player.z };
    // The route follows the courier road itself: join the centreline at the
    // nearest point, ride it to the shrine's nearest point, then step off.
    const line = roadCenterline();
    const nearestIndex = (x, z) => {
      let best = 0, bestDist = Infinity;
      line.forEach(([lx, lz], i) => {
        const d = (lx - x) ** 2 + (lz - z) ** 2;
        if (d < bestDist) { bestDist = d; best = i; }
      });
      return best;
    };
    const start = nearestIndex(from.x, from.z);
    const end = nearestIndex(target.x, target.z);
    const step = end >= start ? 1 : -1;
    const waypoints = [[from.x, from.z]];
    for (let i = start; i !== end + step; i += step) waypoints.push(line[i]);
    waypoints.push([target.x, target.z]);
    // A ribbon of light poured along the road itself, under the dots.
    for (let leg = 0; leg < waypoints.length - 1; leg++) {
      const [ax, az] = waypoints[leg], [bx, bz] = waypoints[leg + 1];
      const length = Math.hypot(bx - ax, bz - az) || 1;
      const nx = (-(bz - az) / length) * 2.6, nz = ((bx - ax) / length) * 2.6;
      const lift = (x, z) => Math.max(groundHeight(x, z), WORLD.waterLevel) + 0.62;
      // Short sub-segments so the painter's sort keeps the ribbon on top
      // of the terrain it crosses instead of burying it by average depth.
      const steps = Math.max(1, Math.ceil(length / 11));
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        const x0 = lerp(ax, bx, t0), z0 = lerp(az, bz, t0);
        const x1 = lerp(ax, bx, t1), z1 = lerp(az, bz, t1);
        scene.quad([x0 - nx, lift(x0 - nx, z0 - nz), z0 - nz], [x1 - nx, lift(x1 - nx, z1 - nz), z1 - nz],
          [x1 + nx, lift(x1 + nx, z1 + nz), z1 + nz], [x0 + nx, lift(x0 + nx, z0 + nz), z0 + nz],
          [1, 0.74, 0.30], { alpha: 0.30, flat: true, glow: 0.38 });
      }
    }
    let travelled = 0;
    let nextDot = 5;
    for (let leg = 0; leg < waypoints.length - 1; leg++) {
      const [ax, az] = waypoints[leg], [bx, bz] = waypoints[leg + 1];
      const length = Math.hypot(bx - ax, bz - az);
      for (let d = nextDot - travelled; d < length; d += 9.5) {
        if (d < 0) continue;
        const t = length === 0 ? 0 : d / length;
        const x = lerp(ax, bx, t), z = lerp(az, bz, t);
        const groundY = Math.max(groundHeight(x, z), WORLD.waterLevel);
        const wave = 0.5 + 0.5 * Math.sin(time * 3.6 - (travelled + d) * 0.13);
        const y = groundY + 2.3 + wave * 0.9;
        // White-hot core in a gold shell, over a flat ring on the road:
        // the route reads as one dotted line even at thumbnail size.
        scene.blob(x, groundY + 0.55, z, 1.7, 0.28, 1.7, [1, 0.72, 0.26], { alpha: 0.48, flat: true, glow: 0.45 });
        scene.cylinder(x, groundY + 0.4, z, 0.34, 0.20, 3.4, [1, 0.80, 0.38], 6,
          { alpha: 0.38, flat: true, glow: 0.55 });
        scene.blob(x, y, z, 1.12, 1.12, 1.12, [1, 0.78, 0.32], { flat: true, glow: 0.75 });
        scene.blob(x, y, z, 0.52, 0.52, 0.52, [1, 0.96, 0.82], { flat: true, glow: 0.9 });
        scene.glow(x, y, z, 6.5, [1, 0.76, 0.38], 0.09);
        nextDot = travelled + d + 9.5;
      }
      travelled += length;
      if (travelled > 900) break; // a route across the whole vale needs no more dots
    }
  }

  function buildFireflies(scene, state, time, dusk) {
    for (const mote of state.fireflies) {
      if (mote.taken) continue;
      const dx = mote.x - state.camera.x, dz = mote.z - state.camera.z;
      if (dx * dx + dz * dz > 300 * 300) continue;
      const y = mote.y + Math.sin(time * 1.8 + mote.phase) * 0.9;
      const x = mote.x + Math.sin(time * 0.7 + mote.phase * 2) * 2.4;
      const z = mote.z + Math.cos(time * 0.6 + mote.phase) * 2.4;
      const pulse = 0.55 + 0.45 * Math.sin(time * 4 + mote.phase * 3);
      scene.blob(x, y, z, 0.72, 0.72, 0.72, [1, 0.88, 0.50], { flat: true, glow: 0.95 * pulse });
      scene.glow(x, y, z, 5 + dusk * 6, [1, 0.84, 0.44], (0.11 + dusk * 0.30) * pulse);
    }
  }

  /** The courier: teal cloak, straw hat, swinging lantern, running legs.
   *  Built bold — wide hat, flared cloak, ember scarf — so her silhouette
   *  reads at a glance from the follow camera. */
  function buildCourier(scene, player, time, dusk) {
    const { heading, speed, mounted } = player;
    // Riding, she sits up beside the mast, clear of the sail.
    const seatX = mounted ? Math.cos(heading) * 2.2 : 0;
    const seatZ = mounted ? -Math.sin(heading) * 2.2 : 0;
    const x = player.x + seatX, y = player.y, z = player.z + seatZ;
    const c = Math.cos(heading), s = Math.sin(heading);
    const local = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const stride = Math.sin(time * (4 + speed * 0.55)) * clamp(speed / 14, 0, 1);
    const bob = Math.abs(Math.cos(time * (4 + speed * 0.55))) * 0.36 * clamp(speed / 14, 0, 1);
    const base = mounted ? 4.4 : 0;
    if (!mounted) {
      for (const side of [-1, 1]) {
        const swing = stride * side * 1.7;
        const hip = local(side * 0.72, 3.4 + bob, 0);
        const foot = local(side * 0.72, 0.25, swing);
        scene.quad([hip[0] - 0.5, hip[1], hip[2]], [hip[0] + 0.5, hip[1], hip[2]],
          [foot[0] + 0.5, foot[1], foot[2]], [foot[0] - 0.5, foot[1], foot[2]], [0.28, 0.24, 0.36]);
        scene.blob(foot[0], foot[1] + 0.2, foot[2] + 0.35, 0.66, 0.4, 1.0, [0.34, 0.20, 0.13]);
      }
    }
    // Cloak: a deep-teal flared cone with a cream hem, streaming at speed.
    const cloak = [0.05, 0.46, 0.52];
    const lean = clamp(speed / 46, 0, 0.5);
    scene.cone(x - s * lean * 3.4, y + base + 2.6 + bob, z - c * lean * 3.4, 2.45, 5.6, cloak, 10);
    scene.cone(x - s * lean * 3.4, y + base + 2.35 + bob, z - c * lean * 3.4, 2.9, 0.85, [0.96, 0.88, 0.70], 10);
    // Satchel with rolled maps across her back.
    const satchel = local(-1.15, base + 5.3 + bob, -1.55);
    scene.blob(satchel[0], satchel[1], satchel[2], 1.15, 1.35, 0.8, [0.62, 0.38, 0.22]);
    const scroll = local(-1.5, base + 6.9 + bob, -1.7);
    scene.cylinder(scroll[0], scroll[1] - 0.9, scroll[2], 0.42, 0.42, 1.9, [0.94, 0.88, 0.72], 7);
    scene.blob(x, y + base + 8.15 + bob, z, 1.5, 1.65, 1.5, [0.97, 0.77, 0.60]);
    // Hair knot and the wide straw hat with its ember band.
    scene.blob(x - s * 1.05, y + base + 8.45 + bob, z - c * 1.05, 0.62, 0.95, 0.62, [0.30, 0.18, 0.12]);
    scene.cone(x, y + base + 9.35 + bob, z, 2.7, 1.45, [0.95, 0.78, 0.40], 11);
    scene.cone(x, y + base + 9.45 + bob, z, 1.72, 0.55, [0.78, 0.30, 0.20], 11);
    scene.blob(x, y + base + 10.35 + bob, z, 0.72, 0.72, 0.72, [0.90, 0.40, 0.24], { flat: true, glow: 0.25 });
    // Ember scarf: a collar ring and two tails whipping behind.
    scene.cone(x, y + base + 7.15 + bob, z, 1.85, 1.15, [0.90, 0.40, 0.22], 9);
    const scarfWave = Math.sin(time * 6.2) * 0.6;
    for (const off of [-0.55, 0.45]) {
      scene.quad(local(off - 0.27, base + 7.3 + bob, -1.0), local(off + 0.27, base + 7.3 + bob, -1.0),
        local(off + 0.42 + scarfWave, base + 5.7 + bob, -3.1 - speed * 0.04),
        local(off - 0.12 + scarfWave, base + 5.7 + bob, -3.1 - speed * 0.04),
        off < 0 ? [0.90, 0.42, 0.24] : [0.96, 0.55, 0.26], { flat: true });
    }
    // Arm out to the lantern pole; the lantern itself is a framed ember
    // with a dark cap and base so it never dissolves into its own glow.
    const armSwing = -stride * 1.25;
    const hand = local(-2.6, base + 5.4 + bob, armSwing);
    const lanternPos = [hand[0], hand[1] - 2.2 + Math.sin(time * 3.1) * 0.24, hand[2]];
    scene.quad(local(-1.35, base + 7.2 + bob, 0), local(-2.0, base + 7.2 + bob, 0),
      [hand[0] + 0.36, hand[1], hand[2]], [hand[0] - 0.36, hand[1], hand[2]], cloak);
    scene.blob(hand[0], hand[1], hand[2], 0.55, 0.55, 0.55, [0.97, 0.77, 0.60]);
    scene.blob(lanternPos[0], lanternPos[1], lanternPos[2], 1.18, 1.5, 1.18,
      [1, 0.76, 0.38], { flat: true, glow: 0.85 });
    scene.blob(lanternPos[0], lanternPos[1], lanternPos[2], 0.62, 0.85, 0.62,
      [1, 0.95, 0.80], { flat: true, glow: 1.0 });
    scene.cone(lanternPos[0], lanternPos[1] + 1.3, lanternPos[2], 1.55, 1.0, [0.24, 0.22, 0.30], 8);
    scene.cone(lanternPos[0], lanternPos[1] - 1.95, lanternPos[2], 1.05, 0.7, [0.24, 0.22, 0.30], 8);
    scene.glow(lanternPos[0], lanternPos[1], lanternPos[2], 11 + dusk * 15, [1, 0.72, 0.34], 0.08 + dusk * 0.18);
    // Soft blob shadow grounds her on the grass.
    scene.blob(player.x, Math.max(groundHeight(player.x, player.z), WORLD.waterLevel) + 0.16, player.z,
      2.7, 0.16, 2.7, [0.08, 0.12, 0.08], { alpha: 0.36, flat: true });
  }

  /** The sail cart: wooden bed, big spoked wheels, a canvas wing for a sail. */
  function buildCart(scene, player, time, dusk) {
    const { cart } = player;
    const { x, y, z, heading, speed } = cart;
    const c = Math.cos(heading), s = Math.sin(heading);
    const local = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const wood = [0.56, 0.40, 0.26];
    scene.box(x, y + 1.9, z, 5.6, 1.1, 8.6, wood, heading);
    scene.box(x, y + 3.0, z - 0, 5.6, 1.5, 0.7, shade(wood, 0.9), heading);
    // Cargo: spare lanterns and a rolled map case.
    for (let i = 0; i < 3; i++) {
      const p = local(-1.7 + i * 1.7, 3.9, -2.6);
      scene.blob(p[0], p[1], p[2], 0.68, 0.85, 0.68, [1, 0.76, 0.40], { flat: true, glow: 0.4 });
    }
    const roll = local(1.6, 3.7, 0.6);
    scene.cylinder(roll[0], roll[1] - 0.6, roll[2], 0.62, 0.62, 1.2, [0.90, 0.84, 0.70], 7);
    // Mast and billowing sail.
    const mastBase = local(0, 2.6, 1.4), mastTop = local(0, 15.5, 1.4);
    scene.quad([mastBase[0] - 0.32, mastBase[1], mastBase[2]], [mastBase[0] + 0.32, mastBase[1], mastBase[2]],
      [mastTop[0] + 0.32, mastTop[1], mastTop[2]], [mastTop[0] - 0.32, mastTop[1], mastTop[2]], [0.42, 0.30, 0.20]);
    const billow = 1.6 + clamp(speed / 18, 0, 2.6) + Math.sin(time * 2.4) * 0.35;
    const sailTop = local(0, 15.1, 1.4), sailFoot = local(0, 4.6, 1.4);
    const sailClew = local(0, 5.4, -6.4 - billow * 0.4);
    const sailBelly = local(billow, 9.8, -2.2);
    scene.tri(sailTop, sailFoot, sailBelly, [0.94, 0.88, 0.74], { flat: true });
    scene.tri(sailTop, sailBelly, sailClew, [0.90, 0.82, 0.68], { flat: true });
    scene.tri(sailFoot, sailClew, sailBelly, [0.90, 0.82, 0.68], { flat: true });
    // Teal-and-ember stripes along the sail's foot, matching her cloak.
    const stripeA = local(billow * 0.55, 6.4, -0.4), stripeB = local(billow * 0.3, 6.0, -4.6 - billow * 0.3);
    scene.quad(sailFoot, stripeA, stripeB, sailClew, [0.06, 0.48, 0.54], { flat: true });
    // Ember emblem painted on the sail — a lantern disc with a hot core.
    const emblem = local(billow * 0.85 + 0.3, 11.0, -1.6);
    scene.blob(emblem[0], emblem[1], emblem[2], 2.0, 2.5, 0.45, [0.88, 0.40, 0.18], { flat: true, glow: 0.22 });
    scene.blob(emblem[0], emblem[1], emblem[2], 1.05, 1.35, 0.5, [1, 0.80, 0.42], { flat: true, glow: 0.5 });
    // Pennant snapping from the masthead.
    const pennWave = Math.sin(time * 7.5) * 0.8;
    scene.tri(local(0, 15.6, 1.4), local(0.4, 14.5, 1.4),
      local(pennWave, 15.1, -2.6 - clamp(speed / 14, 0, 2.2)), [0.90, 0.42, 0.24], { flat: true });
    // Speed made visible: wind streaks raking past the sail and dust
    // kicked up behind the wheels when the cart is truly flying.
    if (Math.abs(speed) > 16) {
      const rush = clamp((Math.abs(speed) - 16) / 30, 0, 1);
      for (let i = 0; i < 9; i++) {
        const phase = (time * 2.6 + i * 0.37) % 1;
        const sx = (hashNoise(i, 91) - 0.5) * 13;
        const sy = 3 + hashNoise(i, 53) * 11;
        const sz = 7 - phase * 24;
        const a = local(sx, sy, sz), b = local(sx, sy, sz - 4.6 - rush * 3.6);
        scene.quad([a[0], a[1] - 0.13, a[2]], [a[0], a[1] + 0.13, a[2]],
          [b[0], b[1] + 0.13, b[2]], [b[0], b[1] - 0.13, b[2]],
          [1, 1, 1], { alpha: 0.52 * rush * Math.sin(phase * Math.PI), flat: true, glow: 0.35 });
      }
      for (let i = 0; i < 6; i++) {
        const phase = (time * 1.9 + i * 0.29) % 1;
        const dust = local((i % 2 ? 3.1 : -3.1) + (hashNoise(i, 37) - 0.5) * 2,
          0.8 + phase * 2.6, -4.6 - phase * 9);
        const dr = 1.1 + phase * 2.4;
        scene.blob(dust[0], dust[1], dust[2], dr, dr * 0.62, dr,
          [0.88, 0.78, 0.60], { alpha: 0.30 * rush * (1 - phase), flat: true });
      }
    }
    // Wheels with spokes, turning with ground speed.
    for (const side of [-1, 1]) {
      const hub = local(side * 3.3, 2.7, -0.6);
      const spin = cart.wheelSpin;
      for (let i = 0; i < 6; i++) {
        const a = spin + i * Math.PI / 3;
        const rim = local(side * 3.3, 2.7 + Math.sin(a) * 2.7, -0.6 + Math.cos(a) * 2.7);
        scene.quad([hub[0], hub[1] - 0.3, hub[2]], [hub[0], hub[1] + 0.3, hub[2]],
          [rim[0], rim[1] + 0.3, rim[2]], [rim[0], rim[1] - 0.3, rim[2]], [0.44, 0.32, 0.22], { flat: true });
      }
      for (let i = 0; i < 10; i++) {
        const a0 = spin + (i / 10) * Math.PI * 2, a1 = spin + ((i + 1) / 10) * Math.PI * 2;
        const p0 = local(side * 3.3, 2.7 + Math.sin(a0) * 2.85, -0.6 + Math.cos(a0) * 2.85);
        const p1 = local(side * 3.3, 2.7 + Math.sin(a1) * 2.85, -0.6 + Math.cos(a1) * 2.85);
        scene.quad([p0[0] - 0.34, p0[1], p0[2]], [p0[0] + 0.34, p0[1], p0[2]],
          [p1[0] + 0.34, p1[1], p1[2]], [p1[0] - 0.34, p1[1], p1[2]], [0.36, 0.26, 0.18], { flat: true });
      }
      scene.blob(hub[0], hub[1], hub[2], 0.8, 0.8, 0.8, [0.72, 0.52, 0.30]);
    }
    scene.blob(x, Math.max(groundHeight(x, z), WORLD.waterLevel) + 0.16, z, 4.6, 0.16, 5.6,
      [0.10, 0.14, 0.10], { alpha: 0.32, flat: true });
    scene.glow(x, y + 5, z, 12 + dusk * 16, [1, 0.74, 0.38], 0.04 + dusk * 0.16);
  }

  function render(state) {
    const { camera: cam, player, quest } = state;
    const dusk = duskAmount(state.dayFraction);
    paintSky(state, dusk);
    const scene = new Scene(canvas.width, canvas.height);
    scene.hideLabels = state.mapOpen; // name plates would peek around the map panel
    scene.fogNear = 310;
    scene.fogFar = 900;
    scene.fogColor = mixColor(DAY.fog, DUSK.fog, dusk);
    scene.sunTint = mixColor(DAY.sun, DUSK.sun, dusk);
    scene.ambient = lerp(DAY.ambient, DUSK.ambient, dusk);
    const sunAngle = state.dayFraction * Math.PI * 2 - Math.PI / 2;
    scene.sunDir = [Math.cos(sunAngle) * 0.75, Math.max(0.18, Math.sin(sunAngle)), -0.42];
    buildTerrain(scene, cam, state.time, dusk);
    buildRoadRibbon(scene, cam);
    buildProps(scene, state.props, cam, state.time, dusk);
    buildAllLandmarks(scene, state.time, dusk);
    for (const shrine of quest.shrines) {
      buildShrine(scene, shrine, shrine.lit, quest.currentTarget()?.id === shrine.id, state.time, dusk);
    }
    buildRoute(scene, state, state.time);
    buildFireflies(scene, state, state.time, dusk);
    buildCart(scene, player, state.time, dusk);
    buildCourier(scene, player, state.time, dusk);
    scene.render(ctx, cam);
    // Gentle vignette grade: edges fall away, the vale's centre glows.
    const { width, height } = canvas;
    const vig = ctx.createRadialGradient(width / 2, height * 0.46, height * 0.42,
      width / 2, height * 0.52, height * 1.02);
    vig.addColorStop(0, 'rgba(10,14,30,0)');
    vig.addColorStop(1, `rgba(10,14,30,${0.20 + dusk * 0.10})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
    return dusk;
  }

  return { render, ctx };
}
