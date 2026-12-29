// All drawing: the pebbled sheet, house rings, granite stones with coloured
// handles, brush trails, the broadcast-style scoreboard and the power meter.
// Pure canvas 2D, no images — the ice texture is a seeded scatter of pebbles.

import { MATCH, SHEET, STAGE, STONE } from './config.js';
import { speedForDistance } from './physics.js';

// Deterministic pebble scatter so the ice looks identical on every load.
const PEBBLES = (() => {
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const dots = [];
  for (let i = 0; i < 2600; i++) {
    dots.push({
      x: SHEET.left + rand() * (SHEET.right - SHEET.left),
      y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
      r: 0.7 + rand() * 1.5,
      a: 0.04 + rand() * 0.1,
    });
  }
  return dots;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawArena(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  bg.addColorStop(0, '#0b1d33');
  bg.addColorStop(0.55, '#102a47');
  bg.addColorStop(1, '#081627');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  // Crowd speckle in the dark stands above and below the sheet.
  ctx.fillStyle = 'rgba(180,210,240,0.16)';
  for (let i = 0; i < PEBBLES.length; i += 7) {
    const p = PEBBLES[i];
    ctx.fillRect(p.x, 8 + (p.y % 26), 2.4, 2.4);
    ctx.fillRect(p.x, STAGE.height - 34 + (p.y % 24), 2.4, 2.4);
  }
}

function drawSheet(ctx) {
  // Boards around the ice.
  ctx.fillStyle = '#123a63';
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18);
  ctx.fill();
  ctx.fillStyle = '#f4f8fc';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BUTTON & BROOM CURLING CLUB', SHEET.left + 6, SHEET.top - 18 + 14);
  ctx.textAlign = 'right';
  ctx.fillText('EST. 2026 · SHEET 4', SHEET.right - 6, SHEET.top - 4);

  // Ice with a soft lengthwise sheen.
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#dceefb');
  ice.addColorStop(0.45, '#eef6fd');
  ice.addColorStop(0.8, '#d7e9f8');
  ice.addColorStop(1, '#e8f3fc');
  ctx.fillStyle = ice;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.clip();
  for (const p of PEBBLES) {
    ctx.fillStyle = `rgba(120,165,205,${p.a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Skate-polished lanes either side of the centre line.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(SHEET.left, SHEET.centreY - 74, SHEET.right - SHEET.left, 30);
  ctx.fillRect(SHEET.left, SHEET.centreY + 44, SHEET.right - SHEET.left, 30);
  ctx.restore();

  // The near house at the delivery end, faded under the hack — a real sheet
  // has a house at both ends, and stones are delivered from in front of it.
  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.clip();
  const nearColours = ['rgba(29,111,209,0.16)', 'rgba(255,255,255,0.35)', 'rgba(215,38,61,0.14)', 'rgba(255,255,255,0.35)'];
  SHEET.rings.forEach((radius, i) => {
    ctx.beginPath();
    ctx.arc(SHEET.hackX + 6, SHEET.centreY, radius, 0, Math.PI * 2);
    ctx.fillStyle = nearColours[i];
    ctx.fill();
  });
  ctx.restore();

  // Lines: centre, hog lines (red), tee line through the button, back line.
  ctx.strokeStyle = 'rgba(70,110,150,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.centreY);
  ctx.lineTo(SHEET.right, SHEET.centreY);
  ctx.stroke();
  ctx.strokeStyle = '#d7263d';
  ctx.lineWidth = 5;
  for (const x of [SHEET.hogLineX, SHEET.left + 118]) {
    ctx.beginPath();
    ctx.moveTo(x, SHEET.top);
    ctx.lineTo(x, SHEET.bottom);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70,110,150,0.6)';
  ctx.lineWidth = 3;
  for (const x of [SHEET.teeX, SHEET.backLineX]) {
    ctx.beginPath();
    ctx.moveTo(x, SHEET.top);
    ctx.lineTo(x, SHEET.bottom);
    ctx.stroke();
  }
  // The hack: two footholds the delivery pushes from.
  ctx.fillStyle = '#33475e';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 30, 16, 24, 4);
  ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY + 6, 16, 24, 4);
  ctx.fill();

  drawHouse(ctx);
}

function drawHouse(ctx) {
  const colours = ['#1d6fd1', '#ffffff', '#d7263d', '#ffffff'];
  SHEET.rings.forEach((radius, i) => {
    ctx.beginPath();
    ctx.arc(SHEET.teeX, SHEET.centreY, radius, 0, Math.PI * 2);
    ctx.fillStyle = colours[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,70,105,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  // The button itself.
  ctx.beginPath();
  ctx.arc(SHEET.teeX, SHEET.centreY, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#d7263d';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('12 FT', SHEET.teeX, SHEET.centreY - SHEET.rings[0] + 16);
  ctx.fillStyle = 'rgba(20,45,75,0.75)';
  ctx.fillText('HOG LINE', SHEET.hogLineX, SHEET.bottom - 10);
}

export function drawStone(ctx, stone, counting = false, time = 0) {
  const team = MATCH.teams[stone.team];
  // Soft contact shadow, offset like arena light from the upper left.
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 6, STONE.radius * 0.98, STONE.radius * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(25,55,90,0.28)';
  ctx.fill();
  if (counting) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE.radius + 4 + Math.sin(time * 4) * 1.4, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(245,180,30,0.95)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Granite body.
  const granite = ctx.createRadialGradient(
    stone.x - 6, stone.y - 7, 3,
    stone.x, stone.y, STONE.radius,
  );
  granite.addColorStop(0, '#f2f4f6');
  granite.addColorStop(0.55, '#c9d1d9');
  granite.addColorStop(0.85, '#8d99a6');
  granite.addColorStop(1, '#66727f');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE.radius, 0, Math.PI * 2);
  ctx.fillStyle = granite;
  ctx.fill();
  ctx.strokeStyle = 'rgba(45,60,75,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Running band groove.
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE.radius * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(90,105,120,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Coloured handle, rotated by the stone's own turning.
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.colour;
  roundRect(ctx, -11, -3.6, 22, 7.2, 3.6);
  ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(-1.6, -1.6, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Specular highlight on the granite shoulder.
  ctx.beginPath();
  ctx.ellipse(stone.x - 7, stone.y - 9, 5.5, 3.2, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
}

function drawTrailsAndBrush(ctx, state) {
  for (const stone of state.stones) {
    if (stone.trail.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(stone.trail[0].x, stone.trail[0].y);
    for (const p of stone.trail) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = stone.sweeping && state.sweepActive
      ? 'rgba(255,255,255,0.75)'
      : 'rgba(170,205,235,0.45)';
    ctx.lineWidth = stone.sweeping && state.sweepActive ? 15 : 9;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // The broom: two sweepers' heads scrubbing just ahead of the stone.
  const stone = state.stones.find((s) => s.sweeping && !s.out);
  if (!stone || !state.sweepActive) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 5) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  for (const side of [-1, 1]) {
    const scrub = Math.sin(state.time * 26 + side * 1.7) * 13;
    const hx = stone.x + ux * 34 - uy * (side * 15 + scrub * 0.4);
    const hy = stone.y + uy * 34 + ux * (side * 15 + scrub * 0.4);
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx - ux * 6, hy - uy * 6);
    ctx.lineTo(hx - ux * 64 - uy * side * 26, hy - uy * 64 + ux * side * 26);
    ctx.stroke();
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = side < 0 ? '#d7263d' : '#1d6fd1';
    roundRect(ctx, -5, -15, 10, 30, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-5, -15, 3, 30);
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, p.life)})`;
    ctx.fill();
  }
}

function drawScoreboard(ctx, state) {
  // Broadcast scoreboard across the top: per-end scores, totals, hammer.
  const x0 = 408;
  const colW = 34;
  ctx.fillStyle = 'rgba(6,22,40,0.88)';
  roundRect(ctx, 24, 14, 1232, 106, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,235,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText('BUTTON & BROOM', 44, 52);
  ctx.fillStyle = '#9fc7ea';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(`End ${state.end} of ${state.endsTotal} · ${state.difficultyLabel} skip`, 44, 80);
  ctx.fillStyle = '#ffd34d';
  ctx.font = '700 15px system-ui, sans-serif';
  const hammerTeam = MATCH.teams[state.hammer];
  ctx.fillText(`HAMMER: ${hammerTeam.name}`, 44, 104);

  // End-by-end grid.
  ctx.textAlign = 'center';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#9fc7ea';
  for (let e = 0; e < state.endsTotal; e++) {
    ctx.fillText(String(e + 1), x0 + e * colW + colW / 2, 38);
  }
  ctx.fillText('TOT', x0 + state.endsTotal * colW + 30, 38);
  MATCH.teams.forEach((team, t) => {
    const y = 66 + t * 36;
    ctx.beginPath();
    ctx.arc(x0 - 58, y - 6, 10, 0, Math.PI * 2);
    ctx.fillStyle = team.colour;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(team.name, x0 - 42, y);
    ctx.textAlign = 'center';
    ctx.font = '700 17px system-ui, sans-serif';
    for (let e = 0; e < state.endsTotal; e++) {
      const value = state.endScores[t][e];
      const isCurrent = e === state.end - 1;
      if (isCurrent) {
        ctx.fillStyle = 'rgba(255,211,77,0.18)';
        roundRect(ctx, x0 + e * colW + 2, y - 20, colW - 4, 27, 6);
        ctx.fill();
      }
      ctx.fillStyle = value === null ? 'rgba(180,210,240,0.4)' : '#ffffff';
      ctx.fillText(value === null ? '·' : String(value), x0 + e * colW + colW / 2, y);
    }
    ctx.fillStyle = '#ffd34d';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(String(state.scores[t]), x0 + state.endsTotal * colW + 30, y);
    // Stones still to throw this end, as pips.
    const left = state.stonesPerTeam - state.stonesThrown[t];
    for (let i = 0; i < state.stonesPerTeam; i++) {
      ctx.beginPath();
      ctx.arc(1086 + i * 24, y - 6, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? team.colour : 'rgba(160,190,220,0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  });
  ctx.fillStyle = '#9fc7ea';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STONES LEFT', 1086, 38);
}

function drawAimPreview(ctx, state) {
  if (!state.previewPath || state.previewPath.length < 2) return;
  ctx.save();
  ctx.setLineDash([2, 11]);
  ctx.strokeStyle = 'rgba(20,70,130,0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(state.previewPath[0].x, state.previewPath[0].y);
  for (const p of state.previewPath) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const end = state.previewPath[state.previewPath.length - 1];
  ctx.beginPath();
  ctx.arc(end.x, end.y, STONE.radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(215,38,61,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawBottomPanel(ctx, state) {
  ctx.fillStyle = 'rgba(6,22,40,0.88)';
  roundRect(ctx, 24, 592, 1232, 114, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,235,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Commentary / instruction line.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(state.message, 44, 628);
  ctx.fillStyle = '#9fc7ea';
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillText(state.subMessage, 44, 654);
  ctx.fillStyle = 'rgba(180,210,240,0.75)';
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillText(state.controlsHint, 44, 690);

  // Turn selector.
  const turnX = 806;
  ctx.fillStyle = '#9fc7ea';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('HANDLE TURN', turnX, 622);
  const turns = [
    { spin: -1, label: 'OUT ↺' },
    { spin: 1, label: 'IN ↻' },
  ];
  turns.forEach((turn, i) => {
    const x = turnX + i * 92;
    const active = state.spin === turn.spin;
    ctx.fillStyle = active ? '#ffd34d' : 'rgba(90,140,190,0.35)';
    roundRect(ctx, x, 632, 84, 34, 9);
    ctx.fill();
    ctx.fillStyle = active ? '#17304d' : '#dbeafe';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(turn.label, x + 42, 655);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = state.sweepActive ? '#7CFC9A' : 'rgba(180,210,240,0.75)';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(state.sweepActive ? 'SWEEPING!' : 'HOLD S / SPACE TO SWEEP', turnX, 692);

  drawPowerMeter(ctx, state);
}

function drawPowerMeter(ctx, state) {
  const x = 1010;
  const y = 640;
  const w = 218;
  ctx.fillStyle = '#9fc7ea';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WEIGHT', x, 622);
  // Zone markers: guard weight, draw weight, take-out weight.
  const speedToFrac = (speed) => (speed - STONE.minSpeed) / (STONE.maxSpeed - STONE.minSpeed);
  const guardFrac = speedToFrac(speedForDistance(660));
  const drawFrac = speedToFrac(speedForDistance(SHEET.teeX - SHEET.hackX));
  ctx.fillStyle = 'rgba(90,140,190,0.35)';
  roundRect(ctx, x, y, w, 22, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#35c759');
  grad.addColorStop(0.55, '#ffd34d');
  grad.addColorStop(1, '#ff453a');
  ctx.fillStyle = grad;
  if (state.power > 0.005) {
    roundRect(ctx, x, y, Math.max(14, w * state.power), 22, 8);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  for (const frac of [guardFrac, drawFrac]) ctx.fillRect(x + w * frac - 1.5, y - 4, 3, 30);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cfe6fb';
  ctx.fillText('GUARD', x + w * guardFrac - 12, y + 40);
  ctx.fillText('DRAW', x + w * drawFrac + 16, y + 40);
  ctx.fillText('TAKE-OUT', x + w - 34, y + 40);
  ctx.textAlign = 'left';
}

function drawOverlay(ctx, state) {
  if (state.screen === 'title') {
    ctx.fillStyle = 'rgba(5,18,34,0.62)';
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 74px system-ui, sans-serif';
    ctx.fillText('BUTTON & BROOM', STAGE.width / 2, 238);
    ctx.fillStyle = '#ffd34d';
    ctx.font = '700 25px system-ui, sans-serif';
    ctx.fillText('A ten-end curling match against Skip Nova', STAGE.width / 2, 282);
    ctx.fillStyle = '#dbeafe';
    ctx.font = '500 19px system-ui, sans-serif';
    const lines = [
      'Aim with the mouse or ← → · Q / E sets the handle turn',
      'Hold SPACE or mouse to build weight, release to deliver',
      'While your stone slides, hold S to sweep it farther and straighter',
      'Closest stone to the button scores — the hammer throws last',
    ];
    lines.forEach((line, i) => ctx.fillText(line, STAGE.width / 2, 338 + i * 32));
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(`Difficulty: ${state.difficultyLabel}  (1 Club · 2 Pro · 3 Champion)`, STAGE.width / 2, 508);
    ctx.fillStyle = '#7CFC9A';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO PLAY', STAGE.width / 2, 566);
    return;
  }
  if (state.screen === 'endover' || state.screen === 'matchover') {
    ctx.fillStyle = 'rgba(5,18,34,0.55)';
    ctx.fillRect(0, 120, STAGE.width, 480);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 56px system-ui, sans-serif';
    ctx.fillText(state.bannerTitle, STAGE.width / 2, 300);
    ctx.fillStyle = '#ffd34d';
    ctx.font = '700 27px system-ui, sans-serif';
    ctx.fillText(state.bannerSub, STAGE.width / 2, 348);
    ctx.fillStyle = '#dbeafe';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(state.bannerHint, STAGE.width / 2, 404);
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(5,18,34,0.6)';
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText('PAUSED', STAGE.width / 2, 360);
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press P to resume', STAGE.width / 2, 404);
  }
}

/** Draw one complete frame of the match. */
export function drawScene(ctx, state) {
  drawArena(ctx);
  drawSheet(ctx);
  drawTrailsAndBrush(ctx, state);
  drawAimPreview(ctx, state);
  const counting = new Set(state.countingIds);
  const ordered = [...state.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
  for (const stone of ordered) drawStone(ctx, stone, counting.has(stone.id), state.time);
  drawParticles(ctx, state);
  drawScoreboard(ctx, state);
  drawBottomPanel(ctx, state);
  drawOverlay(ctx, state);
}
