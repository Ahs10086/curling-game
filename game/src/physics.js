// Stone physics: ice friction, handle curl, sweeping, and granite collisions.
// Everything here is pure and deterministic — the aim preview, the AI skip and
// the real delivery all run this exact integrator, so what you preview is
// (sweeping aside) what the ice does.

import { SHEET, STEP, STONE } from './config.js';

let nextStoneId = 1;

/** A stone at rest or in motion. `spin` is -1 (out-turn), 0, or +1 (in-turn). */
export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0,
    angle: 0, // handle orientation, for drawing
    moving: false,
    sweeping: false,
    out: false,
    trail: [], // recent positions, drawn as the brush/slide sheen
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [] }));
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

/**
 * Advance every stone by dt. `sweeping` applies to the one stone currently
 * being delivered: it cuts friction and mostly straightens the curl, which is
 * exactly what a broom does. Returns collision events for sound and sparks.
 */
export function stepStones(stones, dt, sweeping = false) {
  const events = [];
  for (const stone of stones) {
    if (stone.out) continue;
    const speed = speedOf(stone);
    if (speed <= 0) {
      stone.moving = false;
      continue;
    }
    stone.moving = true;
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;

    // Curl: a rotating stone grips the pebble and bends sideways, and the
    // bend grows as the stone slows — the last metres curve the most.
    const curlGain = 0.35 + 0.65 * Math.max(0, 1 - speed / 620);
    const curl = stone.spin * STONE.curlAccel * curlGain * (sweeping && stone.sweeping ? 0.25 : 1);
    stone.vx += -uy * curl * dt;
    stone.vy += ux * curl * dt;

    // Friction always opposes travel; sweeping the delivered stone lowers it.
    const drag = sweeping && stone.sweeping ? STONE.sweepFriction : STONE.friction;
    const newSpeed = Math.max(0, speedOf(stone) - drag * dt);
    if (newSpeed < STONE.stopSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
    } else {
      const scale = newSpeed / speedOf(stone);
      stone.vx *= scale;
      stone.vy *= scale;
    }

    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 1.15;

    // Side boards and the back line end a stone's end.
    if (
      stone.y < SHEET.top - STONE.radius ||
      stone.y > SHEET.bottom + STONE.radius ||
      stone.x > SHEET.backLineX + STONE.radius ||
      stone.x < SHEET.left - STONE.radius
    ) {
      stone.out = true;
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      events.push({ type: 'out', stone });
    }
  }

  // Pairwise elastic collisions between equal-mass stones.
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE.radius * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never interpenetrate on screen.
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      // Exchange the normal components of velocity (equal masses), damped.
      const relNormal = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (relNormal <= 0) continue;
      const impulse = (relNormal * (1 + STONE.restitution)) / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      // A glancing hit passes a little rotation across.
      const spinKick = Math.max(-0.6, Math.min(0.6, relNormal / 900));
      b.spin = Math.max(-1, Math.min(1, b.spin + spinKick * (a.spin || 1)));
      a.moving = speedOf(a) > 0;
      b.moving = true;
      events.push({
        type: 'hit',
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        strength: relNormal,
        stone: b,
        by: a,
      });
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && speedOf(s) > 0);
}

/**
 * Simulate one delivery from the hack against a snapshot of the house.
 * Used for the dotted aim preview and by the AI to grade candidate shots.
 * Returns the final stone layout plus the delivered stone's path.
 */
export function simulateShot(stones, team, angle, speed, spin, recordPath = false) {
  const sim = cloneStones(stones.filter((s) => !s.out));
  const delivered = makeStone(team, SHEET.hackX, SHEET.centreY);
  delivered.vx = Math.cos(angle) * speed;
  delivered.vy = Math.sin(angle) * speed;
  delivered.spin = spin;
  delivered.sweeping = true;
  sim.push(delivered);
  const path = recordPath ? [{ x: delivered.x, y: delivered.y }] : null;
  let hits = 0;
  for (let t = 0; t < 14 && anyMoving(sim); t += STEP) {
    const events = stepStones(sim, STEP, false);
    for (const e of events) if (e.type === 'hit') hits++;
    if (recordPath && Math.round(t / STEP) % 14 === 0) path.push({ x: delivered.x, y: delivered.y });
  }
  if (recordPath) path.push({ x: delivered.x, y: delivered.y });
  return { stones: sim, delivered, path, hits };
}

/** Speed whose unswept stone stops `distance` px from the hack, roughly. */
export function speedForDistance(distance) {
  return Math.sqrt(2 * STONE.friction * Math.max(0, distance));
}
