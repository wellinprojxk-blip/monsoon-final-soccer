// match.js — the referee: 2 x 45 second halves, clock, goals, fouls and free kicks, the
// full-time screen data and the Man of the Match award.
import { PITCH } from './pitch.js';
import { resetBall, stickBall, kickBall } from './ball.js';
import { resetPositions } from './players.js';

export function createMatch() {
  return {
    half: 1,
    clock: 45,
    elapsed: 0,
    score: [0, 0],
    events: [],
    stats: [
      { shots: 0, goals: 0, fouls: 0, saves: 0, poss: 0 },
      { shots: 0, goals: 0, fouls: 0, saves: 0, poss: 0 },
    ],
    press: [16, 16],
    possessionTeam: 0,
    motm: null,
    freeKick: null,
  };
}

export function matchMinute(game) {
  const m = game.match;
  const base = m.half === 1 ? 0 : 45;
  return Math.min(90, base + Math.floor(45 - m.clock) + 1);
}

function setBanner(game, title, sub, team, life, kind) {
  game.banner = { title, sub, team, life, max: life, kind };
}

export function startMatch(game) {
  const m = createMatch();
  game.match = m;
  game.mode = 'play';
  game.modeT = 0;
  game.banner = null;
  game.hype = 0;
  game.shotClock = 0;
  game.particles = game.particles || [];
  game.particles.length = 0;
  resetPositions(game.teams);
  resetBall(game.ball);
  const mf = game.teams[0].players.find((p) => p.role === 'MF');
  game.controlled = mf;
  const ball = game.ball;
  ball.owner = mf;
  mf.x = -1.2;
  mf.z = PITCH.centreZ;
  mf.fx = 1;
  mf.fz = 0;
  stickBall(ball, mf);
  if (game.audio) game.audio.whistle();
}

export function kickoff(game, teamId) {
  resetPositions(game.teams);
  resetBall(game.ball, 0, PITCH.centreZ);
  const t = game.teams[teamId];
  const mf = t.players.find((p) => p.role === 'MF') || t.players[3];
  mf.x = -t.attack * 1.1;
  mf.z = PITCH.centreZ;
  mf.fx = t.attack;
  mf.fz = 0;
  game.ball.owner = mf;
  stickBall(game.ball, mf);
  game.mode = 'play';
  game.modeT = 0;
  game.freeKick = null;
  game.aimPreview = null;
  if (game.controlled && game.controlled.team === 0) {
    // Keep the human on the kickoff taker if Pelangi has the ball.
    if (teamId === 0) game.controlled = mf;
  }
}

function scoreGoal(game, teamId, scorer, ownGoal) {
  const m = game.match;
  m.score[teamId]++;
  m.stats[teamId].goals++;
  if (ownGoal) m.stats[1 - teamId].goals++;
  const name = scorer ? scorer.name : 'Unknown';
  m.events.push({
    team: teamId,
    scorer: scorer ? scorer.name : 'Unknown',
    num: scorer ? scorer.num : 0,
    minute: matchMinute(game),
    own: !!ownGoal,
  });
  if (scorer) scorer.celebrate = 2.8;
  game.mode = 'goal';
  game.modeT = 3;
  game.hype = 1;
  game.goalTeam = teamId;
  game.ball.goalLock = 1.5;
  setBanner(
    game,
    'GOAL!',
    `${name}${ownGoal ? ' (own goal)' : ''}  \u00b7  ${matchMinute(game)}'`,
    teamId,
    3,
    'goal',
  );
  const b = game.ball;
  b.vx *= 0.2;
  b.vz *= 0.2;
  if (game.audio) {
    game.audio.goal();
    game.audio.cheer();
  }
}

function checkGoal(game) {
  const b = game.ball;
  const m = game.match;
  if (b.goalLock > 0 || game.mode !== 'play') return;
  if (Math.abs(b.z - PITCH.centreZ) > PITCH.goalHalfWidth - 0.05) return;
  if (b.y > PITCH.goalHeight) return;
  if (b.x > PITCH.halfW + 0.25) {
    // Right-hand goal belongs to Petir (attack -1), so Pelangi scores there.
    const scorer = b.lastKicker;
    const own = scorer && scorer.team === 1;
    scoreGoal(game, 0, scorer, own);
  } else if (b.x < -PITCH.halfW - 0.25) {
    const scorer = b.lastKicker;
    const own = scorer && scorer.team === 0;
    scoreGoal(game, 1, scorer, own);
  }
}

function endOfHalf(game) {
  const m = game.match;
  if (m.half === 1) {
    game.mode = 'halftime';
    game.modeT = 3;
    m.clock = 0;
    setBanner(game, 'HALF-TIME', `PELANGI ${m.score[0]} - ${m.score[1]} PETIR`, 0, 3, 'half');
    if (game.audio) game.audio.longWhistle();
  } else {
    endMatch(game);
  }
}

