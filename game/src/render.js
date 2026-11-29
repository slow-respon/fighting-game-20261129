// Everything on screen: the rooftop arena, the two fighters, the HUD and the screens. The
// renderer only reads the world; it never changes a rule.

import { FIELD, FONT, DISPLAY_FONT, PALETTE } from './config.js';
import { createRandom } from './random.js';
import { drawParticles } from './effects.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Every colour white: a hit flash redraws the fighter's pose as a white silhouette. */
const WHITE = { main: '#ffffff', dark: '#ffffff', light: '#ffffff', skin: '#ffffff', hair: '#ffffff', trim: '#ffffff' };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const chip = [100, 100];
  const skylineFar = [];
  const skylineNear = [];
  {
    const rng = createRandom(1337);
    let x = -20;
    while (x < FIELD.width + 40) {
      const w = 46 + rng() * 70;
      skylineFar.push({ x, w, h: 120 + rng() * 150 });
      x += w + 8 + rng() * 26;
    }
    x = -30;
    while (x < FIELD.width + 60) {
      const w = 60 + rng() * 90;
      skylineNear.push({ x, w, h: 60 + rng() * 110 });
      x += w + 14 + rng() * 30;
    }
  }

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const scale = Math.min(w / FIELD.width, h / FIELD.height) * dpr;
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    return { scale, ox, oy };
  }

  function drawBackground(state, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 4);
    // Sun with glow.
    const sunX = FIELD.width * 0.5;
    const sunY = 190;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255,176,58,0.55)');
    glow.addColorStop(1, 'rgba(255,176,58,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,190,160,0.16)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + time * (9 + i * 3)) % (FIELD.width + 320)) - 160;
      const cy = 70 + i * 42;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 90, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 60, cy + 8, 70, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Skylines.
    ctx.fillStyle = PALETTE.cityFar;
    for (const b of skylineFar) ctx.fillRect(b.x, FIELD.groundY - b.h, b.w, b.h);
    ctx.fillStyle = 'rgba(255,176,58,0.35)';
    for (const b of skylineFar) {
      for (let wy = FIELD.groundY - b.h + 14; wy < FIELD.groundY - 12; wy += 26) {
        if ((b.x * 7 + wy * 13) % 5 < 2) ctx.fillRect(b.x + 8 + ((wy * 7) % Math.max(10, b.w - 16)), wy, 7, 9);
      }
    }
    ctx.fillStyle = PALETTE.cityNear;
    for (const b of skylineNear) ctx.fillRect(b.x, FIELD.groundY - b.h, b.w, b.h);
    // Rooftop floor.
    ctx.fillStyle = PALETTE.roof;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.floor;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    ctx.fillStyle = PALETTE.roofEdge;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 3);
    ctx.strokeStyle = PALETTE.floorLine;
    ctx.lineWidth = 2;
    for (let x = 40; x < FIELD.width; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY + 10);
      ctx.lineTo(x - 18, FIELD.height);
      ctx.stroke();
    }
    // Torches at both ends, flames flickering with time.
    for (const tx of [86, FIELD.width - 86]) {
      ctx.fillStyle = '#241530';
      ctx.fillRect(tx - 4, FIELD.groundY - 64, 8, 64);
      const flick = Math.sin(time * 13 + tx) * 0.5 + Math.sin(time * 29 + tx * 2) * 0.3;
      const flame = ctx.createRadialGradient(tx, FIELD.groundY - 76, 2, tx, FIELD.groundY - 76, 26);
      flame.addColorStop(0, '#ffe9a8');
      flame.addColorStop(0.5, '#ff8a3c');
      flame.addColorStop(1, 'rgba(255,90,60,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.ellipse(tx + flick * 3, FIELD.groundY - 76, 13, 20 + flick * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFighter(f, time) {
    const c = f.colors;
    const bob = f.state === 'idle' ? Math.sin(time * 3 + (f.facing > 0 ? 0 : 2)) * 2 : 0;
    ctx.save();
    ctx.translate(f.x, f.y);
    // Shadow (drawn flat on the ground, before any body rotation).
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 44, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (f.state === 'ko') {
      ctx.rotate(-f.facing * Math.PI * 0.5 * 0.94);
      ctx.translate(0, -6);
    } else {
      ctx.scale(f.facing, 1);
      ctx.translate(0, -bob);
    }
    if (f.state === 'ko') {
      drawBody(c, 'ko', 0, time, f);
      ctx.restore();
      // Dizzy stars circling the head.
      ctx.save();
      ctx.translate(f.x - f.facing * 52, f.y - 34);
      ctx.fillStyle = '#ffe9a8';
      for (let i = 0; i < 3; i += 1) {
        const a = time * 2.4 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, Math.sin(a) * 8, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    const pose = poseOf(f);
    const ext = f.attack ? attackExtension(f) : 0;
    drawBody(c, pose, ext, time, f);
    // Hit flash: the same pose redrawn in white, fading with the flash timer.
    if (f.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, f.flash * 6);
      drawBody(WHITE, pose, ext, time, f);
      ctx.restore();
    }
    ctx.restore();
  }

  function poseOf(f) {
    if (f.state === 'attack') return f.attack.move === 'kick' ? 'kick' : f.attack.move === 'special' && f.def.special.kind === 'dash' ? 'dash' : 'punch';
    if (f.state === 'hit') return 'hit';
    if (f.state === 'block' || f.state === 'blockstun') return 'block';
    if (f.state === 'jump') return 'jump';
    if (f.state === 'walk') return 'walk';
    if (f.state === 'win') return 'win';
    return 'idle';
  }

  function attackExtension(f) {
    const a = f.attack;
    const move = f.def[a.move];
    const total = move.startup + move.active + move.recovery;
    const t = a.t * 60;
    if (t < move.startup) return (t / move.startup) * 0.25;
    if (t < move.startup + move.active) return 1;
    return Math.max(0, 1 - (t - move.startup - move.active) / move.recovery);
  }

  function limb(x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawBody(c, pose, ext, time, f) {
    const swing = pose === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
    const lean = pose === 'hit' ? -0.22 : pose === 'dash' ? 0.3 : pose === 'kick' ? -0.12 : 0;
    ctx.save();
    ctx.rotate(lean);
    if (pose === 'block') ctx.translate(0, 16);
    // Legs.
    const hipY = -72;
    const footY = 0;
    if (pose === 'kick') {
      limb(-8, hipY, -26, footY, 11, c.dark);
      limb(6, hipY, 6 + 74 * ext, -52 - 26 * ext, 12, c.main);
      ctx.fillStyle = c.trim;
      ctx.beginPath();
      ctx.arc(6 + 74 * ext, -52 - 26 * ext, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (pose === 'jump') {
      limb(-8, hipY, -24, -34, 11, c.dark);
      limb(8, hipY, 26, -30, 11, c.main);
    } else {
      limb(-8, hipY, -14 + swing, footY, 11, c.dark);
      limb(8, hipY, 16 - swing, footY, 11, c.main);
    }
    // Torso.
    ctx.fillStyle = c.main;
    ctx.beginPath();
    ctx.moveTo(-24, -70);
    ctx.lineTo(24, -70);
    ctx.lineTo(18, -122);
    ctx.lineTo(-18, -122);
    ctx.closePath();
    ctx.fill();
    // Belt.
    ctx.fillStyle = c.trim;
    ctx.fillRect(-23, -76, 46, 7);
    // Head.
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(2, -138, 17, 0, Math.PI * 2);
    ctx.fill();
    // Hair / headband.
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.arc(0, -143, 17, Math.PI, Math.PI * 2);
    ctx.fill();
    if (f.id === 'kira') {
      ctx.beginPath();
      ctx.moveTo(-12, -152);
      ctx.lineTo(-20, -168);
      ctx.lineTo(-6, -156);
      ctx.lineTo(0, -172);
      ctx.lineTo(6, -156);
      ctx.lineTo(14, -166);
      ctx.lineTo(12, -150);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = c.trim;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-15, -142);
      ctx.lineTo(17, -142);
      ctx.stroke();
      const flutter = Math.sin(time * 6) * 4;
      ctx.beginPath();
      ctx.moveTo(-15, -142);
      ctx.lineTo(-34, -136 + flutter);
      ctx.lineTo(-15, -136);
      ctx.closePath();
      ctx.fillStyle = c.trim;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(2, -148, 18, 9, -0.25, Math.PI, Math.PI * 2);
      ctx.fill();
      const flutter = Math.sin(time * 5 + 1) * 5;
      ctx.strokeStyle = c.light;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-12, -128);
      ctx.quadraticCurveTo(-30, -118 + flutter, -44, -108 + flutter * 1.4);
      ctx.stroke();
    }
    // Arms.
    if (pose === 'punch') {
      limb(-14, -112, -26, -88, 9, c.dark);
      limb(12, -112, 12 + 62 * ext, -112 + 6 * ext, 10, c.main);
      ctx.fillStyle = c.skin;
      ctx.beginPath();
      ctx.arc(12 + 62 * ext, -112 + 6 * ext, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (pose === 'block') {
      limb(-12, -112, 20, -104, 9, c.dark);
      limb(12, -112, 26, -96, 9, c.main);
    } else if (pose === 'hit') {
      limb(-12, -112, -30, -128, 9, c.dark);
      limb(12, -112, 30, -124, 9, c.main);
    } else if (pose === 'win') {
      limb(-12, -112, -28, -92, 9, c.dark);
      limb(12, -112, 26, -152, 10, c.main);
      ctx.fillStyle = c.trim;
      ctx.beginPath();
      ctx.arc(26, -152, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (pose === 'dash') {
      limb(-12, -112, -26, -90, 9, c.dark);
      limb(12, -112, 34, -106, 10, c.main);
    } else {
      const armSwing = pose === 'walk' ? Math.sin(f.walkPhase) * 8 : Math.sin(time * 2) * 2;
      limb(-12, -112, -20 + armSwing, -86, 9, c.dark);
      limb(12, -112, 20 - armSwing, -86, 9, c.main);
    }
    ctx.restore();
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 34);
      glow.addColorStop(0, '#fff3c4');
      glow.addColorStop(0.4, '#ff8a3c');
      glow.addColorStop(1, 'rgba(255,90,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHealthBar(x, y, w, alignRight, fighter, index, label) {
    chip[index] = lerp(chip[index], fighter.health, 0.08);
    ctx.save();
    if (alignRight) { ctx.translate(x + w, y); ctx.scale(-1, 1); } else ctx.translate(x, y);
    ctx.fillStyle = PALETTE.healthBack;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w - 14, 0);
    ctx.lineTo(w, 10);
    ctx.lineTo(w, 18);
    ctx.lineTo(0, 18);
    ctx.closePath();
    ctx.fill();
    const cw = (w - 6) * (chip[index] / 100);
    if (cw > 0) {
      ctx.fillStyle = PALETTE.chip;
      ctx.fillRect(3, 3, cw, 12);
    }
    const hw = (w - 6) * (fighter.health / 100);
    if (hw > 0) {
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#b6ff5a');
      grad.addColorStop(1, PALETTE.health);
      ctx.fillStyle = grad;
      ctx.fillRect(3, 3, hw, 12);
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${DISPLAY_FONT}`;
    ctx.textAlign = alignRight ? 'right' : 'left';
    ctx.fillText(label, alignRight ? x + w : x, y + 40);
  }

  function drawHud(state, ui) {
    const [a, b] = state.fighters;
    drawHealthBar(36, 26, 480, false, a, 0, `${a.name} · ${a.title}`);
    drawHealthBar(FIELD.width - 36 - 480, 26, 480, true, b, 1, `${b.name} · ${b.title}`);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < a.roundsWon ? PALETTE.p1 : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(52 + i * 24, 62, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < b.roundsWon ? PALETTE.p2 : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(FIELD.width - 52 - i * 24, 62, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Timer.
    const t = Math.max(0, Math.ceil(state.timer));
    ctx.fillStyle = t <= 10 ? PALETTE.ko : PALETTE.panel;
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, 44, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(t), FIELD.width / 2, 53);
    // Meter bars.
    for (const [i, f] of [a, b].entries()) {
      const mx = i === 0 ? 36 : FIELD.width - 36 - 240;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(mx, 82, 240, 9);
      if (f.meter > 0) {
        ctx.fillStyle = f.meter >= 25 ? PALETTE.meter : '#8a6f2a';
        ctx.fillRect(mx, 82, 240 * (f.meter / 100), 9);
      }
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 11px ${FONT}`;
      ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.fillText(i === 0 ? 'METER — H: SPECIAL' : 'SPECIAL: ;', i === 0 ? 36 : FIELD.width - 36, 106);
    }
    // Combo callout.
    if (state.combo.count >= 2 && state.combo.time > 0) {
      const f = state.fighters[state.combo.by];
      ctx.fillStyle = f.colors.light;
      ctx.font = `800 30px ${DISPLAY_FONT}`;
      ctx.textAlign = state.combo.by === 0 ? 'left' : 'right';
      ctx.fillText(`${state.combo.count} HITS!`, state.combo.by === 0 ? 60 : FIELD.width - 60, 160);
    }
    if (ui.muted) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText('MUTED (M)', FIELD.width - 36, FIELD.height - 16);
    }
  }

  function drawBanner(banner) {
    if (!banner || banner.time <= 0 || !banner.text) return;
    const age = banner.duration - banner.time;
    const scale = age < 0.18 ? 1 + (0.18 - age) * 2.4 : 1;
    ctx.save();
    ctx.translate(FIELD.width / 2, 300);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.font = `900 84px ${DISPLAY_FONT}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20,5,20,0.85)';
    ctx.strokeText(banner.text, 0, 0);
    const grad = ctx.createLinearGradient(0, -60, 0, 10);
    grad.addColorStop(0, '#ffe9a8');
    grad.addColorStop(0.5, '#ffb03a');
    grad.addColorStop(1, '#ff5a3c');
    ctx.fillStyle = grad;
    ctx.fillText(banner.text, 0, 0);
    if (banner.sub) {
      ctx.font = `700 22px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(banner.sub, 0, 44);
    }
    ctx.restore();
  }

  function drawTitle(state, ui) {
    drawBackground(state, ui.time);
    for (const f of state.fighters) drawFighter(f, ui.time);
    drawParticles(ctx, state.particles);
    ctx.fillStyle = 'rgba(10,4,18,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 110px ${DISPLAY_FONT}`;
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(20,5,20,0.9)';
    ctx.strokeText('EMBER CLASH', FIELD.width / 2, 250);
    const grad = ctx.createLinearGradient(0, 150, 0, 260);
    grad.addColorStop(0, '#ffe9a8');
    grad.addColorStop(0.5, '#ffb03a');
    grad.addColorStop(1, '#ff5a3c');
    ctx.fillStyle = grad;
    ctx.fillText('EMBER CLASH', FIELD.width / 2, 250);
    ctx.font = `700 26px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('A two-player fighting game — one keyboard, two fighters', FIELD.width / 2, 300);
    const blink = Math.sin(ui.time * 4) > -0.2;
    if (blink) {
      ctx.font = `800 30px ${DISPLAY_FONT}`;
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('PRESS ENTER TO FIGHT', FIELD.width / 2, 380);
    }
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('P1: A/D move · W jump · S block · F punch · G kick · H special', FIELD.width / 2, 440);
    ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special', FIELD.width / 2, 468);
    ctx.fillText('Best of 3 rounds · First to 2 round wins takes the match', FIELD.width / 2, 510);
    if (ui.wins[0] + ui.wins[1] > 0) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText(`Match wins — KIRA ${ui.wins[0]} · VOLT ${ui.wins[1]}`, FIELD.width / 2, 560);
    }
  }

  function drawSelect(state, ui) {
    drawBackground(state, ui.time);
    ctx.fillStyle = 'rgba(10,4,18,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 54px ${DISPLAY_FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('CHOOSE YOUR FIGHTER', FIELD.width / 2, 120);
    const cards = [
      { id: 'kira', x: FIELD.width / 2 - 300 },
      { id: 'volt', x: FIELD.width / 2 + 60 },
    ];
    for (const card of cards) {
      const def = card.id === 'kira'
        ? { name: 'KIRA', title: 'Ember Fist', colors: { main: '#ff5a3c', dark: '#a12718', light: '#ffb03a', skin: '#f2c49b', hair: '#2b0f0a', trim: '#ffd166' } }
        : { name: 'VOLT', title: 'Storm Blade', colors: { main: '#2fd6c8', dark: '#0f6f68', light: '#9ff5e4', skin: '#e8b98d', hair: '#123a4a', trim: '#e8ff5a' } };
      const picked1 = ui.sel[0] === card.id;
      const picked2 = ui.sel[1] === card.id;
      ctx.fillStyle = picked1 || picked2 ? 'rgba(255,176,58,0.16)' : 'rgba(255,255,255,0.05)';
      ctx.strokeStyle = picked1 ? PALETTE.p1 : picked2 ? PALETTE.p2 : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = picked1 || picked2 ? 4 : 2;
      ctx.beginPath();
      ctx.roundRect(card.x, 170, 240, 330, 16);
      ctx.fill();
      ctx.stroke();
      // Portrait: a big fighter figure.
      ctx.save();
      ctx.translate(card.x + 120, 425);
      ctx.scale(1.15, 1.15);
      drawBody(def.colors, 'idle', 0, ui.time, { id: card.id, facing: 1, walkPhase: 0, def: { special: { kind: card.id === 'kira' ? 'fireball' : 'dash' } } });
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `900 34px ${DISPLAY_FONT}`;
      ctx.fillText(def.name, card.x + 120, 220);
      ctx.font = `600 16px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(def.title, card.x + 120, 248);
      ctx.font = `600 14px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      if (card.id === 'kira') {
        ctx.fillText('Balanced · Fireball special', card.x + 120, 470);
        ctx.fillText('Punch 6 · Kick 10 · Fireball 13', card.x + 120, 492);
      } else {
        ctx.fillText('Fast · Dash-strike special', card.x + 120, 470);
        ctx.fillText('Punch 4 · Kick 8 · Dash 12', card.x + 120, 492);
      }
      if (picked1) {
        ctx.fillStyle = PALETTE.p1;
        ctx.font = `800 18px ${DISPLAY_FONT}`;
        ctx.fillText('◀ P1 ▶', card.x + 120, 540 - 24);
      }
      if (picked2) {
        ctx.fillStyle = PALETTE.p2;
        ctx.font = `800 18px ${DISPLAY_FONT}`;
        ctx.fillText('◀ P2 ▶', card.x + 120, 540);
      }
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('P1: A/D to pick, F to lock in      P2: ←/→ to pick, K to lock in', FIELD.width / 2, 590);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('Both players lock in to start the fight', FIELD.width / 2, 622);
  }

  function draw(state, screen, ui) {
    const { scale, ox, oy } = fit();
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.clearRect(-ox / scale, -oy / scale, canvas.width / scale, canvas.height / scale);
    ctx.save();
    if (state.shake > 0) {
      const s = state.shake * 9;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    if (screen === SCREEN_TITLE) {
      drawTitle(state, ui);
    } else if (screen === SCREEN_SELECT) {
      drawSelect(state, ui);
    } else {
      drawBackground(state, ui.time);
      for (const f of state.fighters) drawFighter(f, ui.time);
      drawProjectiles(state);
      drawParticles(ctx, state.particles);
      drawHud(state, ui);
      drawBanner(state.banner);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(10,4,18,0.6)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.text;
        ctx.font = `900 64px ${DISPLAY_FONT}`;
        ctx.fillText('PAUSED', FIELD.width / 2, 340);
        ctx.font = `600 20px ${FONT}`;
        ctx.fillText('Press P to resume', FIELD.width / 2, 386);
      }
      if (screen === SCREEN_OVER) {
        ctx.fillStyle = 'rgba(10,4,18,0.55)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        const winner = state.fighters[state.matchWinner];
        ctx.textAlign = 'center';
        ctx.font = `900 72px ${DISPLAY_FONT}`;
        ctx.fillStyle = winner.colors.light;
        ctx.fillText(`${winner.name} WINS!`, FIELD.width / 2, 320);
        ctx.font = `700 24px ${FONT}`;
        ctx.fillStyle = PALETTE.text;
        ctx.fillText(`${winner.title} takes the match`, FIELD.width / 2, 368);
        const blink = Math.sin(ui.time * 4) > -0.2;
        if (blink) {
          ctx.font = `800 26px ${DISPLAY_FONT}`;
          ctx.fillStyle = '#ffe9a8';
          ctx.fillText('PRESS ENTER FOR A REMATCH', FIELD.width / 2, 440);
        }
      }
    }
    ctx.restore();
  }

  return { draw };
}
