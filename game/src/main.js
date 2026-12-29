// Button & Broom — match flow and input. Ten ends against Skip Nova: aim,
// set the handle turn, build weight, deliver, then sweep your stone home.
// The hammer (last stone of the end) passes to whoever did not score.

import { DIFFICULTIES, MATCH, SHEET, STAGE, STEP, STONE } from './config.js';
import { anyMoving, makeStone, simulateShot, speedForDistance, speedOf, stepStones } from './physics.js';
import { countHouse, deliveryOrder, describeRest, isHogged, settleEnd } from './rules.js';
import { chooseAiShot } from './ai.js';
import { RinkAudio } from './audio.js';
import { drawScene } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = STAGE.width;
canvas.height = STAGE.height;
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const audio = new RinkAudio();

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const state = {
  screen: 'title',
  paused: false,
  time: 0,
  stones: [],
  particles: [],
  end: 1,
  endsTotal: MATCH.ends,
  stonesPerTeam: MATCH.stonesPerTeam,
  scores: [0, 0],
  endScores: [Array(MATCH.ends).fill(null), Array(MATCH.ends).fill(null)],
  hammer: 0,
  turnTeam: 0,
  stonesThrown: [0, 0],
  aimAngle: 0,
  power: 0,
  powerDir: 1,
  spin: 1,
  previewPath: null,
  countingIds: [],
  sweepActive: false,
  difficultyIdx: 1,
  difficultyLabel: DIFFICULTIES[1].label,
  message: 'Welcome to the club.',
  subMessage: 'Ten ends, six stones a side, hammer throws last.',
  controlsHint: 'Mouse aim · hold SPACE / mouse for weight · Q/E turn · S sweep · P pause · M mute · F speed',
  bannerTitle: '',
  bannerSub: '',
  bannerHint: '',
  speedFactor: 1,
};

let order = [];
let throwIndex = 0;
let currentStone = null;
let currentTouched = false;
let currentKind = 'draw';
let aiTimer = 0;
let bannerTimer = 0;
let swishTimer = 0;
const rng = mulberry32(Number(params.get('seed')) || (Date.now() % 2147483647));
const keys = new Set();
let mouseDown = false;

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function refreshCount() {
  const count = countHouse(state.stones);
  state.countingIds = count.countingIds;
  return count;
}

function resetMatch() {
  state.scores = [0, 0];
  state.endScores = [Array(MATCH.ends).fill(null), Array(MATCH.ends).fill(null)];
  state.endsTotal = MATCH.ends;
  state.end = 1;
  state.hammer = 1; // Nova holds the hammer first, so you throw the opening stone
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.particles = [];
  state.stonesThrown = [0, 0];
  order = deliveryOrder(state.hammer, state.stonesPerTeam);
  throwIndex = 0;
  refreshCount();
  nextTurn();
}

function nextTurn() {
  if (throwIndex >= order.length) {
    finishEnd();
    return;
  }
  state.turnTeam = order[throwIndex];
  state.power = 0;
  state.sweepActive = false;
  const count = refreshCount();
  const countText = count.team === -1
    ? 'House is empty.'
    : `${MATCH.teams[count.team].name} counting ${count.points}.`;
  if (state.turnTeam === 1) {
    state.screen = 'aiwait';
    aiTimer = 0.85;
    state.previewPath = null;
    state.message = 'Skip Nova is reading the house…';
    state.subMessage = countText;
  } else {
    state.screen = 'aim';
    state.message = throwIndex === order.length - 1 && state.hammer === 0
      ? 'Your hammer stone — make it count.'
      : 'Your stone. Pick a line.';
    state.subMessage = `${countText} Aim wide and let the curl bring it in.`;
    updatePreview();
  }
  announce(state.message);
}

function updatePreview() {
  const speed = state.power > 0.01
    ? STONE.minSpeed + state.power * (STONE.maxSpeed - STONE.minSpeed)
    : speedForDistance(SHEET.teeX - SHEET.hackX);
  const preview = simulateShot(state.stones, 0, state.aimAngle, speed, state.spin, true);
  state.previewPath = preview.path;
}

function deliver(team, angle, speed, spin, kind) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.sweeping = true;
  state.stones.push(stone);
  state.stonesThrown[team]++;
  currentStone = stone;
  currentTouched = false;
  currentKind = kind;
  state.screen = 'slide';
  state.previewPath = null;
  audio.ensure();
}