export function endMatch(game) {
  const m = game.match;
  game.mode = 'fulltime';
  game.modeT = 0;
  m.clock = 0;
  m.motm = pickManOfTheMatch(game);
  game.banner = null;
  game.hype = 0.7;
  if (game.audio) game.audio.longWhistle();
}

function pickManOfTheMatch(game) {
  const m = game.match;
  let best = null;
  let bestScore = -Infinity;
  for (const team of game.teams) {
    for (const p of team.players) {
      const goals = m.events.filter((e) => e.scorer === p.name && e.team === p.team).length;
      const s = m.stats[p.team];
      let score = goals * 10 + p.num * 0.01;
      if (p.role === 'GK') score += s.saves * 3 + (m.score[1 - p.team] === 0 ? 2 : 0);
      if (p.role === 'FW') score += goals * 2;
      if (goals > 0 && m.score[p.team] >= m.score[1 - p.team]) score += 2;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
  }
  if (!best) return null;
  const goals = m.events.filter((e) => e.scorer === best.name && e.team === best.team).length;
  const lines = [];
  if (goals > 0) lines.push(`${goals} goal${goals === 1 ? '' : 's'}`);
  if (best.role === 'GK') lines.push(`${m.stats[best.team].saves} saves`);
  if (best.role !== 'GK') lines.push(`${m.stats[best.team].shots} shots`);
  return {
    name: best.name,
    num: best.num,
    team: best.team,
    teamName: game.teams[best.team].name,
    line: lines.join(' \u00b7 ') || 'all-action display',
  };
}

export function possessionPct(game) {
  const m = game.match;
  const total = m.stats[0].poss + m.stats[1].poss;
  if (total < 0.1) return [50, 50];
  const a = Math.round((m.stats[0].poss / total) * 100);
  return [a, 100 - a];
}

export function updateMatch(game, dt) {
  const m = game.match;
  const ball = game.ball;

  // Possession meter (used by the HUD and the stats screen).
  const owner = ball.owner;
  if (owner) {
    m.possessionTeam = owner.team;
  } else {
    let bestD = 4.5;
    for (const team of game.teams) {
      for (const p of team.players) {
        const d = Math.hypot(p.x - ball.x, p.z - ball.z);
        if (d < bestD) {
          bestD = d;
          m.possessionTeam = team.id;
        }
      }
    }
  }
  if (game.mode === 'play') m.stats[m.possessionTeam].poss += dt;

  // Team press meter: fills while the team is chasing the ball.
  for (const team of game.teams) {
    const chasing = owner ? owner.team !== team.id : true;
    const target = chasing ? 92 : 18;
    m.press[team.id] += (target - m.press[team.id]) * Math.min(1, dt * 1.3);
    m.press[team.id] = Math.max(0, Math.min(100, m.press[team.id]));
  }

  if (game.mode === 'play') {
    m.clock -= dt;
    m.elapsed += dt;
    checkGoal(game);
    if (m.clock <= 0) endOfHalf(game);
  } else if (game.mode === 'goal') {
    game.modeT -= dt;
    if (game.modeT <= 0) {
      const conceding = 1 - game.goalTeam;
      kickoff(game, conceding);
      if (game.audio) game.audio.whistle();
    }
  } else if (game.mode === 'halftime') {
    game.modeT -= dt;
    if (game.modeT <= 0) {
      m.half = 2;
      m.clock = 45;
      game.mode = 'play';
      kickoff(game, 1);
      game.controlled = game.teams[0].players.find((p) => p.role === 'MF');
      if (game.audio) game.audio.whistle();
    }
  } else if (game.mode === 'freekick') {
    m.freeKick = m.freeKick || { team: 0, timer: 14 };
    m.freeKick.timer -= dt;
    if (m.freeKick.timer <= 0) {
      takeFreeKick(game, true);
    }
  }

  // The crowd settles after a goal.
  if (game.hype > 0 && game.mode !== 'goal' && game.mode !== 'fulltime') {
    game.hype = Math.max(0, game.hype - dt * 0.35);
  }
  if (game.banner) {
    game.banner.life -= dt;
    if (game.banner.life <= 0) game.banner = null;
  }
}

/** A foul: the referee stops play and gives the fouled side a free kick. */
export function awardFreeKick(game, teamId, x, z) {
  const m = game.match;
  m.stats[1 - teamId].fouls++;
  const bx = Math.max(-PITCH.halfW + 6, Math.min(PITCH.halfW - 6, x));
  const bz = Math.max(3, Math.min(PITCH.farZ - 3, z));
  const ball = game.ball;

  resetBall(ball, bx, bz);
  game.mode = 'freekick';
  game.modeT = 0;
  game.hype = Math.max(game.hype, 0.25);
  m.freeKick = { team: teamId, timer: teamId === 0 ? 15 : 1.5, x: bx, z: bz, ai: teamId !== 0 };
  game.banner = null;

  const attack = game.teams[teamId];
  const defence = game.teams[1 - teamId];
  const goalX = attack.attack * PITCH.halfW;
  let dx = goalX - bx;
  let dz = PITCH.centreZ - bz;
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl;
  dz /= dl;

  // The wall: four defenders, 6 metres back, shoulder to shoulder.
  const wallX = bx + dx * 6;
  const wallZ = bz + dz * 6;
  const perpX = -dz;
  const perpZ = dx;
  const wall = defence.players.filter((p) => p.role !== 'GK').slice(0, 4);
  wall.forEach((p, i) => {
    const off = (i - (wall.length - 1) / 2) * 1.28;
    p.x = Math.max(-PITCH.halfW + 1.5, Math.min(PITCH.halfW - 1.5, wallX + perpX * off));
    p.z = Math.max(1.2, Math.min(PITCH.farZ - 1.2, wallZ + perpZ * off));
    p.vx = p.vz = 0;
    p.fx = -attack.attack;
    p.fz = 0;
    p.celebrate = 0;
    p.slideT = 0;
  });
  const gk = defence.players.find((p) => p.role === 'GK');
  gk.x = -defence.attack * (PITCH.halfW - 1.2);
  gk.z = Math.max(PITCH.centreZ - 3, Math.min(PITCH.centreZ + 3, PITCH.centreZ + (bz - PITCH.centreZ) * 0.25));
  gk.vx = gk.vz = 0;
  const spare = defence.players.find((p) => p.role === 'FW');
  if (spare) {
    spare.x = -defence.attack * 2;
    spare.z = PITCH.centreZ + 10;
  }

  // The taker and the players offering options.
  let taker = attack.players.find((p) => p.role === 'MF') || attack.players[3];
  taker.x = bx - dx * 1.35;
  taker.z = bz - dz * 1.35;
  taker.fx = dx;
  taker.fz = dz;
  taker.vx = taker.vz = 0;
  taker.slideT = 0;
  taker.stamina = Math.max(taker.stamina, 35);
  if (teamId === 0) {
    game.controlled = taker;
  } else {
    // An opponent's free kick: the human keeps a Pelangi shirt and waits in the wall.
    let best = null;
    let bestD = Infinity;
    for (const p of game.teams[0].players) {
      if (p.role === 'GK') continue;
      const d = Math.hypot(p.x - bx, p.z - bz);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) game.controlled = best;
  }
  const other = attack.players.find((p) => p.role === 'FW');
  if (other) {
    other.x = Math.max(-PITCH.halfW + 3, Math.min(PITCH.halfW - 3, goalX - attack.attack * 9));
    other.z = PITCH.centreZ + (bz > PITCH.centreZ ? -6 : 6);
    other.vx = other.vz = 0;
  }
  for (const p of attack.players) {
    if (p === taker || p === other || p.role === 'GK') continue;
    p.x = bx - dx * 7 + (p.team === 0 ? 4 : -4) * 0.4;
    p.z = Math.max(3, Math.min(PITCH.farZ - 3, bz + (p.num % 2 === 0 ? 6 : -6)));
    p.vx = p.vz = 0;
  }

  game.aimPreview = { x: goalX, z: PITCH.centreZ };
  if (game.audio) game.audio.whistleShort();
}

export function takeFreeKick(game, auto = false) {
  if (game.mode !== 'freekick') return;
  const m = game.match;
  const teamId = m.freeKick ? m.freeKick.team : 0;
  const team = game.teams[teamId];
  let taker = game.controlled && game.controlled.team === teamId ? game.controlled : null;
  if (!taker) {
    let best = null;
    let bestD = Infinity;
    for (const p of team.players) {
      if (p.role === 'GK') continue;
      const d = Math.hypot(p.x - game.ball.x, p.z - game.ball.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    taker = best || team.players[3];
  }
  const goalX = team.attack * PITCH.halfW;
  const defaultAim = { x: goalX - team.attack * 0.6, z: PITCH.centreZ + (teamId === 0 ? 0 : (game.ball.z > PITCH.centreZ ? -2.5 : 2.5)) };
  const aim = teamId === 0 && game.aimPreview ? game.aimPreview : defaultAim;
  const dist = Math.hypot(goalX - aim.x, 22 - aim.z);
  const shoot = auto || dist < 26;
  m.stats[team.id].shots += shoot ? 1 : 0;
  if (game.ball) {
    game.ball.x = taker ? taker.x + taker.fx * 0.8 : game.ball.x;
    game.ball.z = taker ? taker.z + taker.fz * 0.8 : game.ball.z;
  }
  kickBall(game, taker, aim.x, aim.z, {
    speed: shoot ? 30 : 24,
    lift: shoot ? 5.6 : 3.2,
    curl: game.freeKickCurl || 0,
    pass: !shoot,
    target: null,
  });
  game.mode = 'play';
  game.modeT = 0;
  m.freeKick = null;
  game.aimPreview = null;
  if (game.audio) game.audio.kick();
}

