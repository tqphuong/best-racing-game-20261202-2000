// Copperline Rush — the Copper Canyon Circuit: one closed loop, defined once
// as control points and sampled into a dense centreline. Everything about
// position on track (distance along it, how far off it, which way it bends)
// is answered from that centreline, so cars, AI and the minimap all agree.
import { TRACK_WIDTH } from './config.js';

// Control points of the loop, clockwise, in world units (3000 x 2000).
// Shape: long bottom straight, tight right-hand hairpin, sweeping top bowl,
// then an S through the middle-left back to the straight. Each corner has a
// different radius, so braking points differ all the way round.
const CONTROL = [
  [520, 1560], // start/finish straight
  [1420, 1600],
  [2180, 1540],
  [2540, 1280], // hairpin entry
  [2520, 900], // hairpin apex (tightest corner on the lap)
  [2260, 620],
  [1680, 520], // top bowl, fast and wide
  [1080, 640],
  [820, 940], // S-curve, left then right
  [980, 1240],
  [560, 1360],
  [380, 1460],
];

const SAMPLE_STEP = 7; // world units between centreline samples

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreline() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(4, Math.round(segLen / SAMPLE_STEP));
    for (let k = 0; k < steps; k++) {
      pts.push(catmullRom(p0, p1, p2, p3, k / steps));
    }
  }
  // Cumulative distance along the loop, and a heading per sample.
  const dist = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    dist.push(dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = dist[pts.length];
  const heading = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return Math.atan2(q[1] - p[1], q[0] - p[0]);
  });
  return { points: pts, dist, length, heading };
}

const line = buildCentreline();

export const TRACK_LENGTH = line.length;
export const HALF_WIDTH = TRACK_WIDTH / 2;

function wrapIndex(i) {
  const n = line.points.length;
  return ((i % n) + n) % n;
}

function sampleAt(s) {
  const wrapped = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  // Binary search the cumulative table.
  let lo = 0;
  let hi = line.dist.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (line.dist[mid] <= wrapped) lo = mid; else hi = mid;
  }
  const i = Math.min(lo, line.points.length - 1);
  const span = line.dist[i + 1] - line.dist[i] || 1;
  const f = (wrapped - line.dist[i]) / span;
  const a = line.points[i];
  const b = line.points[(i + 1) % line.points.length];
  return {
    x: a[0] + (b[0] - a[0]) * f,
    y: a[1] + (b[1] - a[1]) * f,
    angle: line.heading[i],
    index: i,
  };
}

/** Point, heading and index at distance `s` along the loop. */
export function pointAt(s) {
  return sampleAt(s);
}

/** Local bend at distance `s`: heading change over the next 120 units. */
export function bendAhead(s) {
  const a = sampleAt(s).angle;
  const b = sampleAt(s + 120).angle;
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Nearest centreline sample to (x, y). Returns distance along the loop `s`,
 * signed lateral offset `off` (positive = left of travel direction) and the
 * straight-line gap `gap`. Brute force over ~1000 samples is cheap and exact
 * enough at this scale; the caller refines with the previous index when it
 * has one, but the plain scan never drifts.
 */
export function nearestOnTrack(x, y) {
  let best = -1;
  let bestD2 = Infinity;
  for (let i = 0; i < line.points.length; i++) {
    const dx = line.points[i][0] - x;
    const dy = line.points[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  const p = line.points[best];
  const h = line.heading[best];
  // Lateral offset: cross product of heading with (point - sample).
  const off = -(x - p[0]) * Math.sin(h) + (y - p[1]) * Math.cos(h);
  return { s: line.dist[best], off, gap: Math.sqrt(bestD2), index: best };
}

/** True when (x, y) is on asphalt: within half width of the centreline. */
export function isOnTrack(x, y) {
  return nearestOnTrack(x, y).gap <= HALF_WIDTH;
}

/** Start/finish pose: grid slot `slot` (0 = pole) sits behind the line. */
export function gridPose(slot) {
  const base = sampleAt(0);
  const behind = 46 + slot * 52;
  const lateral = slot % 2 === 0 ? -26 : 26;
  const back = sampleAt(-behind);
  const x = back.x + Math.cos(back.angle + Math.PI / 2) * lateral;
  const y = back.y + Math.sin(back.angle + Math.PI / 2) * lateral;
  return { x, y, angle: base.angle };
}

/** Corner names for the HUD sector callouts, by quarter of the lap. */
export function sectorName(s) {
  const f = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH / TRACK_LENGTH;
  if (f < 0.28) return 'MAIN STRAIGHT';
  if (f < 0.42) return 'HAIRPIN';
  if (f < 0.68) return 'TOP BOWL';
  if (f < 0.86) return 'THE S-CURVES';
  return 'CANYON RUN';
}

/** Exposed for the renderer and minimap: the raw centreline points. */
export function centrelinePoints() {
  return line.points;
}
