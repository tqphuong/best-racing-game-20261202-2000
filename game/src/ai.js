// Copperline Rush — rival drivers: each one steers at a point ahead on the
// centreline and brakes for the bend it can see coming. Skill differs per
// car, and a rubber band keeps the field close: a rival far behind the
// player finds a little extra pace, one far ahead eases off, so a race is
// still a race on the last lap.
import { pointAt, bendAhead, TRACK_LENGTH } from './track.js';

/** Per-rival tuning: look-ahead, braking nerve and base pace. */
const RIVAL_TUNING = [
  { lookAhead: 150, brakeNerve: 0.55, pace: 0.985 }, // Mara Voss
  { lookAhead: 130, brakeNerve: 0.42, pace: 0.97 }, // Jin Park
  { lookAhead: 170, brakeNerve: 0.62, pace: 0.955 }, // Tessa Lark
];

export function makeRivalDriver(car, tuningIndex) {
  const tune = RIVAL_TUNING[tuningIndex % RIVAL_TUNING.length];
  let wobble = 0;
  return {
    /** Returns {throttle, brake, steer, handbrake} for this frame. */
    drive(dt, playerProgress) {
      const s = car.distance;
      const bend = bendAhead(s + 90);
      const cornerSpeed = 640 / (1 + Math.abs(bend) * 9);
      // Rubber band: within +/-12% around the player's progress.
      const gap = playerProgress - (car.lap * TRACK_LENGTH + s);
      const band = 1 + Math.max(-0.12, Math.min(0.12, gap / TRACK_LENGTH * 2.2));
      const targetSpeed = cornerSpeed * tune.pace * band;

      // Steer at a point ahead, with a slow sinusoidal wobble so rivals
      // don't all trace the identical line.
      wobble += dt * 0.7;
      const aim = pointAt(s + tune.lookAhead);
      const lateral = Math.sin(wobble + tuningIndex * 2.1) * 18;
      const tx = aim.x + Math.cos(aim.angle + Math.PI / 2) * lateral;
      const ty = aim.y + Math.sin(aim.angle + Math.PI / 2) * lateral;
      const desired = Math.atan2(ty - car.y, tx - car.x);
      let diff = desired - car.angle;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      const steer = Math.max(-1, Math.min(1, diff * 2.4));

      const braking = car.speed > targetSpeed * (1 + tune.brakeNerve * 0.25);
      return {
        throttle: !braking,
        brake: braking,
        steer,
        handbrake: false,
      };
    },
  };
}
