// pitch.js — the stadium: perspective projection, the wet pitch, goals, rain and the crowd.
// Everything in the game's world is described on a flat plane (x across, z into the screen)
// plus a height (y), and projected through one fixed pinhole-style camera on the near touchline.

export const W = 1280;
export const H = 800;

export const PITCH = {
  halfW: 32,
  farZ: 44,
  nearZ: 0,
  centreZ: 22,
  goalHalfWidth: 4,
  goalHeight: 2.4,
  goalDepth: 2.6,
  boxDepth: 8,
  boxHalfWidth: 13,
  sixDepth: 4,
  sixHalfWidth: 7,
  circleR: 6,
};

// Screen-space camera. f(z) shrinks with depth: 1 at the near line, ~0.29 at the far line.
const VIEW = { horizon: 150, nearY: 710, depth0: 18, scaleX: 19.2, scaleH: 72 };

export const camera = { zoom: 1, fx: W / 2, fy: 420 };

export function setCameraZoom(zoom, fx = W / 2, fy = 420) {
  camera.zoom = zoom;
  camera.fx = fx;
  camera.fy = fy;
}

export function resetCamera() {
  setCameraZoom(1, W / 2, 420);
}

/** Project a world point to the screen. h is height above the pitch in metres. */
export function project(x, z, h = 0) {
  const depth = VIEW.depth0 + Math.max(-6, z);
  const f = VIEW.depth0 / depth;
  const baseY = VIEW.horizon + (VIEW.nearY - VIEW.horizon) * f;
  const bx = W / 2 + x * VIEW.scaleX * f;
  const by = baseY - h * VIEW.scaleH * f;
  return {
    x: camera.fx + (bx - camera.fx) * camera.zoom,
    y: camera.fy + (by - camera.fy) * camera.zoom,
    f,
    scale: f * camera.zoom,
  };
}

/** Screen point back onto the pitch plane (used for mouse aiming). */
export function unproject(sx, sy) {
  const bx = camera.fx + (sx - camera.fx) / camera.zoom;
  const by = camera.fy + (sy - camera.fy) / camera.zoom;
  const f = (by - VIEW.horizon) / (VIEW.nearY - VIEW.horizon);
  const safe = Math.min(1.5, Math.max(0.16, f));
  return {
    x: (bx - W / 2) / (VIEW.scaleX * safe),
    z: VIEW.depth0 * (1 / safe - 1),
  };
}

/** Pixels per metre of height at a given depth — handy for pseudo-3D sizes. */
export function heightScale(z) {
  return VIEW.scaleH * (VIEW.depth0 / (VIEW.depth0 + Math.max(-6, z)));
}

// ---------------------------------------------------------------- helpers

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poly(ctx, pts, fillStyle) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (fillStyle !== undefined) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
}

