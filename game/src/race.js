// Copperline Rush — the race itself: laps, checkpoints, timing and places.
// A lap counts only when the car passes all four quarter checkpoints in
// order and then crosses the line, so cutting a corner or going backwards
// can never steal a lap. Places come from total race progress.
import { TOTAL_LAPS } from './config.js';
import { TRACK_LENGTH } from './track.js';

const CHECKPOINTS = [0.25, 0.5, 0.75]; // fractions of a lap, in order

export class Race {
  constructor(cars) {
    this.cars = cars;
    this.state = 'menu'; // menu | countdown | racing | finished | paused
    this.countdownStart = 0;
    this.raceStart = 0;
    this.raceTime = 0;
    this.lapStart = 0;
    this.lastLapMs = 0;
    this.bestLapMs = 0;
    this.lapTimes = [];
    this.message = '';
    this.messageUntil = 0;
    this.results = null; // [{car, totalMs}] once finished
    this.winner = null;
  }

  startCountdown(now) {
    this.state = 'countdown';
    this.countdownStart = now;
  }

  beginRace(now) {
    this.state = 'racing';
    this.raceStart = now;
    this.lapStart = now;
    for (const car of this.cars) {
      car.lap = 1;
      car.checkpoint = 0;
      car.finished = false;
      car.finishTime = 0;
    }
  }

  /** Advance one car across the line logic after its physics step. */
  updateCarProgress(car, now) {
    // Checkpoint in order: the next quarter mark of the current lap.
    if (car.checkpoint < CHECKPOINTS.length) {
      const mark = CHECKPOINTS[car.checkpoint] * TRACK_LENGTH;
      const prev = car.lastS;
      const cur = car.distance;
      if (prev < mark && cur >= mark && cur - prev < TRACK_LENGTH / 2) {
        car.checkpoint++;
      }
    }
    // Lap line: distance wraps from near the end to near the start.
    const prev = car.lastS;
    const cur = car.distance;
    if (prev > TRACK_LENGTH * 0.9 && cur < TRACK_LENGTH * 0.1 && car.checkpoint >= CHECKPOINTS.length) {
      car.lap++;
      car.checkpoint = 0;
      if (car === this.cars[0]) {
        const lapMs = now - this.lapStart;
        this.lapTimes.push(lapMs);
        this.lastLapMs = lapMs;
        if (!this.bestLapMs || lapMs < this.bestLapMs) this.bestLapMs = lapMs;
        this.lapStart = now;
        this.flash(car.lap > TOTAL_LAPS ? 'FINISH!' : `LAP ${Math.min(car.lap, TOTAL_LAPS)}`, now);
      }
      if (car.lap > TOTAL_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = now - this.raceStart;
      }
    }
    // Wrong way: distance shrinking while moving forward — but not the
    // lap-line wrap, where distance jumps from near the end to near 0.
    const delta = cur - prev;
    car.wrongWay = delta < -4 && delta > -TRACK_LENGTH / 2 && car.speed > 60;
    car.lastS = cur;
  }

  progressOf(car) {
    return (Math.min(car.lap, TOTAL_LAPS + 1) - 1) * TRACK_LENGTH + car.distance;
  }

  /** Cars ordered by race progress, best first. A finished car ranks by its
   *  finish time, ahead of any car still racing. */
  standings() {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return this.progressOf(b) - this.progressOf(a);
    });
  }

  playerPlace() {
    return this.standings().indexOf(this.cars[0]) + 1;
  }

  finishRace(now) {
    this.state = 'finished';
    this.raceTime = now - this.raceStart;
    const order = this.standings();
    this.results = order.map((car) => ({
      car,
      totalMs: car.finished ? car.finishTime : this.raceTime,
    }));
    this.winner = order[0];
  }

  flash(text, now, ms = 1600) {
    this.message = text;
    this.messageUntil = now + ms;
  }

  /** Human time: m:ss.mmm */
  static fmt(ms) {
    const total = Math.max(0, Math.round(ms));
    const m = Math.floor(total / 60000);
    const s = Math.floor((total % 60000) / 1000);
    const mm = total % 1000;
    return `${m}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
  }
}
