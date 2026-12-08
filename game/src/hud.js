// hud.js — everything drawn over the pitch: the big scoreboard, stamina and press meters,
// the minimap, the controls strip, goal banners and the full-time report.
import { W, H, PITCH, project } from './pitch.js';
import { possessionPct, matchMinute } from './match.js';

const FONT = '"Arial Black", "DejaVu Sans", "Segoe UI", sans-serif';
const MONO = '"DejaVu Sans Mono", "Consolas", monospace';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, opts = {}) {
  ctx.font = `${opts.weight || 'bold'} ${size}px ${opts.mono ? MONO : FONT}`;
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.baseline || 'alphabetic';
  ctx.fillStyle = color;
  if (opts.shadow !== false) {
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = opts.blur ?? 6;
    ctx.shadowOffsetY = 1;
  }
  ctx.fillText(str, x, y);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.shadowColor = 'transparent';
}

function bar(ctx, x, y, w, h, value, colors, bg = 'rgba(3,16,20,0.65)') {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  const v = Math.max(0, Math.min(1, value));
  if (v > 0.01) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    for (let i = 0; i < colors.length; i++) g.addColorStop(i / (colors.length - 1), colors[i]);
    ctx.fillStyle = g;
    rr(ctx, x, y, Math.max(h, w * v), h, h / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, h / 2);
  ctx.stroke();
}

export function drawScoreboard(ctx, game) {
  const m = game.match;
  const x = 328;
  const y = 14;
  const w = 624;
  const h = 92;

  // Shell.
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(9,28,36,0.93)');
  g.addColorStop(1, 'rgba(5,17,23,0.93)');
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(210,240,248,0.28)';
  ctx.lineWidth = 1.5;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 14);
  ctx.stroke();

  // Team chips.
  ctx.fillStyle = game.teams[0].color;
  rr(ctx, x, y, 10, h, 5);
  ctx.fill();
  ctx.fillStyle = game.teams[1].color;
  rr(ctx, x + w - 10, y, 10, h, 5);
  ctx.fill();

  text(ctx, 'PELANGI', x + 28, y + 38, 22, '#ffb46a', { blur: 8 });
  text(ctx, 'PETIR', x + w - 28, y + 38, 22, '#a8d4ff', { align: 'right', blur: 8 });

  // Centre block: score and clock.
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  rr(ctx, W / 2 - 92, y + 12, 184, h - 24, 9);
  ctx.fill();
  text(ctx, `${m.score[0]} - ${m.score[1]}`, W / 2, y + 56, 42, '#ffffff', { align: 'center', blur: 10 });
  text(ctx, `${matchMinute(game)}'  \u00b7  ${m.half === 1 ? '1ST HALF' : '2ND HALF'}`, W / 2, y + 79, 12, 'rgba(210,236,244,0.85)', {
    align: 'center',
    mono: true,
    shadow: false,
  });

  // Team possession, small, under the names.
  const [pa, pb] = possessionPct(game);
  text(ctx, `${pa}% POSSESSION`, x + 28, y + 62, 10.5, 'rgba(255,255,255,0.55)', { shadow: false });
  text(ctx, `${pb}%`, x + w - 28, y + 62, 10.5, 'rgba(255,255,255,0.55)', { align: 'right', shadow: false });

  // Little form dots: who is on the front foot.
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = m.press[0] > 50 ? 'rgba(255,150,60,0.85)' : 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.arc(x + 28 + i * 11, y + 77, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = m.press[1] > 50 ? 'rgba(140,200,255,0.85)' : 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.arc(x + w - 28 - i * 11, y + 77, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// A single, readable broadcast line: minute, then what just happened.
export function drawCommentary(ctx, game) {
  const c = game.commentary;
  if (!c) return;
  const x = 250;
  const y = 112;
  const w = 1008;
  const h = 32;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(8,25,33,0.92)');
  g.addColorStop(1, 'rgba(4,14,20,0.92)');
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,206,120,0.32)';
  ctx.lineWidth = 1.2;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 7);
  ctx.stroke();

  ctx.fillStyle = '#c62b22';
  rr(ctx, x + 8, y + 7, 42, 18, 4);
  ctx.fill();
  text(ctx, 'LIVE', x + 29, y + 20, 9, '#fff6ef', { align: 'center', mono: true, shadow: false });
  text(ctx, `${c.minute}'`, x + 62, y + 21, 13, '#ffd27a', { mono: true, blur: 3 });
  text(ctx, c.text, x + 96, y + 21, 12.5, '#eefaff', { mono: true, shadow: false });
}

