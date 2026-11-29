// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 618 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const GRAVITY = 2600;
export const WALK_SPEED = 300;
export const JUMP_SPEED = 950;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 25;

/** Fighter body box (standing). Fighters are drawn taller than the box is wide. */
export const BODY = { width: 64, height: 148 };

export const FIGHTERS = {
  kira: {
    id: 'kira',
    name: 'KIRA',
    title: 'Ember Fist',
    colors: { main: '#ff5a3c', dark: '#a12718', light: '#ffb03a', skin: '#f2c49b', hair: '#2b0f0a', trim: '#ffd166' },
    walkSpeed: 310,
    jumpSpeed: 950,
    jab: { range: 92, startup: 5, active: 3, recovery: 9, damage: 6, knockback: 120, hitstun: 14, hitstop: 3, meter: 7 },
    kick: { range: 128, startup: 10, active: 4, recovery: 16, damage: 10, knockback: 320, hitstun: 20, hitstop: 5, meter: 10 },
    special: { kind: 'fireball', startup: 14, active: 2, recovery: 20, damage: 13, knockback: 380, hitstun: 24, hitstop: 6, meter: 0, cost: SPECIAL_COST, speed: 640 },
  },
  volt: {
    id: 'volt',
    name: 'VOLT',
    title: 'Storm Blade',
    colors: { main: '#2fd6c8', dark: '#0f6f68', light: '#9ff5e4', skin: '#e8b98d', hair: '#123a4a', trim: '#e8ff5a' },
    walkSpeed: 360,
    jumpSpeed: 980,
    jab: { range: 84, startup: 4, active: 3, recovery: 7, damage: 4, knockback: 100, hitstun: 12, hitstop: 3, meter: 7 },
    kick: { range: 118, startup: 8, active: 4, recovery: 13, damage: 8, knockback: 260, hitstun: 18, hitstop: 5, meter: 10 },
    special: { kind: 'dash', startup: 8, active: 10, recovery: 14, damage: 12, knockback: 460, hitstun: 22, hitstop: 6, meter: 0, cost: SPECIAL_COST, speed: 900 },
  },
};

export const PALETTE = {
  skyTop: '#1b0f33',
  skyMid: '#4a1e4f',
  skyLow: '#c94b2d',
  sun: '#ffb03a',
  sunCore: '#ffe9a8',
  cityFar: '#2c1740',
  cityNear: '#1d0f2e',
  roof: '#241530',
  roofEdge: '#ff7a3c',
  floor: '#3a2340',
  floorLine: '#55355f',
  panel: '#1a0f24',
  text: '#fff3e0',
  muted: '#c9a6c9',
  p1: '#ff5a3c',
  p2: '#2fd6c8',
  health: '#7dff5a',
  healthBack: '#3d1420',
  chip: '#f5f0dc',
  meter: '#ffb03a',
  ko: '#ff3b30',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const DISPLAY_FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';

/** Where the win tally is kept between visits (this browser only). */
export const WINS_KEY = 'ember-clash.wins';
