// The two fighters. Each has its own reach, speed and special move, so the match-up plays
// differently depending on who picks whom.

import { BODY, FIGHTERS, MAX_HEALTH, MAX_METER } from './config.js';

export const FIGHTER_IDS = ['kira', 'volt'];

/** A fresh fighter at `x` (centre), standing on the ground, facing `facing` (1 right, -1 left). */
export function createFighter(id, x, groundY, facing) {
  const def = FIGHTERS[id];
  return {
    id,
    def,
    name: def.name,
    title: def.title,
    colors: def.colors,
    x,
    y: groundY,
    vx: 0,
    vy: 0,
    facing,
    onGround: true,
    width: BODY.width,
    height: BODY.height,
    health: MAX_HEALTH,
    meter: 0,
    state: 'idle',
    stateTime: 0,
    walkPhase: 0,
    attack: null,
    hitstun: 0,
    blockstun: 0,
    flash: 0,
    roundsWon: 0,
    comboDealt: 0,
    comboTaken: 0,
    dashTime: 0,
  };
}

/** Put a fighter back at its start spot with full health, keeping its round wins. */
export function resetFighter(fighter, x, groundY, facing) {
  fighter.x = x;
  fighter.y = groundY;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.onGround = true;
  fighter.health = MAX_HEALTH;
  fighter.meter = 0;
  fighter.state = 'idle';
  fighter.stateTime = 0;
  fighter.attack = null;
  fighter.hitstun = 0;
  fighter.blockstun = 0;
  fighter.flash = 0;
  fighter.comboDealt = 0;
  fighter.comboTaken = 0;
  fighter.dashTime = 0;
}

/** The body box of a fighter, for hit tests. Crouching/blocking fighters are shorter. */
export function bodyBox(fighter) {
  const crouched = fighter.state === 'block' || fighter.state === 'crouch';
  const height = crouched ? fighter.height * 0.68 : fighter.height;
  return {
    left: fighter.x - fighter.width / 2,
    right: fighter.x + fighter.width / 2,
    top: fighter.y - height,
    bottom: fighter.y,
  };
}

/** The active hit box of a fighter's attack, or null when no attack is active. */
export function attackBox(fighter) {
  const attack = fighter.attack;
  if (!attack || attack.phase !== 'active') return null;
  const move = fighter.def[attack.move];
  const front = fighter.x + fighter.facing * fighter.width * 0.5;
  const reach = move.range;
  return {
    left: Math.min(front, front + fighter.facing * reach),
    right: Math.max(front, front + fighter.facing * reach),
    top: fighter.y - fighter.height * 0.92,
    bottom: fighter.y - fighter.height * 0.25,
  };
}

/** True when the two boxes overlap. */
export function boxesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}
