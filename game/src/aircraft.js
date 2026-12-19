// The Senja Kestrel: a forgiving taildragger flight model and its drawing.
// Speeds are m/s internally; the HUD converts to knots.

import { clamp, terrainHeight, onRunway, wrapAngle } from './world.js';

export class Aircraft {
  constructor() { this.reset(); }

  reset() {
    this.x = 0; this.y = 3; this.z = -330;      // lined up on runway 36
    this.heading = 0;                            // radians, 0 = north (+z)
    this.pitch = 0;                              // radians, nose up positive
    this.roll = 0;                               // radians, right bank positive
    this.speed = 0;
    this.throttle = 0;                           // 0..1
    this.verticalSpeed = 0;
    this.fuel = 100;
    this.hull = 100;
    this.airborne = false;
    this.crashed = false;
    this.stalled = false;
    this.propAngle = 0;
    this.touchdownRate = 0;
  }

  get knots() { return this.speed * 1.944; }
  get altitudeFt() { return Math.max(0, this.y) * 3.281; }
  get headingDeg() { return ((this.heading * 180 / Math.PI) % 360 + 360) % 360; }
  get groundY() { return terrainHeight(this.x, this.z); }
  get agl() { return this.y - this.groundY; }

  // One physics step. Returns event strings: 'liftoff', 'touchdown', 'crash', 'stall'.
  step(dt, axes) {
    const events = [];
    if (this.crashed) { this.speed = Math.max(0, this.speed - 30 * dt); return events; }

    this.throttle = clamp(this.throttle + axes.throttle * dt * 0.55, 0, 1);
    if (this.fuel <= 0) this.throttle = 0;
    this.fuel = Math.max(0, this.fuel - dt * (0.16 + this.throttle * 0.62));

    const authority = clamp(this.speed / 34, 0.25, 1);   // controls bite with airflow
    this.roll += (axes.roll * 0.95 - this.roll) * Math.min(1, dt * 3.2) * authority + axes.roll * dt * 0.4;
    this.roll = clamp(this.roll, -1.25, 1.25);
    if (this.airborne) {
      this.pitch = clamp(this.pitch + axes.pitch * dt * 0.62 * authority, -0.72, 0.62);
      this.heading = wrapAngle(this.heading + (Math.sin(this.roll) * 0.52 + axes.yaw * 0.22) * dt * authority);
    } else {
      this.pitch = clamp(this.pitch + axes.pitch * dt * 0.5, -0.06, 0.3);
      this.heading = wrapAngle(this.heading + axes.yaw * dt * 0.35 * clamp(this.speed / 12, 0, 1));
      this.roll *= Math.max(0, 1 - dt * 4);
    }

    // Thrust, drag, gravity along the flight path, and ground friction.
    const thrust = this.throttle * 15.5;
    const drag = 0.0038 * this.speed * this.speed + Math.abs(this.roll) * 1.1;
    const gravity = this.airborne ? Math.sin(this.pitch) * 9.4 : 0;
    this.speed = Math.max(0, this.speed + (thrust - drag - gravity) * dt);
    if (!this.airborne) {
      this.speed = Math.max(0, this.speed - (axes.brake ? 16 : 1.4) * dt);
    } else if (axes.brake) {
      this.speed = Math.max(18, this.speed - 9 * dt);    // air brake / flaps
    }

    this.stalled = this.airborne && this.speed < 24;
    if (this.stalled) {
      this.pitch = Math.max(-0.55, this.pitch - dt * 0.7);  // nose drops on its own
      events.push('stall');
    }

    const vx = Math.sin(this.heading) * Math.cos(this.pitch) * this.speed;
    const vz = Math.cos(this.heading) * Math.cos(this.pitch) * this.speed;
    const vy = Math.sin(this.pitch) * this.speed - (this.stalled ? 7 : 0);
    this.x += vx * dt;
    this.z += vz * dt;
    this.verticalSpeed = vy;
    this.y += vy * dt;
    this.propAngle += dt * (6 + this.throttle * 46);

    const ground = this.groundY + 2.2;
    if (!this.airborne) {
      this.y = ground;
      if (this.speed > 31 && this.pitch > 0.07) {
        this.airborne = true;
        events.push('liftoff');
      }
    } else if (this.y <= ground) {
      this.y = ground;
      this.touchdownRate = vy;
      const gentle = vy > -4.2 && Math.abs(this.roll) < 0.38;
      const strip = onRunway(this.x, this.z);
      if (gentle && this.speed < 62) {
        this.airborne = false;
        this.pitch = Math.min(this.pitch, 0.05);
        if (!strip) this.hull -= 9;                     // rough field arrival
        events.push(strip ? 'touchdown-runway' : 'touchdown-field');
      } else {
        this.hull -= clamp((-vy - 3) * 13 + Math.abs(this.roll) * 26, 18, 100);
        events.push('crash');
        if (this.hull <= 0) { this.crashed = true; this.hull = 0; }
        else { this.airborne = false; this.speed *= 0.45; this.roll = 0; }
      }
    }
    return events;
  }
}

