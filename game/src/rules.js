// Curling rules: who is counting, who scores an end, and who holds the hammer.

import { SHEET, STONE } from './config.js';

/** Distance from a stone's centre to the button. */
export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centreY);
}

/** A stone counts if any part of it touches the house (the 12-foot ring). */
export function inHouse(stone) {
  return !stone.out && distanceToButton(stone) <= SHEET.houseRadius + STONE.radius;
}

/**
 * The live count: the team owning the stone closest to the button is
 * counting one point for every stone of theirs closer than the opponents'
 * best. Returns { team, points, countingIds } — team is -1 for a blank house.
 */
export function countHouse(stones) {
  const inPlay = stones.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inPlay.length === 0) return { team: -1, points: 0, countingIds: [] };
  const team = inPlay[0].team;
  const countingIds = [];
  for (const stone of inPlay) {
    if (stone.team !== team) break;
    countingIds.push(stone.id);
  }
  return { team, points: countingIds.length, countingIds };
}

/**
 * Settle a finished end. The scoring team gives up the hammer; a blank end
 * (nobody scores) keeps the hammer where it is — last-stone advantage is
 * worth protecting, which is why skips blank ends on purpose.
 */
export function settleEnd(stones, hammerTeam) {
  const count = countHouse(stones);
  if (count.team === -1) {
    return { scoringTeam: -1, points: 0, nextHammer: hammerTeam, blank: true };
  }
  return {
    scoringTeam: count.team,
    points: count.points,
    nextHammer: 1 - count.team,
    blank: false,
  };
}

/** A delivered stone that never crossed the hog line (and hit nothing) is removed. */
export function isHogged(stone, touchedAnother) {
  return !stone.out && !touchedAnother && stone.x + STONE.radius < SHEET.hogLineX;
}

/** Delivery order for an end: the team without the hammer throws first, then alternate. */
export function deliveryOrder(hammerTeam, stonesPerTeam) {
  const order = [];
  for (let i = 0; i < stonesPerTeam; i++) {
    order.push(1 - hammerTeam, hammerTeam);
  }
  return order;
}

/** Short human label for where a stone finished, for the commentary line. */
export function describeRest(stone) {
  const d = distanceToButton(stone);
  if (stone.out) return 'through the house and out';
  if (d <= SHEET.rings[3]) return 'right on the button';
  if (d <= SHEET.rings[2]) return 'in the 4-foot';
  if (d <= SHEET.rings[1]) return 'in the 8-foot';
  if (d <= SHEET.houseRadius) return 'in the 12-foot';
  if (stone.x < SHEET.teeX - SHEET.houseRadius) return 'as a guard in front';
  return 'behind the house';
}
