// Copperline Rush — one racing car: arcade physics with real drift.
// The car keeps a forward speed and a lateral slip. Steering at speed feeds
// slip; grip bleeds it away. Low grip (handbrake, dirt) lets slip live, so
// the tail steps out, the car slides, and the driver steers through it.
// Walls are the track edge: scrape along them and speed bleeds off.
import {
  PLAYER_ACCEL, PLAYER_BRAKE, PLAYER_REVERSE_TOP, OFFTRACK_TOP_SPEED,
  OFFTRACK_ACCEL, STEER_RATE, DRIFT_STEER_BOOST,
} from './config.js';
import { nearestOnTrack, HALF_WIDTH, centrelinePoints } from './track.js';

const CAR_HALF_LEN = 17;
const CAR_HALF_WID = 9;

export class Car {
  constructor(def, x, y, angle) {
    this.def = def;
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 0; // forward, world units / second
    this.slip = 0; // lateral, world units / second
    this.steer = 0; // smoothed steering input, -1..1
    this.offTrack = false;
    this.scraping = false;
    this.drifting = false;
    this.distance = 0; // distance along the centreline
    this.lap = 1;
    this.finished = false;
    this.finishTime = 0;
    this.checkpoint = 0; // next quarter-lap checkpoint, 0..3
    this.wrongWay = false;
    this.lastS = 0;
  }

  /**
   * One physics step. `input` is {throttle, brake, steer, handbrake} with
   * steer in -1..1. Returns what the senses should report this frame.
   */
  step(input, dt) {
    const track = nearestOnTrack(this.x, this.y);
    this.distance = track.s;
    this.offTrack = track.gap > HALF_WIDTH - 4;
    this.scraping = false;

    const topSpeed = this.offTrack
      ? Math.min(this.def.topSpeed, OFFTRACK_TOP_SPEED)
      : this.def.topSpeed;
    const accel = this.offTrack ? OFFTRACK_ACCEL : PLAYER_ACCEL;

    // Steering smooths toward the input; at a standstill nothing turns.
    const targetSteer = input.steer;
    this.steer += (targetSteer - this.steer) * Math.min(1, dt * 10);
    const speedFactor = Math.min(1, Math.abs(this.speed) / 140);
    const steerAuthority = 1 - Math.min(0.45, Math.abs(this.speed) / 1600);
    const turn = this.steer * STEER_RATE * speedFactor * steerAuthority
      * (this.speed >= 0 ? 1 : -1)
      * (input.handbrake ? DRIFT_STEER_BOOST : 1);
    this.angle += turn * dt;

    // Longitudinal: throttle, brake, reverse, drag, rolling resistance.
    if (input.throttle) {
      this.speed += accel * dt * (this.speed < 0 ? 1.6 : 1);
    }
    if (input.brake) {
      if (this.speed > 12) this.speed -= PLAYER_BRAKE * dt;
      else this.speed -= accel * 0.55 * dt; // reverse
    }
    if (!input.throttle && !input.brake) this.speed -= this.speed * 0.35 * dt;
    this.speed -= this.speed * Math.abs(this.speed) * 0.00012 * dt; // air drag
    if (this.speed > topSpeed) this.speed = topSpeed;
    if (this.speed < -PLAYER_REVERSE_TOP) this.speed = -PLAYER_REVERSE_TOP;

    // Lateral: steering at speed injects slip; grip removes it.
    const slipInject = this.steer * Math.abs(this.speed) * 0.9 * dt;
    this.slip += slipInject;
    const grip = this.offTrack ? 2.2 : input.handbrake ? 1.6 : 7.5;
    this.slip -= this.slip * Math.min(1, grip * dt);
    // Hard cornering at speed overwhelms grip: the drift state.
    this.drifting = Math.abs(this.slip) > 95 && Math.abs(this.speed) > 240;
    if (this.drifting) this.speed -= this.speed * 0.12 * dt;

    // Integrate the velocity vector: forward + lateral.
    const fx = Math.cos(this.angle);
    const fy = Math.sin(this.angle);
    const lx = -fy;
    const ly = fx;
    this.x += (fx * this.speed + lx * this.slip) * dt;
    this.y += (fy * this.speed + ly * this.slip) * dt;

    // Track edge: a soft wall. Push the car back onto asphalt, bleed speed,
    // and flag the scrape so the renderer can throw sparks.
    const after = nearestOnTrack(this.x, this.y);
    const limit = HALF_WIDTH - CAR_HALF_WID;
    if (after.gap > limit) {
      const over = after.gap - limit;
      // Direction from centreline sample to the car, i.e. outward.
      const px = linePoint(after.index)[0];
      const py = linePoint(after.index)[1];
      let nx = this.x - px;
      let ny = this.y - py;
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      this.x -= nx * over;
      this.y -= ny * over;
      // Kill the outward velocity component and scrub speed.
      const outward = (fx * this.speed + lx * this.slip) * nx + (fy * this.speed + ly * this.slip) * ny;
      if (outward > 0) {
        this.speed *= 0.985;
        this.slip *= 0.7;
      }
      this.scraping = Math.abs(this.speed) > 120;
    }

    return {
      skidding: this.drifting || (Math.abs(this.slip) > 70 && Math.abs(this.speed) > 200),
      scraping: this.scraping,
      offTrack: this.offTrack,
      drifting: this.drifting,
    };
  }
}

// Centreline point by sample index, for the wall push-back above.
function linePoint(i) {
  return centrelinePoints()[((i % centrelinePoints().length) + centrelinePoints().length) % centrelinePoints().length];
}

/** Push two overlapping cars apart and swap a little of their speed. */
export function resolveCarContact(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_HALF_LEN * 1.7;
  if (d >= min || d === 0) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.96;
  b.speed = avg * 0.96;
  return true;
}

/** Speed shown to the driver, in km/h. */
export function kmh(car) {
  return Math.round(Math.abs(car.speed) * 0.45);
}