// The tactic sheet: formation and the two patterns drawn on the pitch below.
export function drawTactics(ctx, game) {
  const t = game.tactics;
  if (!t) return;
  const x = 22;
  const y = 112;
  const w = 208;
  const h = 94;
  ctx.fillStyle = 'rgba(6,19,26,0.92)';
  rr(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,206,120,0.42)';
  ctx.lineWidth = 1.2;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 9);
  ctx.stroke();
  ctx.fillStyle = '#ff8c2a';
  rr(ctx, x + 10, y + 10, 3, 12, 1.5);
  ctx.fill();
  text(ctx, 'TACTICS  \u00b7  PELANGI FC', x + 20, y + 21, 8.5, 'rgba(255,214,150,0.95)', { mono: true, shadow: false });
  text(ctx, t.formation, x + 10, y + 43, 14.5, '#ffffff', { blur: 4 });
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 52);
  ctx.lineTo(x + w - 10, y + 52);
  ctx.stroke();
  t.calls.forEach((call, i) => {
    const cy = y + 62 + i * 16;
    ctx.fillStyle = 'rgba(255,206,120,0.14)';
    rr(ctx, x + 10, cy, w - 20, 12, 3);
    ctx.fill();
    const num = String(i + 1).padStart(2, '0');
    text(ctx, num, x + 16, cy + 9.5, 8, '#ffce7a', { mono: true, shadow: false });
    text(ctx, call, x + 34, cy + 9.5, 8.8, '#e8f6fb', { mono: true, shadow: false });
  });
}

// Named systems with a leader line to the players running them.
export function drawCallouts(ctx, game) {
  const list = game.callouts;
  if (!list) return;
  for (const c of list) {
    const anchor = project(c.x, c.z, c.h || 0);
    ctx.font = `bold 14.5px ${FONT}`;
    const labelW = ctx.measureText(c.label).width;
    ctx.font = `bold 9.5px ${MONO}`;
    const subW = ctx.measureText(c.sub || '').width;
    const bw = Math.max(labelW, subW) + 28;
    const bh = 38;
    const bx = Math.max(10, Math.min(W - bw - 10, anchor.x + (c.dx || 0)));
    const by = Math.max(152, Math.min(H - 70, anchor.y + (c.dy || 0)));

    // Leader line from the nearest edge to the world anchor.
    const edgeX = anchor.x < bx ? bx : anchor.x > bx + bw ? bx + bw : bx + bw / 2;
    const edgeY = by + bh / 2;
    ctx.strokeStyle = 'rgba(255,214,122,0.7)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(edgeX, edgeY);
    ctx.lineTo(anchor.x, anchor.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffe28a';
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(6,19,26,0.9)';
    rr(ctx, bx, by, bw, bh, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,206,120,0.65)';
    ctx.lineWidth = 1.2;
    rr(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, 6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,206,120,0.9)';
    ctx.fillRect(bx + 6, by + 7, 2.5, bh - 14);
    text(ctx, c.label, bx + 14, by + 17, 14.5, '#ffffff', { blur: 3 });
    if (c.sub) text(ctx, c.sub, bx + 14, by + 31, 9.5, '#ffd27a', { mono: true, shadow: false });
  }
}

// Penalty pressure: the whole stand holding its breath.
export function drawPressureMeter(ctx, game) {
  if (game.mode !== 'penalty') return;
  const w = 344;
  const h = 70;
  const x = W / 2 - w / 2;
  const y = 632;
  const p = Math.max(0, Math.min(1, game.pressure || 0));
  ctx.fillStyle = 'rgba(5,17,23,0.9)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,120,80,0.5)';
  ctx.lineWidth = 1.3;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 10);
  ctx.stroke();
  text(ctx, 'PRESSURE', x + 14, y + 20, 10, 'rgba(255,200,170,0.85)', { mono: true, shadow: false });
  text(ctx, `${Math.round(p * 100)}%`, x + w - 14, y + 21, 16, '#ff7d5a', { align: 'right', mono: true, blur: 5 });
  bar(ctx, x + 14, y + 26, w - 28, 9, p, ['#2fbf5e', '#ffd24a', '#ff4a35'], 'rgba(3,16,20,0.85)');
  ctx.fillStyle = '#ffffff';
  const mx = x + 14 + (w - 28) * p;
  ctx.beginPath();
  ctx.moveTo(mx, y + 24);
  ctx.lineTo(mx - 4, y + 19);
  ctx.lineTo(mx + 4, y + 19);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'DEWA MAHENDRA  \u00b7  GOLDEN GOAL  \u00b7  12,400 HOLDING THEIR BREATH', W / 2, y + 56, 8.6, 'rgba(230,246,251,0.85)', {
    align: 'center',
    mono: true,
    shadow: false,
  });
}

