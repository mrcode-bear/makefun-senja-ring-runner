// Keyboard and mouse flight controls. Keys are read as a set each frame so
// combinations (bank while climbing, throttle while braking) just work.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 0;       // -1..1 from screen centre, steers when held
    this.mouseY = 0;
    this.mouseDown = false;
    this.pressed = new Set();
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; });
    canvas.addEventListener('pointerdown', (e) => { this.mouseDown = true; this.track(e, canvas); });
    addEventListener('pointerup', () => { this.mouseDown = false; });
    addEventListener('pointermove', (e) => { if (this.mouseDown) this.track(e, canvas); });
  }

  track(e, canvas) {
    const r = canvas.getBoundingClientRect();
    this.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
  }

  down(...names) { return names.some((n) => this.keys.has(n)); }

  // One-shot key presses, consumed by whoever asks first.
  take(name) {
    if (!this.pressed.has(name)) return false;
    this.pressed.delete(name);
    return true;
  }

  endFrame() { this.pressed.clear(); }

  // Flight axes in -1..1. Pitch up is positive, roll right is positive.
  axes() {
    let pitch = 0, roll = 0, yaw = 0, throttle = 0;
    if (this.down('arrowup', 'i')) pitch += 1;
    if (this.down('arrowdown', 'k')) pitch -= 1;
    if (this.down('arrowright', 'd')) roll += 1;
    if (this.down('arrowleft', 'a')) roll -= 1;
    if (this.down('e')) yaw += 1;
    if (this.down('q')) yaw -= 1;
    if (this.down('w', 'shift')) throttle += 1;
    if (this.down('s', 'control')) throttle -= 1;
    if (this.mouseDown) {
      roll += this.mouseX * 1.4;
      pitch += -this.mouseY * 1.2;
    }
    const cap = (v) => Math.max(-1, Math.min(1, v));
    return { pitch: cap(pitch), roll: cap(roll), yaw: cap(yaw), throttle, brake: this.down('b', ' ') };
  }
}
