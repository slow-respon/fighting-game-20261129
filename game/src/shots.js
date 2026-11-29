// The screenshot scenes behind ?shot=title|fight|special|ko. Each one plays the real rules
// forward from a fresh match for a fixed number of steps, steered by a tiny deterministic
// autopilot, so the frame is what a short game really looks like and the same seed always
// gives the same frame.

import { FIELD, STEP } from './config.js';
import { resetMatch, stepWorld } from './world.js';
import { emptyInput } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Walk toward the foe; attack with `move` when in its range. */
function toward(f, foe) {
  const input = emptyInput();
  if (foe.x > f.x + 4) input.right = true;
  else if (foe.x < f.x - 4) input.left = true;
  return input;
}

function gap(f, foe) {
  return Math.abs(foe.x - f.x);
}

function fightPilot(world, step) {
  const [a, b] = world.state.fighters;
  const in1 = toward(a, b);
  const in2 = toward(b, a);
  // Kira presses the attack; Volt guards every third exchange, then answers.
  if (gap(a, b) < 120) {
    if (step % 90 < 30) in2.block = true;
    else if (step % 3 === 0) in2.jab = true;
    if (step % 2 === 0) in1.jab = true;
    else in1.kick = true;
  }
  if (step === 150) in1.jump = true;
  if (step === 320) in2.jump = true;
  return [in1, in2];
}

function specialPilot(world) {
  const [a, b] = world.state.fighters;
  const in1 = toward(a, b);
  const in2 = toward(b, a);
  if (gap(a, b) < 110) {
    if (a.meter >= a.def.special.cost) in1.special = true;
    else in1.jab = true;
    in2.jab = true;
  }
  return [in1, in2];
}

function koPilot(world) {
  const [a, b] = world.state.fighters;
  const in1 = toward(a, b);
  if (gap(a, b) < 130) in1.kick = true;
  return [in1, emptyInput()];
}

function runSteps(world, pilot, maxSteps, stopWhen) {
  for (let step = 0; step < maxSteps; step += 1) {
    const [in1, in2] = pilot(world, step);
    stepWorld(world, in1, in2);
    if (stopWhen && stopWhen(world, step)) return step;
  }
  return maxSteps;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * match-win tally to show.
 */
export function stageShot(name, world) {
  if (name === 'fight') {
    resetMatch(world, 'kira', 'volt');
    runSteps(world, fightPilot, 420, null);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'special') {
    resetMatch(world, 'kira', 'volt');
    let firedAt = -1;
    runSteps(world, specialPilot, 900, (w, step) => {
      if (firedAt < 0 && w.state.projectiles.length > 0) firedAt = step;
      return firedAt >= 0 && step >= firedAt + 4;
    });
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'ko') {
    resetMatch(world, 'kira', 'volt');
    runSteps(world, koPilot, 1400, (w) => w.state.phase === 'roundEnd');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  resetMatch(world, 'kira', 'volt');
  return { screen: SCREEN_TITLE, best: 0 };
}
