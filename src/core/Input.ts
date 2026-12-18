/**
 * Unified input for keyboard, mouse (pointer lock) and the mobile touch
 * controls. TouchControls calls the virtual* methods; the rest of the game
 * only reads the aggregated state.
 */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private virtualDown = new Set<string>();
  private pointerLocked = false;

  private lookX = 0;
  private lookY = 0;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualActive = false;

  /** True when the last look delta came from a touch drag (uses touch sensitivity). */
  lastLookWasTouch = false;

  enabled = true;

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (e.repeat) return;
    if (this.isGameKey(e.code)) e.preventDefault();
    this.down.add(e.code);
    this.pressed.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.down.delete(e.code);
  };

  private onBlur = (): void => {
    this.down.clear();
    this.virtualDown.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualActive = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.pointerLocked || !this.enabled) return;
    this.lookX += e.movementX;
    this.lookY += e.movementY;
    this.lastLookWasTouch = false;
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  private isGameKey(code: string): boolean {
    return (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Tab'
    );
  }

  requestPointerLock(): void {
    if (this.pointerLocked) return;
    try {
      const result = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (result && typeof result.catch === 'function') result.catch(() => undefined);
    } catch {
      // Pointer lock is optional: the game still works without it.
    }
  }

  exitPointerLock(): void {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  get isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  isDown(code: string): boolean {
    return this.down.has(code) || this.virtualDown.has(code);
  }

  /** True once per physical press. */
  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  /** Virtual buttons (touch) feed the same "pressed" queue as keys. */
  pressVirtual(code: string): void {
    this.pressed.add(code);
  }

  /** Virtual buttons can also be held (used for variable jump height). */
  setVirtualDown(code: string, down: boolean): void {
    if (down) this.virtualDown.add(code);
    else this.virtualDown.delete(code);
  }

  setVirtualMove(x: number, y: number, active: boolean): void {
    this.virtualMoveX = active ? x : 0;
    this.virtualMoveY = active ? y : 0;
    this.virtualActive = active;
  }

  /** Adds a touch look delta in CSS pixels. */
  addTouchLook(dx: number, dy: number): void {
    if (!this.enabled) return;
    this.lookX += dx;
    this.lookY += dy;
    this.lastLookWasTouch = true;
  }

  /** Adds look delta from debug / programmatic sources (pixels). */
  addLook(dx: number, dy: number): void {
    this.lookX += dx;
    this.lookY += dy;
  }

  /** Movement axes: x = right(+)/left(-), y = forward(+)/back(-). Length ≤ 1. */
  getMove(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.down.has('KeyD') || this.down.has('ArrowRight')) x += 1;
    if (this.down.has('KeyA') || this.down.has('ArrowLeft')) x -= 1;
    if (this.down.has('KeyW') || this.down.has('ArrowUp')) y += 1;
    if (this.down.has('KeyS') || this.down.has('ArrowDown')) y -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    let vx = 0;
    let vy = 0;
    if (this.virtualActive) {
      vx = this.virtualMoveX;
      vy = this.virtualMoveY;
      const vlen = Math.hypot(vx, vy);
      if (vlen > 1) {
        vx /= vlen;
        vy /= vlen;
      }
    }
    return { x: x + vx, y: y + vy };
  }

  isSprinting(): boolean {
    return this.down.has('ShiftLeft') || this.down.has('ShiftRight');
  }

  /** Returns accumulated look delta for this frame and clears it. */
  consumeLook(): { x: number; y: number } {
    const out = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return out;
  }

  /** Clears one-shot presses at the end of a frame. */
  endFrame(): void {
    this.pressed.clear();
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
  }
}
