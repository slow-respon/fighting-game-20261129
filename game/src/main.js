// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, character select, fight, paused and
// match over.
//
// ?seed=N fixes the random stream. ?shot=title|fight|special|ko (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { STEP, WINS_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetMatch, stepWorld, EVENT_BLOCK, EVENT_FIREBALL, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_ROUND, EVENT_SPECIAL } from './world.js';
import { P1_KEYS, P2_KEYS, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SELECT, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { FIGHTER_IDS } from './fighters.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readWins() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(WINS_KEY) ?? '{}');
    return [Number(raw.kira) || 0, Number(raw.volt) || 0];
  } catch {
    return [0, 0];
  }
}

function saveWins(wins) {
  try {
    window.localStorage.setItem(WINS_KEY, JSON.stringify({ kira: wins[0], volt: wins[1] }));
  } catch {
    // Storage can be off (private windows): the tally then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const wins = readWins();
  const ui = { time: world.time, sel: ['kira', 'volt'], wins, muted: audio.isMuted() };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let sel = ['kira', 'volt'];
  let locked = [false, false];
  let prevMove = [{ left: false, right: false }, { left: false, right: false }];
  let wins = readWins();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') {
      muted = audio.toggleMute();
    }
  });

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    resetMatch(world, sel[0], sel[1]);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.startMusic();
    audio.bell();
    announce(`${world.state.fighters[0].name} versus ${world.state.fighters[1].name}. Fight!`);
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const winner = world.state.fighters[world.state.matchWinner];
    const index = FIGHTER_IDS.indexOf(winner.id);
    wins[index] += 1;
    saveWins(wins);
    audio.stopMusic();
    announce(`${winner.name} wins the match. Press Enter for a rematch.`);
  }

  function handleTitle() {
    const ui = input.ui();
    if (ui.confirm) {
      audio.unlock();
      audio.select();
      sel = ['kira', 'volt'];
      locked = [false, false];
      screen = SCREEN_SELECT;
      announce('Choose your fighter. Player 1 picks with A and D, locks in with F. Player 2 picks with the arrow keys, locks in with K.');
    }
  }

  function handleSelect() {
    const move1 = input.move(P1_KEYS);
    const move2 = input.move(P2_KEYS);
    const act1 = input.actions(P1_KEYS);
    const act2 = input.actions(P2_KEYS);
    const ui = input.ui();
    // Navigation acts on the rising edge of a held key, so one tap moves one step.
    const nav1 = (move1.left && !prevMove[0].left ? -1 : 0) + (move1.right && !prevMove[0].right ? 1 : 0);
    const nav2 = (move2.left && !prevMove[1].left ? -1 : 0) + (move2.right && !prevMove[1].right ? 1 : 0);
    prevMove = [move1, move2];
    if (!locked[0]) {
      if (nav1 !== 0) {
        const at = FIGHTER_IDS.indexOf(sel[0]);
        sel[0] = FIGHTER_IDS[(at + nav1 + FIGHTER_IDS.length) % FIGHTER_IDS.length];
        audio.select();
      }
      if (act1.jab) {
        locked[0] = true;
        audio.select();
      }
    }
    if (!locked[1]) {
      if (nav2 !== 0) {
        const at = FIGHTER_IDS.indexOf(sel[1]);
        sel[1] = FIGHTER_IDS[(at + nav2 + FIGHTER_IDS.length) % FIGHTER_IDS.length];
        audio.select();
      }
      if (act2.jab) {
        locked[1] = true;
        audio.select();
      }
    }
    if (locked[0] && locked[1]) startMatch();
  }

  function handleFight() {
    const ui = input.ui();
    if (ui.pause) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    const in1 = { ...input.move(P1_KEYS), ...input.actions(P1_KEYS) };
    const in2 = { ...input.move(P2_KEYS), ...input.actions(P2_KEYS) };
    const events = stepWorld(world, in1, in2);
    if (events & EVENT_HIT) audio.punch();
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_FIREBALL) audio.fireball();
    if (events & EVENT_SPECIAL) audio.fireball();
    if (events & EVENT_KO) audio.ko();
    if (events & EVENT_ROUND) audio.bell();
    if (world.state.phase === 'matchEnd' && screen === SCREEN_PLAY) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE) {
      handleTitle();
      world.time += STEP;
    } else if (screen === SCREEN_SELECT) {
      handleSelect();
      world.time += STEP;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        handleFight();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else if (screen === SCREEN_PAUSED) {
      const ui = input.ui();
      if (ui.pause || ui.confirm) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      accumulator = 0;
    } else if (screen === SCREEN_OVER) {
      const ui = input.ui();
      if (ui.confirm) {
        sel = ['kira', 'volt'];
        locked = [false, false];
        screen = SCREEN_SELECT;
        announce('Choose your fighter.');
      }
      accumulator = 0;
    }
    const ui = { time: world.time, sel, wins, muted };
    renderer.draw(world.state, screen, ui);
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Press Enter, pick your fighters, and fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
