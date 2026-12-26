// A small software 3D engine on Canvas 2D: every visible surface in the vale
// is a flat-shaded polygon, sun-lit, fogged with distance, painted far to near.
// No library, no GPU — just projection, clipping and a painter's sort.

import { clamp, lerp } from './random.js';

export function makeCamera() {
  return { x: 0, y: 20, z: 0, yaw: 0, pitch: -0.22, focal: 600 };
}

function cameraBasis(cam) {
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const fwd = [sy * cp, sp, -cy * cp];
  const right = [cy, 0, sy];
  const up = [
    right[1] * fwd[2] - right[2] * fwd[1],
    right[2] * fwd[0] - right[0] * fwd[2],
    right[0] * fwd[1] - right[1] * fwd[0],
  ];
  return { fwd, right, up };
}

export class Scene {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.polys = [];
    this.glows = [];   // screen-space additive sprites, drawn after polygons
    this.labels = [];  // floating landmark name plates
    this.sunDir = [0.45, 0.78, -0.35];
    this.sunTint = [1, 0.96, 0.88];
    this.ambient = 0.42;
    this.fogColor = [0.74, 0.82, 0.92];
    this.fogNear = 190;
    this.fogFar = 560;
  }

  /** Queue one flat polygon. pts are [x,y,z] world points; color is [r,g,b]. */
  poly(pts, color, options = {}) {
    this.polys.push({ pts, color, alpha: options.alpha ?? 1, glow: options.glow ?? 0, flat: options.flat ?? false });
  }

  quad(a, b, c, d, color, options) { this.poly([a, b, c, d], color, options); }
  tri(a, b, c, color, options) { this.poly([a, b, c], color, options); }

  /** Axis-aligned (optionally yawed) box sitting on its base centre. */
  box(cx, baseY, cz, w, h, d, color, yaw = 0, options) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const corner = (lx, ly, lz) => [cx + lx * c + lz * s, baseY + ly, cz - lx * s + lz * c];
    const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
    const A = corner(x0, 0, z0), B = corner(x1, 0, z0), C = corner(x1, 0, z1), D = corner(x0, 0, z1);
    const A2 = corner(x0, h, z0), B2 = corner(x1, h, z0), C2 = corner(x1, h, z1), D2 = corner(x0, h, z1);
    this.quad(D, C, C2, D2, color, options);
    this.quad(B, A, A2, B2, shade(color, 0.82), options);
    this.quad(C, B, B2, C2, shade(color, 0.92), options);
    this.quad(A, D, D2, A2, shade(color, 0.74), options);
    this.quad(A2, B2, C2, D2, shade(color, 1.08), options);
  }

  /** Gabled roof prism: ridge runs along local z. */
  roof(cx, baseY, cz, w, h, d, color, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const corner = (lx, ly, lz) => [cx + lx * c + lz * s, baseY + ly, cz - lx * s + lz * c];
    const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
    const eaveL0 = corner(x0, 0, z0), eaveR0 = corner(x1, 0, z0);
    const eaveL1 = corner(x0, 0, z1), eaveR1 = corner(x1, 0, z1);
    const ridge0 = corner(0, h, z0), ridge1 = corner(0, h, z1);
    this.quad(eaveL0, ridge0, ridge1, eaveL1, color);
    this.quad(ridge0, eaveR0, eaveR1, ridge1, shade(color, 0.8));
    this.tri(eaveL1, ridge1, eaveR1, shade(color, 0.9));
    this.tri(eaveR0, ridge0, eaveL0, shade(color, 0.7));
  }

  /** Tapered cylinder (lighthouse, tower, tree trunk, shrine post). */
  cylinder(cx, baseY, cz, rBottom, rTop, h, color, sides = 9, options) {
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
      const p = (r, y, a) => [cx + Math.sin(a) * r, baseY + y, cz + Math.cos(a) * r];
      this.quad(p(rBottom, 0, a0), p(rBottom, 0, a1), p(rTop, h, a1), p(rTop, h, a0),
        shade(color, 0.78 + 0.3 * Math.abs(Math.sin(a0 + 0.6))), options);
    }
    const cap = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      cap.push([cx + Math.sin(a) * rTop, baseY + h, cz + Math.cos(a) * rTop]);
    }
    this.poly(cap, shade(color, 1.1), options);
  }

  /** Cone (pine canopy, hat, cloak, spire). */
  cone(cx, baseY, cz, radius, h, color, sides = 8, options) {
    const apex = [cx, baseY + h, cz];
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
      const p = (a) => [cx + Math.sin(a) * radius, baseY, cz + Math.cos(a) * radius];
      this.tri(p(a0), p(a1), apex, shade(color, 0.72 + 0.42 * Math.abs(Math.sin(a0 + 0.7))), options);
    }
  }

  /** Squashed octahedron: rocks, bushes, heads, lanterns, clouds. */
  blob(cx, cy, cz, rx, ry, rz, color, options) {
    const top = [cx, cy + ry, cz], bottom = [cx, cy - ry, cz];
    const ring = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ring.push([cx + Math.sin(a) * rx, cy, cz + Math.cos(a) * rz]);
    }
    for (let i = 0; i < 6; i++) {
      const a = ring[i], b = ring[(i + 1) % 6];
      const tone = 0.8 + 0.35 * Math.abs(Math.sin(i * 1.05 + 0.5));
      this.tri(a, b, top, shade(color, tone), options);
      this.tri(b, a, bottom, shade(color, tone * 0.72), options);
    }
  }

  glow(x, y, z, radius, color, alpha = 0.5) {
    this.glows.push({ x, y, z, radius, color, alpha });
  }

  label(x, y, z, text, color = '#ffffff') {
    this.labels.push({ x, y, z, text, color });
  }

  /** Project, clip, shade, fog and paint everything queued this frame. */
  render(ctx, cam) {
    const { fwd, right, up } = cameraBasis(cam);
    const focal = cam.focal;
    const cx0 = this.width / 2, cy0 = this.height / 2;
    const drawn = [];
    for (const item of this.polys) {
      const view = item.pts.map(([x, y, z]) => {
        const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
        return [
          dx * right[0] + dy * right[1] + dz * right[2],
          dx * up[0] + dy * up[1] + dz * up[2],
          dx * fwd[0] + dy * fwd[1] + dz * fwd[2],
        ];
      });
      const clipped = clipNear(view, 1.2);
      if (clipped.length < 3) continue;
      let depth = 0;
      for (const p of clipped) depth += p[2];
      depth /= clipped.length;
      if (depth > this.fogFar + 260) continue;
      drawn.push({ item, clipped, depth });
    }
    drawn.sort((a, b) => b.depth - a.depth);
    for (const { item, clipped, depth } of drawn) {
      const lit = item.flat ? item.color : this.light(item);
      const fogged = this.fog(lit, depth);
      ctx.fillStyle = rgba(fogged, item.alpha);
      ctx.beginPath();
      clipped.forEach(([x, y, z], i) => {
        const sx = cx0 + (x / z) * focal, sy = cy0 - (y / z) * focal;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fill();
      if (item.alpha >= 0.7) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.stroke(); }
    }
    // Additive glows: lanterns, beacons, fireflies, sun-lit windows.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const g of this.glows) {
      const p = project(cam, fwd, right, up, g.x, g.y, g.z);
      if (!p) continue;
      const r = Math.min((g.radius / p.z) * focal, 340);
      if (r < 1) continue;
      const gx = cx0 + p.x, gy = cy0 + p.y;
      const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      grad.addColorStop(0, rgba(g.color, g.alpha));
      grad.addColorStop(1, rgba(g.color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Landmark name plates. Nearest plate wins; any plate that would overlap
    // one already placed is dropped, so names never stack into a smear.
    ctx.save();
    ctx.textAlign = 'center';
    const plates = [];
    for (const label of this.hideLabels ? [] : this.labels) {
      const p = project(cam, fwd, right, up, label.x, label.y, label.z);
      if (!p || p.z > 620) continue;
      const size = clamp(3600 / p.z, 12, 22);
      ctx.font = `600 ${size}px Georgia, serif`;
      const w = ctx.measureText(label.text).width + 18;
      plates.push({
        label, size, w, depth: p.z,
        x: cx0 + p.x - w / 2, y: cy0 + p.y - size * 0.95, h: size * 1.5,
        textX: cx0 + p.x, textY: cy0 + p.y + size * 0.32,
      });
    }
    plates.sort((a, b) => a.depth - b.depth);
    const placed = [];
    for (const plate of plates) {
      if (plate.x < 6 || plate.x + plate.w > this.width - 6) continue; // never clip a name
      const collides = placed.some((q) =>
        plate.x < q.x + q.w + 6 && plate.x + plate.w + 6 > q.x &&
        plate.y < q.y + q.h + 4 && plate.y + plate.h + 4 > q.y);
      if (collides) continue;
      placed.push(plate);
      ctx.font = `600 ${plate.size}px Georgia, serif`;
      ctx.fillStyle = 'rgba(14,20,36,0.68)';
      roundRect(ctx, plate.x, plate.y, plate.w, plate.h, plate.size * 0.75);
      ctx.fill();
      ctx.fillStyle = plate.label.color;
      ctx.fillText(plate.label.text, plate.textX, plate.textY);
    }
    ctx.restore();
    this.polys.length = 0;
    this.glows.length = 0;
    this.labels.length = 0;
  }

  light(item) {
    const [a, b, c] = item.pts;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    if (ny < 0 && Math.abs(ny) > 0.6) { nx = -nx; ny = -ny; nz = -nz; }
    const diffuse = Math.max(0, nx * this.sunDir[0] + ny * this.sunDir[1] + nz * this.sunDir[2]);
    const level = this.ambient + (1 - this.ambient) * diffuse;
    return [
      clamp(item.color[0] * level * this.sunTint[0] + item.glow, 0, 1.4),
      clamp(item.color[1] * level * this.sunTint[1] + item.glow * 0.82, 0, 1.4),
      clamp(item.color[2] * level * this.sunTint[2] + item.glow * 0.5, 0, 1.4),
    ];
  }

  fog(color, depth) {
    const t = clamp((depth - this.fogNear) / (this.fogFar - this.fogNear), 0, 1);
    const f = t * t * (3 - 2 * t);
    return [lerp(color[0], this.fogColor[0], f), lerp(color[1], this.fogColor[1], f), lerp(color[2], this.fogColor[2], f)];
  }
}

function project(cam, fwd, right, up, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
  if (cz < 1.5) return null;
  const cx = dx * right[0] + dy * right[1] + dz * right[2];
  const cy = dx * up[0] + dy * up[1] + dz * up[2];
  return { x: cam.focal * cx / cz, y: -cam.focal * cy / cz, z: cz, sx: cx, sy: cy };
}

/** Screen position of a world point, for HUD markers. Null when behind. */
export function screenPoint(cam, width, height, x, y, z) {
  const { fwd, right, up } = cameraBasis(cam);
  const p = project(cam, fwd, right, up, x, y, z);
  if (!p) return null;
  return { x: width / 2 + p.x, y: height / 2 + p.y, depth: p.z };
}

function clipNear(view, near) {
  const out = [];
  for (let i = 0; i < view.length; i++) {
    const cur = view[i], prev = view[(i + view.length - 1) % view.length];
    const curIn = cur[2] >= near, prevIn = prev[2] >= near;
    if (curIn !== prevIn) {
      const t = (near - prev[2]) / (cur[2] - prev[2]);
      out.push([lerp(prev[0], cur[0], t), lerp(prev[1], cur[1], t), near]);
    }
    if (curIn) out.push(cur);
  }
  return out;
}

export function shade(color, factor) {
  return [clamp(color[0] * factor, 0, 1), clamp(color[1] * factor, 0, 1), clamp(color[2] * factor, 0, 1)];
}

export function rgba(color, alpha = 1) {
  const r = Math.round(clamp(color[0], 0, 1) * 255);
  const g = Math.round(clamp(color[1], 0, 1) * 255);
  const b = Math.round(clamp(color[2], 0, 1) * 255);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
