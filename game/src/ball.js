// ball.js — the ball: wet-pitch physics, curl, bounce, flight trail, pass arcs and its shadow.
import { PITCH, project, heightScale } from './pitch.js';

export const BALL_R = 0.24;

export function createBall() {
  return {
    x: 0,
    z: PITCH.centreZ,
    y: BALL_R,
    vx: 0,
    vz: 0,
    vy: 0,
    curl: 0,
    spin: 0,
    owner: null,
    lastKicker: null,
    kickLock: 0,
    trail: [],
    goalLock: 0,
  };
}

export function resetBall(ball, x = 0, z = PITCH.centreZ) {
  ball.x = x;
  ball.z = z;
  ball.y = BALL_R;
  ball.vx = 0;
  ball.vz = 0;
  ball.vy = 0;
  ball.curl = 0;
  ball.owner = null;
  ball.lastKicker = null;
  ball.kickLock = 0;
  ball.trail.length = 0;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vz);
}

/** Give the ball to a player: it sits just ahead of their boots. */
export function stickBall(ball, player) {
  ball.x = player.x + player.fx * 0.78;
  ball.z = player.z + player.fz * 0.78;
  ball.y = BALL_R + Math.abs(Math.sin(player.animT * 7)) * 0.12;
  ball.vx = 0;
  ball.vz = 0;
  ball.vy = 0;
  ball.curl = 0;
  ball.owner = player;
}

/** Launch the ball toward a world point. opts: speed, lift, curl, passer. */
export function kickBall(game, player, tx, tz, opts = {}) {
  const ball = game.ball;
  const dx = tx - ball.x;
  const dz = tz - ball.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const speed = opts.speed ?? Math.min(27, 12 + dist * 1.05);
  ball.owner = null;
  ball.lastKicker = player;
  ball.vx = (dx / dist) * speed;
  ball.vz = (dz / dist) * speed;
  ball.vy = opts.lift ?? (0.5 + Math.min(6.5, dist * 0.055));
  ball.curl = opts.curl ?? 0;
  ball.kickLock = 0.16;
  ball.trail.length = 0;
  if (player) {
    player.fx = dx / dist;
    player.fz = dz / dist;
    player.kickCd = 0.12;
  }
  if (opts.pass && opts.target) {
    game.passArc = {
      player: opts.target,
      team: player.team,
      life: Math.min(2.2, dist / Math.max(8, speed) + 0.25),
      max: Math.min(2.2, dist / Math.max(8, speed) + 0.25),
    };
  } else {
    game.passArc = null;
  }
  return ball;
}