function finishDelivery() {
  const stone = currentStone;
  for (const s of state.stones) s.sweeping = false;
  state.sweepActive = false;
  audio.setSlideLevel(0);
  let note;
  if (stone && isHogged(stone, currentTouched)) {
    stone.out = true;
    note = 'Hogged! It never crossed the hog line, so it comes off.';
  } else if (stone && stone.out) {
    note = 'Too much weight — through the house and out the back.';
  } else if (stone) {
    note = `It rests ${describeRest(stone)}.`;
  } else {
    note = '';
  }
  const count = refreshCount();
  const countText = count.team === -1
    ? 'Nobody is counting.'
    : `${MATCH.teams[count.team].name} counting ${count.points}.`;
  state.message = note;
  state.subMessage = countText;
  currentStone = null;
  throwIndex++;
  // A short beat to read the house before the next delivery.
  state.screen = 'between';
  aiTimer = 1.05;
}

function finishEnd() {
  const result = settleEnd(state.stones, state.hammer);
  if (result.scoringTeam !== -1) state.scores[result.scoringTeam] += result.points;
  state.endScores[0][state.end - 1] = result.scoringTeam === 0 ? result.points : 0;
  state.endScores[1][state.end - 1] = result.scoringTeam === 1 ? result.points : 0;
  const tied = state.scores[0] === state.scores[1];
  if (state.end >= state.endsTotal && !tied) {
    state.screen = 'matchover';
    const winner = state.scores[0] > state.scores[1] ? 0 : 1;
    state.bannerTitle = winner === 0 ? 'YOU WIN THE MATCH' : 'NOVA TAKES THE MATCH';
    state.bannerSub = `Final score ${state.scores[0]} – ${state.scores[1]} after ${state.end} ends`;
    state.bannerHint = 'Press ENTER or click for a rematch';
    audio.chime(winner === 0 ? 3 : 0);
  } else {
    state.screen = 'endover';
    if (state.end >= state.endsTotal && tied) {
      state.endsTotal++;
      state.endScores[0].push(null);
      state.endScores[1].push(null);
      state.bannerTitle = 'TIED — EXTRA END';
      state.bannerSub = `${state.scores[0]} – ${state.scores[1]}. One more end decides it.`;
    } else if (result.blank) {
      state.bannerTitle = `END ${state.end}: BLANKED`;
      state.bannerSub = `No score. ${MATCH.teams[result.nextHammer].name} keeps the hammer.`;
    } else {
      state.bannerTitle = `END ${state.end}: ${MATCH.teams[result.scoringTeam].name} +${result.points}`;
      state.bannerSub = `Score ${state.scores[0]} – ${state.scores[1]} · hammer to ${MATCH.teams[result.nextHammer].name}`;
    }
    state.bannerHint = 'Press ENTER or click for the next end';
    audio.chime(result.points);
  }
  state.hammer = result.nextHammer;
  bannerTimer = 0;
  announce(`${state.bannerTitle}. ${state.bannerSub}`);
}

function advanceFromBanner() {
  if (state.screen === 'matchover') {
    resetMatch();
  } else if (state.screen === 'endover') {
    state.end++;
    startEnd();
  }
}

function spawnChips(x, y, strength) {
  const n = Math.min(26, 6 + Math.floor(strength / 18));
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const v = 30 + rng() * Math.min(190, strength * 0.5);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 26,
      r: 1 + rng() * 2.4,
      life: 0.85,
    });
  }
}

function updateSlide(dt) {
  // Sweeping: your broom on your stone, Nova's broom on hers when she is
  // drawing (she never sweeps a take-out — weight is the point there).
  const playerSweep = keys.has('s') || keys.has(' ') || mouseDown;
  const aiSweep = currentStone && currentStone.team === 1 &&
    (currentKind === 'draw' || currentKind === 'freeze' || currentKind === 'guard') &&
    speedOf(currentStone) < 310 && currentStone.x < SHEET.teeX - 40;
  state.sweepActive = Boolean(currentStone && !currentStone.out &&
    ((currentStone.team === 0 && playerSweep) || aiSweep));
  if (state.sweepActive) {
    swishTimer -= dt;
    if (swishTimer <= 0) {
      audio.swish();
      swishTimer = 0.24;
    }
  }

  let remaining = dt * state.speedFactor;
  while (remaining > 0) {
    const step = Math.min(STEP, remaining);
    const events = stepStones(state.stones, step, state.sweepActive);
    for (const event of events) {
      if (event.type === 'hit') {
        currentTouched = true;
        audio.click(event.strength);
        spawnChips(event.x, event.y, event.strength);
      }
    }
    remaining -= step;
  }

  for (const stone of state.stones) {
    if (!stone.out && speedOf(stone) > 6) {
      stone.trail.push({ x: stone.x, y: stone.y });
      if (stone.trail.length > 80) stone.trail.shift();
    } else if (stone.trail.length > 0 && speedOf(stone) === 0) {
      stone.trail.shift();
    }
  }
  const fastest = Math.max(0, ...state.stones.filter((s) => !s.out).map(speedOf));
  audio.setSlideLevel(fastest / STONE.maxSpeed);
  refreshCount();
  if (!anyMoving(state.stones)) finishDelivery();
}

