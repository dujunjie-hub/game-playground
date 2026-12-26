// The courier's instruments: a painted minimap that matches the world, a
// compass ribbon, the current delivery card, and the full vale map on M.

import { roundRect } from './engine3d.js';
import { LANDMARKS, ROAD_POINTS, WORLD, groundHeight, terrainColor } from './world-data.js';
import { clamp } from './random.js';

const MAP_SIZE = 512;
let mapCanvas = null;

function worldToMap(x, z, size) {
  return [
    ((x + WORLD.half) / (WORLD.half * 2)) * size,
    ((z + WORLD.half) / (WORLD.half * 2)) * size,
  ];
}

/** Paint the whole vale once: terrain colours, lake, road, landmark dots. */
function paintValeMap() {
  if (mapCanvas) return mapCanvas;
  mapCanvas = document.createElement('canvas');
  mapCanvas.width = MAP_SIZE;
  mapCanvas.height = MAP_SIZE;
  const ctx = mapCanvas.getContext('2d');
  const cell = 8;
  for (let px = 0; px < MAP_SIZE; px += cell) {
    for (let pz = 0; pz < MAP_SIZE; pz += cell) {
      const x = (px / MAP_SIZE) * WORLD.half * 2 - WORLD.half;
      const z = (pz / MAP_SIZE) * WORLD.half * 2 - WORLD.half;
      const h = groundHeight(x, z);
      if (h < WORLD.waterLevel) {
        ctx.fillStyle = '#4a86b8';
      } else {
        // Painted-map colours: terrain hues pushed brighter and more saturated
        // than the 3D shading, so the vale reads at a glance.
        const [r, g, b] = terrainColor(x, z, h, 0.2);
        const avg = (r + g + b) / 3;
        const vivid = (v) => Math.min(255, Math.max(0, ((v - avg) * 1.14 + avg) * 1.06 * 255)) | 0;
        ctx.fillStyle = `rgb(${vivid(r)},${vivid(g)},${vivid(b)})`;
      }
      ctx.fillRect(px, pz, cell, cell);
    }
  }
  // The courier road as a pale thread.
  ctx.strokeStyle = 'rgba(120,84,44,0.85)';
  ctx.lineWidth = 5.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ROAD_POINTS.forEach(([x, z], i) => {
    const [mx, mz] = worldToMap(x, z, MAP_SIZE);
    if (i === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz);
  });
  ctx.stroke();
  ctx.strokeStyle = 'rgba(246,228,188,0.98)';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ROAD_POINTS.forEach(([x, z], i) => {
    const [mx, mz] = worldToMap(x, z, MAP_SIZE);
    if (i === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz);
  });
  ctx.stroke();
  return mapCanvas;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,22,38,0.62)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawMinimap(ctx, state, width) {
  const size = 196, x = width - size - 22, y = 22, r = size / 2;
  const map = paintValeMap();
  const [px, pz] = worldToMap(state.player.x, state.player.z, MAP_SIZE);
  const scale = 2.05; // map pixels per screen pixel: a generous slice of vale
  ctx.save();
  ctx.beginPath(); ctx.arc(x + r, y + r, r, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(map, px - r * scale, pz - r * scale, size * scale, size * scale, x, y, size, size);
  // Route line to the current shrine.
  const target = state.quest.currentTarget();
  if (target) {
    const [tx, tz] = worldToMap(target.x, target.z, MAP_SIZE);
    ctx.strokeStyle = 'rgba(255,205,92,0.95)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(x + r, y + r);
    ctx.lineTo(x + r + (tx - px) / scale, y + r + (tz - pz) / scale);
    ctx.stroke();
    ctx.setLineDash([]);
    star(ctx, x + r + clamp((tx - px) / scale, -r + 14, r - 14),
      y + r + clamp((tz - pz) / scale, -r + 14, r - 14), 10, '#ffd166');
  }
  for (const place of LANDMARKS) {
    const [lx, lz] = worldToMap(place.x, place.z, MAP_SIZE);
    const sx = x + r + (lx - px) / scale, sy = y + r + (lz - pz) / scale;
    if (Math.hypot(sx - x - r, sy - y - r) > r - 9) continue;
    ctx.fillStyle = state.quest.discovered.has(place.id) ? '#ffe9b0' : 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,36,54,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  for (const shrine of state.quest.shrines) {
    const [sx0, sz0] = worldToMap(shrine.x, shrine.z, MAP_SIZE);
    const sx = x + r + (sx0 - px) / scale, sy = y + r + (sz0 - pz) / scale;
    if (Math.hypot(sx - x - r, sy - y - r) > r - 9) continue;
    ctx.fillStyle = shrine.lit ? '#ffb84d' : '#e8e4da';
    ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a4b1d'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // Courier arrow, pointing where she faces (map north is -z).
  ctx.save();
  ctx.translate(x + r, y + r);
  ctx.rotate(state.player.heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#173a4d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,138,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x + r, y + r, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', x + r, y + 20);
}

function star(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(90,52,10,0.9)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

function drawCompass(ctx, state, width) {
  const w = Math.min(520, width * 0.44), x = (width - w) / 2, y = 20;
  panel(ctx, x, y, w, 40);
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  ctx.textAlign = 'center';
  for (let i = 0; i < 8; i++) {
    let rel = i * Math.PI / 4 - state.camera.yaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.25) continue;
    const sx = width / 2 + (rel / 1.25) * (w / 2 - 26);
    ctx.fillStyle = names[i] === 'N' ? '#ffd166' : 'rgba(255,255,255,0.88)';
    ctx.font = names[i].length === 1 ? '700 19px Georgia, serif' : '600 14px Georgia, serif';
    ctx.fillText(names[i], sx, y + 27);
  }
  const target = state.quest.currentTarget();
  if (target) {
    const bearing = Math.atan2(target.x - state.player.x, -(target.z - state.player.z));
    let rel = bearing - state.camera.yaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const sx = width / 2 + clamp(rel / 1.25, -1, 1) * (w / 2 - 26);
    star(ctx, sx, y + 20, 10, '#ffd166');
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(width / 2 - 6, y + 40); ctx.lineTo(width / 2 + 6, y + 40); ctx.lineTo(width / 2, y + 48);
  ctx.closePath(); ctx.fill();
}

function drawQuestCard(ctx, state) {
  const quest = state.quest;
  const target = quest.currentTarget();
  panel(ctx, 22, 22, 340, 132);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText('EMBER VALE · LANTERN ROUND', 42, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 23px Georgia, serif';
  ctx.fillText(target ? `Light ${target.name}` : 'The vale is lit', 42, 82);
  ctx.font = '500 16px Georgia, serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  if (target) {
    const dist = Math.round(Math.hypot(state.player.x - target.x, state.player.z - target.z));
    ctx.fillText(`${dist} paces · follow the golden route`, 42, 108);
  } else {
    ctx.fillText('Every shrine burns before full dark', 42, 108);
  }
  ctx.font = '600 14.5px Georgia, serif';
  ctx.fillStyle = 'rgba(255,233,176,0.92)';
  ctx.fillText('7 landmarks · 5 shrines · sail cart', 42, 132);
  // Shrine pips.
  quest.shrines.forEach((shrine, i) => {
    const x = 262 + i * 22, y = 127;
    ctx.fillStyle = shrine.lit ? '#ffb84d' : 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.arc(x, y, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (shrine.lit) {
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  });
}

function drawStatusBar(ctx, state, width, height) {
  const quest = state.quest;
  panel(ctx, 22, height - 92, 344, 70);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText(`Score ${quest.score}`, 42, height - 58);
  ctx.font = '500 16px Georgia, serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(`Fireflies ${quest.fireflies}   ·   Places ${quest.discovered.size}/${LANDMARKS.length}`, 42, height - 34);
  const phase = state.dayFraction < 0.38 ? 'Morning' : state.dayFraction < 0.58 ? 'Midday'
    : state.dayFraction < 0.74 ? 'Golden hour' : 'Dusk';
  ctx.font = '600 14px Georgia, serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.textAlign = 'right';
  ctx.fillText(`${phase} · clear · wind NW`, 338, height - 58);
  ctx.textAlign = 'left';
  // Stamina / sail speed meter.
  const meterW = 150;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, width - meterW - 24, height - 58, meterW, 13, 7); ctx.fill();
  const fill = state.player.mounted
    ? clamp(Math.abs(state.player.cart.speed) / 47, 0, 1)
    : state.player.stamina;
  ctx.fillStyle = state.player.mounted ? '#7fd4c1' : '#ffd166';
  roundRect(ctx, width - meterW - 24, height - 58, meterW * fill, 13, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 14px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(state.player.mounted ? 'SAIL WIND' : 'STAMINA', width - 24, height - 66);
  // Sun dial: how much daylight is left for the round.
  const dialX = width - 52, dialY = height - 128;
  ctx.strokeStyle = 'rgba(255,217,138,0.7)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(dialX, dialY, 27, Math.PI, 0); ctx.stroke();
  const sunA = Math.PI + clamp((state.dayFraction - 0.02) / 0.84, 0, 1) * Math.PI;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(dialX + Math.cos(sunA) * 27, dialY + Math.sin(sunA) * 27, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawControls(ctx, width, height) {
  const text = 'WASD travel · drag mouse to look · Shift run · Space hop · E sail cart · M map';
  ctx.font = '500 15px Georgia, serif';
  const w = ctx.measureText(text).width + 36;
  panel(ctx, (width - w) / 2, height - 48, w, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.textAlign = 'center';
  ctx.fillText(text, width / 2, height - 26);
}

export function drawHud(ctx, state) {
  // The big map is the whole instrument panel while it is open — compass,
  // minimap and banners step aside instead of crowding its title.
  if (state.mapOpen) return;
  const { width, height } = ctx.canvas;
  drawQuestCard(ctx, state);
  drawCompass(ctx, state, width);
  drawMinimap(ctx, state, width);
  drawStatusBar(ctx, state, width, height);
  drawControls(ctx, width, height);
  const { quest, time } = state;
  // Announcements ride in a slim strip under the compass, clear of the
  // landmarks and the courier at the centre of the frame.
  let announceY = 72;
  if (quest.banner && time < quest.bannerUntil) {
    ctx.textAlign = 'center';
    ctx.font = '700 25px Georgia, serif';
    const w = ctx.measureText(quest.banner).width + 48;
    panel(ctx, (width - w) / 2, announceY, w, 46);
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(quest.banner, width / 2, announceY + 32);
    announceY += 56;
  }
  if (quest.toast && time < quest.toastUntil) {
    ctx.textAlign = 'center';
    ctx.font = '600 19px Georgia, serif';
    const w = ctx.measureText(quest.toast).width + 40;
    panel(ctx, (width - w) / 2, announceY, w, 40);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(quest.toast, width / 2, announceY + 27);
  }
  // Mount prompt when standing by the cart.
  const { player } = state;
  if (!player.mounted && Math.hypot(player.x - player.cart.x, player.z - player.cart.z) < 13) {
    ctx.textAlign = 'center';
    ctx.font = '700 20px Georgia, serif';
    const text = 'Press E to ride the sail cart';
    const w = ctx.measureText(text).width + 44;
    panel(ctx, (width - w) / 2, height - 128, w, 44);
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(text, width / 2, height - 100);
  }
}

/** A painted compass rose for the corner of the vale map. */
function drawCompassRose(ctx, cx, cy) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,22,38,0.55)';
  ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 - Math.PI / 2;
    const long = i === 0 ? 24 : 17;
    ctx.fillStyle = i === 0 ? '#ffd166' : 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * long, cy + Math.sin(a) * long);
    ctx.lineTo(cx + Math.cos(a + 2.55) * 7, cy + Math.sin(a + 2.55) * 7);
    ctx.lineTo(cx + Math.cos(a - 2.55) * 7, cy + Math.sin(a - 2.55) * 7);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - 34);
  ctx.restore();
}

/** The full vale map (M): terrain, road, every named place, courier, route. */
export function drawBigMap(ctx, state) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = 'rgba(10,14,26,0.52)';
  ctx.fillRect(0, 0, width, height);
  const size = Math.min(width, height) * 0.78;
  const x = (width - size) / 2, y = (height - size) / 2;
  panel(ctx, x - 18, y - 58, size + 36, size + 96);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '700 29px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Ember Vale — 7 landmarks · 5 shrines', width / 2, y - 18);
  ctx.drawImage(paintValeMap(), x, y, size, size);
  ctx.strokeStyle = 'rgba(255,217,138,0.8)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, size, size);
  drawCompassRose(ctx, x + size - 44, y + 44);
  const toScreen = (wx, wz) => {
    const [mx, mz] = worldToMap(wx, wz, MAP_SIZE);
    return [x + (mx / MAP_SIZE) * size, y + (mz / MAP_SIZE) * size];
  };
  const target = state.quest.currentTarget();
  if (target) {
    const [px, py] = toScreen(state.player.x, state.player.z);
    const [tx, ty] = toScreen(target.x, target.z);
    ctx.strokeStyle = 'rgba(255,205,92,0.95)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([9, 7]);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.setLineDash([]);
    star(ctx, tx, ty, 15, '#ffd166');
  }
  ctx.font = '600 16px Georgia, serif';
  for (const place of LANDMARKS) {
    const [sx, sy] = toScreen(place.x, place.z);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,36,54,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = 'rgba(16,22,38,0.75)';
    const label = place.name;
    const w = ctx.measureText(label).width + 14;
    roundRect(ctx, sx - w / 2, sy - 32, w, 23, 11); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(label, sx, sy - 15);
  }
  for (const shrine of state.quest.shrines) {
    const [sx, sy] = toScreen(shrine.x, shrine.z);
    ctx.fillStyle = shrine.lit ? '#ffb84d' : '#e8e4da';
    ctx.beginPath(); ctx.arc(sx, sy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a4b1d'; ctx.lineWidth = 2; ctx.stroke();
  }
  const [px, py] = toScreen(state.player.x, state.player.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.player.heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#173a4d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -15); ctx.lineTo(10, 11); ctx.lineTo(0, 6); ctx.lineTo(-10, 11);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '500 17px Georgia, serif';
  ctx.fillText('★ next shrine · amber: lit · white: landmark · dashed: golden route · M to close', width / 2, y + size + 32);
}

/** Title card over the living world — the game is already moving behind it. */
export function drawTitle(ctx, state) {
  const { width, height } = ctx.canvas;
  const grad = ctx.createLinearGradient(0, height * 0.45, 0, height);
  grad.addColorStop(0, 'rgba(12,16,30,0)');
  grad.addColorStop(1, 'rgba(12,16,30,0.66)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, height * 0.45, width, height * 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6dd';
  ctx.font = `700 ${Math.round(height * 0.105)}px Georgia, serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.fillText('EMBER VALE', width / 2, height * 0.74);
  ctx.shadowBlur = 0;
  ctx.font = `italic 500 ${Math.round(height * 0.033)}px Georgia, serif`;
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('7 landmarks · 5 shrines · one sail cart — light them all before full dark', width / 2, height * 0.795);
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 3.2);
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.font = `700 ${Math.round(height * 0.028)}px Georgia, serif`;
  ctx.fillText('Press any key or click to begin the round', width / 2, height * 0.875);
}

export function drawFinish(ctx, state) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = 'rgba(10,14,26,0.45)';
  ctx.fillRect(0, 0, width, height);
  const w = 560, h = 300, x = (width - w) / 2, y = (height - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '700 40px Georgia, serif';
  ctx.fillText('The Vale Is Lit', width / 2, y + 72);
  ctx.fillStyle = '#ffffff';
  ctx.font = '500 22px Georgia, serif';
  ctx.fillText(`Score ${state.quest.score} · Fireflies ${state.quest.fireflies}`, width / 2, y + 128);
  ctx.fillText(`Places discovered ${state.quest.discovered.size} of ${LANDMARKS.length}`, width / 2, y + 166);
  ctx.font = 'italic 500 20px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('Keep wandering, or press R to run the round again', width / 2, y + 228);
}
