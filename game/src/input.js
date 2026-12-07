// input.js — keyboard and mouse for the match: movement, pass, shoot, sprint, switch and
// click-to-aim. It only records intent; main.js decides what the intent means.

const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'KeyX', 'KeyQ', 'ShiftLeft', 'ShiftRight', 'KeyR',
]);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = { x: 640, y: 400, inside: false };
    this.click = null;
    this.enabled = true;
    this.onFirstGesture = null;

    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (MOVE_KEYS.has(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      this._gesture();
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
      this.pressed.clear();
    });

    const toCanvas = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / Math.max(1, r.width)) * canvas.width,
        y: ((e.clientY - r.top) / Math.max(1, r.height)) * canvas.height,
      };
    };
    canvas.addEventListener('pointermove', (e) => {
      const p = toCanvas(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.inside = true;
    });
    canvas.addEventListener('pointerleave', () => {
      this.mouse.inside = false;
    });
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const p = toCanvas(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.inside = true;
      this.click = { ...p };
      this._gesture();
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _gesture() {
    if (this.onFirstGesture) {
      const cb = this.onFirstGesture;
      this.onFirstGesture = null;
      try {
        cb();
      } catch {
        /* audio unlock is best effort */
      }
    }
  }

  isDown(code) {
    return this.down.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  consumeClick() {
    const c = this.click;
    this.click = null;
    return c;
  }

  axisX() {
    let x = 0;
    if (this.down.has('KeyA') || this.down.has('ArrowLeft')) x -= 1;
    if (this.down.has('KeyD') || this.down.has('ArrowRight')) x += 1;
    return x;
  }

  axisZ() {
    let z = 0;
    if (this.down.has('KeyW') || this.down.has('ArrowUp')) z += 1;
    if (this.down.has('KeyS') || this.down.has('ArrowDown')) z -= 1;
    return z;
  }

  endFrame() {
    this.pressed.clear();
  }
}
