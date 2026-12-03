// Copperline Rush — everything drawn in screen space: lap counter, speed
// readout, position, minimap, countdown lights, menus and results. The HUD
// stays off the road: corners and edges only, never the centre of the view
// while racing.
import { VIEW_W, VIEW_H, TOTAL_LAPS, PALETTE } from './config.js';
import { centrelinePoints, TRACK_LENGTH, sectorName } from './track.js';
import { kmh } from './car.js';
import { Race } from './race.js';

function panel(g, x, y, w, h) {
  g.fillStyle = PALETTE.hudBg;
  g.beginPath();
  g.roundRect(x, y, w, h, 10);
  g.fill();
}

function text(g, str, x, y, size, color, align = 'left', weight = 'bold') {
  g.font = `${weight} ${size}px Arial, sans-serif`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function drawMinimap(g, cars, x, y, w, h) {
  panel(g, x, y, w, h);
  const pts = centrelinePoints();
  const sx = (w - 24) / 3000;
  const sy = (h - 24) / 2000;
  const s = Math.min(sx, sy);
  const ox = x + 12 + ((w - 24) - 3000 * s) / 2;
  const oy = y + 12 + ((h - 24) - 2000 * s) / 2;
  g.strokeStyle = 'rgba(245,241,230,0.85)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(ox + pts[0][0] * s, oy + pts[0][1] * s);
  for (let i = 1; i < pts.length; i++) g.lineTo(ox + pts[i][0] * s, oy + pts[i][1] * s);
  g.closePath();
  g.stroke();
  for (const car of cars) {
    g.fillStyle = car.def.color;
    g.beginPath();
    g.arc(ox + car.x * s, oy + car.y * s, car === cars[0] ? 5 : 4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#111';
    g.lineWidth = 1;
    g.stroke();
  }
}

export function drawHud(g, race, cars, now) {
  const player = cars[0];
  const place = race.playerPlace();

  // Top-left: lap counter + sector + race clock.
  panel(g, 16, 14, 218, 92);
  text(g, `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 40, 30, PALETTE.hudText);
  text(g, sectorName(player.distance), 30, 68, 13, PALETTE.accent, 'left', 'bold');
  text(g, Race.fmt(now - race.raceStart), 30, 90, 15, '#c9c2b2', 'left', 'normal');

  // Top-centre: speed readout with a bar under it.
  const speed = kmh(player);
  panel(g, VIEW_W / 2 - 110, 14, 220, 92);
  text(g, String(speed), VIEW_W / 2 - 14, 52, 52, PALETTE.hudText, 'right');
  text(g, 'km/h', VIEW_W / 2 + 96, 58, 18, '#c9c2b2', 'right');
  g.fillStyle = '#2c303a';
  g.fillRect(VIEW_W / 2 - 92, 88, 184, 6);
  g.fillStyle = speed > 240 ? '#ff5a3c' : PALETTE.accent;
  g.fillRect(VIEW_W / 2 - 92, 88, 184 * Math.min(1, speed / 290), 6);

  // Top-right: position + minimap.
  panel(g, VIEW_W - 234, 14, 218, 92);
  text(g, ordinal(place), VIEW_W - 220, 42, 30, place === 1 ? PALETTE.accent : PALETTE.hudText);
  text(g, `of ${cars.length}`, VIEW_W - 152, 46, 16, '#c9c2b2', 'left', 'normal');
  text(g, player.lap > TOTAL_LAPS ? 'FINISHED' : place === 1 ? 'LEADING THE RACE' : `${place - 1} car${place - 1 > 1 ? 's' : ''} ahead`, VIEW_W - 220, 72, 13, '#c9c2b2', 'left', 'normal');
  drawMinimap(g, cars, VIEW_W - 234, 116, 218, 158);

  // Bottom-left: lap times.
  panel(g, 16, VIEW_H - 78, 250, 62);
  text(g, `LAST  ${race.lastLapMs ? Race.fmt(race.lastLapMs) : '--:--.---'}`, 30, VIEW_H - 56, 15, PALETTE.hudText, 'left', 'normal');
  text(g, `BEST  ${race.bestLapMs ? Race.fmt(race.bestLapMs) : '--:--.---'}`, 30, VIEW_H - 32, 15, PALETTE.accent, 'left', 'normal');

  // Bottom-right: hints.
  text(g, 'SPACE drift  •  M mute  •  P pause  •  R restart', VIEW_W - 20, VIEW_H - 24, 13, 'rgba(245,241,230,0.75)', 'right', 'normal');

  // Flash message (LAP 2, FINISH, WRONG WAY).
  if (race.message && now < race.messageUntil) {
    g.font = 'bold 44px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 8;
    g.strokeStyle = 'rgba(0,0,0,0.6)';
    g.strokeText(race.message, VIEW_W / 2, 190);
    g.fillStyle = PALETTE.accent;
    g.fillText(race.message, VIEW_W / 2, 190);
  }
  if (player.wrongWay && race.state === 'racing') {
    g.font = 'bold 30px Arial, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(0,0,0,0.6)';
    g.strokeText('WRONG WAY!', VIEW_W / 2, 240);
    g.fillStyle = '#ff5a3c';
    g.fillText('WRONG WAY!', VIEW_W / 2, 240);
  }
}

/** Countdown lights: three red lamps, then green GO. `t` is ms elapsed. */
export function drawCountdown(g, t) {
  const lit = Math.min(3, Math.floor(t / 1000) + 1);
  const go = t >= 3000;
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  text(g, 'COPPER CANYON CIRCUIT', VIEW_W / 2, 180, 30, PALETTE.hudText, 'center');
  text(g, '3 LAPS  •  4 CARS  •  FIRST ACROSS THE LINE WINS', VIEW_W / 2, 218, 16, PALETTE.accent, 'center', 'normal');
  for (let i = 0; i < 3; i++) {
    const cx = VIEW_W / 2 - 90 + i * 90;
    g.beginPath();
    g.arc(cx, 330, 34, 0, Math.PI * 2);
    g.fillStyle = go ? '#37d67a' : i < lit ? '#ff3b30' : '#3a2020';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = '#111';
    g.stroke();
  }
  text(g, go ? 'GO!' : 'READY…', VIEW_W / 2, 430, 44, go ? '#37d67a' : PALETTE.hudText, 'center');
  text(g, 'Hold W / ↑ to launch — brake early for the hairpin', VIEW_W / 2, 490, 16, '#c9c2b2', 'center', 'normal');
}

function button(g, input, x, y, w, h, label, action) {
  const hover = input.mouse.x >= x && input.mouse.x <= x + w && input.mouse.y >= y && input.mouse.y <= y + h;
  g.fillStyle = hover ? '#ffcf3d' : '#e8b62a';
  g.beginPath();
  g.roundRect(x, y, w, h, 10);
  g.fill();
  text(g, label, x + w / 2, y + h / 2 + 1, 22, '#191410', 'center');
  input.button(x, y, w, h, action);
}

export function drawMenu(g, input, onStart) {
  g.fillStyle = 'rgba(20,12,6,0.55)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  text(g, 'COPPERLINE RUSH', VIEW_W / 2, 168, 74, PALETTE.accent, 'center');
  text(g, 'A desert grand prix on the Copper Canyon Circuit', VIEW_W / 2, 232, 22, PALETTE.hudText, 'center', 'normal');
  text(g, '3 laps. 4 cars. One hairpin that punishes late braking.', VIEW_W / 2, 268, 17, '#c9c2b2', 'center', 'normal');
  button(g, input, VIEW_W / 2 - 130, 320, 260, 62, 'START RACE  ▶', onStart);
  text(g, 'DRIVE', VIEW_W / 2, 440, 15, PALETTE.accent, 'center');
  text(g, 'W / ↑ accelerate      S / ↓ brake & reverse      A D / ← → steer      SPACE drift', VIEW_W / 2, 468, 16, PALETTE.hudText, 'center', 'normal');
  text(g, 'Cut the S-curves, brake before the hairpin, keep it on the black stuff.', VIEW_W / 2, 500, 16, PALETTE.hudText, 'center', 'normal');
  text(g, 'Beat Mara, Jin and Tessa across the line. M mutes the engine.', VIEW_W / 2, 560, 14, '#c9c2b2', 'center', 'normal');
}

export function drawPaused(g, input, onResume, onRestart) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  text(g, 'PAUSED', VIEW_W / 2, 240, 56, PALETTE.hudText, 'center');
  button(g, input, VIEW_W / 2 - 130, 300, 260, 56, 'RESUME', onResume);
  button(g, input, VIEW_W / 2 - 130, 372, 260, 56, 'RESTART RACE', onRestart);
}

export function drawResults(g, input, race, onRestart) {
  g.fillStyle = 'rgba(10,8,6,0.62)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const playerPlace = race.results.findIndex((r) => r.car === race.cars[0]) + 1;
  text(g, playerPlace === 1 ? 'YOU WIN THE CANYON!' : `YOU FINISH ${ordinal(playerPlace).toUpperCase()}`, VIEW_W / 2, 120, 46, PALETTE.accent, 'center');
  text(g, `Total time ${Race.fmt(race.raceTime)}   •   Best lap ${race.bestLapMs ? Race.fmt(race.bestLapMs) : '—'}`, VIEW_W / 2, 168, 18, PALETTE.hudText, 'center', 'normal');
  panel(g, VIEW_W / 2 - 260, 200, 520, 56 + race.results.length * 44);
  race.results.forEach((r, i) => {
    const y = 238 + i * 44;
    text(g, ordinal(i + 1), VIEW_W / 2 - 236, y, 20, i === 0 ? PALETTE.accent : PALETTE.hudText, 'left');
    g.fillStyle = r.car.def.color;
    g.fillRect(VIEW_W / 2 - 178, y - 9, 22, 18);
    text(g, r.car.def.driver, VIEW_W / 2 - 146, y, 20, PALETTE.hudText, 'left');
    text(g, Race.fmt(r.totalMs), VIEW_W / 2 + 236, y, 20, r.car === race.cars[0] ? PALETTE.accent : PALETTE.hudText, 'right', 'normal');
  });
  button(g, input, VIEW_W / 2 - 130, 200 + 56 + race.results.length * 44 + 28, 260, 56, 'RACE AGAIN', onRestart);
}
