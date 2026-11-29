// The fight simulation: two fighters, projectiles, rounds, timer and hit resolution. It runs
// in fixed 1/60 s steps and uses only the seeded random, so the same inputs always give the
// same fight — the screenshot scenes replay it.

import {
  BODY, FIELD, GRAVITY, MAX_HEALTH, MAX_METER, ROUNDS_TO_WIN, ROUND_TIME, STEP,
} from './config.js';
import { attackBox, bodyBox, boxesOverlap, createFighter, resetFighter } from './fighters.js';
import { spawnBurst, spawnDust, updateParticles } from './effects.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_FIREBALL = 16;
export const EVENT_JUMP = 32;
export const EVENT_SPECIAL = 64;

const FRAMES = (n) => n / 60;
const SPAWN_X = [FIELD.width * 0.32, FIELD.width * 0.68];

export function createWorld(random) {
  const world = {
    random,
    state: null,
    time: 0,
  };
  world.state = freshState(world, 'kira', 'volt');
  return world;
}

function freshState(world, sel1, sel2) {
  const state = {
    fighters: [
      createFighter(sel1, SPAWN_X[0], FIELD.groundY, 1),
      createFighter(sel2, SPAWN_X[1], FIELD.groundY, -1),
    ],
    projectiles: [],
    particles: [],
    round: 1,
    timer: ROUND_TIME,
    phase: 'intro',
    phaseTime: 0,
    banner: { text: 'ROUND 1', sub: '', time: 1.4, duration: 1.4 },
    hitstop: 0,
    shake: 0,
    combo: { by: -1, count: 0, time: 0 },
    matchWinner: -1,
  };
  return state;
}

function setBanner(state, text, sub, time) {
  state.banner = { text, sub, time, duration: time };
}

/** Start a fresh match with the chosen fighters. */
export function resetMatch(world, sel1, sel2) {
  world.state = freshState(world, sel1, sel2);
  world.time = 0;
}

/** Put both fighters back at their start spots for the next round. */
function resetRoundPositions(state) {
  resetFighter(state.fighters[0], SPAWN_X[0], FIELD.groundY, 1);
  resetFighter(state.fighters[1], SPAWN_X[1], FIELD.groundY, -1);
  state.projectiles = [];
  state.timer = ROUND_TIME;
}

function startAttack(fighter, moveName) {
  const move = fighter.def[moveName];
  fighter.state = 'attack';
  fighter.stateTime = 0;
  fighter.attack = { move: moveName, t: 0, phase: 'startup', hasHit: false, fired: false };
  fighter.vx = 0;
}

function endRound(state, winnerIndex, reason) {
  const winner = state.fighters[winnerIndex];
  const loser = state.fighters[1 - winnerIndex];
  if (winner) winner.roundsWon += 1;
  if (loser) loser.state = 'ko';
  if (winner) winner.state = 'win';
  state.phase = 'roundEnd';
  state.phaseTime = 0;
  setBanner(state, reason, winner ? `${winner.name} takes the round` : 'Draw — fight it again', 2.4);
  return EVENT_ROUND;
}

function applyHit(world, attacker, defender, move, isProjectile) {
  const state = world.state;
  const fromFront = (attacker.x - defender.x) * defender.facing > 0;
  const blocked = defender.state === 'block' && defender.onGround && fromFront;
  const dir = attacker.facing;
  if (blocked) {
    defender.health = Math.max(1, defender.health - 1);
    defender.blockstun = FRAMES(9);
    defender.state = 'blockstun';
    defender.stateTime = 0;
    defender.meter = Math.min(MAX_METER, defender.meter + 2);
    attacker.meter = Math.min(MAX_METER, attacker.meter + 3);
    spawnBurst(state.particles, defender.x - dir * 34, defender.y - 105, -dir, '#9fd8ff', 6, world.random);
    return EVENT_BLOCK;
  }
  defender.health = Math.max(0, defender.health - move.damage);
  defender.hitstun = FRAMES(move.hitstun);
  defender.state = 'hit';
  defender.stateTime = 0;
  defender.flash = 0.14;
  defender.vx = dir * move.knockback;
  if (!defender.onGround) defender.vy = Math.min(defender.vy, -260);
  defender.meter = Math.min(MAX_METER, defender.meter + 4);
  attacker.meter = Math.min(MAX_METER, attacker.meter + move.meter);
  state.hitstop = FRAMES(move.hitstop);
  state.shake = Math.min(1, state.shake + move.damage / 26);
  const hx = defender.x - dir * 30;
  const hy = defender.y - 108;
  spawnBurst(state.particles, hx, hy, dir, '#ffd166', 12, world.random);
  spawnBurst(state.particles, hx, hy, dir, '#ff5a3c', 7, world.random);
  if (state.combo.by === (state.fighters[0] === attacker ? 0 : 1)) state.combo.count += 1;
  else state.combo = { by: state.fighters[0] === attacker ? 0 : 1, count: 1, time: 0 };
  state.combo.time = 1.4;
  if (defender.health <= 0) {
    defender.state = 'ko';
    state.shake = 1;
    spawnBurst(state.particles, defender.x, defender.y - 90, dir, '#ffe9a8', 22, world.random);
    spawnBurst(state.particles, defender.x, defender.y - 90, -dir, '#ff5a3c', 16, world.random);
    return EVENT_HIT | EVENT_KO;
  }
  return EVENT_HIT;
}

