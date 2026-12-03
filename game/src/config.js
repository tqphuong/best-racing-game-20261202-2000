// Copperline Rush — shared constants: canvas, race format, car roster and palette.
// One place for every number a designer would tune; no logic lives here.
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 116; // asphalt width in world units
export const WORLD_W = 3000;
export const WORLD_H = 2000;

// Speeds are world units per second. Display km/h = speed * KMH_PER_UNIT.
export const KMH_PER_UNIT = 0.45;
export const PLAYER_TOP_SPEED = 640;
export const PLAYER_ACCEL = 430;
export const PLAYER_BRAKE = 760;
export const PLAYER_REVERSE_TOP = 190;
export const OFFTRACK_TOP_SPEED = 250;
export const OFFTRACK_ACCEL = 200;

// Steering: radians per second at the sweet spot, scaled by speed.
export const STEER_RATE = 2.9;
export const DRIFT_STEER_BOOST = 1.35;

export const COUNTDOWN_MS = 3000; // 3 lights, 1s apart

// The four cars of the Copper Canyon grid. Silhouettes differ on purpose:
// the player drives a low wedge, rivals a hatch, a longtail and a pickup-ute.
export const ROSTER = [
  { name: 'YOU', driver: 'Rae Calder', color: '#ffcf3d', dark: '#c78d12', body: 'wedge', topSpeed: 640 },
  { name: 'VOLT', driver: 'Mara Voss', color: '#37c8ff', dark: '#1778a8', body: 'hatch', topSpeed: 628 },
  { name: 'DUST', driver: 'Jin Park', color: '#ff6b4a', dark: '#b03218', body: 'longtail', topSpeed: 634 },
  { name: 'MESA', driver: 'Tessa Lark', color: '#7dff6a', dark: '#2f9e2c', body: 'ute', topSpeed: 622 },
];

export const PALETTE = {
  sand: '#d9a066',
  sandDark: '#c98f52',
  rock: '#a4552f',
  rockDark: '#7e3c20',
  asphalt: '#3a3f4a',
  asphaltEdge: '#2c303a',
  curbRed: '#d8443a',
  curbWhite: '#f2ede2',
  grass: '#7a8f4d',
  lineWhite: '#f5f1e6',
  hudBg: 'rgba(12, 14, 20, 0.72)',
  hudText: '#f5f1e6',
  accent: '#ffcf3d',
};
