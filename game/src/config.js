// Button & Broom — sheet geometry, physics constants and match settings.
// The sheet is drawn left-to-right: hack at the left, house at the right.
// All units are canvas pixels and seconds; the logical stage is 1280x720.

export const STAGE = { width: 1280, height: 720 };

export const SHEET = {
  left: 56,
  right: 1224,
  top: 138,
  bottom: 578,
  centreY: 358,
  hackX: 148,
  hogLineX: 694, // a stone that stops short of this line is hogged and removed
  teeX: 1012, // house centre ("the button" is the small circle around it)
  backLineX: 1186, // stones fully past this line are out of play
  houseRadius: 148, // the 12-foot ring
  rings: [148, 98, 52, 20], // 12ft, 8ft, 4ft, button
};

export const STONE = {
  radius: 17,
  friction: 104, // px/s^2 of ice deceleration for a clean, unswept stone
  sweepFriction: 58, // sweeping melts a film of water: far less drag
  curlAccel: 15, // peak sideways acceleration from the handle (rotation)
  restitution: 0.93, // granite on granite is lively, not perfectly elastic
  stopSpeed: 4, // below this a stone is considered at rest
  minSpeed: 210, // softest delivery the power meter can produce
  maxSpeed: 760, // hardest take-out weight
};

export const MATCH = {
  ends: 10,
  stonesPerTeam: 6, // mixed-doubles pace: a full 10-end match stays brisk
  teams: [
    { id: 'you', name: 'YOU', skip: 'You', colour: '#d7263d', dark: '#8f1626', light: '#ff8fa0' },
    { id: 'nova', name: 'NOVA', skip: 'Skip Nova', colour: '#1d6fd1', dark: '#0f3f7d', light: '#8fc3ff' },
  ],
};

// AI skill levels: aim error is a standard deviation in radians / speed fraction,
// and `depth` is how many candidate shots the skip bothers to simulate.
export const DIFFICULTIES = [
  { id: 'club', label: 'Club', angleError: 0.011, speedError: 0.035, depth: 14 },
  { id: 'pro', label: 'Pro', angleError: 0.0055, speedError: 0.018, depth: 30 },
  { id: 'champion', label: 'Champion', angleError: 0.0026, speedError: 0.009, depth: 54 },
];

export const STEP = 1 / 240; // fixed physics step: same shot, same result, every run
