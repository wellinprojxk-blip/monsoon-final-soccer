// shots.js — four deterministic game states used by the screenshot harness (?shot=...).
// Each one is a real state of the live game, not a mock-up: the same renderer draws it.
import { PITCH } from './pitch.js';
import { resetBall, stickBall } from './ball.js';
import { resetPositions } from './players.js';
import { createMatch } from './match.js';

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
  game.cameraOverride = null;
  game.commentary = null;
  game.tactics = null;
  game.callouts = null;
  game.pressure = 0;
  game.league = null;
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

function baseStats(game, shots, poss, fouls, saves) {
  const m = game.match;
  m.stats[0] = { shots: shots[0], goals: m.score[0], fouls: fouls[0], saves: saves[0], poss: poss[0] };
  m.stats[1] = { shots: shots[1], goals: m.score[1], fouls: fouls[1], saves: saves[1], poss: poss[1] };
}

function cover(game) {
  reset(game);
  const [pel, pet] = game.teams;
  const m = game.match;
  m.half = 2;
  m.clock = 33.2;
  m.score = [1, 0];
  m.events = [{ team: 0, scorer: 'Dewa Mahendra', num: 9, minute: 12, own: false }];
  baseStats(game, [5, 3], [24, 14], [1, 2], [2, 1]);
  m.press = [62, 44];
  m.possessionTeam = 0;

  // All ten players in frame, with four bodies around the ball on the right.
  put(pel, 8, 15, 17.5, 1, 68);
  put(pel, 4, 5, 13, 1, 88);
  put(pel, 5, 17, 27.5, 1, 91);
  put(pel, 1, -28.5, 21.6, 1, 100);
  const dewa = put(pel, 9, 22.5, 22, 1, 74);
  put(pet, 12, 30.4, 22.4, -1, 100);
  put(pet, 3, 25.2, 18.6, -1, 83);
  put(pet, 6, 24.6, 26.1, -1, 79);
  put(pet, 7, 19.2, 16.6, -1, 86);
  put(pet, 10, 2.5, 28.5, -1, 90);

  const ball = game.ball;
  ball.owner = dewa;
  stickBall(ball, dewa);
  ball.trail.length = 0;
  game.passArc = null;
  game.aimPreview = null;
  game.controlled = dewa;
  game.hype = 0.4;
  game.mode = 'play';

  // Readable system labels, drawn over the pitch by the HUD.
  game.callouts = [
    { x: 24.9, z: 22.3, label: 'PRESS TRAP', sub: '3 v 1', dx: 92, dy: -88 },
    { x: 17, z: 27.5, label: 'OVERLAP RUN', sub: 'CAKRA \u2191', dx: -186, dy: 78 },
    { x: 15, z: 17.5, label: 'SHAPED MOVE \u00d72', sub: 'REST DEFENCE', dx: -112, dy: -118 },
  ];
  game.tactics = { formation: '2-2 PRESS HIGH', calls: ['OVERLAP RUN', 'SHAPED MOVE \u00d72'] };
  game.commentary = {
    minute: 57,
    text: 'Dewa Mahendra shapes a curler toward the top corner \u2014 the press is breaking.',
  };
}

