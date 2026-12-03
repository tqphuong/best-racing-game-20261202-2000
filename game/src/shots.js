// Copperline Rush — screenshot staging: pose the live game into a readable,
// deterministic frame for each screenshot, driven by ?shot=start|race|finish.
// The poses use the game's own physics state and renderer, so every shot is
// a real render of the game's code, not a mock-up. No shot code runs during
// normal play.
import { TOTAL_LAPS } from './config.js';
import { TRACK_LENGTH, pointAt, gridPose } from './track.js';
import { Race } from './race.js';

/** Place a car at distance `s` on the loop, at a lateral offset. */
function placeOnTrack(car, s, lateral, speed) {
  const p = pointAt(s);
  car.x = p.x + Math.cos(p.angle + Math.PI / 2) * lateral;
  car.y = p.y + Math.sin(p.angle + Math.PI / 2) * lateral;
  car.angle = p.angle;
  car.speed = speed;
  car.slip = 0;
  car.distance = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  car.lastS = car.distance;
}

/**
 * Stage one shot. `game` is {race, cars, particles, camera, now}.
 * Returns the camera to use for the frame.
 */
export function stageShot(name, game) {
  const { race, cars, particles, camera } = game;
  const now = game.now;

  if (name === 'start') {
    // Grid, two countdown lights lit, wide camera over the whole circuit so
    // the track's shape reads in one frame.
    race.state = 'countdown';
    race.countdownStart = now - 2100;
    race.raceStart = now; // clock reads 0:00.000: the race has not begun
    cars.forEach((car, i) => {
      const pose = gridPose(i);
      car.x = pose.x; car.y = pose.y; car.angle = pose.angle;
      car.speed = 0; car.slip = 0;
      car.distance = ((TRACK_LENGTH - (46 + i * 52)) % TRACK_LENGTH);
      car.lastS = car.distance;
      car.lap = 1;
    });
    camera.x = 1500;
    camera.y = 1000;
    camera.zoom = 0.36;
    camera.fixed = true;
    return;
  }

  if (name === 'race') {
    // Lap 2, mid-pack through the S-curves: the player car drifting with
    // smoke and fresh skid marks behind it, rivals close on either side.
    race.state = 'racing';
    race.raceStart = now - 95200;
    race.lapStart = now - 41000;
    race.lastLapMs = 54200;
    race.bestLapMs = 53100;
    race.lapTimes = [54200];
    cars[0].lap = 2;
    cars[1].lap = 2;
    cars[2].lap = 2;
    cars[3].lap = 2;
    const s = TRACK_LENGTH * 0.78;
    placeOnTrack(cars[0], s, -14, 520);
    cars[0].angle += 0.15; // tail out: mid-drift
    cars[0].slip = 250;
    cars[0].drifting = true;
    placeOnTrack(cars[1], s + 70, 24, 505);
    placeOnTrack(cars[2], s - 75, -30, 540);
    cars[2].angle -= 0.08;
    placeOnTrack(cars[3], s - 150, 20, 490);
    // Fresh skid marks trailing the player through the corner.
    for (let i = 0; i < 14; i++) {
      const p = pointAt(s - 8 - i * 9);
      const wob = Math.sin(i * 0.7) * 6;
      particles.addSkidMark(
        p.x + Math.cos(p.angle + Math.PI / 2) * (-20 + wob), p.y + Math.sin(p.angle + Math.PI / 2) * (-20 + wob),
        p.x + Math.cos(p.angle + Math.PI / 2) * (-8 + wob), p.y + Math.sin(p.angle + Math.PI / 2) * (-8 + wob),
      );
    }
    for (let i = 0; i < 10; i++) {
      particles.addPuff(cars[0].x - Math.cos(cars[0].angle) * (20 + i * 9), cars[0].y - Math.sin(cars[0].angle) * (20 + i * 9), -40, -20, 'smoke');
    }
    camera.x = cars[0].x;
    camera.y = cars[0].y;
    camera.zoom = 0.85;
    camera.fixed = false;
    return;
  }

  if (name === 'finish') {
    // Chequered flag: the player crosses the line first, results on screen.
    race.state = 'finished';
    race.raceStart = now - 171400;
    race.raceTime = 171400;
    race.bestLapMs = 53400;
    race.lastLapMs = 54100;
    race.lapTimes = [55800, 53400, 54100];
    placeOnTrack(cars[0], 12, 0, 300);
    placeOnTrack(cars[1], TRACK_LENGTH - 60, 22, 290);
    placeOnTrack(cars[2], TRACK_LENGTH - 130, -24, 285);
    placeOnTrack(cars[3], TRACK_LENGTH - 210, 18, 270);
    cars.forEach((car) => { car.lap = TOTAL_LAPS + 1; });
    cars[0].finished = true; cars[0].finishTime = 171400;
    cars[1].finished = true; cars[1].finishTime = 173900;
    cars[2].finished = true; cars[2].finishTime = 176200;
    cars[3].finished = true; cars[3].finishTime = 179800;
    race.results = [
      { car: cars[0], totalMs: 171400 },
      { car: cars[1], totalMs: 173900 },
      { car: cars[2], totalMs: 176200 },
      { car: cars[3], totalMs: 179800 },
    ];
    race.winner = cars[0];
    camera.x = cars[0].x;
    camera.y = cars[0].y;
    camera.zoom = 0.8;
    camera.fixed = false;
  }
}

export { Race };
