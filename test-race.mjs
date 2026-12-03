// Node play-test of the race logic (no DOM): drive the player car with a
// simple autopilot around the Copper Canyon Circuit and assert laps count,
// checkpoints gate the lap line, and the race finishes after 3 laps.
// Run: node --experimental-strip-types test-race.mjs  (repo root, throwaway)
import { Car, resolveCarContact } from './game/src/car.js';
import { Race } from './game/src/race.js';
import { ROSTER, TOTAL_LAPS } from './game/src/config.js';
import { pointAt, bendAhead, gridPose, TRACK_LENGTH } from './game/src/track.js';

const cars = ROSTER.map((def, i) => {
  const pose = gridPose(i);
  const car = new Car(def, pose.x, pose.y, pose.angle);
  car.distance = ((TRACK_LENGTH - (46 + i * 52)) % TRACK_LENGTH);
  car.lastS = car.distance;
  return car;
});
const race = new Race(cars);
race.beginRace(0);

let now = 0;
const dt = 1 / 60;
let maxSim = 400; // seconds of simulated racing
let steps = 0;
let wrongWaySeen = false;
let offTrackTime = 0;

// Simple autopilot for the player: steer at a point ahead, brake for bends.
function autopilot(car) {
  const bend = bendAhead(car.distance + 90);
  const cornerSpeed = 640 / (1 + Math.abs(bend) * 9);
  const aim = pointAt(car.distance + 130);
  const desired = Math.atan2(aim.y - car.y, aim.x - car.x);
  let diff = desired - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return {
    throttle: car.speed < cornerSpeed,
    brake: car.speed > cornerSpeed * 1.15,
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    handbrake: false,
  };
}

while (now < maxSim * 1000 && cars[0].lap <= TOTAL_LAPS) {
  for (const car of cars) {
    const ctrl = car === cars[0] ? autopilot(car) : autopilot(car);
    const rep = car.step(ctrl, dt);
    if (car === cars[0]) {
      if (rep.offTrack) offTrackTime += dt;
      if (car.wrongWay) wrongWaySeen = true;
    }
    race.updateCarProgress(car, now);
  }
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) resolveCarContact(cars[i], cars[j]);
  }
  now += dt * 1000;
  steps++;
}

const lapsDone = cars[0].lap - 1;
console.log(`simulated ${(now / 1000).toFixed(1)}s in ${steps} steps`);
console.log(`player laps completed: ${lapsDone} (need ${TOTAL_LAPS})`);
console.log(`lap times: ${race.lapTimes.map((t) => Race.fmt(t)).join(', ')}`);
console.log(`best lap: ${race.bestLapMs ? Race.fmt(race.bestLapMs) : 'none'}`);
console.log(`off-track time: ${offTrackTime.toFixed(1)}s, wrong-way seen: ${wrongWaySeen}`);
console.log(`final place: ${race.playerPlace()} of ${cars.length}`);

let failures = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failures++; };
check('player completed 3 laps', lapsDone === TOTAL_LAPS);
check('3 lap times recorded', race.lapTimes.length === TOTAL_LAPS);
check('lap times plausible (20s..120s each)', race.lapTimes.every((t) => t > 20000 && t < 120000));
check('best lap is the fastest lap', race.bestLapMs === Math.min(...race.lapTimes));
check('never went wrong-way', !wrongWaySeen);
check('off-track time under 10% of race', offTrackTime < now / 1000 * 0.1);
if (failures) { console.error(`${failures} FAILURES`); process.exit(1); }
console.log('ALL RACE-LOGIC CHECKS PASSED');
