// Lit instruments over the scene: speed, altitude, heading tape, attitude,
// throttle, fuel and hull gauges, plus mission and menu panels.

import { clamp } from './world.js';

const INK = '#f7f0dd';
const AMBER = '#ffc46b';
const PANEL = 'rgba(16,20,34,0.62)';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,196,107,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function gauge(ctx, x, y, w, label, value, frac, color) {
  ctx.fillStyle = 'rgba(247,240,221,0.75)';
  ctx.font = '600 11px "Avenir Next", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.fillText(value, x + w, y);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y + 5, w, 7, 3.5); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y + 5, w * clamp(frac, 0, 1), 7, 3.5); ctx.fill();
}

export function drawHud(ctx, W, H, game) {
  const plane = game.plane;
  ctx.save();

  // Compass tape across the top.
  const tapeW = W * 0.42, tapeX = W / 2 - tapeW / 2, tapeY = 18;
  panel(ctx, tapeX, tapeY, tapeW, 44, 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(tapeX + 4, tapeY + 4, tapeW - 8, 36, 9); ctx.clip();
  const hdg = plane.headingDeg;
  ctx.font = '700 15px "Avenir Next", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 10) {
    const deg = ((Math.round(hdg / 10) * 10 + d) % 360 + 360) % 360;
    const x = W / 2 + (d - (hdg % 10)) * (tapeW / 130);
    const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg / 10);
    ctx.fillStyle = deg % 90 === 0 ? AMBER : 'rgba(247,240,221,0.85)';
    ctx.fillText(label, x, tapeY + 24);
    ctx.fillRect(x - 0.7, tapeY + 30, 1.4, 7);
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 7, tapeY + 44);
  ctx.lineTo(W / 2 + 7, tapeY + 44);
  ctx.lineTo(W / 2, tapeY + 54);
  ctx.closePath(); ctx.fill();
  ctx.font = '700 13px "Avenir Next", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText(`${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, tapeY + 70);

  // Left instrument stack: speed, altitude, vertical speed.
  panel(ctx, 22, H - 196, 196, 174);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(247,240,221,0.7)';
  ctx.font = '600 11px "Avenir Next", system-ui, sans-serif';
  ctx.fillText('AIRSPEED', 40, H - 166);
  ctx.fillText('ALTITUDE', 40, H - 106);
  ctx.fillText('VERT SPEED', 40, H - 52);
  ctx.fillStyle = plane.stalled ? '#ff7a5c' : INK;
  ctx.font = '800 40px "Avenir Next", system-ui, sans-serif';
  ctx.fillText(String(Math.round(plane.knots)), 38, H - 128);
  ctx.font = '600 14px "Avenir Next", system-ui, sans-serif';
  ctx.fillText('kt', 128, H - 128);
  ctx.fillStyle = INK;
  ctx.font = '800 34px "Avenir Next", system-ui, sans-serif';
  ctx.fillText(String(Math.round(plane.altitudeFt)).toLocaleString('en-US'), 38, H - 72);
  ctx.font = '600 14px "Avenir Next", system-ui, sans-serif';
  ctx.fillText('ft', 150, H - 72);
  const vs = Math.round(plane.verticalSpeed * 196.85);
  ctx.fillStyle = vs < -700 ? '#ff7a5c' : '#9fd8a8';
  ctx.font = '700 20px "Avenir Next", system-ui, sans-serif';
  ctx.fillText(`${vs > 0 ? '+' : ''}${vs} fpm`, 38, H - 30);
  if (plane.stalled) {
    ctx.fillStyle = '#ff7a5c';
    ctx.font = '800 15px "Avenir Next", system-ui, sans-serif';
    ctx.fillText('STALL', 150, H - 166);
  }

  // Right stack: throttle, fuel, hull.
  panel(ctx, W - 218, H - 196, 196, 174);
  gauge(ctx, W - 200, H - 162, 160, 'THROTTLE', `${Math.round(plane.throttle * 100)}%`, plane.throttle, AMBER);
  gauge(ctx, W - 200, H - 116, 160, 'FUEL', `${Math.ceil(plane.fuel)}`, plane.fuel / 100,
    plane.fuel < 18 ? '#ff7a5c' : '#9fd8a8');
  gauge(ctx, W - 200, H - 70, 160, 'HULL', `${Math.ceil(plane.hull)}%`, plane.hull / 100,
    plane.hull < 40 ? '#ff7a5c' : '#8cdcff');
  ctx.fillStyle = 'rgba(247,240,221,0.7)';
  ctx.font = '600 11px "Avenir Next", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(game.view === 'chase' ? 'CHASE CAM · C' : 'COCKPIT · C', W - 200, H - 32);

  // Artificial horizon, bottom centre.
  const hx = W / 2, hy = H - 92, hr = 58;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * 90;
  ctx.fillStyle = '#5b7fa6';
  ctx.fillRect(-hr * 1.6, -hr * 1.6 + pitchPx, hr * 3.2, hr * 1.6);
  ctx.fillStyle = '#8a5a3a';
  ctx.fillRect(-hr * 1.6, pitchPx, hr * 3.2, hr * 1.6);
  ctx.strokeStyle = 'rgba(247,240,221,0.8)';
  ctx.lineWidth = 1.4;
  for (const d of [-20, -10, 10, 20]) {
    const y = pitchPx - d * 2.2;
    ctx.beginPath(); ctx.moveTo(-hr * 0.34, y); ctx.lineTo(hr * 0.34, y); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,196,107,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(hx - 34, hy); ctx.lineTo(hx - 10, hy); ctx.lineTo(hx, hy + 7);
  ctx.lineTo(hx + 10, hy); ctx.lineTo(hx + 34, hy);
  ctx.stroke();

  // Mission card, top left.
  panel(ctx, 22, 18, 300, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER;
  ctx.font = '800 17px "Avenir Next", system-ui, sans-serif';
  ctx.fillText(game.mission.name.toUpperCase(), 40, 48);
  ctx.fillStyle = 'rgba(247,240,221,0.88)';
  ctx.font = '500 13.5px "Avenir Next", system-ui, sans-serif';
  wrapText(ctx, game.objectiveText(), 40, 72, 266, 18);
  ctx.fillStyle = INK;
  ctx.font = '700 14px "Avenir Next", system-ui, sans-serif';
  ctx.fillText(`Score ${game.score}   ·   ${formatTime(game.elapsed)}`, 40, 112);

  // Next-ring direction arrow near the compass.
  if (game.nextRing < game.rings.length) {
    const ring = game.rings[game.nextRing];
    const bearing = Math.atan2(ring.x - plane.x, ring.z - plane.z);
    let rel = bearing - plane.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const ax = W / 2 + clamp(rel, -1.2, 1.2) * 190;
    ctx.save();
    ctx.translate(ax, 108);
    ctx.rotate(clamp(rel, -1.4, 1.4));
    ctx.fillStyle = '#ffd65a';
    ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(9, 9); ctx.lineTo(0, 3); ctx.lineTo(-9, 9);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    const dist = Math.round(Math.hypot(ring.x - plane.x, ring.z - plane.z));
    ctx.fillStyle = '#ffd65a';
    ctx.font = '700 13px "Avenir Next", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${dist} m`, ax, 140);
  }

  // Centre message toast.
  if (game.message && game.messageUntil > game.time) {
    ctx.textAlign = 'center';
    ctx.font = '800 30px "Avenir Next", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(10,12,24,0.45)';
    const w = ctx.measureText(game.message).width + 56;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, H * 0.30 - 38, w, 56, 16); ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(game.message, W / 2, H * 0.30);
  }
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawMenu(ctx, W, H, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,26,0.38)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '800 64px "Avenir Next", system-ui, sans-serif';
  ctx.fillText('SENJA AIRWORKS', W / 2, H * 0.24);
  ctx.fillStyle = AMBER;
  ctx.font = '700 26px "Avenir Next", system-ui, sans-serif';
  ctx.fillText('R I N G   R U N N E R', W / 2, H * 0.24 + 44);
  ctx.fillStyle = 'rgba(247,240,221,0.92)';
  ctx.font = '500 17px "Avenir Next", system-ui, sans-serif';
  ctx.fillText('Thread the rings over the river valley at dusk, then bring her home.', W / 2, H * 0.24 + 84);

  game.missions.forEach((mission, i) => {
    const y = H * 0.47 + i * 74;
    const selected = i === game.missionIndex;
    panel(ctx, W / 2 - 330, y - 34, 660, 62, 14);
    if (selected) {
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.roundRect(W / 2 - 330, y - 34, 660, 62, 14); ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = selected ? '#ffe9b8' : INK;
    ctx.font = '800 21px "Avenir Next", system-ui, sans-serif';
    ctx.fillText(`${i + 1}.  ${mission.name}`, W / 2 - 300, y);
    ctx.font = '500 14.5px "Avenir Next", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(247,240,221,0.82)';
    ctx.fillText(mission.brief, W / 2 - 300, y + 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = AMBER;
    ctx.font = '700 15px "Avenir Next", system-ui, sans-serif';
    ctx.fillText(`${mission.rings.length} rings`, W / 2 + 300, y);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '700 18px "Avenir Next", system-ui, sans-serif';
  ctx.fillText('Press 1–3 to choose · ENTER to take off', W / 2, H * 0.47 + 3 * 74 + 16);
  ctx.font = '500 14.5px "Avenir Next", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(247,240,221,0.85)';
  ctx.fillText('W/S throttle · A/D or ←/→ bank · ↑/↓ pitch · Q/E rudder · B brake · C camera · drag mouse to steer', W / 2, H - 44);
  ctx.restore();
}

export function drawEndCard(ctx, W, H, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,26,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 300, H * 0.26, 600, 330, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.won ? '#ffe9b8' : '#ff9a7a';
  ctx.font = '800 44px "Avenir Next", system-ui, sans-serif';
  ctx.fillText(game.won ? 'SORTIE COMPLETE' : 'SORTIE OVER', W / 2, H * 0.26 + 74);
  ctx.fillStyle = INK;
  ctx.font = '500 18px "Avenir Next", system-ui, sans-serif';
  wrapText(ctx, game.endReason, W / 2 - 250, H * 0.26 + 118, 500, 24);
  ctx.font = '700 21px "Avenir Next", system-ui, sans-serif';
  const rows = [
    ['Rings', `${game.ringsTaken} / ${game.rings.length}`],
    ['Time', formatTime(game.elapsed)],
    ['Fuel left', `${Math.ceil(game.plane.fuel)}`],
    ['Hull', `${Math.ceil(game.plane.hull)}%`],
    ['Score', String(game.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = H * 0.26 + 176 + i * 32;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(247,240,221,0.75)';
    ctx.fillText(label, W / 2 - 210, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = INK;
    ctx.fillText(value, W / 2 + 210, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER;
  ctx.font = '700 17px "Avenir Next", system-ui, sans-serif';
  ctx.fillText('ENTER fly again · M menu', W / 2, H * 0.26 + 356);
  ctx.restore();
}
