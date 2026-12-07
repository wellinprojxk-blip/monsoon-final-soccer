// shots.js — four deterministic game states used by the screenshot harness (?shot=...).
// Each one is a real state of the live game, not a mock-up: the same renderer draws it.
import { PITCH } from './pitch.js';
import { resetBall } from './ball.js';
import { resetPositions } from './players.js';
import { createMatch, awardFreeKick } from './match.js';

function reset(game) {
  resetPositions(game.teams);
  resetBall(game.ball);
  game.banner = null;
  game.particles.length = 0;
  game.passArc = null;
  game.aimPreview = null;
  game.freeKickCurl = 0.35;
  game.hype = 0;
  game.mode = 'play';
  game.modeT = 0;
  game.match = createMatch();
}

function byNum(team, num) {
  return team.players.find((p) => p.num === num);
}

function put(team, num, x, z, fx = null, stamina = null) {
  const p = byNum(team, num);
  if (!p) return null;
  p.x = x;
  p.z = z;
  p.vx = 0;
  p.vz = 0;
  if (fx !== null) {
    p.fx = fx;
    const len = Math.abs(fx) || 1;
    p.fx = fx / len;
    p.fz = 0;
  }
  if (stamina !== null) p.stamina = stamina;
  return p;
}

function trailArc(ball, x0, z0, x1, z1, height, steps = 8) {
  ball.trail.length = 0;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    ball.trail.push({
      x: x0 + (x1 - x0) * t,
      z: z0 + (z1 - z0) * t,
      y: 0.25 + Math.sin(t * Math.PI) * height,
    });
  }
}

function baseStats(game, shots, poss, fouls, saves) {
  const m = game.match;
  m.stats[0] = { shots: shots[0], goals: m.score[0], fouls: fouls[0], saves: saves[0], poss: poss[0] };
  m.stats[1] = { shots: shots[1], goals: m.score[1], fouls: fouls[1], saves: saves[1], poss: poss[1] };
}

function cover(game) {
  reset(game);
  const [pel, pet] = game.teams;
  const m = game.match;
  m.half = 1;
  m.clock = 33.2;
  m.score = [1, 0];
  m.events = [{ team: 0, scorer: 'Dewa Mahendra', num: 9, minute: 12, own: false }];
  baseStats(game, [5, 3], [24, 14], [1, 2], [2, 1]);
  m.press = [62, 44];
  m.possessionTeam = 0;

  // Spread across the whole visible pitch: 10 of 10 players in frame, none overlapping.
  const arif = put(pel, 8, -14, 7, 1, 68);
  put(pel, 4, -23.5, 12, 1, 88);
  put(pel, 5, -9, 24, 1, 91);
  put(pel, 1, -28.5, 21.6, 1, 100);
  const dewa = put(pel, 9, 17, 20, 1, 76);
  put(pet, 1, 30.4, 22.4, -1, 100);
  put(pet, 3, 26.5, 27, -1, 83);
  put(pet, 6, 9.5, 28.5, -1, 79);
  put(pet, 7, 21.5, 9, -1, 86);
  put(pet, 10, -2, 28.5, -1, 90);

  const ball = game.ball;
  ball.x = 1.5;
  ball.z = 13.5;
  ball.y = 1.32;
  ball.vx = 15.4;
  ball.vz = 2.6;
  ball.vy = 0.6;
  ball.owner = null;
  ball.lastKicker = arif;
  trailArc(ball, -8.6, 8.5, 1.5, 13.5, 1.5, 8);
  game.passArc = { player: dewa, team: 0, life: 1.55, max: 1.9 };
  game.controlled = arif;
  game.hype = 0.18;
  game.mode = 'play';
}