function line(ctx, x1, z1, x2, z2, stroke, width = 2) {
  const a = project(x1, z1);
  const b = project(x2, z2);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function worldCircle(ctx, cx, cz, r, stroke, width = 2, samples = 44) {
  ctx.beginPath();
  for (let i = 0; i <= samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    const p = project(cx + Math.cos(a) * r, cz + Math.sin(a) * r);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

// ---------------------------------------------------------------- sky

export function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 40);
  g.addColorStop(0, '#a9cfe0');
  g.addColorStop(0.55, '#d6e8f0');
  g.addColorStop(1, '#eef6f7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, VIEW.horizon + 40);

  // Soft monsoon clouds drifting slowly.
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 197 + time * 5) % (W + 420)) - 210;
    const by = 26 + ((i * 53) % 92);
    const rw = 150 + (i % 4) * 52;
    const rh = 22 + (i % 3) * 9;
    const cg = ctx.createRadialGradient(bx, by, 4, bx, by, rw * 0.5);
    cg.addColorStop(0, 'rgba(255,255,255,0.72)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(bx, by, rw * 0.5, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- crowd

const crowd = (() => {
  const rnd = seeded(20261207);
  const far = [];
  const near = [];
  const coats = ['#31404f', '#3c4b58', '#4a3c33', '#2f3b52', '#4d4a44', '#374a3a', '#5b4a3a'];
  const teamA = '#ff7a1a';
  const teamB = '#243a72';
  const skins = ['#e8b98f', '#c98d61', '#8f5d3c', '#f0c9a4', '#7a4a2f'];
  for (let i = 0; i < 900; i++) {
    const row = Math.floor(rnd() * 13);
    const y = 166 + row * 10.2 + rnd() * 4;
    const r = rnd();
    const color =
      r < 0.07 ? teamA : r < 0.14 ? teamB : coats[Math.floor(rnd() * coats.length)];
    far.push({
      x: rnd() * (W + 40) - 20,
      y,
      r: 1.6 + rnd() * 2.4,
      color,
      skin: skins[Math.floor(rnd() * skins.length)],
      phase: rnd() * Math.PI * 2,
      speed: 1.2 + rnd() * 1.6,
    });
  }
  for (let i = 0; i < 240; i++) {
    const r = rnd();
    near.push({
      x: rnd() * (W + 60) - 30,
      y: 738 + rnd() * 66,
      r: 4 + rnd() * 5,
      color: r < 0.08 ? teamA : r < 0.16 ? teamB : coats[Math.floor(rnd() * coats.length)],
      phase: rnd() * Math.PI * 2,
      speed: 1.4 + rnd() * 1.8,
    });
  }
  return { far, near };
})();

export function drawStands(ctx, time, hype = 0) {
  // Distant upper tier silhouettes give the stadium some height above the crowd.
  const upper = ctx.createLinearGradient(0, 96, 0, 168);
  upper.addColorStop(0, '#b8ccd5');
  upper.addColorStop(1, '#8ea4ae');
  ctx.fillStyle = upper;
  ctx.fillRect(0, 96, W, 74);
  ctx.fillStyle = 'rgba(50,70,80,0.3)';
  for (let r = 0; r < 7; r++) {
    for (let i = 0; i < 64; i++) {
      const x = 10 + i * 20 + (r % 2) * 8;
      ctx.beginPath();
      ctx.ellipse(x, 104 + r * 9.4, 3.4, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The main covered stand behind the far touchline.
  const stand = ctx.createLinearGradient(0, 160, 0, 300);
  stand.addColorStop(0, '#26333d');
  stand.addColorStop(1, '#18222a');
  ctx.fillStyle = stand;
  ctx.fillRect(0, 160, W, 140);
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let r = 0; r < 14; r++) {
    const y = 166 + r * 10.2;
    ctx.beginPath();
    ctx.moveTo(0, y + 6);
    ctx.lineTo(W, y + 6);
    ctx.stroke();
  }

  ctx.save();
  for (let i = 0; i < crowd.far.length; i++) {
    const p = crowd.far[i];
    const wave = hype * Math.sin(p.x * 0.012 - time * 5.2) * 7;
    const bob = Math.sin(time * p.speed + p.phase) * 1.3;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + bob + wave, p.r, p.r * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(p.x, p.y - p.r * 0.85 + bob + wave, p.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    // Arms up when the stand is celebrating: a proper monsoon wave.
    if (hype > 0.45) {
      const reach = (0.55 + 0.45 * Math.sin(p.phase + time * 3.1)) * hype;
      const baseY = p.y + bob + wave - p.r * 0.4;
      const armY = baseY - p.r * (1.6 + reach * 2.4);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, p.r * 0.44);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - p.r * 0.7, baseY);
      ctx.lineTo(p.x - p.r * 1.55, armY);
      ctx.moveTo(p.x + p.r * 0.7, baseY);
      ctx.lineTo(p.x + p.r * 1.55, armY);
      ctx.stroke();
      ctx.fillStyle = p.skin;
      ctx.beginPath();
      ctx.arc(p.x - p.r * 1.55, armY, p.r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x + p.r * 1.55, armY, p.r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Camera flashes when the crowd is up.
    if (hype > 0.45) {
      const flick = Math.sin(i * 78.233 + time * 6.7);
      if (flick > 0.9955) {
        const y = p.y + bob + wave;
        const flash = ctx.createRadialGradient(p.x, y, 1, p.x, y, 9);
        flash.addColorStop(0, 'rgba(255,255,255,0.9)');
        flash.addColorStop(0.4, 'rgba(255,248,210,0.38)');
        flash.addColorStop(1, 'rgba(255,248,210,0)');
        ctx.fillStyle = flash;
        ctx.beginPath();
        ctx.arc(p.x, y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // Far hoarding, with the stadium name in big daylight lettering.
  const board = ctx.createLinearGradient(0, 294, 0, 316);
  board.addColorStop(0, '#123a4a');
  board.addColorStop(1, '#0b2632');
  ctx.fillStyle = board;
  ctx.fillRect(0, 294, W, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = 'bold 12px "Arial Black", "DejaVu Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STADION GELORA HUJAN  \u2022  MONSOON CUP FINAL', W / 2, 305);
  ctx.fillStyle = 'rgba(255,122,26,0.9)';
  ctx.fillRect(24, 294, 120, 4);
  ctx.fillStyle = 'rgba(64,120,220,0.9)';
  ctx.fillRect(1136, 294, 120, 4);

  // Near touchline hoarding and the nearest rows of the home crowd.
  ctx.fillStyle = '#101d24';
  ctx.fillRect(0, 706, W, 94);
  ctx.fillStyle = '#0d2a35';
  ctx.fillRect(0, 706, W, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = 'bold 10px "Arial Black", "DejaVu Sans", sans-serif';
  ctx.fillText('PELANGI  \u2022  KEEP THE FAITH  \u2022  MONSOON CUP', W / 2, 716);

  ctx.save();
  for (const p of crowd.near) {
    const wave = hype * Math.sin(p.x * 0.01 - time * 5.6) * 9;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + wave + Math.sin(time * p.speed + p.phase) * 1.6, p.r, p.r * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(232,185,143,0.95)';
    ctx.beginPath();
    ctx.arc(p.x, p.y - p.r * 0.95 + wave, p.r * 0.58, 0, Math.PI * 2);
    ctx.fill();
    if (hype > 0.45) {
      const baseY = p.y + wave - p.r * 0.5;
      const armY = baseY - p.r * (2.4 + 1.6 * hype);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.4, p.r * 0.4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - p.r * 0.7, baseY);
      ctx.lineTo(p.x - p.r * 1.5, armY);
      ctx.moveTo(p.x + p.r * 0.7, baseY);
      ctx.lineTo(p.x + p.r * 1.5, armY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(232,185,143,0.95)';
      ctx.beginPath();
      ctx.arc(p.x - p.r * 1.5, armY, p.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x + p.r * 1.5, armY, p.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- pitch

/** Out-of-play surround: a wet running track and darker grass so the pitch never floats. */
export function drawSurround(ctx) {
  const ground = ctx.createLinearGradient(0, 300, 0, H);
  ground.addColorStop(0, '#16302a');
  ground.addColorStop(0.55, '#102420');
  ground.addColorStop(1, '#0a1917');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 296, W, H - 296);

  // A rain-darkened athletics track ringing the pitch.
  const outer = [
    project(-PITCH.halfW - 5.5, -4),
    project(PITCH.halfW + 5.5, -4),
    project(PITCH.halfW + 5.5, PITCH.farZ + 4),
    project(-PITCH.halfW - 5.5, PITCH.farZ + 4),
  ];
  const track = ctx.createLinearGradient(0, outer[2].y, 0, outer[0].y);
  track.addColorStop(0, '#6c3a2b');
  track.addColorStop(0.5, '#7a4430');
  track.addColorStop(1, '#5a2f24');
  poly(ctx, outer, track);
  ctx.strokeStyle = 'rgba(240,235,225,0.28)';
  ctx.lineWidth = 1.4;
  for (let lane = 1; lane <= 4; lane++) {
    const off = lane * 1.25;
    poly(ctx, [
      project(-PITCH.halfW - 5.5 + off, -4),
      project(PITCH.halfW + 5.5 - off, -4),
      project(PITCH.halfW + 5.5 - off, PITCH.farZ + 4),
      project(-PITCH.halfW - 5.5 + off, PITCH.farZ + 4),
    ]);
    ctx.stroke();
  }

  // Wet dark grass between the track and the touchlines.
  const inner = [
    project(-PITCH.halfW - 1.6, -1.4),
    project(PITCH.halfW + 1.6, -1.4),
    project(PITCH.halfW + 1.6, PITCH.farZ + 1.4),
    project(-PITCH.halfW - 1.6, PITCH.farZ + 1.4),
  ];
  poly(ctx, inner, 'rgba(30,68,48,0.95)');
}

const puddles = [
  { x: -20, z: 9, rx: 5.5, rz: 1.9 },
  { x: 4, z: 33, rx: 6.5, rz: 2.2 },
  { x: 23, z: 12, rx: 4.2, rz: 1.6 },
  { x: -9, z: 37, rx: 3.6, rz: 1.4 },
  { x: 28, z: 30, rx: 3.2, rz: 1.2 },
  { x: -27, z: 20, rx: 4.4, rz: 1.8 },
];

export function drawPitch(ctx) {
  const full = [
    project(-PITCH.halfW, PITCH.nearZ),
    project(PITCH.halfW, PITCH.nearZ),
    project(PITCH.halfW, PITCH.farZ),
    project(-PITCH.halfW, PITCH.farZ),
  ];
  // Wet grass base.
  const grass = ctx.createLinearGradient(0, full[2].y, 0, full[0].y);
  grass.addColorStop(0, '#3f8a55');
  grass.addColorStop(0.45, '#347a48');
  grass.addColorStop(1, '#2b6b3e');
  poly(ctx, full, grass);

  // Mown stripes running across the pitch.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    if (i % 2 === 0) continue;
    const x0 = -PITCH.halfW + (i / stripes) * PITCH.halfW * 2;
    const x1 = -PITCH.halfW + ((i + 1) / stripes) * PITCH.halfW * 2;
    poly(
      ctx,
      [
        project(x0, PITCH.nearZ),
        project(x1, PITCH.nearZ),
        project(x1, PITCH.farZ),
        project(x0, PITCH.farZ),
      ],
      'rgba(255,255,255,0.045)',
    );
  }

  // A bright, rain-wet sheen washing down the surface.
  const sheen = ctx.createLinearGradient(0, full[2].y, 0, full[0].y);
  sheen.addColorStop(0, 'rgba(203,230,238,0.34)');
  sheen.addColorStop(0.3, 'rgba(190,222,232,0.1)');
  sheen.addColorStop(0.72, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(1, 'rgba(214,240,246,0.2)');
  poly(ctx, full, sheen);

  // The far stand reflected in the wet surface along the far touchline.
  ctx.save();
  const refl = ctx.createLinearGradient(0, full[2].y, 0, full[2].y + 86);
  refl.addColorStop(0, 'rgba(12,30,38,0.55)');
  refl.addColorStop(0.5, 'rgba(20,46,52,0.2)');
  refl.addColorStop(1, 'rgba(20,46,52,0)');
  poly(
    ctx,
    [
      project(-PITCH.halfW, PITCH.farZ),
      project(PITCH.halfW, PITCH.farZ),
      project(PITCH.halfW, 33),
      project(-PITCH.halfW, 33),
    ],
    refl,
  );
  // A broad pool of daylight glare on the wet grass.
  const glare = ctx.createRadialGradient(760, 470, 30, 760, 470, 380);
  glare.addColorStop(0, 'rgba(240,252,255,0.16)');
  glare.addColorStop(1, 'rgba(240,252,255,0)');
  ctx.fillStyle = glare;
  ctx.fillRect(0, 300, W, 460);
  // Long, soft specular streaks following the wet turf.
  for (let i = 0; i < 7; i++) {
    const sx = 180 + i * 148;
    const sg = ctx.createLinearGradient(sx - 26, 0, sx + 26, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,0.055)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 26, 330 + (i % 3) * 40, 52, 300);
  }
  ctx.restore();

  // Puddles: pale mirrors with a soft highlight along their near edge.
  for (const p of puddles) {
    const c = project(p.x, p.z);
    const rw = p.rx * VIEW.scaleX * c.f;
    const rh = Math.max(2.5, p.rz * VIEW.scaleX * c.f * 0.34);
    const pg = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, Math.max(rw, rh));
    pg.addColorStop(0, 'rgba(236,250,255,0.72)');
    pg.addColorStop(0.6, 'rgba(199,231,242,0.42)');
    pg.addColorStop(1, 'rgba(190,224,236,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - rh * 0.25, rw * 0.82, rh * 0.45, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // Markings.
  const paint = 'rgba(246,250,250,0.86)';
  const thin = 'rgba(246,250,250,0.6)';
  const lw = 2.4;

  line(ctx, -PITCH.halfW, 0, -PITCH.halfW, PITCH.farZ, paint, lw);
  line(ctx, PITCH.halfW, 0, PITCH.halfW, PITCH.farZ, paint, lw);
  line(ctx, -PITCH.halfW, 0, PITCH.halfW, 0, paint, lw);
  line(ctx, -PITCH.halfW, PITCH.farZ, PITCH.halfW, PITCH.farZ, paint, lw);
  line(ctx, 0, 0, 0, PITCH.farZ, paint, lw);
  worldCircle(ctx, 0, PITCH.centreZ, PITCH.circleR, paint, lw);
  worldCircle(ctx, 0, PITCH.centreZ, 0.35, paint, lw * 1.2, 12);

  for (const side of [-1, 1]) {
    const gx = side * PITCH.halfW;
    const boxX = gx - side * PITCH.boxDepth;
    const sixX = gx - side * PITCH.sixDepth;
    poly(
      ctx,
      [
        project(gx, PITCH.centreZ - PITCH.boxHalfWidth),
        project(boxX, PITCH.centreZ - PITCH.boxHalfWidth),
        project(boxX, PITCH.centreZ + PITCH.boxHalfWidth),
        project(gx, PITCH.centreZ + PITCH.boxHalfWidth),
      ],
    );
    ctx.strokeStyle = paint;
    ctx.lineWidth = lw;
    ctx.stroke();
    poly(
      ctx,
      [
        project(gx, PITCH.centreZ - PITCH.sixHalfWidth),
        project(sixX, PITCH.centreZ - PITCH.sixHalfWidth),
        project(sixX, PITCH.centreZ + PITCH.sixHalfWidth),
        project(gx, PITCH.centreZ + PITCH.sixHalfWidth),
      ],
    );
    ctx.strokeStyle = paint;
    ctx.lineWidth = lw;
    ctx.stroke();
    // Penalty spot and arc.
    const spot = project(gx - side * 5.2, PITCH.centreZ);
    ctx.fillStyle = paint;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i <= 26; i++) {
      const a = -0.95 + (i / 26) * 1.9;
      const px = gx - side * 5.2 + Math.cos(a) * 5.4 * -side;
      const pz = PITCH.centreZ + Math.sin(a) * 5.4;
      const p = project(px, pz);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = thin;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Corner arcs.
    for (const cz of [0, PITCH.farZ]) {
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * (Math.PI / 2);
        const px = gx - side * Math.cos(a) * 1.1;
        const pz = cz + Math.sign(cz === 0 ? 1 : -1) * Math.sin(a) * 1.1;
        const p = project(px, pz);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = thin;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  // Corner flags.
  for (const cx of [-PITCH.halfW, PITCH.halfW]) {
    for (const cz of [0, PITCH.farZ]) {
      const base = project(cx, cz, 0);
      const top = project(cx, cz, 1.5);
      ctx.strokeStyle = 'rgba(240,245,245,0.9)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(top.x, top.y);
      ctx.stroke();
      ctx.fillStyle = '#ffb020';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(top.x + 11 * top.f * 1.6, top.y + 3);
      ctx.lineTo(top.x + 2, top.y + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// ---------------------------------------------------------------- goals

export function drawGoals(ctx) {
  for (const side of [-1, 1]) {
    const gx = side * PITCH.halfW;
    const bx = gx + side * PITCH.goalDepth;
    const zA = PITCH.centreZ - PITCH.goalHalfWidth;
    const zB = PITCH.centreZ + PITCH.goalHalfWidth;
    const topH = PITCH.goalHeight;

    // Dark shadow pocket under the net.
    poly(
      ctx,
      [project(gx, zA), project(bx, zA), project(bx, zB), project(gx, zB)],
      'rgba(6,20,16,0.34)',
    );

    // Net meshes: back plane, side planes and roof.
    const net = 'rgba(236,245,248,0.4)';
    ctx.lineWidth = 1;
    const zSteps = 8;
    for (let i = 0; i <= zSteps; i++) {
      const z = zA + (i / zSteps) * (zB - zA);
      const a = project(bx, z, 0);
      const b = project(bx, z, topH);
      ctx.strokeStyle = net;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const h = (i / 4) * topH;
      const a = project(bx, zA, h);
      const b = project(bx, zB, h);
      ctx.strokeStyle = net;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (const z of [zA, zB]) {
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        const h = t * topH;
        const px = gx + (bx - gx) * (1 - t);
        const a = project(px, z, 0);
        const b = project(px, z, topH);
        ctx.strokeStyle = 'rgba(236,245,248,0.28)';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        const c = project(px, zA, topH);
        const d = project(px, zB, topH);
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }
    }

    // Frame: posts and crossbar.
    for (const z of [zA, zB]) {
      const a = project(gx, z, 0);
      const b = project(gx, z, topH);
      ctx.strokeStyle = '#f5fbfd';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120,150,160,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Back posts, paler.
      const c = project(bx, z, 0);
      const d = project(bx, z, topH);
      ctx.strokeStyle = 'rgba(220,236,242,0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();
    }
    const barA = project(gx, zA, topH);
    const barB = project(gx, zB, topH);
    ctx.strokeStyle = '#f5fbfd';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(barA.x, barA.y);
    ctx.lineTo(barB.x, barB.y);
    ctx.stroke();

    // Wet reflection of the frame on the grass.
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = '#e8f7fb';
    ctx.lineWidth = 3;
    for (const z of [zA, zB]) {
      const a = project(gx, z, 0);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x + side * 5, a.y + 26 * a.f);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- rain

const rain = (() => {
  const rnd = seeded(777);
  const drops = [];
  for (let i = 0; i < 320; i++) {
    drops.push({
      x: rnd() * (W + 120),
      y: rnd() * (H + 80),
      len: 12 + rnd() * 26,
      speed: 620 + rnd() * 520,
      alpha: 0.1 + rnd() * 0.26,
      thick: rnd() < 0.22 ? 1.6 : 1,
    });
  }
  return drops;
})();

export function drawRain(ctx, time, intensity = 1) {
  // Rain streaks, slightly slanted by the monsoon wind.
  for (const d of rain) {
    const y = ((d.y + time * d.speed) % (H + 120)) - 60;
    const x = ((d.x - time * 42) % (W + 120) + W + 120) % (W + 120) - 60;
    ctx.strokeStyle = `rgba(219,239,248,${d.alpha * intensity})`;
    ctx.lineWidth = d.thick;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 7, y + d.len);
    ctx.stroke();
  }

  // Splash ripples on the wet pitch.
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const seedX = (i * 97.3) % 60 - 30;
    const seedZ = 3 + ((i * 37.7) % 38);
    const phase = (time * 1.5 + i * 0.37) % 1;
    const p = project(seedX, seedZ);
    const r = (3 + phase * 9) * p.f;
    ctx.strokeStyle = `rgba(235,248,252,${0.22 * (1 - phase) * intensity})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** A soft vignette keeps the eye on the pitch even on a bright day. */
export function drawVignette(ctx) {
  const v = ctx.createRadialGradient(W / 2, 400, 300, W / 2, 400, 780);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(4,18,22,0.3)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}