function updateFighter(world, fighter, foe, input) {
  const state = world.state;
  let events = 0;
  fighter.stateTime += STEP;
  if (fighter.flash > 0) fighter.flash -= STEP;
  if (fighter.state === 'ko' || fighter.state === 'win') return;

  if (fighter.hitstun > 0) {
    fighter.hitstun -= STEP;
    fighter.vx *= 0.86;
    if (fighter.hitstun <= 0) fighter.state = 'idle';
  } else if (fighter.blockstun > 0) {
    fighter.blockstun -= STEP;
    fighter.vx = 0;
    if (fighter.blockstun <= 0) fighter.state = 'idle';
  } else if (fighter.attack) {
    const attack = fighter.attack;
    const move = fighter.def[attack.move];
    attack.t += STEP;
    const startup = FRAMES(move.startup);
    const active = FRAMES(move.active);
    if (attack.t < startup) attack.phase = 'startup';
    else if (attack.t < startup + active) attack.phase = 'active';
    else attack.phase = 'recovery';
    if (attack.phase === 'active' && !attack.hasHit) {
      if (move.kind === 'dash') {
        fighter.vx = fighter.facing * move.speed;
        const box = attackBox(fighter);
        if (box && boxesOverlap(box, bodyBox(foe))) {
          attack.hasHit = true;
          events |= applyHit(world, fighter, foe, move, false);
        }
      } else {
        const box = attackBox(fighter);
        if (box && boxesOverlap(box, bodyBox(foe))) {
          attack.hasHit = true;
          events |= applyHit(world, fighter, foe, move, false);
        }
      }
    }
    if (attack.move === 'special' && move.kind === 'fireball' && !attack.fired && attack.phase !== 'startup') {
      attack.fired = true;
      events |= EVENT_FIREBALL;
      state.projectiles.push({
        x: fighter.x + fighter.facing * 46,
        y: fighter.y - 104,
        vx: fighter.facing * move.speed,
        owner: fighter,
        damage: move.damage,
        knockback: move.knockback,
        hitstun: move.hitstun,
        hitstop: move.hitstop,
        radius: 16,
        life: 2.2,
      });
      spawnBurst(state.particles, fighter.x + fighter.facing * 46, fighter.y - 104, fighter.facing, '#ff8a3c', 8, world.random);
    }
    const total = FRAMES(move.startup + move.active + move.recovery);
    if (attack.t >= total) {
      fighter.attack = null;
      fighter.state = 'idle';
      fighter.vx = 0;
    }
  } else {
    // Face the foe when free to act.
    fighter.facing = foe.x >= fighter.x ? 1 : -1;
    if (input.block && fighter.onGround) {
      fighter.state = 'block';
      fighter.vx = 0;
    } else if (!fighter.onGround) {
      fighter.state = 'jump';
    } else if (input.left || input.right) {
      fighter.state = 'walk';
      fighter.vx = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * fighter.def.walkSpeed;
      fighter.walkPhase += STEP * 11;
    } else {
      fighter.state = 'idle';
      fighter.vx = 0;
    }
    if (input.jump && fighter.onGround) {
      fighter.vy = -fighter.def.jumpSpeed;
      fighter.onGround = false;
      fighter.state = 'jump';
      spawnDust(state.particles, fighter.x, fighter.y, world.random);
      return EVENT_JUMP | events;
    }
    if (fighter.onGround) {
      if (input.jab) startAttack(fighter, 'jab');
      else if (input.kick) startAttack(fighter, 'kick');
      else if (input.special && fighter.meter >= fighter.def.special.cost) {
        fighter.meter -= fighter.def.special.cost;
        startAttack(fighter, 'special');
        return EVENT_SPECIAL | events;
      }
    }
  }

  // Gravity and ground.
  if (!fighter.onGround) {
    fighter.vy += GRAVITY * STEP;
    fighter.y += fighter.vy * STEP;
    if (fighter.y >= FIELD.groundY) {
      fighter.y = FIELD.groundY;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.state === 'jump') fighter.state = 'idle';
      spawnDust(state.particles, fighter.x, fighter.y, world.random);
    }
  }
  fighter.x += fighter.vx * STEP;
  fighter.x = Math.max(56, Math.min(FIELD.width - 56, fighter.x));
  return events;
}