function goal(game) {
  reset(game);
  const [pel, pet] = game.teams;
  const m = game.match;
  m.half = 1;
  m.clock = 23.4;
  m.score = [1, 0];
  m.events = [{ team: 0, scorer: 'Dewa Mahendra', num: 9, minute: 23, own: false }];
  baseStats(game, [6, 3], [17, 11], [1, 2], [2, 1]);
  m.press = [78, 30];
  m.possessionTeam = 0;

  put(pel, 8, 4, 20.5, 1, 61);
  put(pel, 4, -13, 14, 1, 74);
  put(pel, 5, -9, 30, 1, 81);
  put(pel, 1, -28, 22, 1, 100);
  const dewa = put(pel, 9, 28.1, 26.0, 1, 72);
  dewa.celebrate = 1.7;
  put(pet, 1, 29.8, 18.0, -1, 100);
  const gk = byNum(pet, 1);
  gk.diveT = 0.5;
  gk.diveDir = -1;
  put(pet, 3, 23.5, 15.8, -1, 63);
  put(pet, 6, 21.5, 28.6, -1, 66);
  put(pet, 7, 11.5, 22.4, -1, 58);
  put(pet, 10, 5, 26, -1, 70);

  const ball = game.ball;
  ball.owner = null;
  ball.lastKicker = dewa;
  ball.x = 32.42;
  ball.z = 25.6;
  ball.y = 0.9;
  ball.vx = 9;
  ball.vz = 0.8;
  ball.vy = -1.2;
  ball.goalLock = 1.2;
  trailArc(ball, 28.4, 24.9, 32.42, 25.6, 0.6, 8);
  ball.trail.push({ x: 32.42, z: 25.6, y: 0.9 });

  game.cameraOverride = { zoom: 1.42, fx: 900, fy: 380 };
  game.mode = 'goal';
  game.modeT = 2.4;
  game.goalTeam = 0;
  game.controlled = dewa;
  game.hype = 1;
  game.banner = {
    title: 'GOAL!',
    sub: "Dewa Mahendra  \u00b7  23'",
    team: 0,
    life: 2.3,
    max: 3,
    kind: 'goal',
  };
}

function freekick(game) {
  reset(game);
  const m = game.match;
  m.half = 1;
  m.clock = 31.4;
  m.score = [1, 0];
  m.events = [{ team: 0, scorer: 'Dewa Mahendra', num: 9, minute: 12, own: false }];
  baseStats(game, [6, 4], [21, 13], [2, 3], [2, 2]);
  m.press = [55, 70];

  awardFreeKick(game, 0, 14.5, 27.2);
  const taker = game.controlled;
  if (taker) {
    taker.stamina = 64;
    taker.fx = 0.96;
    taker.fz = -0.28;
  }
  const dewa = byNum(game.teams[0], 9);
  if (dewa) {
    dewa.stamina = 57;
    // Out of the bottom crop, waiting at the far post inside the zoomed frame.
    dewa.x = 27.4;
    dewa.z = 30.6;
    dewa.vx = dewa.vz = 0;
    dewa.fx = 1;
    dewa.fz = 0;
  }
  const iwan = byNum(game.teams[1], 7);
  if (iwan) iwan.stamina = 49;

  game.freeKickCurl = 0.62;
  game.aimPreview = { x: PITCH.halfW - 0.6, z: PITCH.centreZ + 4.4 };
  // Close-up on the taker, the wall and the goal — a different frame from the wide cover.
  game.cameraOverride = { zoom: 3.2, fx: 920, fy: 288 };
  game.mode = 'freekick';
  game.hype = 0.3;
  game.banner = null;
}

function fulltime(game) {
  reset(game);
  const m = game.match;
  m.half = 2;
  m.clock = 0;
  m.score = [2, 1];
  m.events = [
    { team: 0, scorer: 'Dewa Mahendra', num: 9, minute: 9, own: false },
    { team: 1, scorer: 'Joko Susilo', num: 10, minute: 31, own: false },
    { team: 0, scorer: 'Dewa Mahendra', num: 9, minute: 52, own: false },
  ];
  baseStats(game, [11, 8], [28, 17], [3, 4], [4, 3]);
  m.press = [30, 30];
  m.motm = {
    name: 'Dewa Mahendra',
    num: 9,
    team: 0,
    teamName: 'PELANGI FC',
    line: '2 goals  \u00b7  6 shots',
  };
  game.mode = 'fulltime';
  game.hype = 0.65;
  game.controlled = byNum(game.teams[0], 9);
}

const SHOTS = { cover, goal, freekick, fulltime };

export function applyShot(game, name) {
  const fn = SHOTS[name];
  if (fn) fn(game);
  else cover(game);
}