function goal(game) {
  reset(game);
  const [pel, pet] = game.teams;
  const m = game.match;
  m.half = 1;
  m.clock = 22.4;
  m.score = [1, 0];
  m.events = [{ team: 0, scorer: 'Dewa Mahendra', num: 9, minute: 23, own: false }];
  baseStats(game, [6, 3], [17, 11], [1, 2], [2, 1]);
  m.press = [78, 30];
  m.possessionTeam = 0;

  put(pel, 8, 4, 20.5, 1, 61);
  put(pel, 4, -13, 14, 1, 74);
  put(pel, 5, -9, 30, 1, 81);
  put(pel, 1, -28, 22, 1, 100);
  const dewa = put(pel, 9, 26.8, 27.4, 1, 72);
  dewa.celebrate = 1.7;
  put(pet, 12, 30.2, 20.9, -1, 100);
  const gk = byNum(pet, 12);
  gk.diveT = 0.22;
  gk.diveDir = -1;
  put(pet, 3, 23.5, 15.8, -1, 63);
  put(pet, 6, 21.5, 28.6, -1, 66);
  put(pet, 7, 11.5, 22.4, -1, 58);
  put(pet, 10, 5, 26, -1, 70);

  // A rising shot: the ball climbs into the top corner above the diving keeper.
  const ball = game.ball;
  ball.owner = null;
  ball.lastKicker = dewa;
  ball.x = 32.32;
  ball.z = 18.65;
  ball.y = 2.12;
  ball.vx = 7.4;
  ball.vz = -3.2;
  ball.vy = 0.4;
  ball.goalLock = 1.2;
  ball.trail.length = 0;
  const flight = [
    { x: 27.8, z: 22.8, y: 0.35 },
    { x: 29.0, z: 22.1, y: 0.9 },
    { x: 30.1, z: 21.2, y: 1.45 },
    { x: 31.1, z: 20.2, y: 1.85 },
    { x: 31.9, z: 19.2, y: 2.05 },
    { x: 32.32, z: 18.65, y: 2.12 },
  ];
  for (const p of flight) ball.trail.push(p);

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
  game.callouts = [
    { x: 32.32, z: 18.65, h: 2.12, label: 'RISING SHOT', sub: 'TOP BINS', dx: -610, dy: 66 },
  ];
  game.commentary = {
    minute: 23,
    text: 'Dewa Mahendra lifts it over the wall of bodies \u2014 top bins, and the stadium erupts!',
  };
}

function penalty(game) {
  reset(game);
  const [pel, pet] = game.teams;
  const m = game.match;
  m.half = 2;
  m.clock = 0;
  m.score = [2, 2];
  m.events = [
    { team: 0, scorer: 'Dewa Mahendra', num: 9, minute: 18, own: false },
    { team: 1, scorer: 'Joko Susilo', num: 10, minute: 41, own: false },
    { team: 0, scorer: 'Bima Saputra', num: 4, minute: 63, own: false },
    { team: 1, scorer: 'Hendra Kusuma', num: 6, minute: 88, own: false },
  ];
  baseStats(game, [14, 11], [26, 19], [3, 4], [5, 4]);
  m.press = [88, 46];

  // Golden-goal penalty: taker on the spot, keeper set on his line.
  const dewa = put(pel, 9, 25.1, 22.1, 1, 62);
  const gk = put(pet, 12, 30.9, 22.8, -1, 100);
  gk.diveT = 0.34;
  gk.diveDir = 1;
  put(pet, 3, 28.4, 16.2, -1, 71);
  put(pet, 6, 28.1, 27.6, -1, 74);
  put(pet, 7, -20, 38, -1, 66);
  put(pet, 10, -14, 37, -1, 80);
  put(pel, 8, 18.6, 31.8, 1, 64);
  put(pel, 5, -12, 26, 1, 78);
  put(pel, 4, -17, 12, 1, 84);
  put(pel, 1, -28.5, 21.6, 1, 100);

  const ball = game.ball;
  ball.owner = null;
  ball.lastKicker = dewa;
  ball.x = 26.8;
  ball.z = PITCH.centreZ;
  ball.y = 0.24;
  ball.vx = 0;
  ball.vz = 0;
  ball.vy = 0;
  ball.trail.length = 0;

  game.controlled = dewa;
  game.pressure = 0.93;
  game.mode = 'penalty';
  game.hype = 0.72;
  game.banner = null;
  game.commentary = null;
  game.callouts = null;
  // Close-up from behind the taker: striker, ball, keeper and the goal mouth.
  game.cameraOverride = { zoom: 2.7, fx: 900, fy: 395 };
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
  game.league = [
    { team: 'PELANGI FC', played: 6, points: 18, team_id: 0 },
    { team: 'PETIR UNITED', played: 6, points: 15, team_id: 1 },
    { team: 'BORNEO STORM', played: 6, points: 13, team_id: 2 },
  ];
}

const SHOTS = { cover, goal, penalty, fulltime };

export function applyShot(game, name) {
  const fn = SHOTS[name];
  if (fn) fn(game);
  else cover(game);
}