function update(dt) {
  if (state.paused) return;
  state.time += dt;
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt * 1.5;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (state.screen === 'aim') {
    if (keys.has('arrowleft') || keys.has('a')) state.aimAngle -= dt * 0.055;
    if (keys.has('arrowright') || keys.has('d')) state.aimAngle += dt * 0.055;
    state.aimAngle = Math.max(-0.24, Math.min(0.24, state.aimAngle));
    updatePreview();
  } else if (state.screen === 'charge') {
    state.power += state.powerDir * dt * 0.72;
    if (state.power >= 1) {
      state.power = 1;
      state.powerDir = -1;
    } else if (state.power <= 0) {
      state.power = 0;
      state.powerDir = 1;
    }
    updatePreview();
  } else if (state.screen === 'aiwait') {
    aiTimer -= dt;
    if (aiTimer <= 0) {
      const difficulty = DIFFICULTIES[state.difficultyIdx];
      const shot = chooseAiShot(state.stones, 1, difficulty, rng, {
        stonesLeft: state.stonesPerTeam - state.stonesThrown[1],
        hammer: state.hammer === 1,
      });
      state.message = `Nova ${shot.label}…`;
      state.subMessage = 'Hold on — her sweepers are ready.';
      deliver(1, shot.angle, shot.speed, shot.spin, shot.kind);
    }
  } else if (state.screen === 'slide') {
    updateSlide(dt);
  } else if (state.screen === 'between') {
    aiTimer -= dt;
    if (aiTimer <= 0) nextTurn();
  } else if (state.screen === 'endover' || state.screen === 'matchover') {
    bannerTimer += dt;
  }
}

function startCharge() {
  if (state.screen !== 'aim') return;
  audio.ensure();
  state.screen = 'charge';
  state.power = 0;
  state.powerDir = 1;
}

function releaseCharge() {
  if (state.screen !== 'charge') return;
  const speed = STONE.minSpeed + state.power * (STONE.maxSpeed - STONE.minSpeed);
  const kind = state.power > 0.72 ? 'takeout' : state.power < 0.34 ? 'guard' : 'draw';
  state.message = kind === 'takeout' ? 'Take-out weight — sweep only if it is light!' : 'Stone away — sweep with S!';
  state.subMessage = 'Sweeping carries it farther and holds the line straighter.';
  deliver(0, state.aimAngle, speed, state.spin, kind);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * STAGE.width,
    y: ((event.clientY - rect.top) / rect.height) * STAGE.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  if (state.screen !== 'aim' && state.screen !== 'charge') return;
  const p = canvasPoint(event);
  const angle = Math.atan2(p.y - SHEET.centreY, Math.max(60, p.x - SHEET.hackX));
  state.aimAngle = Math.max(-0.24, Math.min(0.24, angle));
});

canvas.addEventListener('pointerdown', (event) => {
  audio.ensure();
  mouseDown = true;
  if (state.screen === 'title') {
    resetMatch();
  } else if (state.screen === 'endover' || state.screen === 'matchover') {
    if (bannerTimer > 0.35) advanceFromBanner();
  } else if (state.screen === 'aim') {
    // Clicking the handle-turn buttons flips the turn instead of charging.
    const p = canvasPoint(event);
    if (p.y > 628 && p.y < 670 && p.x > 800 && p.x < 990) {
      state.spin = p.x < 898 ? -1 : 1;
      updatePreview();
      mouseDown = false;
    } else {
      startCharge();
    }
  }
});

window.addEventListener('pointerup', () => {
  mouseDown = false;
  releaseCharge();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key);
  audio.ensure();
  if (key === 'p') state.paused = !state.paused;
  if (key === 'm') audio.setMuted(!audio.muted);
  if (key === 'f') state.speedFactor = state.speedFactor >= 4 ? 1 : state.speedFactor * 2;
  if (key === 'q') state.spin = -1;
  if (key === 'e') state.spin = 1;
  if (state.screen === 'title' && ['1', '2', '3'].includes(key)) {
    state.difficultyIdx = Number(key) - 1;
    state.difficultyLabel = DIFFICULTIES[state.difficultyIdx].label;
  }
  if (key === 'enter') {
    if (state.screen === 'title') resetMatch();
    else if (bannerTimer > 0.35) advanceFromBanner();
  }
  if (key === 'r' && state.screen !== 'title') resetMatch();
  if (key === ' ' && state.screen === 'aim') startCharge();
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ') releaseCharge();
});

// Screenshot scenes (?shot=cover|aim|sweep|result) stage a fixed, seeded
// position and draw a single frame; normal play runs the animation loop.
const shotName = params.get('shot');
if (shotName) {
  stageShot(shotName, state);
  drawScene(ctx, state);
  document.title = `Button & Broom — ${shotName}`;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    drawScene(ctx, state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
