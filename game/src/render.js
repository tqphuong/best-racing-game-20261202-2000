// Copperline Rush — drawing the world: canyon floor, asphalt, curbs, the
// chequered line, and the cars themselves. The static scenery is painted once
// onto an offscreen canvas; each frame draws that layer, then skid marks,
// particles and cars under the chase camera.
import { VIEW_W, VIEW_H, PALETTE, TRACK_WIDTH, WORLD_W, WORLD_H } from './config.js';
import { centrelinePoints, HALF_WIDTH, TRACK_LENGTH, pointAt } from './track.js';
import { makeRng, range } from './random.js';

// --- static scenery, painted once -------------------------------------------

function scatterDecorations(rng) {
  const items = [];
  const pts = centrelinePoints();
  const tries = 900;
  for (let i = 0; i < tries; i++) {
    const x = range(rng, 60, WORLD_W - 60);
    const y = range(rng, 60, WORLD_H - 60);
    let near = Infinity;
    for (let j = 0; j < pts.length; j += 4) {
      const d = Math.hypot(pts[j][0] - x, pts[j][1] - y);
      if (d < near) near = d;
    }
    if (near < HALF_WIDTH + 46) continue;
    const roll = rng();
    if (roll < 0.42) items.push({ kind: 'cactus', x, y, s: range(rng, 0.7, 1.4) });
    else if (roll < 0.72) items.push({ kind: 'rock', x, y, s: range(rng, 0.6, 1.6), r: rng() * Math.PI });
    else if (roll < 0.86) items.push({ kind: 'bush', x, y, s: range(rng, 0.7, 1.3) });
    else items.push({ kind: 'bones', x, y, s: range(rng, 0.8, 1.2), r: rng() * Math.PI });
  }
  return items;
}

