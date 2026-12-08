// players.js — both teams: original kits and names, movement, stamina, pressing, AI runs,
// goalkeepers, slide tackles, mud spray and the 2.5D sprite drawing.
import { PITCH, project } from './pitch.js';
import { BALL_R, kickBall, stickBall, drawPassArc } from './ball.js';

const TEAM_BLUEPRINT = [
  {
    name: 'PELANGI FC',
    short: 'PELANGI',
    player: 'Pelangi',
    color: '#ff7a1a',
    dark: '#cc5807',
    accent: '#ffe28a',
    shorts: '#1d2440',
    socks: '#ff7a1a',
    gkColor: '#f5e04a',
    attack: 1,
    players: [
      { num: 1, name: 'Raka Wijaya', role: 'GK' },
      { num: 4, name: 'Bima Saputra', role: 'DF' },
      { num: 5, name: 'Cakra Pratama', role: 'DF' },
      { num: 8, name: 'Arif Nugraha', role: 'MF' },
      { num: 9, name: 'Dewa Mahendra', role: 'FW' },
    ],
  },
  {
    name: 'PETIR UNITED',
    short: 'PETIR',
    player: 'Petir',
    color: '#25397a',
    dark: '#16244f',
    accent: '#9adcff',
    shorts: '#0f1730',
    socks: '#25397a',
    gkColor: '#b8f0d4',
    attack: -1,
    players: [
      { num: 12, name: 'Yoga Pradana', role: 'GK' },
      { num: 3, name: 'Gilang Ramadhan', role: 'DF' },
      { num: 6, name: 'Hendra Kusuma', role: 'DF' },
      { num: 7, name: 'Iwan Setiawan', role: 'MF' },
      { num: 10, name: 'Joko Susilo', role: 'FW' },
    ],
  },
];

const SKINS = ['#efc39b', '#d8a173', '#b9794c', '#8a5535', '#f2d0ac'];
const HAIR = ['#181310', '#2a1d14', '#4a2f1b', '#120f0d', '#5a3a22'];

function baseSpot(attack, role, index) {
  const left = -attack;
  if (role === 'GK') return { x: left * 27.5, z: PITCH.centreZ };
  if (role === 'DF') return { x: left * 13, z: index === 0 ? 12 : 32 };
  if (role === 'MF') return { x: attack * 2.5, z: PITCH.centreZ };
  return { x: attack * 16, z: PITCH.centreZ };
}

export function createTeams() {
  return TEAM_BLUEPRINT.map((blue, ti) => {
    const team = {
      id: ti,
      name: blue.name,
      short: blue.short,
      player: blue.player,
      color: blue.color,
      dark: blue.dark,
      accent: blue.accent,
      shorts: blue.shorts,
      socks: blue.socks,
      gkColor: blue.gkColor,
      attack: blue.attack,
      goals: 0,
      players: [],
    };
    let dfIndex = 0;
    blue.players.forEach((spec, i) => {
      const spot = baseSpot(blue.attack, spec.role, dfIndex);
      if (spec.role === 'DF') dfIndex++;
      team.players.push({
        team: ti,
        role: spec.role,
        num: spec.num,
        name: spec.name,
        x: spot.x,
        z: spot.z,
        homeX: spot.x,
        homeZ: spot.z,
        vx: 0,
        vz: 0,
        fx: blue.attack,
        fz: 0,
        speed: 0,
        stamina: 100,
        sprinting: false,
        animT: i * 0.7,
        skin: SKINS[(i + ti * 2) % SKINS.length],
        hair: HAIR[(i * 3 + ti) % HAIR.length],
        kickCd: 0,
        tackleCd: 0,
        pressT: 0,
        slideT: 0,
        slideCd: 0,
        diveT: 0,
        diveDir: 0,
        celebrate: 0,
        decisionT: 0.4 + i * 0.15,
        wander: i * 1.7 + ti * 2.3,
        saving: false,
      });
    });
    return team;
  });
}