export function drawMeters(ctx, game) {
  const p = game.controlled;
  if (!p) return;
  const team = game.teams[p.team];
  const x = 22;
  const y = 616;
  const w = 286;
  const h = 108;
  ctx.fillStyle = 'rgba(5,17,23,0.82)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,235,245,0.22)';
  ctx.lineWidth = 1.2;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 12);
  ctx.stroke();

  ctx.fillStyle = team.color;
  rr(ctx, x + 12, y + 14, 4, 28, 2);
  ctx.fill();
  text(ctx, p.name.toUpperCase(), x + 24, y + 27, 14, '#ffffff', { blur: 4 });
  text(ctx, `#${p.num}  ${p.role}`, x + 24, y + 41, 10.5, 'rgba(190,222,232,0.8)', { shadow: false });

  text(ctx, p.sprinting ? 'SPRINTING' : 'STAMINA', x + 12, y + 61, 10, p.sprinting ? '#ffd24a' : 'rgba(200,232,240,0.75)', {
    shadow: false,
  });
  bar(ctx, x + 12, y + 66, w - 24, 9, p.stamina / 100,
    p.stamina > 55 ? ['#2fbf5e', '#8bf07a'] : p.stamina > 25 ? ['#d89a1c', '#ffd24a'] : ['#c22b1f', '#ff6a4a']);

  text(ctx, 'TEAM PRESS', x + 12, y + 92, 10, 'rgba(200,232,240,0.75)', { shadow: false });
  const pt = game.teams[0];
  bar(ctx, x + 96, y + 84, w - 108, 8, game.match.press[0] / 100, [pt.dark, pt.color, '#ffd08a']);
}