function paintStaticLayer() {
  const layer = document.createElement('canvas');
  layer.width = WORLD_W;
  layer.height = WORLD_H;
  const g = layer.getContext('2d');
  const rng = makeRng(20261202);

  // Canyon floor: warm sand with a darker vignette wash.
  g.fillStyle = PALETTE.sand;
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';
    g.fillRect(rng() * WORLD_W, rng() * WORLD_H, 3 + rng() * 9, 3 + rng() * 9);
  }
  // Distant mesas along the edges, for depth.
  g.fillStyle = PALETTE.rock;
  const mesas = [[180, 210, 420, 90], [2380, 150, 520, 110], [2620, 1620, 360, 80], [240, 1780, 480, 90], [1500, 120, 300, 70]];
  for (const [x, y, w, h] of mesas) {
    g.fillRect(x, y, w, h);
    g.fillStyle = PALETTE.rockDark;
    g.fillRect(x, y + h - 18, w, 18);
    g.fillStyle = PALETTE.rock;
  }

  // Track: wide dirt shoulder, then asphalt with a lighter centre.
  const pts = centrelinePoints();
  const strokePath = (width, style) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.lineWidth = width;
    g.strokeStyle = style;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.stroke();
  };
  strokePath(TRACK_WIDTH + 46, '#b57a42'); // dirt shoulder
  strokePath(TRACK_WIDTH + 8, PALETTE.asphaltEdge);
  strokePath(TRACK_WIDTH, PALETTE.asphalt);
  strokePath(TRACK_WIDTH - 26, '#404654'); // centre sheen

  // Red/white curbs on the outside of corners: sample the bend and paint
  // short curb dashes where the track turns hard.
  for (let i = 0; i < pts.length; i += 2) {
    const a = pts[i];
    const b = pts[(i + 6) % pts.length];
    const c = pts[(i + 12) % pts.length];
    const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (Math.abs(turn) < 0.10) continue;
    const side = turn > 0 ? 1 : -1;
    const heading = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const nx = Math.cos(heading + Math.PI / 2) * side;
    const ny = Math.sin(heading + Math.PI / 2) * side;
    g.fillStyle = ((i / 2) | 0) % 2 === 0 ? PALETTE.curbRed : PALETTE.curbWhite;
    g.fillRect(a[0] + nx * (HALF_WIDTH - 2) - 7, a[1] + ny * (HALF_WIDTH - 2) - 7, 14, 14);
  }

  // Centre dashed line.
  g.setLineDash([26, 30]);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(245,241,230,0.55)';
  g.stroke();
  g.setLineDash([]);

  // Start/finish: chequered band across the asphalt at s = 0.
  const start = pointAt(0);
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  const cell = 11;
  for (let row = -1; row <= 1; row++) {
    for (let col = 0; col < 10; col++) {
      const along = row * cell;
      const across = -HALF_WIDTH + col * (TRACK_WIDTH / 10);
      const cx = start.x + Math.cos(start.angle) * along + nx * across;
      const cy = start.y + Math.sin(start.angle) * along + ny * across;
      g.fillStyle = (row + col) % 2 === 0 ? '#111' : '#f5f1e6';
      g.save();
      g.translate(cx, cy);
      g.rotate(start.angle);
      g.fillRect(0, 0, cell + 1, TRACK_WIDTH / 10 + 1);
      g.restore();
    }
  }

  // Decorations: cacti, rocks, bushes, old bones — never on the asphalt.
  for (const d of scatterDecorations(rng)) {
    g.save();
    g.translate(d.x, d.y);
    if (d.kind === 'cactus') {
      g.scale(d.s, d.s);
      g.fillStyle = '#4d7a3a';
      g.fillRect(-4, -34, 8, 34);
      g.fillRect(-16, -20, 8, 14);
      g.fillRect(-16, -20, 12, 6);
      g.fillRect(8, -26, 8, 14);
      g.fillRect(4, -26, 12, 6);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(-2, -34, 2, 34);
    } else if (d.kind === 'rock') {
      g.rotate(d.r);
      g.scale(d.s, d.s * 0.7);
      g.fillStyle = '#8d6a4a';
      g.beginPath();
      g.moveTo(-16, 6); g.lineTo(-10, -10); g.lineTo(6, -12); g.lineTo(16, 2); g.lineTo(8, 8);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.15)';
      g.beginPath();
      g.moveTo(-10, -10); g.lineTo(6, -12); g.lineTo(2, -2); g.lineTo(-8, 0);
      g.closePath(); g.fill();
    } else if (d.kind === 'bush') {
      g.scale(d.s, d.s);
      g.fillStyle = '#6d7f3e';
      g.beginPath(); g.arc(0, 0, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7d9048';
      g.beginPath(); g.arc(-6, -4, 8, 0, Math.PI * 2); g.fill();
    } else {
      g.rotate(d.r);
      g.scale(d.s, d.s);
      g.strokeStyle = '#efe6d0';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(-14, 0); g.lineTo(14, 0); g.stroke();
      g.beginPath(); g.arc(-14, 0, 4, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(14, 0, 4, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }
  return layer;
}

let staticLayer = null;
export function getStaticLayer() {
  if (!staticLayer) staticLayer = paintStaticLayer();
  return staticLayer;
}

// --- cars -------------------------------------------------------------------

/** Draw one car at its position, pointing along `angle`, in screen space. */
export function drawCar(g, car) {
  const def = car.def;
  g.save();
  g.translate(car.x, car.y);
  g.rotate(car.angle);
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(-16, -9, 38, 22);
  // Wheels.
  g.fillStyle = '#141414';
  g.fillRect(-13, -11, 9, 4);
  g.fillRect(8, -11, 9, 4);
  g.fillRect(-13, 7, 9, 4);
  g.fillRect(8, 7, 9, 4);
  // Body silhouette per type.
  g.fillStyle = def.color;
  g.strokeStyle = def.dark;
  g.lineWidth = 1.5;
  g.beginPath();
  if (def.body === 'wedge') {
    g.moveTo(-17, -8); g.lineTo(6, -9); g.lineTo(19, -4); g.lineTo(19, 4); g.lineTo(6, 9); g.lineTo(-17, 8); g.closePath();
  } else if (def.body === 'hatch') {
    g.moveTo(-16, -8); g.quadraticCurveTo(0, -11, 14, -7); g.lineTo(18, 0); g.lineTo(14, 7); g.quadraticCurveTo(0, 11, -16, 8); g.closePath();
  } else if (def.body === 'longtail') {
    g.moveTo(-15, -7); g.lineTo(8, -8); g.lineTo(22, -5); g.lineTo(24, 0); g.lineTo(22, 5); g.lineTo(8, 8); g.lineTo(-15, 7); g.closePath();
  } else { // ute: pickup with an open bed
    g.moveTo(-17, -8); g.lineTo(-2, -8); g.lineTo(4, -9); g.lineTo(18, -7); g.lineTo(18, 7); g.lineTo(4, 9); g.lineTo(-2, 8); g.lineTo(-17, 8); g.closePath();
  }
  g.fill();
  g.stroke();
  // Windshield + roof stripe.
  g.fillStyle = '#20262e';
  if (def.body === 'ute') {
    g.fillRect(-4, -6, 7, 12);
    g.fillStyle = def.dark;
    g.fillRect(-16, -6, 9, 12); // bed
  } else {
    g.fillRect(-2, -6, 8, 12);
  }
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.fillRect(14, -6, 2, 12);
  // Nose stripe.
  g.fillStyle = def.dark;
  g.fillRect(17, -3, 2, 6);
  g.restore();
}

// --- world frame --------------------------------------------------------------

/**
 * Draw the world under the chase camera. `camera` is {x, y, zoom}.
 * Returns nothing; the HUD is drawn separately in screen space.
 */
export function drawWorld(g, camera, cars, particles) {
  g.save();
  // Speed stretches the view a touch: the faster you go, the more you see.
  g.setTransform(camera.zoom, 0, 0, camera.zoom,
    VIEW_W / 2 - camera.x * camera.zoom,
    VIEW_H / 2 - camera.y * camera.zoom);
  // Desert beyond the mapped world, so the edge of the map never reads black.
  g.fillStyle = PALETTE.sand;
  g.fillRect(camera.x - VIEW_W / camera.zoom, camera.y - VIEW_H / camera.zoom,
    (2 * VIEW_W) / camera.zoom, (2 * VIEW_H) / camera.zoom);
  g.drawImage(getStaticLayer(), 0, 0);
  // Skid marks, oldest first, fading.
  g.lineCap = 'round';
  for (const m of particles.marks) {
    g.strokeStyle = `rgba(20,16,12,${0.5 * m.life})`;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(m.x1, m.y1);
    g.lineTo(m.x2, m.y2);
    g.stroke();
  }
  // Cars, slowest first so the leader draws on top in a pack.
  const ordered = [...cars].sort((a, b) => a.speed - b.speed);
  for (const car of ordered) drawCar(g, car);
  // Particles: dust, smoke, sparks.
  for (const p of particles.puffs) {
    if (p.kind === 'spark') {
      g.fillStyle = `rgba(255,200,60,${p.life})`;
    } else if (p.kind === 'smoke') {
      g.fillStyle = `rgba(235,235,235,${0.35 * p.life})`;
    } else {
      g.fillStyle = `rgba(200,160,110,${0.5 * p.life})`;
    }
    g.beginPath();
    g.arc(p.x, p.y, Math.max(1, p.r * (0.5 + p.life * 0.5)), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

export { TRACK_LENGTH };
