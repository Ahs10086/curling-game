// Staged screenshot scenes behind ?shot=cover|aim|sweep|result. Each one
// builds a real mid-match position with the game's own stones and rules —
// same seed, same frame — so the screenshots show the game as it plays:
// house, both teams' stones, brush trail, end, hammer and score on screen.

import { SHEET } from './config.js';
import { makeStone, simulateShot, speedForDistance } from './physics.js';
import { countHouse } from './rules.js';

function place(state, team, x, y, angle = 0.4) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  state.stones.push(stone);
  return stone;
}

function slidingStone(state, team, x, y, vx, vy, spin) {
  const stone = place(state, team, x, y, 0.9);
  stone.vx = vx;
  stone.vy = vy;
  stone.spin = spin;
  stone.sweeping = true;
  // The polished trail the stone and brooms have already laid down.
  for (let i = 26; i >= 1; i--) {
    stone.trail.push({ x: x - vx * 0.016 * i, y: y - vy * 0.016 * i + Math.sin(i * 0.5) * 2 });
  }
  return stone;
}

function houseBattle(state) {
  // A crowded house late in an end: red counting, blue buried, guards up.
  place(state, 0, SHEET.teeX - 12, SHEET.centreY + 8, 0.7); // shot stone, near button
  place(state, 1, SHEET.teeX + 30, SHEET.centreY - 34, 2.1);
  place(state, 0, SHEET.teeX - 58, SHEET.centreY - 52, 1.4);
  place(state, 1, SHEET.teeX + 74, SHEET.centreY + 40, 0.2);
  place(state, 0, SHEET.teeX + 6, SHEET.centreY + 88, 2.8);
  place(state, 1, SHEET.teeX - 104, SHEET.centreY + 26, 1.1);
  place(state, 0, 842, SHEET.centreY - 6, 0.5); // centre guard
  place(state, 1, 884, SHEET.centreY + 64, 1.9); // corner guard
}

function setScoreboard(state, end, scores, thrown, hammer) {
  state.end = end;
  state.scores = scores;
  state.stonesThrown = thrown;
  state.hammer = hammer;
  const played = [
    [2, 0, 1, 0, 2, 0, 0, 0, 0, 0],
    [0, 1, 0, 2, 0, 1, 0, 0, 0, 0],
  ];
  state.endScores = played.map((row) => row.map((v, i) => (i < end - 1 ? v : null)));
}

/** Put `state` into the named scene for a single deterministic frame. */
export function stageShot(name, state) {
  state.time = 2.3;
  state.difficultyLabel = 'Pro';
  state.stones = [];
  state.particles = [];
  state.previewPath = null;
  state.sweepActive = false;
  state.power = 0;
  state.spin = 1;

  if (name === 'aim') {
    state.screen = 'charge';
    setScoreboard(state, 3, [2, 1], [2, 2], 1);
    place(state, 1, SHEET.teeX - 18, SHEET.centreY - 10, 2.4);
    place(state, 0, SHEET.teeX + 44, SHEET.centreY + 38, 0.6);
    place(state, 1, 856, SHEET.centreY + 36, 1.2);
    place(state, 0, SHEET.teeX - 96, SHEET.centreY - 64, 2.9);
    state.aimAngle = -0.042;
    state.power = 0.52;
    const speed = speedForDistance(SHEET.teeX - SHEET.hackX) * 1.02;
    state.previewPath = simulateShot(state.stones, 0, state.aimAngle, speed, 1, true).path;
    state.message = 'Your stone. Pick a line.';
    state.subMessage = 'NOVA counting 1. Aim wide and let the curl bring it in.';
  } else if (name === 'sweep') {
    state.screen = 'slide';
    setScoreboard(state, 8, [5, 5], [5, 4], 0);
    houseBattle(state);
    // Red stone arriving with take-out weight, brooms down, chips flying.
    const target = state.stones[1];
    slidingStone(state, 0, target.x - 40, target.y + 14, 330, -38, 1);
    state.sweepActive = true;
    for (let i = 0; i < 22; i++) {
      const a = i * 2.39996; // golden-angle scatter, deterministic
      state.particles.push({
        x: target.x - 18 + Math.cos(a) * (10 + (i % 5) * 7),
        y: target.y + 6 + Math.sin(a) * (8 + (i % 4) * 6),
        vx: 0, vy: 0, r: 1.4 + (i % 3), life: 0.55 + (i % 4) * 0.12,
      });
    }
    state.message = 'Take-out weight — sweep only if it is light!';
    state.subMessage = 'Granite on granite. The house is about to change.';
  } else if (name === 'result') {
    state.screen = 'matchover';
    setScoreboard(state, 10, [7, 5], [6, 6], 0);
    state.endScores = [
      [2, 0, 1, 0, 2, 0, 0, 1, 0, 1],
      [0, 1, 0, 2, 0, 1, 1, 0, 0, 0],
    ];
    houseBattle(state);
    place(state, 0, SHEET.teeX - 4, SHEET.centreY - 2, 1.7);
    state.bannerTitle = 'YOU WIN THE MATCH';
    state.bannerSub = 'Final score 7 – 5 after 10 ends';
    state.bannerHint = 'Press ENTER or click for a rematch';
    state.message = 'It rests right on the button.';
    state.subMessage = 'YOU counting 2. The hammer did its job.';
  } else {
    // Cover: late end, crowded house, red stone sliding in under the brooms.
    state.screen = 'slide';
    setScoreboard(state, 7, [5, 4], [4, 4], 0);
    houseBattle(state);
    slidingStone(state, 0, 742, SHEET.centreY + 96, 268, -52, 1);
    state.sweepActive = true;
    state.message = 'Stone away — sweep with S!';
    state.subMessage = 'YOU counting 1. Sweeping carries it farther and holds the line.';
  }

  state.countingIds = countHouse(state.stones).countingIds;
}