// Draw the Kestrel from behind-above, banking with roll. cx/cy is its centre,
// s its half-span in pixels. Used in chase view; cockpit view hides the body.
export function drawAircraft(ctx, cx, cy, s, plane, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  const bob = Math.sin(time * 2.1) * s * 0.012;
  ctx.translate(0, bob);

  // Soft shadow ellipse under the fuselage for depth.
  ctx.fillStyle = 'rgba(20,16,40,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.34, s * 0.72, s * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();

  const wing = (dir) => {
    const grad = ctx.createLinearGradient(0, 0, dir * s, 0);
    grad.addColorStop(0, '#f4e3c2');
    grad.addColorStop(0.75, '#e8b04b');
    grad.addColorStop(1, '#c94f30');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.10, -s * 0.05);
    ctx.lineTo(dir * s, s * 0.10);
    ctx.lineTo(dir * s * 0.97, s * 0.24);
    ctx.lineTo(dir * s * 0.12, s * 0.17);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,20,0.55)';
    ctx.lineWidth = Math.max(1, s * 0.012);
    ctx.stroke();
    // Roundel near each tip.
    ctx.fillStyle = '#274156';
    ctx.beginPath();
    ctx.ellipse(dir * s * 0.78, s * 0.155, s * 0.085, s * 0.045, dir * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7f0dd';
    ctx.beginPath();
    ctx.ellipse(dir * s * 0.78, s * 0.155, s * 0.04, s * 0.022, dir * 0.12, 0, Math.PI * 2);
    ctx.fill();
  };
  wing(-1);
  wing(1);

  // Tailplane and fin.
  ctx.fillStyle = '#d98a3d';
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, s * 0.52);
  ctx.lineTo(s * 0.34, s * 0.52);
  ctx.lineTo(s * 0.26, s * 0.64);
  ctx.lineTo(-s * 0.26, s * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c94f30';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.34);
  ctx.lineTo(s * 0.055, s * 0.62);
  ctx.lineTo(-s * 0.055, s * 0.62);
  ctx.closePath();
  ctx.fill();

  // Fuselage, nose away from the viewer.
  const body = ctx.createLinearGradient(-s * 0.13, 0, s * 0.13, 0);
  body.addColorStop(0, '#b9c6c9');
  body.addColorStop(0.5, '#f7f0dd');
  body.addColorStop(1, '#9fb2b5');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.52);
  ctx.bezierCurveTo(s * 0.14, -s * 0.34, s * 0.13, s * 0.28, s * 0.045, s * 0.62);
  ctx.lineTo(-s * 0.045, s * 0.62);
  ctx.bezierCurveTo(-s * 0.13, s * 0.28, -s * 0.14, -s * 0.34, 0, -s * 0.52);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,50,40,0.5)';
  ctx.stroke();

  // Canopy glass with a sunset glint.
  const glass = ctx.createLinearGradient(0, -s * 0.3, 0, s * 0.12);
  glass.addColorStop(0, '#ffe9b8');
  glass.addColorStop(0.45, '#7fb6c9');
  glass.addColorStop(1, '#274156');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.08, s * 0.082, s * 0.21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,55,0.8)';
  ctx.stroke();

  // Spinner and blurred propeller disc at the nose.
  ctx.fillStyle = 'rgba(240,230,210,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.52, s * 0.30, s * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,45,30,0.65)';
  ctx.lineWidth = Math.max(1.5, s * 0.02);
  const pa = plane.propAngle;
  ctx.beginPath();
  ctx.moveTo(Math.cos(pa) * s * 0.29, -s * 0.52 + Math.sin(pa) * s * 0.05);
  ctx.lineTo(-Math.cos(pa) * s * 0.29, -s * 0.52 - Math.sin(pa) * s * 0.05);
  ctx.stroke();
  ctx.fillStyle = '#c94f30';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.52, s * 0.045, s * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
