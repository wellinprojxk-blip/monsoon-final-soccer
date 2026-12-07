// main.js — boot, the fixed render order and the game loop. It owns the shared game object and
// turns input into passes, shots, switches and free kicks.
import {
  W, H, PITCH, project, unproject, resetCamera, setCameraZoom,
  drawSky, drawSurround, drawStands, drawPitch, drawGoals, drawRain, drawVignette,
} from './pitch.js';
import { createBall, updateBall, drawBall, drawPassArc, kickBall } from './ball.js';
import {
  createTeams, updatePlayers, drawPlayers, drawPlayer, drawAimArc,
  updateParticles, drawParticles, spawnSplash, spawnMud,
} from './players.js';
import { createMatch, startMatch, updateMatch, awardFreeKick, takeFreeKick } from './match.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { drawHUD } from './hud.js';
import { applyShot } from './shots.js';

function mulberry32(a) {
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function createGame(canvas) {
  const game = {
    canvas,
    ctx: canvas.getContext('2d'),
    W,
    H,
    time: 0,
    rng: mulberry32(0x5eed2026),
    audio: new Audio(),
    teams: createTeams(),
    ball: createBall(),
    match: createMatch(),
    controlled: null,
    particles: [],
    hype: 0,
    mode: 'play',
    modeT: 0,
    banner: null,
    passArc: null,
    aimPreview: null,
    freeKickCurl: 0.35,
    goalTeam: 0,
    shotMode: null,
    ready: false,
  };
  game.input = new Input(canvas);
  game.canControl = () => game.mode === 'play' || game.mode === 'freekick';
  game.spawnSplash = (x, z, n) => spawnSplash(game, x, z, n);
  game.spawnMud = (x, z, dx, dz, n) => spawnMud(game, x, z, dx, dz, n);
  game.foul = (teamId, x, z) => {
    if (game.mode !== 'play') return;
    awardFreeKick(game, teamId, x, z);
  };
  return game;
}

// ---------------------------------------------------------------- camera

function updateCamera(game) {
  resetCamera();
  if (game.cameraOverride) {
    const c = game.cameraOverride;
    setCameraZoom(c.zoom, c.fx, c.fy);
    return;
  }
  if (game.mode === 'freekick') {
    const ball = game.ball;
    const teamId = game.match.freeKick ? game.match.freeKick.team : 0;
    const team = game.teams[teamId];
    const goalX = team.attack * PITCH.halfW;
    const mid = project((ball.x + goalX) / 2, (ball.z + PITCH.centreZ) / 2, 0.6);
    const fx = clamp(mid.x + 20, 440, W - 400);
    const fy = clamp(mid.y + 10, 320, 420);
    setCameraZoom(1.55, fx, fy);
  } else {
    setCameraZoom(1, W / 2, 420);
  }
}

// ---------------------------------------------------------------- input

function nearestTeammateTo(team, x, z, exclude) {
  let best = null;
  let bestD = Infinity;
  for (const p of team.players) {
    if (p === exclude || p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

function doPass(game, player, aimPoint) {
  if (!player || game.ball.owner !== player) return;
  const team = game.teams[player.team];
  let target = null;
  if (aimPoint) {
    const near = nearestTeammateTo(team, aimPoint.x, aimPoint.z, player);
    if (near.player && near.dist < 8) target = near.player;
  }
  if (!target) {
    let bestScore = -Infinity;
    for (const mate of team.players) {
      if (mate === player || mate.role === 'GK') continue;
      const dx = mate.x - player.x;
      const dz = mate.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d < 2.5 || d > 32) continue;
      const dot = d > 0.01 ? (dx * player.fx + dz * player.fz) / d : 0;
      const score = dot * 2.4 + (dx * team.attack) * 0.045 - d * 0.035;
      if (score > bestScore) {
        bestScore = score;
        target = mate;
      }
    }
  }
  if (target) {
    const d = Math.hypot(target.x - player.x, target.z - player.z);
    kickBall(game, player, target.x + target.fx * 1.2, target.z + target.fz * 1.2, {
      speed: clamp(d * 1.45, 12, 27),
      lift: 0.55 + Math.min(4.5, d * 0.06),
      pass: true,
      target,
    });
    target.decisionT = 0.25;
    target.kickCd = 0;
  } else {
    const tx = player.x + player.fx * 12;
    const tz = player.z + player.fz * 12;
    kickBall(game, player, tx, tz, { speed: 18, lift: 2.6 });
    game.passArc = { player: { x: tx, z: tz }, team: player.team, life: 0.8, max: 0.8 };
  }
}

function doShoot(game, player, aimPoint) {
  if (!player || game.ball.owner !== player) return;
  const team = game.teams[player.team];
  const goal = { x: team.attack * PITCH.halfW, z: PITCH.centreZ };
  const aim = aimPoint || goal;
  const dist = Math.hypot(aim.x - player.x, aim.z - player.z);
  const curl = clamp((aim.z - PITCH.centreZ) * 0.075 + player.fz * 0.35, -0.95, 0.95);
  kickBall(game, player, aim.x, aim.z, {
    speed: 31,
    lift: clamp(3.8 + dist * 0.09, 4.2, 8.2),
    curl,
  });
  game.match.stats[player.team].shots++;
}

function switchPlayer(game) {
  const ball = game.ball;
  const team = game.teams[0];
  let best = null;
  let bestD = Infinity;
  for (const p of team.players) {
    if (p === game.controlled || p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.z - ball.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) game.controlled = best;
}

function handleInput(game, dt) {
  const input = game.input;
  const mode = game.mode;

  if (input.wasPressed('KeyR') && (mode === 'fulltime' || mode === 'halftime')) {
    startMatch(game);
    game.freeKickCurl = 0.35;
    updateCamera(game);
    return;
  }

  const aim = input.mouse.inside ? unproject(input.mouse.x, input.mouse.y) : null;
  game.aimPreview = aim;

  if (mode === 'freekick') {
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) game.freeKickCurl = clamp(game.freeKickCurl - dt * 1.6, -1, 1);
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) game.freeKickCurl = clamp(game.freeKickCurl + dt * 1.6, -1, 1);
    const teamId = game.match.freeKick ? game.match.freeKick.team : 0;
    const team = game.teams[teamId];
    if (!aim) {
      const gx = team.attack * PITCH.halfW;
      game.aimPreview = { x: gx - team.attack * 0.5, z: PITCH.centreZ + clamp((game.ball.z - PITCH.centreZ) * 0.4, -3, 3) };
    }
    const click = input.consumeClick();
    if (click) {
      const w = unproject(click.x, click.y);
      if (w.x * team.attack > game.ball.x * team.attack - 2) game.aimPreview = w;
      takeFreeKick(game);
      updateCamera(game);
      return;
    }
    if (input.wasPressed('Space') || input.wasPressed('KeyX')) {
      takeFreeKick(game);
      updateCamera(game);
      return;
    }
    return;
  }

  if (mode !== 'play') {
    input.consumeClick();
    return;
  }

  if (input.wasPressed('KeyQ')) switchPlayer(game);

  const p = game.controlled;
  if (!p) return;

  if (game.ball.owner === p) {
    const click = input.consumeClick();
    if (click) {
      const w = unproject(click.x, click.y);
      const team = game.teams[p.team];
      const toGoal = Math.hypot(w.x - team.attack * PITCH.halfW, w.z - PITCH.centreZ);
      const forward = (w.x - p.x) * team.attack;
      if (toGoal < 26 && forward > 4) doShoot(game, p, w);
      else doPass(game, p, w);
      return;
    }
    if (input.wasPressed('Space')) {
      doPass(game, p, aim);
      return;
    }
    if (input.wasPressed('KeyX')) {
      const team = game.teams[p.team];
      doShoot(game, p, aim || { x: team.attack * PITCH.halfW, z: PITCH.centreZ });
      return;
    }
  } else {
    input.consumeClick();
  }
}

// ---------------------------------------------------------------- update

function update(game, dt) {
  game.time += dt;
  handleInput(game, dt);
  updateCamera(game);

  if (game.mode === 'play' || game.mode === 'goal' || game.mode === 'freekick') {
    updatePlayers(game, dt);
    updateBall(game, dt);
    updateParticles(game, dt);
  }
  updateMatch(game, dt);
}

// ---------------------------------------------------------------- render

function render(game) {
  const ctx = game.ctx;
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, game.time);
  drawSurround(ctx);
  drawStands(ctx, game.time, game.hype);
  drawPitch(ctx);
  drawGoals(ctx);

  drawAimArc(ctx, game);

  const ents = [];
  for (const team of game.teams) {
    for (const p of team.players) ents.push({ z: p.z, player: p });
  }
  const bz = game.ball.owner ? game.ball.owner.z + 0.01 : game.ball.z;
  ents.push({ z: bz, ball: true });
  ents.sort((a, b) => b.z - a.z);
  for (const e of ents) {
    if (e.ball) drawBall(ctx, game, game.ball);
    else drawPlayer(ctx, game, e.player);
  }

  drawParticles(ctx, game);
  drawPassArc(ctx, game);
  drawRain(ctx, game.time, game.mode === 'fulltime' ? 0.4 : 1);
  drawVignette(ctx);
  drawHUD(ctx, game);
}

// ---------------------------------------------------------------- boot

const canvas = document.getElementById('game');
const game = createGame(canvas);
window.__monsoon = game;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 0);
if (seed) game.rng = mulberry32(seed * 7919 + 17);

if (shot) {
  game.shotMode = shot;
  applyShot(game, shot);
  updateCamera(game);
  game.time = 9.2;
} else {
  startMatch(game);
  updateCamera(game);
}

game.input.onFirstGesture = () => game.audio.unlock();

const hint = document.getElementById('hint');
if (hint) hint.remove();

let last = 0;
function loop(now) {
  if (!last) last = now;
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000)) || 1 / 60;
  last = now;

  if (!game.shotMode) {
    update(game, dt);
  }
  render(game);
  game.input.endFrame();

  if (!game.ready) {
    game.ready = true;
    window.__monsoonReady = true;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