export function updateBall(game, dt) {
  const ball = game.ball;
  if (ball.kickLock > 0) ball.kickLock -= dt;
  if (ball.goalLock > 0) ball.goalLock -= dt;

  if (ball.owner) {
    // Carried: glued to the boots, nothing to integrate.
    ball.trail.length = 0;
    return;
  }

  const prevX = ball.x;
  const prevZ = ball.z;

  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;
  ball.y += ball.vy * dt;
  ball.vy -= 18 * dt;

  // Curl bends the flight path without changing its speed.
  const sp = Math.hypot(ball.vx, ball.vz);
  if (sp > 1) {
    const turn = ball.curl * 1.9 * dt * Math.min(1.5, sp / 16);
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const nx = ball.vx * c - ball.vz * s;
    const nz = ball.vx * s + ball.vz * c;
    ball.vx = nx;
    ball.vz = nz;
  }
  ball.curl *= Math.exp(-0.55 * dt);
  ball.spin += (sp * 0.9 + 2) * dt;

  // Air drag and, once down, the wet turf.
  const drag = ball.y > BALL_R + 0.02 ? 0.16 : 1.15;
  const k = Math.exp(-drag * dt);
  ball.vx *= k;
  ball.vz *= k;

  if (ball.y <= BALL_R) {
    ball.y = BALL_R;
    if (ball.vy < 0) {
      const impact = -ball.vy;
      ball.vy = impact > 1.1 ? impact * 0.52 : 0;
      if (impact > 4 && game.spawnSplash) {
        game.spawnSplash(ball.x, ball.z, Math.min(12, impact * 1.2));
      }
    }
  }

  // Boards keep the ball in play (arcade rules).
  if (ball.z < 0.55) {
    ball.z = 0.55;
    ball.vz = Math.abs(ball.vz) * 0.55;
  } else if (ball.z > PITCH.farZ - 0.55) {
    ball.z = PITCH.farZ - 0.55;
    ball.vz = -Math.abs(ball.vz) * 0.55;
  }

  const inMouth = Math.abs(ball.z - PITCH.centreZ) < PITCH.goalHalfWidth - 0.1;
  if (!inMouth || ball.y > PITCH.goalHeight) {
    if (ball.x < -PITCH.halfW + 0.4) {
      ball.x = -PITCH.halfW + 0.4;
      ball.vx = Math.abs(ball.vx) * 0.55;
    } else if (ball.x > PITCH.halfW - 0.4) {
      ball.x = PITCH.halfW - 0.4;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }

  // Off the woodwork.
  const nearPost = Math.abs(Math.abs(ball.z - PITCH.centreZ) - PITCH.goalHalfWidth) < 0.3;
  if (nearPost && Math.abs(ball.x) > PITCH.halfW - 0.3 && ball.y < PITCH.goalHeight + 0.2 && ball.goalLock <= 0) {
    ball.vx *= -0.6;
    ball.vz *= 0.7;
    ball.x = Math.sign(ball.x) * (PITCH.halfW - 0.45);
    if (game.audio) game.audio.post();
  }

  // Trail for fast shots and long passes.
  if (sp > 8 || ball.y > 0.7) {
    ball.trail.push({ x: ball.x, z: ball.z, y: ball.y });
    if (ball.trail.length > 20) ball.trail.shift();
  } else if (ball.trail.length) {
    ball.trail.shift();
  }

  if (game.passArc) {
    game.passArc.life -= dt;
    if (game.passArc.life <= 0 || ball.owner) game.passArc = null;
  }

  if (ball.x === prevX && ball.z === prevZ && Math.abs(ball.vx) + Math.abs(ball.vz) < 0.1) {
    ball.vx = 0;
    ball.vz = 0;
  }
}

/** The visible arc to the receiver while a pass is travelling. */
export function drawPassArc(ctx, game) {
  const arc = game.passArc;
  if (!arc || !arc.player) return;
  const ball = game.ball;
  const target = arc.player;
  const a = project(ball.x, ball.z, ball.y);
  const feet = project(target.x, target.z, 0);
  // The arc lands exactly on the receiver's boots, never on his body.
  const b = { x: feet.x, y: feet.y - 2 * feet.scale };
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const span = Math.hypot(dx, dy);
  const midX = (a.x + b.x) / 2;
  const midY = Math.min(a.y, b.y) - Math.min(46, 16 + span * 0.14);
  const alpha = Math.min(1, arc.life / arc.max) * 0.72;
  const warm = arc.team === 0;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.setLineDash([5, 6]);
  ctx.shadowColor = warm ? 'rgba(255,196,64,0.55)' : 'rgba(120,196,255,0.55)';
  ctx.shadowBlur = 6;
  ctx.strokeStyle = warm ? `rgba(255,212,96,${alpha})` : `rgba(158,216,255,${alpha})`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(midX, midY, b.x, b.y);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.setLineDash([]);
  // Small landing ring under the receiver's feet.
  const ring = project(target.x, target.z, 0);
  ctx.strokeStyle = warm ? `rgba(255,214,120,${alpha * 0.85})` : `rgba(150,210,255,${alpha * 0.85})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(ring.x, ring.y, 12 * ring.scale, 4.4 * ring.scale, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawBall(ctx, game, ball) {
  const ground = project(ball.x, ball.z, 0);
  const p = project(ball.x, ball.z, ball.y);

  // Shadow tightens and darkens as the ball comes down, but never disappears.
  const shadowScale = Math.max(0.52, 1 / (1 + ball.y * 0.3));
  ctx.fillStyle = `rgba(4,20,15,${0.36 * shadowScale + 0.2})`;
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y + 1.5, 14.5 * ground.scale * shadowScale, 5.8 * ground.scale * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flight trail: one tapered ribbon, never a row of look-alike balls.
  if (ball.trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < ball.trail.length; i++) {
      const a = ball.trail[i - 1];
      const b = ball.trail[i];
      const pa = project(a.x, a.z, a.y);
      const pb = project(b.x, b.z, b.y);
      const t = i / ball.trail.length;
      ctx.strokeStyle = `rgba(255,255,255,${0.12 + 0.48 * t * t})`;
      ctx.lineWidth = Math.max(0.9, 8.5 * pb.scale * t);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  const r = Math.max(4.4, 23 * p.scale);
  const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.65, '#f7faf7');
  g.addColorStop(1, '#cfd8d2');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,74,68,0.75)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Classic panel hints, rotating with the spin.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ball.spin * 0.6);
  ctx.fillStyle = 'rgba(34,44,40,0.82)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Wet highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(p.x - r * 0.34, p.y - r * 0.4, r * 0.26, r * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

/** Small world-space marker used by the minimap and aim previews. */
export function ballHeightMeters(ball) {
  return ball.y;
}

export { heightScale };