export function resetPositions(teams) {
  for (const team of teams) {
    for (const p of team.players) {
      p.x = p.homeX;
      p.z = p.homeZ;
      p.vx = 0;
      p.vz = 0;
      p.speed = 0;
      p.fx = team.attack;
      p.fz = 0;
      p.stamina = 100;
      p.slideT = 0;
      p.slideCd = 0;
      p.diveT = 0;
      p.celebrate = 0;
      p.kickCd = 0;
      p.pressT = 0;
      p.decisionT = 0.5;
    }
  }
}

function nearestOpponent(team, p) {
  let best = null;
  let bestD = Infinity;
  for (const other of team.players) {
    if (other === p) continue;
    const d = Math.hypot(other.x - p.x, other.z - p.z);
    if (d < bestD) {
      bestD = d;
      best = other;
    }
  }
  return { player: best, dist: bestD };
}

function teamHasBall(game, team) {
  return !!game.ball.owner && game.ball.owner.team === team.id;
}

export function nearestToBall(team, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of team.players) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.z - ball.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function setSeek(p, tx, tz, speed, sprint) {
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.12) {
    p.wantSpeed = 0;
    return;
  }
  const s = Math.min(speed, d * 5);
  p.wantVX = (dx / d) * s;
  p.wantVZ = (dz / d) * s;
  p.wantSpeed = s;
  p.sprinting = sprint;
}

function formationShift(game, team) {
  const b = game.ball;
  const forward = (b.x - 0) * 0.3;
  return { x: forward, z: (b.z - PITCH.centreZ) * 0.28 };
}

function gkBehaviour(game, team, gk) {
  const ball = game.ball;
  const goalX = -team.attack * (PITCH.halfW - 1.1);
  const targetZ = Math.min(PITCH.centreZ + 3.4, Math.max(PITCH.centreZ - 3.4, ball.z));
  const rush = Math.abs(ball.x - goalX) < 12 && Math.abs(ball.z - PITCH.centreZ) < 10 && ball.y < 1.6;
  const targetX = rush ? goalX + team.attack * 3.2 : goalX;
  setSeek(gk, targetX, targetZ, gk.slideT > 0 ? 0 : 5.6, false);
  gk.fx = team.attack;
  gk.fz = 0;

  // Dive when a shot is on target.
  const closing = team.attack * (ball.vx || 0) < -6;
  if (!gk.diveT && closing && Math.abs(ball.x - goalX) < 20) {
    const travel = Math.abs(ball.x - goalX);
    const timeToLine = travel / Math.max(4, Math.abs(ball.vx));
    const predZ = ball.z + ball.vz * timeToLine;
    if (Math.abs(predZ - PITCH.centreZ) < 5.2 && ball.y < 2.8 && gk.diveCd <= 0) {
      gk.diveT = 0.62;
      gk.diveDir = Math.sign(predZ - gk.z) || 1;
      gk.diveCd = 1.2;
      gk.z += gk.diveDir * 0.9;
    }
  }
}

function carrierAI(game, team, p, dt) {
  // Dribble goalwards and occasionally release the ball.
  const goalX = team.attack * (PITCH.halfW - 1);
  const goalZ = PITCH.centreZ;
  const distGoal = Math.hypot(goalX - p.x, goalZ - p.z);
  const pressure = nearestOpponent(team === game.teams[0] ? game.teams[1] : game.teams[0], p).dist;
  const speed = p.stamina > 20 ? 8.4 : 6.4;
  const laneZ = Math.min(34, Math.max(10, p.z + Math.sin(p.wander + game.match.elapsed * 0.9) * 1.6));
  setSeek(p, goalX - team.attack * 1.5, laneZ, speed, p.stamina > 35);

  p.decisionT -= dt;
  if (p.decisionT > 0) return;
  p.decisionT = 0.5 + game.rng() * 0.5;

  if (distGoal < 17 && game.rng() < 0.65) {
    const aimZ = PITCH.centreZ + (game.rng() - 0.5) * 6.4;
    kickBall(game, p, goalX, aimZ, {
      speed: 29,
      lift: 4.2 + game.rng() * 3.2,
      curl: (game.rng() - 0.5) * 1.1,
    });
    game.match.stats[team.id].shots++;
    return;
  }
  if (pressure < 4.2 && game.rng() < 0.75) {
    const target = bestPassTarget(game, team, p);
    if (target) {
      const d = Math.hypot(target.x - p.x, target.z - p.z);
      kickBall(game, p, target.x + target.fx * 1.2, target.z + target.fz * 1.2, {
        speed: Math.min(26, 12 + d * 1.15),
        lift: 0.7 + d * 0.045,
        pass: true,
        target,
      });
      target.decisionT = 0;
    }
  }
}

