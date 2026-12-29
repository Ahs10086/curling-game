// Skip Nova, the AI opponent. She does not follow a script: for every stone
// she builds a list of candidate shots — draws to the button, guards, freezes
// and take-outs — plays each one through the real physics on a cloned sheet,
// grades the position it leaves, and throws the best. Difficulty changes how
// many candidates she considers and how steady her delivery arm is.

import { SHEET, STONE } from './config.js';
import { simulateShot, speedForDistance } from './physics.js';
import { countHouse, distanceToButton, inHouse } from './rules.js';

/** How good a finished position is for `team`: points first, then shape. */
export function gradePosition(stones, team) {
  const count = countHouse(stones);
  let grade = 0;
  if (count.team === team) grade += count.points * 3;
  else if (count.team !== -1) grade -= count.points * 3;
  for (const stone of stones) {
    if (stone.out) continue;
    const mine = stone.team === team;
    const d = distanceToButton(stone);
    if (inHouse(stone)) {
      // Stones near the button are assets; buried ones are worth more.
      grade += (mine ? 1 : -1) * (1.6 * Math.exp(-d / 85) + 0.25);
    } else if (stone.x > SHEET.hogLineX && stone.x < SHEET.teeX - SHEET.houseRadius + 30) {
      // A guard on the centre line protects whatever sits behind it.
      const onLine = Math.max(0, 1 - Math.abs(stone.y - SHEET.centreY) / 130);
      grade += (mine ? 1 : -1) * 0.45 * onLine;
    }
  }
  return grade;
}

function aimAt(tx, ty) {
  return Math.atan2(ty - SHEET.centreY, tx - SHEET.hackX);
}

function distanceFromHack(tx, ty) {
  return Math.hypot(tx - SHEET.hackX, ty - SHEET.centreY);
}

/** Candidate deliveries worth simulating, given the stones already in play. */
function candidateShots(stones, team) {
  const candidates = [];
  const add = (kind, angle, speed, spin) => {
    if (speed >= STONE.minSpeed && speed <= STONE.maxSpeed) candidates.push({ kind, angle, speed, spin });
  };

  // Draws: to the button, and to either side of it so she can hide behind guards.
  const drawTargets = [
    [SHEET.teeX, SHEET.centreY],
    [SHEET.teeX - 34, SHEET.centreY - 46],
    [SHEET.teeX - 34, SHEET.centreY + 46],
    [SHEET.teeX + 40, SHEET.centreY],
    [SHEET.teeX - 88, SHEET.centreY - 20],
    [SHEET.teeX - 88, SHEET.centreY + 20],
  ];
  for (const [tx, ty] of drawTargets) {
    for (const spin of [1, -1]) {
      for (const angleOff of [-0.016, 0, 0.016]) {
        // Start the stone wide of the target; the curl brings it back in.
        add('draw', aimAt(tx, ty) - spin * 0.04 + angleOff, speedForDistance(distanceFromHack(tx, ty)) * 1.01, spin);
      }
    }
  }

  // Guards: short of the house, on or near the centre line.
  for (const [tx, ty] of [[824, SHEET.centreY], [852, SHEET.centreY - 52], [852, SHEET.centreY + 52]]) {
    for (const spin of [1, -1]) {
      add('guard', aimAt(tx, ty) - spin * 0.03, speedForDistance(distanceFromHack(tx, ty)), spin);
    }
  }

  // Take-outs and peels: hit opponent stones with weight, centre or thin.
  const opponents = stones.filter((s) => !s.out && s.team !== team && s.x > SHEET.hogLineX);
  for (const target of opponents) {
    const baseSpeed = speedForDistance(distanceFromHack(target.x, target.y));
    for (const extra of [150, 240, 340]) {
      for (const angleOff of [-0.008, 0, 0.008]) {
        add(inHouse(target) ? 'takeout' : 'peel', aimAt(target.x, target.y) + angleOff, baseSpeed + extra, angleOff >= 0 ? 1 : -1);
      }
    }
    // Freeze: draw gently up against an opponent stone that is counting.
    if (inHouse(target)) {
      const tx = target.x - STONE.radius * 2 - 4;
      add('freeze', aimAt(tx, target.y), speedForDistance(distanceFromHack(tx, target.y)) * 1.005, 1);
      add('freeze', aimAt(tx, target.y), speedForDistance(distanceFromHack(tx, target.y)) * 1.005, -1);
    }
  }
  return candidates;
}

function gaussian(rng) {
  // Box–Muller, driven by the caller's seeded rng so replays stay honest.
  const u = Math.max(1e-9, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const KIND_LABEL = {
  draw: 'draws toward the button',
  guard: 'puts up a guard',
  takeout: 'goes for the take-out',
  peel: 'peels the guard away',
  freeze: 'freezes onto your stone',
};

/**
 * Choose Nova's delivery. `context` carries { stonesLeft, hammer } so late-end
 * shots value the count more; `rng` is seeded by the caller.
 */
export function chooseAiShot(stones, team, difficulty, rng, context = {}) {
  const candidates = candidateShots(stones, team);
  // Evenly thin the list to the depth this difficulty can be bothered with,
  // always keeping the take-outs in view.
  const stride = Math.max(1, Math.floor(candidates.length / difficulty.depth));
  const shortlist = candidates.filter((c, i) => i % stride === 0 || c.kind === 'takeout');
  const lateWeight = context.stonesLeft <= 2 ? 1.5 : 1;

  let best = null;
  for (const candidate of shortlist) {
    const result = simulateShot(stones, team, candidate.angle, candidate.speed, candidate.spin);
    let grade = gradePosition(result.stones, team) * lateWeight;
    if (candidate.kind === 'takeout' && result.hits > 0) grade += 0.35; // clear the house, keep it simple
    if (result.delivered.out) grade -= 0.8;
    if (!best || grade > best.grade) best = { ...candidate, grade };
  }

  // Her arm is not a robot: apply delivery error scaled by difficulty.
  best.angle += gaussian(rng) * difficulty.angleError;
  best.speed *= 1 + gaussian(rng) * difficulty.speedError;
  best.speed = Math.max(STONE.minSpeed, Math.min(STONE.maxSpeed, best.speed));
  best.label = KIND_LABEL[best.kind] || 'delivers';
  return best;
}