function updateProjectiles(world) {
  const state = world.state;
  let events = 0;
  for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
    const p = state.projectiles[i];
    p.x += p.vx * STEP;
    p.life -= STEP;
    const foe = state.fighters[0] === p.owner ? state.fighters[1] : state.fighters[0];
    let dead = p.life <= 0 || p.x < 20 || p.x > FIELD.width - 20;
    if (!dead && boxesOverlap(
      { left: p.x - p.radius, right: p.x + p.radius, top: p.y - p.radius, bottom: p.y + p.radius },
      bodyBox(foe),
    )) {
      events |= applyHit(world, p.owner, foe, p.owner.def.special, true);
      spawnBurst(state.particles, p.x, p.y, Math.sign(p.vx), '#ffb03a', 14, world.random);
      dead = true;
    }
    if (dead) state.projectiles.splice(i, 1);
  }
  return events;
}

function separate(world) {
  const [a, b] = world.state.fighters;
  const minGap = BODY.width * 0.82;
  const overlap = minGap - Math.abs(a.x - b.x);
  if (overlap > 0 && Math.abs(a.y - b.y) < 120) {
    const push = overlap / 2;
    const dir = a.x <= b.x ? -1 : 1;
    a.x = Math.max(56, a.x + dir * push);
    b.x = Math.min(FIELD.width - 56, b.x - dir * push);
  }
}

/** Advance the simulation one fixed step. `in1`/`in2` are full input frames (see input.js). */
export function stepWorld(world, in1, in2) {
  const state = world.state;
  world.time += STEP;
  if (state.combo.time > 0) state.combo.time -= STEP;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - STEP * 2.2);
  updateParticles(state.particles, STEP);

  if (state.banner.time > 0) state.banner.time -= STEP;

  if (state.phase === 'intro') {
    state.phaseTime += STEP;
    if (state.phaseTime >= 1.4) {
      state.phase = 'fight';
      state.phaseTime = 0;
      setBanner(state, 'FIGHT!', '', 0.7);
    }
    return 0;
  }
  if (state.phase === 'roundEnd') {
    state.phaseTime += STEP;
    if (state.phaseTime >= 2.4) {
      const [a, b] = state.fighters;
      if (a.roundsWon >= ROUNDS_TO_WIN || b.roundsWon >= ROUNDS_TO_WIN) {
        state.phase = 'matchEnd';
        state.phaseTime = 0;
        const winner = a.roundsWon >= ROUNDS_TO_WIN ? a : b;
        state.matchWinner = a.roundsWon >= ROUNDS_TO_WIN ? 0 : 1;
        setBanner(state, `${winner.name} WINS!`, 'Press Enter for a rematch', 999);
      } else {
        state.round += 1;
        resetRoundPositions(state);
        state.phase = 'intro';
        state.phaseTime = 0;
        setBanner(state, `ROUND ${state.round}`, '', 1.4);
      }
    }
    return 0;
  }
  if (state.phase === 'matchEnd' || state.phase === 'title') return 0;

  // Fight phase.
  if (state.hitstop > 0) {
    state.hitstop -= STEP;
    return 0;
  }
  state.timer -= STEP;
  if (state.timer <= 0) {
    state.timer = 0;
    const [a, b] = state.fighters;
    if (a.health === b.health) {
      state.phase = 'roundEnd';
      state.phaseTime = 0;
      setBanner(state, 'TIME UP', 'Draw — fight it again', 2.4);
      return EVENT_ROUND;
    }
    const winnerIndex = a.health > b.health ? 0 : 1;
    return endRound(state, winnerIndex, 'TIME UP');
  }
  let events = 0;
  events |= updateFighter(world, state.fighters[0], state.fighters[1], in1);
  events |= updateFighter(world, state.fighters[1], state.fighters[0], in2);
  events |= updateProjectiles(world);
  separate(world);
  if (state.fighters[0].health <= 0 || state.fighters[1].health <= 0) {
    const winnerIndex = state.fighters[0].health > 0 ? 0 : 1;
    state.fighters[1 - winnerIndex].health = 0;
    setBanner(state, 'K.O.!', '', 2.4);
    events |= endRound(state, winnerIndex, 'K.O.!');
    events |= EVENT_KO;
  }
  return events;
}
