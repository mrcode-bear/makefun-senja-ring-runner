// Senja Airworks — Ring Runner. Game state, mission flow and the main loop.

import { Aircraft } from './aircraft.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { EngineAudio } from './audio.js';
import { MISSIONS, makeRings, makeScenery, makeClouds, clamp } from './world.js';
import { drawHud, drawMenu, drawEndCard } from './hud.js';

const canvas = document.getElementById('sky');
const renderer = new Renderer(canvas);
const ctx = renderer.ctx;
const input = new Input(canvas);
const audio = new EngineAudio();

class Game {
  constructor() {
    this.plane = new Aircraft();
    this.missions = MISSIONS;
    this.missionIndex = 0;
    this.mission = MISSIONS[0];
    this.scenery = makeScenery();
    this.clouds = makeClouds();
    this.view = 'chase';
    this.state = 'menu';           // menu | flying | ended
    this.time = 0;
    this.elapsed = 0;
    this.score = 0;
    this.message = '';
    this.messageUntil = 0;
    this.won = false;
    this.endReason = '';
    this.paused = false;
    this.setupMission(0);
    this.applyShotMode();
  }

  setupMission(index) {
    this.missionIndex = index;
    this.mission = MISSIONS[index];
    this.rings = makeRings(this.mission);
    this.nextRing = 0;
    this.ringsTaken = 0;
    this.plane.reset();
    this.plane.fuel = this.mission.fuel;
    this.elapsed = 0;
    this.score = 0;
    this.won = false;
    this.endReason = '';
  }

  start() {
    this.setupMission(this.missionIndex);
    this.state = 'flying';
    this.say('Throttle up with W — rotate at 60 kt', 3.4);
    audio.start();
  }

  say(text, seconds = 2.4) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  objectiveText() {
    if (this.state === 'menu') return this.mission.brief;
    if (this.nextRing < this.rings.length) {
      return `Ring ${this.nextRing + 1} of ${this.rings.length} — follow the gold arrow.`;
    }
    return 'All rings threaded. Land on runway 36 and stop.';
  }

  // Screenshot poses: ?shot=menu|rings|cockpit|landing freezes a composed scene.
  applyShotMode() {
    const shot = new URLSearchParams(location.search).get('shot');
    if (!shot) return;
    this.shotMode = shot;
    if (shot === 'menu') {
      this.state = 'menu';
      this.pose(0, 190, -1250, 0.06, 0.10, 52);
    } else if (shot === 'rings') {
      this.state = 'flying';
      this.setupMission(0);
      this.rings[0].taken = true;
      this.nextRing = 1;
      this.ringsTaken = 1;
      this.pose(235, 198, 1040, 0.10, 0.34, 58);
      this.plane.heading = 0.30;
      this.plane.throttle = 0.82;
      this.plane.fuel = 76;
      this.score = 300;
      this.elapsed = 74;
      this.say('Ring 2 — nice and smooth', 99);
    } else if (shot === 'cockpit') {
      this.state = 'flying';
      this.view = 'cockpit';
      this.setupMission(1);
      this.nextRing = 2;
      this.rings[0].taken = this.rings[1].taken = true;
      this.ringsTaken = 2;
      this.pose(-1020, 315, 2050, 0.16, -0.30, 64);
      this.plane.heading = 0.55;
      this.plane.throttle = 0.9;
      this.plane.fuel = 58;
      this.score = 650;
      this.elapsed = 132;
    } else if (shot === 'landing') {
      this.state = 'flying';
      this.setupMission(0);
      this.rings.forEach((r) => { r.taken = true; });
      this.nextRing = this.rings.length;
      this.ringsTaken = this.rings.length;
      this.pose(58, 44, -790, 0.02, 0.05, 34);
      this.plane.heading = -0.07;
      this.plane.pitch = -0.045;
      this.plane.throttle = 0.34;
      this.plane.fuel = 31;
      this.score = 1800;
      this.elapsed = 214;
      this.say('Final approach — runway 36', 99);
    }
  }

  pose(x, y, z, pitch, roll, speed) {
    const p = this.plane;
    p.x = x; p.y = y; p.z = z;
    p.pitch = pitch; p.roll = roll; p.speed = speed;
    p.heading = 0;
    p.airborne = true;
    p.throttle = 0.75;
  }

