// Chase-camera renderer: sunset sky, projected heightfield terrain with a
// river and runway, ring gates, pines, farmhouses and drifting clouds.

import { clamp, lerp, terrainHeight, riverCenterX, RUNWAY, wrapAngle } from './world.js';
import { drawAircraft } from './aircraft.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width;
    this.H = canvas.height;
  }

  // Camera sits behind and above the aircraft, looking along its heading.
  camera(plane, view) {
    const back = view === 'cockpit' ? 2 : 46;
    const up = view === 'cockpit' ? 3.4 : 13;
    return {
      x: plane.x - Math.sin(plane.heading) * back,
      y: plane.y + up,
      z: plane.z - Math.cos(plane.heading) * back,
      heading: plane.heading,
      pitch: plane.pitch * 0.55 - 0.045,
      roll: plane.roll * (view === 'cockpit' ? 0.9 : 0.45),
    };
  }

  project(cam, x, y, z) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
    const rx = dx * cos - dz * sin;
    const rz = dx * sin + dz * cos;
    if (rz < 4) return null;
    const cp = Math.cos(-cam.pitch), sp = Math.sin(-cam.pitch);
    const ry = dy * cp - rz * sp;
    const rz2 = dy * sp + rz * cp;
    if (rz2 < 4) return null;
    const f = this.H * 1.12;
    let sx = this.W / 2 + (rx / rz2) * f;
    let sy = this.H * 0.52 - (ry / rz2) * f;
    // Roll the whole frame a little with the aircraft.
    const cx = sx - this.W / 2, cy = sy - this.H / 2;
    const cr = Math.cos(-cam.roll), sr = Math.sin(-cam.roll);
    sx = this.W / 2 + cx * cr - cy * sr;
    sy = this.H / 2 + cx * sr + cy * cr;
    return { x: sx, y: sy, depth: rz2, scale: f / rz2 };
  }

  drawSky(cam, time) {
    const { ctx, W, H } = this;
    const horizon = H * 0.52 + cam.pitch * H * 0.9;
    const grad = ctx.createLinearGradient(0, 0, 0, horizon + H * 0.2);
    grad.addColorStop(0, '#2c3a67');
    grad.addColorStop(0.42, '#7a5a8c');
    grad.addColorStop(0.72, '#e2703a');
    grad.addColorStop(1, '#ffc46b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Below the horizon the ground haze takes over where terrain rows end.
    ctx.fillStyle = '#9c7a52';
    ctx.fillRect(0, horizon + H * 0.16, W, H);

    // The low sun, placed by bearing so turning sweeps it across the sky.
    const sunBearing = wrapAngle(2.35 - cam.heading);
    if (Math.abs(sunBearing) < 1.5) {
      const sx = W / 2 + Math.tan(sunBearing) * H * 1.12;
      const sy = horizon - H * 0.10;
      const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.55);
      glow.addColorStop(0, 'rgba(255,236,190,0.95)');
      glow.addColorStop(0.12, 'rgba(255,190,110,0.55)');
      glow.addColorStop(1, 'rgba(255,150,80,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(sx, sy, H * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }

    // Early stars up high, fading near the glow.
    ctx.fillStyle = 'rgba(255,250,235,0.8)';
    for (let i = 0; i < 90; i++) {
      const px = ((i * 7919) % W);
      const py = ((i * 104729) % Math.floor(H * 0.34));
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i));
      ctx.globalAlpha = tw * (1 - py / (H * 0.4));
      ctx.fillRect(px, py, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    return horizon;
  }

  terrainColor(x, z, h, slope, depth = 0) {
    const fog = clamp((depth - 900) / 2600, 0, 0.62);
    const haze = (r, g, b) => `rgb(${Math.round(lerp(r, 238, fog))},${Math.round(lerp(g, 164, fog))},${Math.round(lerp(b, 112, fog))})`;
    const river = Math.abs(x - riverCenterX(z));
    if (river < 55 && h < 40) return haze(74, 144, 184);           // river water
    if (river < 78 && h < 46) return haze(203, 180, 137);          // sandy bank
    if (Math.abs(x) < 260 && Math.abs(z) < 900) return haze(134, 168, 94); // airfield grass
    const t = clamp(h / 420, 0, 1);
    const patch = 0.92 + 0.16 * Math.abs(Math.sin(x * 0.011) * Math.cos(z * 0.009));
    const shade = clamp(1 - slope * 0.75, 0.62, 1.1) * patch;
    if (h > 430) return haze(238 * shade, 232 * shade, 226 * shade);
    return haze(lerp(104, 222, t) * shade, lerp(142, 176, t) * shade, lerp(76, 156, t) * shade);
  }

  drawTerrain(cam) {
    const { ctx } = this;
    const step = 150;
    const rows = [];
    // Grid in camera space, rotated into the world, drawn far to near.
    // Rows bunch up near the camera so the foreground keeps its detail.
    const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
    const cols = 52;
    const distances = [3400, 2600, 1950, 1450, 1060, 770, 560, 405, 295, 215, 155, 110, 78, 52];
    for (const d of distances) {
      const row = [];
      const width = 1000 + d * 1.45;
      for (let i = 0; i <= cols; i++) {
        const s = (i / cols * 2 - 1) * width;
        const wx = cam.x + sin * d + cos * s;
        const wz = cam.z + cos * d - sin * s;
        row.push({ wx, wz, h: terrainHeight(wx, wz) });
      }
      rows.push(row);
    }
    for (let r = 0; r < rows.length - 1; r++) {
      const far = rows[r], near = rows[r + 1];
      for (let c = 0; c < far.length - 1; c++) {
        const a = far[c], b = far[c + 1], d2 = near[c + 1], e = near[c];
        const pa = this.project(cam, a.wx, a.h, a.wz);
        const pb = this.project(cam, b.wx, b.h, b.wz);
        const pd = this.project(cam, d2.wx, d2.h, d2.wz);
        const pe = this.project(cam, e.wx, e.h, e.wz);
        if (!pa || !pb || !pd || !pe) continue;
        const hAvg = (a.h + b.h + d2.h + e.h) / 4;
        const slope = Math.abs(a.h - d2.h) / step + Math.abs(b.h - e.h) / step;
        ctx.fillStyle = this.terrainColor((a.wx + d2.wx) / 2, (a.wz + d2.wz) / 2, hAvg, slope, pa.depth);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.lineTo(pd.x, pd.y);
        ctx.lineTo(pe.x, pe.y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  drawRunway(cam, time) {
    const { ctx } = this;
    const hw = RUNWAY.halfWidth, hl = RUNWAY.halfLength;
    const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]
      .map(([x, z]) => this.project(cam, x, 0.6, z));
    if (corners.some((p) => !p)) return;
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath();
    corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    // Centreline dashes and threshold bars.
    ctx.fillStyle = '#f2ead8';
    for (let z = -hl + 30; z < hl - 20; z += 64) {
      const a = this.project(cam, -1.6, 0.8, z);
      const b = this.project(cam, 1.6, 0.8, z);
      const c = this.project(cam, 1.6, 0.8, z + 30);
      const d = this.project(cam, -1.6, 0.8, z + 30);
      if (!a || !b || !c || !d) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath(); ctx.fill();
    }
    // Edge lights, blinking amber, guide the eye home at dusk.
    const blink = 0.55 + 0.45 * Math.sin(time * 3.2);
    for (let z = -hl; z <= hl; z += 80) {
      for (const side of [-1, 1]) {
        const p = this.project(cam, side * (hw + 4), 1.6, z);
        if (!p) continue;
        const r = clamp(p.scale * 1.5, 1.2, 6);
        ctx.fillStyle = `rgba(255,196,90,${blink})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Windsоck pole beside the threshold.
    const pole = this.project(cam, 46, 0, -hl + 40);
    const poleTop = this.project(cam, 46, 13, -hl + 40);
    if (pole && poleTop) {
      ctx.strokeStyle = '#e8e2d2';
      ctx.lineWidth = Math.max(1, poleTop.scale * 0.5);
      ctx.beginPath(); ctx.moveTo(pole.x, pole.y); ctx.lineTo(poleTop.x, poleTop.y); ctx.stroke();
      ctx.fillStyle = '#e2703a';
      ctx.beginPath();
      ctx.moveTo(poleTop.x, poleTop.y);
      ctx.lineTo(poleTop.x + poleTop.scale * 7, poleTop.y + poleTop.scale * 1.2);
      ctx.lineTo(poleTop.x, poleTop.y + poleTop.scale * 2.4);
      ctx.closePath(); ctx.fill();
    }
  }

  drawScenery(cam, scenery) {
    const { ctx } = this;
    const visible = [];
    for (const item of scenery) {
      const dx = item.x - cam.x, dz = item.z - cam.z;
      const dist2 = dx * dx + dz * dz;
      if (dist2 > 1900 * 1900) continue;
      visible.push({ item, dist2 });
    }
    visible.sort((a, b) => b.dist2 - a.dist2);
    for (const { item } of visible) {
      const base = terrainHeight(item.x, item.z);
      const p = this.project(cam, item.x, base, item.z);
      if (!p) continue;
      const s = p.scale * item.s;
      if (s < 0.6) continue;
      if (item.kind === 'pine') {
        ctx.fillStyle = '#5a4030';
        ctx.fillRect(p.x - s * 0.7, p.y - s * 4, s * 1.4, s * 4);
        for (let tier = 0; tier < 3; tier++) {
          const w = s * (7 - tier * 1.9);
          const yBase = p.y - s * (3 + tier * 4.4);
          ctx.fillStyle = tier % 2 ? '#2e5d3a' : '#37704a';
          ctx.beginPath();
          ctx.moveTo(p.x - w / 2, yBase);
          ctx.lineTo(p.x + w / 2, yBase);
          ctx.lineTo(p.x, yBase - s * 6.4);
          ctx.closePath(); ctx.fill();
        }
      } else {
        const w = s * 13, h = s * 7;
        ctx.fillStyle = item.hue < 0.5 ? '#e6d7bd' : '#cdb894';
        ctx.fillRect(p.x - w / 2, p.y - h, w, h);
        ctx.fillStyle = '#a34a32';
        ctx.beginPath();
        ctx.moveTo(p.x - w * 0.58, p.y - h);
        ctx.lineTo(p.x + w * 0.58, p.y - h);
        ctx.lineTo(p.x, p.y - h - s * 5);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,205,110,0.95)';
        ctx.fillRect(p.x - w * 0.28, p.y - h * 0.62, s * 2.2, s * 2.6);
        ctx.fillRect(p.x + w * 0.14, p.y - h * 0.62, s * 2.2, s * 2.6);
      }
    }
  }

  drawClouds(cam, clouds, time) {
    const { ctx } = this;
    const sorted = [...clouds].sort((a, b) =>
      ((b.x - cam.x) ** 2 + (b.z - cam.z) ** 2) - ((a.x - cam.x) ** 2 + (a.z - cam.z) ** 2));
    for (const cloud of sorted) {
      const drift = Math.sin(time * 0.02 + cloud.z * 0.001) * 30;
      const p = this.project(cam, cloud.x + drift, cloud.y, cloud.z);
      if (!p || p.depth < 750) continue;
      const w = Math.min(cloud.w * p.scale, this.W * 0.30);
      if (w < 8) continue;
      const warm = cloud.warm;
      ctx.fillStyle = `rgba(${Math.round(lerp(250, 255, warm))},${Math.round(lerp(198, 220, warm))},${Math.round(lerp(182, 206, warm))},0.62)`;
      for (const [ox, oy, ow] of [[0, 0, 1], [-0.32, 0.10, 0.62], [0.34, 0.08, 0.7], [0.05, -0.16, 0.55]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.32, w * ow * 0.5, w * 0.16 * ow, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(120,80,110,0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + w * 0.10, w * 0.46, w * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawRings(cam, rings, nextIndex, time) {
    const { ctx } = this;
    const sorted = rings
      .map((ring) => ({ ring, d: (ring.x - cam.x) ** 2 + (ring.z - cam.z) ** 2 }))
      .sort((a, b) => b.d - a.d);
    for (const { ring } of sorted) {
      if (ring.taken) continue;
      const isNext = ring.index === nextIndex;
      const pulse = isNext ? 1 + Math.sin(time * 4) * 0.05 : 1;
      const pts = [];
      for (let i = 0; i <= 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        // Rings face roughly along the course: circle in the x/y plane.
        const p = this.project(cam,
          ring.x + Math.cos(a) * ring.radius * pulse,
          ring.y + Math.sin(a) * ring.radius * pulse,
          ring.z);
        if (!p) { pts.length = 0; break; }
        pts.push(p);
      }
      if (!pts.length) continue;
      const depth = pts[0].depth;
      ctx.lineWidth = clamp(260 / depth, 2, 15);
      ctx.strokeStyle = isNext ? 'rgba(255,214,90,0.28)' : 'rgba(140,220,255,0.20)';
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      ctx.lineWidth = clamp(120 / depth, 1.4, 7);
      ctx.strokeStyle = isNext ? '#ffd65a' : '#8cdcff';
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      // Chevrons on the next ring point the way through.
      if (isNext) {
        const c = this.project(cam, ring.x, ring.y + ring.radius + 14, ring.z);
        if (c) {
          const s = clamp(c.scale * 7, 5, 26);
          ctx.fillStyle = '#ffd65a';
          ctx.beginPath();
          ctx.moveTo(c.x - s, c.y - s * 0.7);
          ctx.lineTo(c.x + s, c.y - s * 0.7);
          ctx.lineTo(c.x, c.y + s * 0.5);
          ctx.closePath(); ctx.fill();
        }
      }
    }
  }

  drawCockpit(plane, time) {
    const { ctx, W, H } = this;
    // Nose and cowling low in frame, canopy frame around the edges.
    const nose = ctx.createLinearGradient(0, H * 0.72, 0, H);
    nose.addColorStop(0, '#e8b04b');
    nose.addColorStop(1, '#8a5a28');
    ctx.fillStyle = nose;
    ctx.beginPath();
    ctx.moveTo(W * 0.36, H);
    ctx.quadraticCurveTo(W * 0.44, H * 0.76, W * 0.5, H * 0.74);
    ctx.quadraticCurveTo(W * 0.56, H * 0.76, W * 0.64, H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(240,230,210,0.16)';
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 0.735, W * 0.13, H * 0.035, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(24,26,36,0.92)';
    ctx.lineWidth = H * 0.035;
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(W * 0.16, H * 0.30);
    ctx.moveTo(W, H); ctx.lineTo(W * 0.84, H * 0.30);
    ctx.stroke();
    ctx.lineWidth = H * 0.02;
    ctx.beginPath();
    ctx.moveTo(W * 0.16, H * 0.30);
    ctx.quadraticCurveTo(W / 2, H * 0.10, W * 0.84, H * 0.30);
    ctx.stroke();
    void plane; void time;
  }

  draw(state) {
    const { plane, view, rings, nextRing, scenery, clouds, time } = state;
    const cam = this.camera(plane, view);
    this.drawSky(cam, time);
    this.drawTerrain(cam);
    this.drawRunway(cam, time);
    this.drawScenery(cam, scenery);
    this.drawRings(cam, rings, nextRing, time);
    this.drawClouds(cam, clouds, time);
    if (view === 'chase') {
      const s = this.H * 0.30;
      drawAircraft(this.ctx, this.W / 2, this.H * 0.62, s, plane, time);
    } else {
      this.drawCockpit(plane, time);
    }
    return cam;
  }
}