export function drawMinimap(ctx, game) {
  const x = 964;
  const y = 618;
  const w = 292;
  const h = 112;
  ctx.fillStyle = 'rgba(5,17,23,0.82)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,235,245,0.22)';
  ctx.lineWidth = 1.2;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 12);
  ctx.stroke();

  const px = x + 14;
  const py = y + 20;
  const pw = w - 28;
  const ph = h - 34;
  const mapX = (wx) => px + ((wx + PITCH.halfW) / (PITCH.halfW * 2)) * pw;
  const mapY = (wz) => py + (1 - wz / PITCH.farZ) * ph;

  ctx.fillStyle = 'rgba(47,120,72,0.55)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = 'rgba(230,248,250,0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px, py, pw, ph);
  ctx.beginPath();
  ctx.moveTo(px + pw / 2, py);
  ctx.lineTo(px + pw / 2, py + ph);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + pw / 2, mapY(22), 10, 0, Math.PI * 2);
  ctx.stroke();
  // Goals.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(px - 2, mapY(26), 3, mapY(18) - mapY(26));
  ctx.fillRect(px + pw - 1, mapY(26), 3, mapY(18) - mapY(26));

  for (const team of game.teams) {
    for (const p of team.players) {
      ctx.fillStyle = team.color;
      ctx.beginPath();
      ctx.arc(mapX(p.x), mapY(p.z), p.role === 'GK' ? 3.4 : 2.8, 0, Math.PI * 2);
      ctx.fill();
      if (p === game.controlled) {
        ctx.strokeStyle = '#ffe45c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mapX(p.x), mapY(p.z), 5.1, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  const b = game.ball;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mapX(b.x), mapY(b.z), 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  text(ctx, 'MINIMAP', x + 14, y + 14, 9, 'rgba(190,222,232,0.7)', { shadow: false });
  text(ctx, 'STADION GELORA HUJAN', x + w - 14, y + 14, 8.5, 'rgba(190,222,232,0.55)', { align: 'right', shadow: false });
}

export function drawControls(ctx) {
  const y = H - 30;
  const g = ctx.createLinearGradient(0, y - 4, 0, H);
  g.addColorStop(0, 'rgba(4,14,19,0.8)');
  g.addColorStop(1, 'rgba(4,14,19,0.95)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y - 4, W, 34);
  ctx.strokeStyle = 'rgba(180,220,232,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, y - 4);
  ctx.lineTo(W, y - 4);
  ctx.stroke();

  const items = [
    ['WASD / ARROWS', 'MOVE'],
    ['SPACE', 'PASS'],
    ['X', 'SHOOT'],
    ['SHIFT', 'SPRINT'],
    ['Q', 'SWITCH'],
    ['MOUSE', 'AIM'],
  ];
  const layout = items.map(([key, action]) => {
    const kw = key.length * 6.4 + 14;
    const aw = action.length * 6.0;
    return { key, action, kw, aw, width: kw + 8 + aw };
  });
  const gap = 34;
  const totalW = layout.reduce((s, it) => s + it.width, 0) + gap * (layout.length - 1);
  let cx = (W - totalW) / 2;
  for (const it of layout) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    rr(ctx, cx, y + 1, it.kw, 18, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,225,235,0.35)';
    ctx.lineWidth = 1;
    rr(ctx, cx + 0.5, y + 1.5, it.kw - 1, 17, 4);
    ctx.stroke();
    text(ctx, it.key, cx + it.kw / 2, y + 14, 9.5, '#eaf7fb', { align: 'center', mono: true, shadow: false });
    text(ctx, it.action, cx + it.kw + 8, y + 14, 9.5, 'rgba(190,222,232,0.8)', { mono: true, shadow: false });
    cx += it.width + gap;
  }
}

export function drawBanner(ctx, game) {
  const b = game.banner;
  const m = game.match;
  if (b) {
    const t = 1 - b.life / b.max;
    const pop = Math.min(1, t * 5);
    const scale = 0.7 + 0.35 * pop + (b.kind === 'goal' ? Math.sin(t * 3.2) * 0.02 : 0);
    const fade = b.life < 0.6 ? Math.max(0, b.life / 0.6) : 1;
    const color = b.team === 0 ? '#ff8c2a' : b.team === 1 ? '#7dc4ff' : '#eaf8fc';
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(W / 2, b.kind === 'goal' ? 206 : 286);
    ctx.scale(scale, scale);

    if (b.kind === 'goal') {
      const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 330);
      glow.addColorStop(0, b.team === 0 ? 'rgba(255,132,26,0.4)' : 'rgba(70,150,255,0.4)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 330, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic bold ${b.kind === 'goal' ? 98 : 76}px ${FONT}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(4,18,24,0.72)';
    ctx.strokeText(b.title, 0, 0);
    const grad = ctx.createLinearGradient(0, -56, 0, 56);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, b.team === 0 ? '#d24a00' : '#1c5eb8');
    ctx.fillStyle = grad;
    ctx.fillText(b.title, 0, 0);

    if (b.sub) {
      ctx.font = `bold 24px ${FONT}`;
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(4,18,24,0.7)';
      ctx.strokeText(b.sub, 0, 76);
      ctx.fillStyle = '#f4fbff';
      ctx.fillText(b.sub, 0, 76);
    }
    ctx.restore();
    return;
  }

  // Golden-goal penalty: the loudest strip on the board.
  if (game.mode === 'penalty') {
    const pulse = 0.88 + Math.sin(game.time * 4.2) * 0.12;
    const bw = 430;
    const bh = 52;
    const bx = W / 2 - bw / 2;
    const by = 106;
    ctx.save();
    ctx.globalAlpha = pulse;
    const pg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    pg.addColorStop(0, 'rgba(74,12,8,0.95)');
    pg.addColorStop(0.5, 'rgba(28,10,12,0.95)');
    pg.addColorStop(1, 'rgba(74,12,8,0.95)');
    ctx.fillStyle = pg;
    rr(ctx, bx, by, bw, bh, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,206,110,0.85)';
    ctx.lineWidth = 1.6;
    rr(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, 9);
    ctx.stroke();
    // Hazard stripes at both ends.
    ctx.save();
    rr(ctx, bx, by, 34, bh, 9);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,196,80,0.4)';
    ctx.lineWidth = 6;
    for (let i = -2; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(bx + i * 12, by + bh);
      ctx.lineTo(bx + i * 12 + bh, by);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    rr(ctx, bx + bw - 34, by, 34, bh, 9);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,196,80,0.4)';
    ctx.lineWidth = 6;
    for (let i = -2; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(bx + bw - 34 + i * 12, by + bh);
      ctx.lineTo(bx + bw - 34 + i * 12 + bh, by);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#ff4a35';
    ctx.beginPath();
    ctx.arc(bx + 50, by + bh / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'PENALTY', bx + 62, by + 34, 25, '#ffd76a', { blur: 8 });
    text(ctx, '\u2014  GOLDEN GOAL', bx + 200, by + 34, 13.5, '#fff4ea', { blur: 4 });
    ctx.restore();
    return;
  }

  // Persistent free-kick call-out.
  if (game.mode === 'freekick') {
    const t = game.time;
    const pulse = 0.85 + Math.sin(t * 4) * 0.15;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = 'rgba(5,17,23,0.8)';
    rr(ctx, W / 2 - 116, 116, 232, 34, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,224,130,0.7)';
    ctx.lineWidth = 1.4;
    rr(ctx, W / 2 - 116, 116, 232, 34, 8);
    ctx.stroke();
    text(ctx, 'FREE KICK', W / 2, 140, 17, '#ffe082', { align: 'center', blur: 8 });
    ctx.restore();
    return;
  }

  if (game.mode === 'fulltime') return;
  // Half-time is already a banner; nothing else persistent.
}

export function drawCurlMeter(ctx, game) {
  if (game.mode !== 'freekick') return;
  const w = 300;
  const h = 58;
  const x = W / 2 - w / 2;
  const y = 640;
  ctx.fillStyle = 'rgba(5,17,23,0.88)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,224,130,0.45)';
  ctx.lineWidth = 1.3;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 10);
  ctx.stroke();
  text(ctx, 'CURL', x + 14, y + 20, 10, 'rgba(210,236,244,0.8)', { shadow: false });
  const bx = x + 58;
  const bw = w - 100;
  bar(ctx, bx, y + 12, bw, 8, 0.5, ['#4aa8ff', '#e8f6ff', '#ffb23c'], 'rgba(3,16,20,0.8)');
  const curl = game.freeKickCurl || 0;
  const mx = bx + bw / 2 + (curl * bw) / 2;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(mx, y + 8);
  ctx.lineTo(mx - 5, y + 2);
  ctx.lineTo(mx + 5, y + 2);
  ctx.closePath();
  ctx.fill();
  text(ctx, curl < -0.05 ? 'LEFT FOOT' : curl > 0.05 ? 'RIGHT FOOT' : 'STRAIGHT', x + w - 14, y + 20, 9.5, 'rgba(255,224,130,0.9)', {
    align: 'right',
    mono: true,
    shadow: false,
  });
  text(ctx, 'A / D  BEND     \u00b7     X OR CLICK  STRIKE', W / 2, y + 44, 10, 'rgba(230,245,250,0.9)', {
    align: 'center',
    mono: true,
    shadow: false,
  });
}

export function drawFulltime(ctx, game) {
  const m = game.match;
  const [pa, pb] = possessionPct(game);
  ctx.fillStyle = 'rgba(3,12,16,0.84)';
  ctx.fillRect(0, 0, W, H);

  const pw = 820;
  const ph = 604;
  const px = (W - pw) / 2;
  const py = 100;
  const g = ctx.createLinearGradient(0, py, 0, py + ph);
  g.addColorStop(0, '#0d2530');
  g.addColorStop(1, '#071820');
  ctx.fillStyle = g;
  rr(ctx, px, py, pw, ph, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1.5;
  rr(ctx, px + 0.5, py + 0.5, pw - 1, ph - 1, 18);
  ctx.stroke();
  ctx.fillStyle = game.teams[0].color;
  rr(ctx, px + 24, py + 26, 6, 54, 3);
  ctx.fill();
  ctx.fillStyle = game.teams[1].color;
  rr(ctx, px + pw - 30, py + 26, 6, 54, 3);
  ctx.fill();

  text(ctx, 'FULL-TIME', W / 2, py + 56, 44, '#ffffff', { align: 'center', blur: 12 });
  text(ctx, 'STADION GELORA HUJAN  \u00b7  MONSOON CUP FINAL', W / 2, py + 78, 10.5, 'rgba(170,210,222,0.85)', {
    align: 'center',
    mono: true,
    shadow: false,
  });

  // Final score.
  const sy = py + 148;
  text(ctx, 'PELANGI', px + 150, sy, 22, '#ffb46a', { align: 'right', blur: 8 });
  text(ctx, 'PETIR', px + pw - 150, sy, 22, '#a8d4ff', { blur: 8 });
  text(ctx, `${m.score[0]} - ${m.score[1]}`, W / 2, sy + 12, 76, '#ffffff', { align: 'center', blur: 14 });
  text(ctx, 'FINAL SCORE', W / 2, sy + 42, 10, 'rgba(170,210,222,0.7)', { align: 'center', mono: true, shadow: false });

  // Scorers, one column per team.
  const colY = sy + 92;
  const colW = 300;
  const leftX = px + 52;
  const rightX = px + pw - 52;
  text(ctx, 'GOAL SCORERS', leftX, colY, 11, 'rgba(255,180,106,0.95)', { shadow: false });
  text(ctx, 'GOAL SCORERS', rightX, colY, 11, 'rgba(168,212,255,0.95)', { align: 'right', shadow: false });
  for (const tid of [0, 1]) {
    const events = m.events.filter((e) => e.team === tid);
    const x = tid === 0 ? leftX : rightX;
    const align = tid === 0 ? 'left' : 'right';
    if (events.length === 0) {
      text(ctx, '\u2014', x, colY + 30, 14, 'rgba(255,255,255,0.3)', { align, shadow: false });
    }
    events.forEach((e, i) => {
      const y = colY + 30 + i * 31;
      ctx.font = `bold 16px ${FONT}`;
      const nameW = ctx.measureText(e.scorer).width;
      const minute = `${e.minute}'${e.own ? ' OG' : ''}`;
      if (tid === 0) {
        text(ctx, e.scorer, x + 14, y, 16, '#f2fbff', { blur: 3 });
        text(ctx, minute, x + 14 + nameW + 12, y, 12, 'rgba(200,232,240,0.72)', { mono: true, shadow: false });
        ctx.fillStyle = 'rgba(255,122,26,0.9)';
        ctx.beginPath();
        ctx.arc(x + 4, y - 5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        text(ctx, e.scorer, x - 14, y, 16, '#f2fbff', { align: 'right', blur: 3 });
        text(ctx, minute, x - 14 - nameW - 12, y, 12, 'rgba(200,232,240,0.72)', { align: 'right', mono: true, shadow: false });
        ctx.fillStyle = 'rgba(64,120,220,0.95)';
        ctx.beginPath();
        ctx.arc(x - 4, y - 5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // Man of the Match card.
  const cardY = py + 358;
  const cardW = pw - 104;
  const cardX = px + 52;
  const cg = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
  cg.addColorStop(0, 'rgba(255,224,130,0.16)');
  cg.addColorStop(1, 'rgba(255,255,255,0.04)');
  ctx.fillStyle = cg;
  rr(ctx, cardX, cardY, cardW, 92, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,224,130,0.4)';
  ctx.lineWidth = 1.2;
  rr(ctx, cardX + 0.5, cardY + 0.5, cardW - 1, 91, 12);
  ctx.stroke();

  // Little trophy.
  const tx = cardX + 46;
  const ty = cardY + 46;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(tx, ty - 10, 13, Math.PI, 0);
  ctx.lineTo(tx + 13, ty + 4);
  ctx.lineTo(tx - 13, ty + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(tx - 14, ty + 2, 28, 5);
  ctx.fillRect(tx - 4, ty + 7, 8, 9);
  ctx.fillRect(tx - 12, ty + 17, 24, 5);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(tx - 17, ty - 6, 7, Math.PI * 0.4, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tx + 17, ty - 6, 7, -Math.PI * 0.5, Math.PI * 0.6);
  ctx.stroke();

  text(ctx, 'MAN OF THE MATCH', cardX + 88, cardY + 24, 10.5, 'rgba(255,224,130,0.95)', { shadow: false });
  const motm = m.motm;
  if (motm) {
    text(ctx, `${motm.name}`, cardX + 88, cardY + 50, 25, '#ffffff', { blur: 8 });
    text(ctx, `#${motm.num}  ${motm.teamName}   \u00b7   ${motm.line}`, cardX + 88, cardY + 72, 12, 'rgba(220,240,246,0.85)', {
      mono: true,
      shadow: false,
    });
  }

  // Stats table.
  const tY = py + 472;
  const rows = [
    ['SHOTS', m.stats[0].shots, m.stats[1].shots],
    ['POSSESSION', `${pa}%`, `${pb}%`],
    ['FOULS', m.stats[0].fouls, m.stats[1].fouls],
    ['SAVES', m.stats[0].saves, m.stats[1].saves],
  ];
  text(ctx, 'MATCH STATS', W / 2, tY, 10.5, 'rgba(170,210,222,0.85)', { align: 'center', mono: true, shadow: false });
  rows.forEach((row, i) => {
    const y = tY + 22 + i * 22;
    text(ctx, String(row[1]), W / 2 - 68, y, 14, '#ffcf9a', { align: 'right', mono: true, shadow: false });
    text(ctx, String(row[0]), W / 2, y, 10.5, 'rgba(200,232,240,0.7)', { align: 'center', mono: true, shadow: false });
    text(ctx, String(row[2]), W / 2 + 68, y, 14, '#b9dcff', { align: 'left', mono: true, shadow: false });
  });

  // Mini league table: where this final leaves the Monsoon Cup.
  const table = game.league || [
    { team: 'PELANGI FC', played: 6, points: 18, team_id: 0 },
    { team: 'PETIR UNITED', played: 6, points: 15, team_id: 1 },
    { team: 'BORNEO STORM', played: 6, points: 13, team_id: 2 },
  ];
  const lx = px + pw - 302;
  const lw = 250;
  let ly = py + 464;
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  rr(ctx, lx - 12, ly - 14, lw + 24, 84, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1;
  rr(ctx, lx - 11.5, ly - 13.5, lw + 23, 83, 8);
  ctx.stroke();
  text(ctx, 'MONSOON CUP  \u00b7  TABLE', lx, ly, 9, 'rgba(170,210,222,0.85)', { mono: true, shadow: false });
  text(ctx, 'P', lx + 168, ly, 8.5, 'rgba(170,210,222,0.6)', { mono: true, shadow: false, align: 'right' });
  text(ctx, 'PTS', lx + lw, ly, 8.5, 'rgba(170,210,222,0.6)', { mono: true, shadow: false, align: 'right' });
  ly += 12;
  table.forEach((row, i) => {
    const ry = ly + i * 20;
    const isPelangi = row.team_id === 0;
    if (isPelangi) {
      ctx.fillStyle = 'rgba(255,140,42,0.14)';
      rr(ctx, lx - 10, ry, lw + 16, 18, 4);
      ctx.fill();
    }
    ctx.fillStyle = isPelangi ? '#ffb46a' : '#b9dcff';
    ctx.fillRect(lx - 10, ry + 4, 2.5, 11);
    text(ctx, row.team, lx + 2, ry + 13, 9.8, isPelangi ? '#fff2e2' : '#dcecf4', { mono: true, shadow: false });
    text(ctx, String(row.played), lx + 168, ry + 13, 9, 'rgba(210,236,244,0.7)', { mono: true, shadow: false, align: 'right' });
    text(ctx, String(row.points), lx + lw, ry + 13, 10, isPelangi ? '#ffd27a' : '#dcecf4', { mono: true, shadow: false, align: 'right' });
  });

  text(ctx, 'R  PLAY AGAIN', W / 2, py + ph - 18, 11, 'rgba(255,255,255,0.55)', { align: 'center', mono: true, shadow: false });
}

export function drawHUD(ctx, game) {
  if (game.mode === 'fulltime') {
    drawFulltime(ctx, game);
    return;
  }
  drawScoreboard(ctx, game);
  drawMeters(ctx, game);
  drawMinimap(ctx, game);
  drawBanner(ctx, game);
  drawCommentary(ctx, game);
  drawTactics(ctx, game);
  drawCallouts(ctx, game);
  drawCurlMeter(ctx, game);
  drawPressureMeter(ctx, game);
  drawControls(ctx);
}