  update(dt) {
    this.time += dt;
    if (this.shotMode) {
      // Hold the composed pose; only the propeller and water shimmer move.
      this.plane.propAngle += dt * 30;
      return;
    }
    if (this.state === 'menu') {
      // Slow cinematic circuit behind the menu.
      const t = this.time * 0.045;
      const p = this.plane;
      p.x = Math.sin(t) * 900;
      p.z = Math.cos(t) * 900 + 500;
      p.y = 230 + Math.sin(this.time * 0.3) * 26;
      p.heading = t + Math.PI / 2 + Math.PI;
      p.roll = 0.34;
      p.pitch = 0.04;
      p.speed = 54;
      p.throttle = 0.8;
      p.propAngle += dt * 34;
      for (let i = 0; i < 3; i++) {
        if (input.take(String(i + 1))) this.setupMission(i);
      }
      if (input.take('enter')) this.start();
      return;
    }
    if (this.state === 'ended') {
      if (input.take('enter')) this.start();
      if (input.take('m')) { this.state = 'menu'; this.setupMission(this.missionIndex); }
      audio.update(0, 0, false);
      return;
    }

    if (input.take('p')) this.paused = !this.paused;
    if (this.paused) { this.say('Paused — P to resume', 0.2); return; }
    if (input.take('c')) this.view = this.view === 'chase' ? 'cockpit' : 'chase';
    if (input.take('r')) { this.start(); return; }
    if (input.take('m')) { this.state = 'menu'; this.setupMission(this.missionIndex); return; }

    this.elapsed += dt;
    const before = { airborne: this.plane.airborne, fuel: this.plane.fuel };
    const events = this.plane.step(dt, input.axes());
    for (const event of events) this.onEvent(event, before);
    this.checkRings();
    this.checkEnd();
    audio.update(this.plane.throttle, this.plane.speed, !this.plane.crashed);
  }

  onEvent(event, before) {
    if (event === 'liftoff') this.say('Airborne — climb to the first ring', 2.6);
    if (event === 'stall' && this.time > (this.lastStallWarn || 0) + 2.5) {
      this.lastStallWarn = this.time;
      this.say('STALL — nose down, add power', 1.6);
      audio.warn();
    }
    if (event === 'touchdown-runway') {
      audio.thud();
      if (this.nextRing >= this.rings.length) {
        const rate = Math.abs(this.plane.touchdownRate);
        const bonus = rate < 1.2 ? 500 : rate < 2.4 ? 300 : 150;
        this.score += bonus;
        this.say(`Touchdown! Landing bonus +${bonus} — brake to a stop`, 3.2);
      } else {
        this.say('Back on the strip — the rings are still out there', 2.6);
      }
    }
    if (event === 'touchdown-field') {
      audio.thud();
      this.say('Rough field landing — hull took a knock', 2.8);
    }
    if (event === 'crash') {
      audio.thud();
      this.say(this.plane.crashed ? 'The Kestrel is done flying today' : 'Hard arrival! Hull damaged', 3);
    }
    void before;
  }

  checkRings() {
    if (this.nextRing >= this.rings.length || !this.plane.airborne) return;
    const ring = this.rings[this.nextRing];
    const p = this.plane;
    const dist = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
    if (dist < ring.radius + 6) {
      ring.taken = true;
      this.nextRing += 1;
      this.ringsTaken += 1;
      const centreBonus = Math.round(clamp(160 - dist * 3, 40, 160));
      this.score += centreBonus;
      audio.ring();
      this.say(this.nextRing >= this.rings.length
        ? 'Last ring! Head home and land'
        : `Ring ${this.ringsTaken} threaded  +${centreBonus}`, 2.4);
    }
  }

  checkEnd() {
    const p = this.plane;
    if (p.crashed) return this.end(false, 'The airframe gave up. The valley keeps the Kestrel, but the rings will wait for another evening.');
    if (this.nextRing >= this.rings.length && !p.airborne && p.speed < 1.5) {
      const fuelBonus = Math.round(p.fuel) * 6;
      const hullBonus = Math.round(p.hull) * 4;
      const timeBonus = Math.max(0, 600 - Math.round(this.elapsed) * 2);
      this.score += fuelBonus + hullBonus + timeBonus;
      return this.end(true,
        `Home before dark. Fuel bonus +${fuelBonus}, hull +${hullBonus}, time +${timeBonus}.`);
    }
    if (p.fuel <= 0 && !p.airborne && p.speed < 1.5) {
      return this.end(false, 'Out of fuel and stopped short of home. Throttle discipline is the whole game out here.');
    }
    if (Math.abs(p.x) > 5200 || Math.abs(p.z) > 6200) {
      return this.end(false, 'You flew out of the valley and into the dusk. The sortie is called off.');
    }
  }

  end(won, reason) {
    this.state = 'ended';
    this.won = won;
    this.endReason = reason;
    if (won) audio.fanfare();
  }

  draw() {
    renderer.draw({
      plane: this.plane,
      view: this.view,
      rings: this.state === 'menu' ? this.rings : this.rings,
      nextRing: this.nextRing,
      scenery: this.scenery,
      clouds: this.clouds,
      time: this.time,
    });
    if (this.state === 'menu') drawMenu(ctx, renderer.W, renderer.H, this);
    else {
      drawHud(ctx, renderer.W, renderer.H, this);
      if (this.state === 'ended') drawEndCard(ctx, renderer.W, renderer.H, this);
    }
  }
}

const game = new Game();
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  game.update(dt);
  game.draw();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