function bestPassTarget(game, team, p) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of team.players) {
    if (mate === p || mate.role === 'GK') continue;
    const d = Math.hypot(mate.x - p.x, mate.z - p.z);
    if (d < 3.5 || d > 30) continue;
    const forward = (mate.x - p.x) * team.attack;
    const opp = nearestOpponent(team === game.teams[0] ? game.teams[1] : game.teams[0], mate).dist;
    const score = forward * 1.1 + opp * 0.9 - d * 0.22;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function attackRun(game, team, p) {
  const ball = game.ball;
  const shift = formationShift(game, team);
  const t = game.match.elapsed;
  if (p.role === 'FW') {
    const tx = Math.min(PITCH.halfW - 5, ball.x + team.attack * 9, p.homeX + team.attack * 4);
    const tz = PITCH.centreZ + Math.sin(t * 0.8 + p.wander) * 9.5;
    setSeek(p, tx, tz, 7.4, Math.hypot(tx - p.x, tz - p.z) > 8 && p.stamina > 35);
  } else if (p.role === 'MF') {
    const tx = ball.x - team.attack * 5 + shift.x * 0.4;
    const tz = ball.z + Math.sin(t * 0.7 + p.wander) * 5;
    setSeek(p, tx, tz, 6.9, false);
  } else {
    const tx = p.homeX + shift.x * 0.35;
    const tz = p.homeZ + shift.z;
    setSeek(p, tx, tz, 6.7, false);
  }
}

function defend(game, team, p, nearest, second) {
  const ball = game.ball;
  const shift = formationShift(game, team);
  const pressBoost = 1 + (game.match.press[team.id] / 100) * 0.35;
  if (p === nearest) {
    setSeek(p, ball.x, ball.z, 7.2 * pressBoost, p.stamina > 28);
    // Slide tackle when the ball is just out of reach.
    if (p.slideCd <= 0 && ball.owner && ball.owner.team !== team.id) {
      const d = Math.hypot(p.x - ball.x, p.z - ball.z);
      if (d > 1.1 && d < 3.2 && game.rng() < 0.5 && p.stamina > 18) {
        p.slideT = 0.42;
        p.slideCd = 2.2;
        p.stamina = Math.max(0, p.stamina - 9);
        p.slideDirX = (ball.x - p.x) / Math.max(0.1, d);
        p.slideDirZ = (ball.z - p.z) / Math.max(0.1, d);
        spawnMud(game, p.x, p.z, -p.slideDirX, -p.slideDirZ, 12);
        if (game.audio) game.audio.slide();
      }
    }
  } else if (p === second) {
    setSeek(p, ball.x - team.attack * 3.5, ball.z + 2.5, 6.8, false);
  } else {
    const mark = nearestOpponent(team === game.teams[0] ? game.teams[1] : game.teams[0], p).player;
    const tx = p.homeX + shift.x * 0.55;
    const tz = p.homeZ + shift.z * 0.9;
    if (mark && Math.hypot(mark.x - p.x, mark.z - p.z) < 16) {
      setSeek(p, tx * 0.45 + (mark.x + team.attack * 1.6) * 0.55, tz * 0.4 + mark.z * 0.6, 6.6, false);
    } else {
      setSeek(p, tx, tz, 6.6, false);
    }
  }
}

export function updatePlayers(game, dt) {
  // A free kick is a set piece: everyone holds their place until the ball is struck.
  if (game.mode === 'freekick') return;
  const ball = game.ball;
  const controlled = game.controlled;
  const teams = game.teams;

  for (const team of teams) {
    for (const p of team.players) {
      p.kickCd = Math.max(0, p.kickCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.slideCd = Math.max(0, (p.slideCd || 0) - dt);
      p.diveCd = Math.max(0, (p.diveCd || 0) - dt);
      p.slideT = Math.max(0, p.slideT - dt);
      p.diveT = Math.max(0, p.diveT - dt);
      p.celebrate = Math.max(0, p.celebrate - dt);
      p.wantVX = 0;
      p.wantVZ = 0;
      p.sprinting = false;
    }
  }

  for (const team of teams) {
    const nearest = nearestToBall(team, ball);
    let second = null;
    let secondD = Infinity;
    for (const p of team.players) {
      if (p === nearest || p.role === 'GK') continue;
      const d = Math.hypot(p.x - ball.x, p.z - ball.z);
      if (d < secondD) {
        secondD = d;
        second = p;
      }
    }
    const hasBall = teamHasBall(game, team);

    for (const p of team.players) {
      if (p === controlled) continue;
      if (p.role === 'GK') {
        gkBehaviour(game, team, p);
        continue;
      }
      if (ball.owner === p) {
        carrierAI(game, team, p, dt);
      } else if (hasBall) {
        attackRun(game, team, p);
      } else {
        defend(game, team, p, nearest, second);
      }
    }
  }

  // The player you control: input drives them, unless the whistle went.
  if (controlled) {
    const p = controlled;
    if (game.canControl && game.canControl()) {
      let ax = game.input.axisX();
      let az = game.input.axisZ();
      const len = Math.hypot(ax, az);
      if (len > 0.01) {
        ax /= len;
        az /= len;
        const sprint = game.input.isDown('ShiftLeft') || game.input.isDown('ShiftRight');
        p.sprinting = sprint && p.stamina > 3;
        const base = p.role === 'GK' ? 6.4 : 7.1;
        const speed = p.sprinting ? base * 1.4 : base;
        p.wantVX = ax * speed;
        p.wantVZ = az * speed;
        p.wantSpeed = speed;
      }
    }
    if (!p.sprinting) p.sprinting = false;
  }

  // Integrate movement.
  for (const team of teams) {
    for (const p of team.players) {
      if (p.slideT > 0) {
        const sp = 8.2;
        p.vx = p.slideDirX * sp;
        p.vz = p.slideDirZ * sp;
        if (game.rng() < dt * 26) spawnMud(game, p.x, p.z, -p.slideDirX, -p.slideDirZ, 1);
      } else {
        const accel = p.wantSpeed > (Math.hypot(p.vx, p.vz) || 0) ? 12 : 16;
        p.vx += ((p.wantVX || 0) - p.vx) * Math.min(1, accel * dt);
        p.vz += ((p.wantVZ || 0) - p.vz) * Math.min(1, accel * dt);
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.speed = Math.hypot(p.vx, p.vz);
      p.animT += dt * (0.6 + p.speed * 0.16);

      if (p.speed > 0.5) {
        const targetFx = p.vx / p.speed;
        const targetFz = p.vz / p.speed;
        p.fx += (targetFx - p.fx) * Math.min(1, dt * 12);
        p.fz += (targetFz - p.fz) * Math.min(1, dt * 12);
        const fl = Math.hypot(p.fx, p.fz) || 1;
        p.fx /= fl;
        p.fz /= fl;
      }

      // Sprinting burns stamina; standing still refills it.
      if (p.sprinting && p.speed > 1) {
        p.stamina = Math.max(0, p.stamina - 21 * dt);
        if (p.stamina < 1) p.sprinting = false;
      } else {
        p.stamina = Math.min(100, p.stamina + (p.speed < 1 ? 17 : 10) * dt);
      }

      p.x = Math.min(PITCH.halfW - 1.1, Math.max(-PITCH.halfW + 1.1, p.x));
      p.z = Math.min(PITCH.farZ - 0.9, Math.max(0.9, p.z));
    }
  }

  // Soft separation so bodies do not stack up.
  for (let i = 0; i < teams[0].players.length; i++) {
    for (let j = 0; j < teams[1].players.length; j++) {
      pushApart(teams[0].players[i], teams[1].players[j]);
    }
  }
  for (const team of teams) {
    for (let i = 0; i < team.players.length; i++) {
      for (let j = i + 1; j < team.players.length; j++) {
        pushApart(team.players[i], team.players[j]);
      }
    }
  }

  handleBallControl(game, dt);
}

function pushApart(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  if (d > 0.001 && d < 0.95) {
    const push = (0.95 - d) / 2;
    const nx = dx / d;
    const nz = dz / d;
    a.x -= nx * push;
    a.z -= nz * push;
    b.x += nx * push;
    b.z += nz * push;
  }
}

function handleBallControl(game, dt) {
  const ball = game.ball;
  const teams = game.teams;

  if (ball.owner) {
    const owner = ball.owner;
    stickBall(ball, owner);
    owner.decisionT -= dt;

    for (const team of teams) {
      if (team.id === owner.team) continue;
      for (const p of team.players) {
        if (p.tackleCd > 0) continue;
        const d = Math.hypot(p.x - ball.x, p.z - ball.z);
        const reach = p.slideT > 0 ? 1.9 : 1.25;
        if (d > reach) continue;
        p.pressT += dt * (p.slideT > 0 ? 2.6 : 1);
        if (p.pressT < 0.3) continue;
        p.pressT = 0;
        p.tackleCd = 0.9;
        const foulChance = p.slideT > 0 ? 0.42 : 0.14;
        if (game.rng() < foulChance) {
          if (game.foul) game.foul(owner.team, ball.x, ball.z);
          return;
        }
        if (game.rng() < 0.62) {
          ball.owner = p;
          ball.kickLock = 0.35;
          stickBall(ball, p);
          p.stamina = Math.max(0, p.stamina - 5);
          spawnMud(game, p.x, p.z, p.fx, p.fz, 6);
          if (game.audio) game.audio.tackle();
          return;
        }
      }
    }
    return;
  }

  if (ball.kickLock > 0) return;

  for (const team of teams) {
    for (const p of team.players) {
      const d = Math.hypot(p.x - ball.x, p.z - ball.z);
      const reach = p.role === 'GK' ? (p.diveT > 0 ? 2.7 : 1.9) : 1.15;
      if (d > reach || ball.y > (p.role === 'GK' ? 2.7 : 1.9)) continue;
      if (p.role === 'GK' && Math.abs(p.x) > PITCH.halfW - 10) {
        const onTarget = Math.abs(ball.z - PITCH.centreZ) < 6;
        if (onTarget && game.match) game.match.stats[p.team].saves++;
        ball.owner = p;
        ball.kickLock = 0.2;
        p.decisionT = 1.1;
        stickBall(ball, p);
        if (game.audio) game.audio.catchBall();
        return;
      }
      ball.owner = p;
      ball.kickLock = 0.28;
      p.decisionT = 0.5;
      stickBall(ball, p);
      if (game.audio) game.audio.touch();
      return;
    }
  }
}

// ---------------------------------------------------------------- particles

export function spawnMud(game, x, z, dirX, dirZ, n = 8) {
  if (!game.particles) game.particles = [];
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(dirZ, dirX) + (game.rng() - 0.5) * 1.5;
    const sp = 1.2 + game.rng() * 4.6;
    game.particles.push({
      x,
      z,
      y: 0.05 + game.rng() * 0.2,
      vx: Math.cos(a) * sp,
      vz: Math.sin(a) * sp,
      vy: 1.4 + game.rng() * 3.4,
      life: 0.35 + game.rng() * 0.55,
      max: 0.9,
      size: 1.4 + game.rng() * 3.2,
      color: game.rng() < 0.65 ? '#5a3a1e' : '#3c5a2c',
      kind: 'mud',
    });
  }
}

export function spawnSplash(game, x, z, n = 6) {
  if (!game.particles) game.particles = [];
  for (let i = 0; i < n; i++) {
    const a = game.rng() * Math.PI * 2;
    const sp = 0.6 + game.rng() * 2.4;
    game.particles.push({
      x,
      z,
      y: 0.05,
      vx: Math.cos(a) * sp,
      vz: Math.sin(a) * sp,
      vy: 1.2 + game.rng() * 2.6,
      life: 0.3 + game.rng() * 0.4,
      max: 0.7,
      size: 1 + game.rng() * 2.4,
      color: '#d8eef4',
      kind: 'water',
    });
  }
}

export function updateParticles(game, dt) {
  const ps = game.particles || [];
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.life -= dt;
    if (p.life <= 0) {
      ps.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.y += p.vy * dt;
    p.vy -= 14 * dt;
    if (p.y < 0.02) {
      p.y = 0.02;
      p.vx *= 0.6;
      p.vz *= 0.6;
      p.vy = 0;
    }
  }
}

export function drawParticles(ctx, game) {
  const ps = game.particles || [];
  for (const p of ps) {
    const s = project(p.x, p.z, p.y);
    const a = Math.min(1, p.life / (p.max * 0.6));
    ctx.fillStyle = p.color;
    ctx.globalAlpha = a * 0.85;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(1, p.size * s.scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- drawing

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawPlayer(ctx, game, p) {
  const team = game.teams[p.team];
  const feet = project(p.x, p.z, 0);
  const hipProj = project(p.x, p.z, 1.0);
  const h = Math.max(14, feet.y - hipProj.y) * 1.8; // full sprite height in px
  const dir = p.fx >= 0 ? 1 : -1;
  const controlled = game.controlled === p;
  const isGK = p.role === 'GK';
  const kit = isGK ? team.gkColor : team.color;
  const trim = isGK ? team.dark : team.accent;

  // Ground shadow.
  ctx.fillStyle = 'rgba(7,28,20,0.36)';
  ctx.beginPath();
  ctx.ellipse(feet.x, feet.y + 1, h * 0.22, h * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wet reflection smear.
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.ellipse(feet.x + dir * h * 0.02, feet.y + h * 0.13, h * 0.16, h * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(feet.x, feet.y);
  if (p.slideT > 0) {
    ctx.rotate(dir * 0.9);
    ctx.translate(0, h * 0.06);
  }
  if (p.diveT > 0) {
    // A diving keeper lifts off the turf as well as tipping over.
    const dive = 1 - p.diveT / 0.62;
    ctx.translate(0, -Math.sin(dive * Math.PI * 0.92) * h * 0.17);
    ctx.rotate(dir * dive * 1.15 * (p.diveDir || 1) * dir);
  }
  if (p.celebrate > 0) {
    ctx.translate(0, -Math.abs(Math.sin((0.9 - p.celebrate) * 14)) * h * 0.05);
  }

  const ph = p.animT * 8.5;
  const stride = Math.min(1, p.speed / 7);
  const swing = Math.sin(ph) * stride;
  const swing2 = Math.sin(ph + Math.PI) * stride;

  // Legs.
  const hipY = -h * 0.46;
  const sockH = h * 0.16;
  for (const [sgn, sw] of [[-1, swing], [1, swing2]]) {
    const footX = sgn * h * 0.05 + sw * h * 0.14;
    const lift = Math.max(0, sw) * h * 0.05;
    ctx.strokeStyle = team.shorts;
    ctx.lineWidth = h * 0.085;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sgn * h * 0.045, hipY);
    ctx.lineTo(footX, -sockH - lift);
    ctx.stroke();
    ctx.strokeStyle = team.socks;
    ctx.lineWidth = h * 0.062;
    ctx.beginPath();
    ctx.moveTo(footX * 0.92, -sockH * 2.1 - lift);
    ctx.lineTo(footX, -sockH * 0.35 - lift);
    ctx.stroke();
    // Boot.
    ctx.fillStyle = '#16181c';
    ctx.beginPath();
    ctx.ellipse(footX + dir * h * 0.018, -lift, h * 0.058, h * 0.03, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Torso.
  const torsoTop = -h * 0.79;
  const torsoH = h * 0.36;
  const torsoW = h * 0.19;
  ctx.fillStyle = kit;
  roundRect(ctx, -torsoW, torsoTop, torsoW * 2, torsoH, h * 0.05);
  ctx.fill();
  // Sleeve / collar trim.
  ctx.fillStyle = trim;
  ctx.fillRect(-torsoW, torsoTop + torsoH * 0.08, torsoW * 2, h * 0.022);
  ctx.fillStyle = team.shorts;
  ctx.fillRect(-torsoW, torsoTop + torsoH * 0.86, torsoW * 2, h * 0.04);

  // Number on the chest.
  ctx.fillStyle = p.team === 0 ? '#2a1300' : '#eaf6ff';
  ctx.font = `bold ${Math.round(h * 0.15)}px "Arial Black", "DejaVu Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, torsoTop + torsoH * 0.5);

  // Arms.
  const shoulderY = torsoTop + h * 0.05;
  if (p.diveT > 0) {
    // Reaching for the corner: both arms and gloves stretch toward the ball.
    const reach = h * 0.34 * (p.diveDir || 1) * dir;
    for (const sgn of [-1, 1]) {
      ctx.strokeStyle = kit;
      ctx.lineWidth = h * 0.072;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sgn * torsoW * 0.7, shoulderY + h * 0.02);
      ctx.lineTo(reach, shoulderY - h * 0.09 + sgn * h * 0.03);
      ctx.stroke();
      ctx.fillStyle = '#f2f6f8';
      ctx.beginPath();
      ctx.arc(reach + Math.sign(reach || 1) * h * 0.02, shoulderY - h * 0.09 + sgn * h * 0.03, h * 0.042, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.celebrate > 0) {
    for (const sgn of [-1, 1]) {
      ctx.strokeStyle = kit;
      ctx.lineWidth = h * 0.07;
      ctx.beginPath();
      ctx.moveTo(sgn * torsoW, shoulderY + h * 0.02);
      ctx.lineTo(sgn * h * 0.2, torsoTop - h * 0.16);
      ctx.stroke();
      ctx.fillStyle = p.skin;
      ctx.beginPath();
      ctx.arc(sgn * h * 0.21, torsoTop - h * 0.18, h * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const armSwing = -swing * h * 0.12;
    ctx.strokeStyle = kit;
    ctx.lineWidth = h * 0.07;
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.9, shoulderY + h * 0.03);
    ctx.lineTo(-torsoW * 1.15 - armSwing * 0.2, shoulderY + h * 0.2 + armSwing);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(torsoW * 0.9, shoulderY + h * 0.03);
    ctx.lineTo(torsoW * 1.15 + armSwing * 0.2, shoulderY + h * 0.2 - armSwing);
    ctx.stroke();
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(-torsoW * 1.15 - armSwing * 0.2, shoulderY + h * 0.2 + armSwing, h * 0.032, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(torsoW * 1.15 + armSwing * 0.2, shoulderY + h * 0.2 - armSwing, h * 0.032, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head.
  const headR = h * 0.1;
  const headY = torsoTop - headR * 0.9;
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.arc(0, headY - headR * 0.2, headR * 1.02, Math.PI * 1.02, Math.PI * 2.02);
  ctx.fill();

  // GK gloves.
  if (isGK) {
    ctx.fillStyle = '#f2f6f8';
    ctx.beginPath();
    ctx.arc(dir * torsoW * 1.2, shoulderY + h * 0.2, h * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Stamina bar under the sprite.
  const barW = Math.max(18, Math.min(34, h * 0.4));
  const barY = feet.y + 8;
  ctx.fillStyle = 'rgba(6,24,18,0.55)';
  roundRect(ctx, feet.x - barW / 2, barY, barW, 3.4, 1.7);
  ctx.fill();
  const st = p.stamina / 100;
  ctx.fillStyle = st > 0.55 ? '#67e08d' : st > 0.25 ? '#ffd24a' : '#ff5a4a';
  roundRect(ctx, feet.x - barW / 2, barY, barW * st, 3.4, 1.7);
  ctx.fill();

  // Controlled player marker: a bright chip floating just above the head.
  if (controlled) {
    const bob = Math.sin(game.time * 5) * 2;
    const topY = feet.y - h * 0.94 - 12 + bob;
    ctx.strokeStyle = 'rgba(255,246,190,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(feet.x, feet.y + 2, h * 0.24, h * 0.08, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(10,24,20,0.55)';
    ctx.beginPath();
    ctx.moveTo(feet.x - 8, topY - 12);
    ctx.lineTo(feet.x + 8, topY - 12);
    ctx.lineTo(feet.x, topY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe45c';
    ctx.beginPath();
    ctx.moveTo(feet.x - 7, topY - 14);
    ctx.lineTo(feet.x + 7, topY - 14);
    ctx.lineTo(feet.x, topY - 2);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawPlayers(ctx, game) {
  const all = [];
  for (const team of game.teams) for (const p of team.players) all.push(p);
  all.sort((a, b) => b.z - a.z);
  for (const p of all) drawPlayer(ctx, game, p);
}

export function drawAimArc(ctx, game) {
  const aim = game.aimPreview;
  if (!aim) return;
  const ball = game.ball;
  const start = project(ball.x, ball.z, ball.y + 0.1);
  const end = project(aim.x, aim.z, 0.25);
  const team = game.controlled ? game.controlled.team : 0;
  const color = team === 0 ? 'rgba(255,214,110,' : 'rgba(150,210,255,';
  const lift = Math.min(78, 26 + Math.hypot(aim.x - ball.x, aim.z - ball.z) * 2.4);
  const bend = (game.mode === 'freekick' ? game.freeKickCurl || 0 : 0) * 120;
  const cpX = (start.x + end.x) / 2 + bend;
  ctx.save();
  ctx.lineWidth = 3.4;
  ctx.setLineDash([]);
  ctx.strokeStyle = `${color}0.24)`;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.quadraticCurveTo(cpX, Math.min(start.y, end.y) - lift, end.x, end.y);
  ctx.stroke();
  ctx.setLineDash([8, 9]);
  ctx.shadowColor = team === 0 ? 'rgba(255,206,90,0.9)' : 'rgba(130,200,255,0.9)';
  ctx.shadowBlur = 8;
  ctx.strokeStyle = `${color}0.92)`;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.quadraticCurveTo(cpX, Math.min(start.y, end.y) - lift, end.x, end.y);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.setLineDash([]);
  // Crosshair at the aim point.
  ctx.strokeStyle = `${color}0.95)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(end.x, end.y, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(end.x - 20, end.y);
  ctx.lineTo(end.x - 6, end.y);
  ctx.moveTo(end.x + 6, end.y);
  ctx.lineTo(end.x + 20, end.y);
  ctx.stroke();
  ctx.restore();
}

export { drawPassArc };
