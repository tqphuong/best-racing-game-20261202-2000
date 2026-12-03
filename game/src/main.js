// Copperline Rush — the game loop: states, camera, collisions, sound and
// the frame. Menu -> countdown -> racing -> finished, with pause and restart.
// ?shot=start|race|finish stages one deterministic frame for screenshots.
import { VIEW_W, VIEW_H, ROSTER, TOTAL_LAPS, COUNTDOWN_MS } from './config.js';
import { Car, resolveCarContact, kmh } from './car.js';
import { Race } from './race.js';
import { makeRivalDriver } from './ai.js';
import { SoundBank } from './audio.js';
import { ParticleField } from './particles.js';
import { Input } from './input.js';
import { drawWorld } from './render.js';
import { drawHud, drawCountdown, drawMenu, drawPaused, drawResults } from './hud.js';
import { gridPose, pointAt, TRACK_LENGTH } from './track.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const g = canvas.getContext('2d');

const input = new Input(canvas);
const sound = new SoundBank();
const particles = new ParticleField();
const camera = { x: 1500, y: 1000, zoom: 0.36, fixed: false };

let cars = [];
let drivers = [];
let race = null;

function buildGrid() {
  cars = ROSTER.map((def, i) => {
    const pose = gridPose(i);
    const car = new Car(def, pose.x, pose.y, pose.angle);
    car.distance = ((TRACK_LENGTH - (46 + i * 52)) % TRACK_LENGTH);
    car.lastS = car.distance;
    return car;
  });
  drivers = cars.map((car, i) => (i === 0 ? null : makeRivalDriver(car, i - 1)));
  race = new Race(cars);
}

buildGrid();

let lastTick = performance.now();
let pausedFrom = null;
let fanfarePlayed = false;

function resetRace() {
  buildGrid();
  particles.marks.length = 0;
  particles.puffs.length = 0;
  fanfarePlayed = false;
  camera.fixed = false;
  sound.idle();
}

