// Browser play-test via CDP (throwaway): load the game in headless Chrome,
// click START RACE with the mouse, hold ArrowUp through the countdown and
// assert the car actually accelerates and the race runs. Prints console
// errors too. Run: node test-browser.mjs  (needs serve.ts on :8123)
const CHROME = `${process.env.HOME}/.cache/puppeteer/chrome/linux-158.0.8127.88/chrome-linux64/chrome`;
const PORT = 9223;
const URL = 'http://localhost:8123/index.html';

import { spawn } from 'node:child_process';

const chrome = spawn(CHROME, [
  '--no-sandbox', '--disable-gpu', '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--window-size=1280,720', '--user-data-dir=/tmp/cdp-profile',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ` — ${extra}` : ''}`);
  if (!ok) failures.push(name);
};

async function getTarget() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://localhost:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('no CDP target');
}

let ws;
let msgId = 0;
const pending = new Map();
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
const consoleErrors = [];

try {
  const target = await getTarget();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id).resolve(msg.result);
      pending.delete(msg.id);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(`exception: ${msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text}`);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: URL });
  await sleep(2500);

  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval failed');
    return r.result.value;
  };

  check('page loaded, debug handle present', (await evalJs('!!window.__copperline')) === true);
  check('menu state on load', (await evalJs('window.__copperline.state')) === 'menu');

  // Click START RACE: the button's canvas-space centre is (640,351); map it
  // to client coordinates through the canvas's actual on-screen rect, since
  // the viewport need not be exactly 1280x720.
  const rect = await evalJs(`(()=>{const r=document.getElementById('game').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()`);
  const clickX = rect.x + 640 * (rect.w / 1280);
  const clickY = rect.y + 351 * (rect.h / 720);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: clickX, y: clickY });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: clickX, y: clickY, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: clickX, y: clickY, button: 'left', clickCount: 1 });
  await sleep(500);
  check('countdown after clicking START', (await evalJs('window.__copperline.state')) === 'countdown');
  check('car stationary during countdown', (await evalJs('window.__copperline.speedKmh')) === 0);

  // Hold ArrowUp through the countdown and beyond.
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 });
  await sleep(3200); // countdown (3s) finishes while held
  check('racing after countdown', (await evalJs('window.__copperline.state')) === 'racing');
  await sleep(3000);
  const speed1 = await evalJs('window.__copperline.speedKmh');
  check('car accelerates with ArrowUp held', speed1 > 100, `${speed1} km/h`);
  await sleep(3000);
  const speed2 = await evalJs('window.__copperline.speedKmh');
  check('car keeps speed / still racing', speed2 > 50, `${speed2} km/h, state=${await evalJs('window.__copperline.state')}`);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 });

  // Pause and restart with keys.
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'p', code: 'KeyP', windowsVirtualKeyCode: 80 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'p', code: 'KeyP', windowsVirtualKeyCode: 80 });
  await sleep(300);
  check('P pauses', (await evalJs('window.__copperline.state')) === 'paused');
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82 });
  await sleep(300);
  check('R restarts to countdown', (await evalJs('window.__copperline.state')) === 'countdown');

  check('no console errors or exceptions', consoleErrors.length === 0, consoleErrors.join(' | '));
} catch (err) {
  console.error('PLAY-TEST ERROR:', err.message);
  failures.push('play-test crashed: ' + err.message);
} finally {
  try { ws?.close(); } catch { /* ignore */ }
  chrome.kill();
}

if (failures.length) { console.error(`${failures.length} FAILURES`); process.exit(1); }
console.log('ALL BROWSER PLAY-TEST CHECKS PASSED');
