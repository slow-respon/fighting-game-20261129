// Particles: hit sparks, landing dust and fire. The world owns the particle list and spawns
// with its seeded random, so a replayed fight shows the same sparks.

/** A burst of streaking sparks from a hit, flying mostly in `dir`. */
export function spawnBurst(particles, x, y, dir, color, count, random) {
  for (let i = 0; i < count; i += 1) {
    const angle = (random() - 0.5) * 2.4 + (dir >= 0 ? 0 : Math.PI);
    const speed = 180 + random() * 420;
    particles.push({
      kind: 'spark',
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.22 + random() * 0.22,
      maxLife: 0.44,
      size: 2 + random() * 3,
      color,
    });
  }
}

/** Soft dust where feet land or a fighter dashes. */
export function spawnDust(particles, x, y, random) {
  for (let i = 0; i < 7; i += 1) {
    particles.push({
      kind: 'dust',
      x: x + (random() - 0.5) * 44,
      y: y - random() * 6,
      vx: (random() - 0.5) * 90,
      vy: -20 - random() * 50,
      life: 0.4 + random() * 0.3,
      maxLife: 0.7,
      size: 5 + random() * 7,
      color: '#8a6f8a',
    });
  }
}

/** Rising embers above a torch or a fireball trail. */
export function spawnEmber(particles, x, y, random) {
  particles.push({
    kind: 'ember',
    x: x + (random() - 0.5) * 10,
    y,
    vx: (random() - 0.5) * 24,
    vy: -50 - random() * 60,
    life: 0.5 + random() * 0.5,
    maxLife: 1,
    size: 2 + random() * 2.5,
    color: random() < 0.5 ? '#ffb03a' : '#ff5a3c',
  });
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark') p.vy += 900 * dt;
    if (p.kind === 'dust') { p.vx *= 0.94; p.vy *= 0.94; }
  }
  if (particles.length > 320) particles.splice(0, particles.length - 320);
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spark') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * 0.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