function startRace() {
  resetRace();
  race.startCountdown(performance.now());
}

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0.001, (now - lastTick) / 1000));
  lastTick = now;

  // Global keys.
  if (input.wasPressed('m')) sound.toggleMute();
  if (input.wasPressed('r') && race.state !== 'menu') startRace();
  if (input.wasPressed('p') || input.wasPressed('escape')) {
    if (race.state === 'racing' || race.state === 'countdown') {
      pausedFrom = race.state;
      race.state = 'paused';
    } else if (race.state === 'paused') {
      race.state = pausedFrom || 'racing';
    }
  }
  if (input.wasPressed('enter') && race.state === 'menu') startRace();
  if (input.wasPressed('enter') && race.state === 'finished') startRace();

  // --- update -------------------------------------------------------------
  if (race.state === 'countdown') {
    const t = now - race.countdownStart;
    const lit = Math.min(3, Math.floor(t / 1000) + 1);
    if (race._lit !== lit) {
      race._lit = lit;
      sound.unlock();
      sound.countdownTick(t >= COUNTDOWN_MS);
    }
    if (t >= COUNTDOWN_MS) race.beginRace(now);
  } else if (race.state === 'racing') {
    sound.unlock();
    const playerInput = input.drive();
    const reports = [];
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      const ctrl = i === 0 ? playerInput : drivers[i].drive(dt, race.progressOf(cars[0]));
      const rep = car.step(ctrl, dt);
      reports.push(rep);
      race.updateCarProgress(car, now);
      // Senses: skid marks at the rear wheels, dust off track, sparks on scrape.
      if (rep.skidding) {
        const bx = car.x - Math.cos(car.angle) * 14;
        const by = car.y - Math.sin(car.angle) * 14;
        const px = Math.cos(car.angle + Math.PI / 2);
        const py = Math.sin(car.angle + Math.PI / 2);
        particles.addSkidMark(bx - px * 8, by - py * 8, bx + px * 8, by + py * 8);
        particles.addPuff(bx, by, -Math.cos(car.angle) * 40, -Math.sin(car.angle) * 40, 'smoke');
      }
      if (rep.offTrack && Math.abs(car.speed) > 120 && Math.random() < 0.5) {
        particles.addPuff(car.x, car.y, 0, 0, 'dust');
      }
      if (rep.scraping) {
        particles.addSparks(car.x, car.y, Math.cos(car.angle + Math.PI / 2), Math.sin(car.angle + Math.PI / 2));
      }
    }
    // Car-to-car contact.
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) resolveCarContact(cars[i], cars[j]);
    }
    particles.update(dt);
    sound.engine(cars[0].speed, reports[0].skidding ? 1 : 0);
    // The player finished: lock in the results.
    if (cars[0].lap > TOTAL_LAPS) {
      race.finishRace(now);
      if (!fanfarePlayed) {
        fanfarePlayed = true;
        sound.fanfare();
      }
    }
  } else if (race.state === 'menu') {
    // Slow drift along the circuit behind the title screen.
    const t = now / 1000;
    const p = pointAt((t * 60) % TRACK_LENGTH);
    camera.x = p.x;
    camera.y = p.y;
    camera.zoom = 0.55;
    camera.fixed = false;
  }

  // --- camera ---------------------------------------------------------------
  if (race.state === 'racing' || race.state === 'countdown' || race.state === 'finished' || race.state === 'paused') {
    if (!camera.fixed) {
      const targetZoom = race.state === 'finished' ? 0.8 : 0.92 - Math.min(0.14, Math.abs(cars[0].speed) / 640 * 0.14);
      camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 2);
      const tx = cars[0].x + Math.cos(cars[0].angle) * 60;
      const ty = cars[0].y + Math.sin(cars[0].angle) * 60;
      camera.x += (tx - camera.x) * Math.min(1, dt * 4);
      camera.y += (ty - camera.y) * Math.min(1, dt * 4);
    }
  }

  // --- draw -----------------------------------------------------------------
  input.beginFrame();
  g.clearRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(g, camera, cars, particles);
  if (race.state === 'menu') {
    drawMenu(g, input, startRace);
  } else if (race.state === 'countdown') {
    drawHud(g, race, cars, now);
    drawCountdown(g, now - race.countdownStart);
  } else if (race.state === 'racing') {
    drawHud(g, race, cars, now);
  } else if (race.state === 'paused') {
    drawHud(g, race, cars, now);
    drawPaused(g, input,
      () => { race.state = pausedFrom || 'racing'; },
      () => startRace());
  } else if (race.state === 'finished') {
    drawHud(g, race, cars, now);
    drawResults(g, input, race, startRace);
  }

  input.endFrame();
  if (race.state !== 'shot') requestAnimationFrame(frame);
}

// Read-only live state for automated play-testing (no gameplay effect).
window.__copperline = {
  get state() { return race.state; },
  get lap() { return cars[0].lap; },
  get speedKmh() { return kmh(cars[0]); },
  get place() { return race.playerPlace(); },
  get raceTimeMs() { return race.state === 'racing' ? performance.now() - race.raceStart : race.raceTime; },
  get buttons() { return input.buttons.length; },
};

// --- screenshot mode: one staged frame, then stop ---------------------------
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const now = performance.now();
  stageShot(shot, { race, cars, particles, camera, now });
  race.state = 'shot';
  g.clearRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(g, camera, cars, particles);
  if (shot === 'start') {
    drawHud(g, race, cars, now);
    drawCountdown(g, 2100);
  } else if (shot === 'race') {
    drawHud(g, race, cars, now);
  } else if (shot === 'finish') {
    drawHud(g, race, cars, now);
    drawResults(g, input, race, () => {});
  }
  document.title = `Copperline Rush — ${shot}`;
  window.__shotDone = true;
} else {
  document.getElementById('status').textContent = 'Copperline Rush: race 3 laps of the Copper Canyon Circuit. Arrow keys or WASD to drive.';
  requestAnimationFrame(frame);
}
