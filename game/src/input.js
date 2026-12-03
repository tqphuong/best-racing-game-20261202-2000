// Copperline Rush — keyboard and mouse input in one place. Keys are read as
// a live set; the game polls it each frame. Mouse clicks are delivered as
// button rectangles the menu code registers, so buttons work with a mouse
// and keys work without one.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, consumed by the game
    this.buttons = []; // {x,y,w,h,action} in screen space, rebuilt per frame
    this.mouse = { x: 0, y: 0 };
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('click', (e) => {
      // Trust the click's own coordinates, not only the last mousemove:
      // a press without a prior move (touch, scripted click) still lands.
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      for (const b of this.buttons) {
        if (this.mouse.x >= b.x && this.mouse.x <= b.x + b.w
          && this.mouse.y >= b.y && this.mouse.y <= b.y + b.h) {
          b.action();
          break;
        }
      }
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  /** True once for a key pressed since the last frame; call after polling. */
  wasPressed(name) {
    return this.pressed.has(name);
  }

  /** Called at the start of each frame's drawing: the buttons of the new
   *  frame replace the old ones. Deliberately NOT cleared at frame end, so
   *  a click landing between frames still finds the last frame's buttons. */
  beginFrame() {
    this.buttons = [];
  }

  endFrame() {
    this.pressed.clear();
  }

  /** Register a clickable rectangle for this frame (screen space). */
  button(x, y, w, h, action) {
    this.buttons.push({ x, y, w, h, action });
  }

  /** Driving input for the player car, from arrows or WASD. */
  drive() {
    return {
      throttle: this.down('arrowup', 'w'),
      brake: this.down('arrowdown', 's'),
      steer: (this.down('arrowleft', 'a') ? -1 : 0) + (this.down('arrowright', 'd') ? 1 : 0),
      handbrake: this.down(' '),
    };
  }
}
