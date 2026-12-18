import type { Input } from '../core/Input';
import type { EventBus } from '../game/EventBus';

function must<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing touch control element: ${selector}`);
  return el;
}

/**
 * Mobile controls: drag anywhere to look, a floating joystick that appears
 * where the left thumb lands, and Jump / Flip / Interact buttons.
 */
export class TouchControls {
  private root = must('#touch');
  private joyZone = must('#joy-zone');
  private joystick = must('#joystick');
  private knob = must('#joystick-knob');
  private lookZone = must('#look-zone');
  private interactBtn = must<HTMLButtonElement>('#btn-interact');
  private interactLabel = must('#btn-interact-label');
  private jumpBtn = must<HTMLButtonElement>('#btn-jump');
  private flipBtn = must<HTMLButtonElement>('#btn-flip');

  private joyId: number | null = null;
  private lookId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;
  private joyCx = 0;
  private joyCy = 0;
  private joyMax = 44;

  constructor(
    private input: Input,
    events: EventBus,
  ) {
    this.bindJoystick();
    this.bindLookZone();
    this.bindButton(this.jumpBtn, 'Space');
    this.bindButton(this.flipBtn, 'KeyQ');
    this.bindButton(this.interactBtn, 'KeyE');

    events.on('prompt:changed', (prompt) => {
      const show = prompt?.action === 'interact';
      this.interactBtn.classList.toggle('hidden', !show);
      if (show) this.interactLabel.textContent = prompt.label;
    });
    events.on('hud:visible', ({ visible }) => {
      if (!visible) this.interactBtn.classList.add('hidden');
    });

    const prevent = (e: Event): void => e.preventDefault();
    this.root.addEventListener('contextmenu', prevent);
  }

  setActive(active: boolean): void {
    this.root.classList.toggle('hidden', !active);
    if (!active) this.releaseAll();
  }

  private releaseAll(): void {
    this.joyId = null;
    this.lookId = null;
    this.resetJoystick();
    this.input.setVirtualMove(0, 0, false);
    for (const code of ['Space', 'KeyQ', 'KeyE']) this.input.setVirtualDown(code, false);
  }

  private resetJoystick(): void {
    this.joystick.classList.remove('active');
    this.joystick.style.left = '';
    this.joystick.style.top = '';
    this.joystick.style.bottom = '';
    this.knob.style.transform = 'translate(0px, 0px)';
  }

  private bindButton(btn: HTMLButtonElement, code: string): void {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.pointerType === 'touch') btn.classList.add('pressed');
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      this.input.pressVirtual(code);
      this.input.setVirtualDown(code, true);
      if (typeof navigator.vibrate === 'function') navigator.vibrate(6);
    });
    const release = (e: Event): void => {
      e.preventDefault();
      btn.classList.remove('pressed');
      this.input.setVirtualDown(code, false);
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', () => {
      btn.classList.remove('pressed');
      this.input.setVirtualDown(code, false);
    });
  }

  private bindJoystick(): void {
    const update = (e: PointerEvent): void => {
      let dx = e.clientX - this.joyCx;
      let dy = e.clientY - this.joyCy;
      const len = Math.hypot(dx, dy);
      if (len > this.joyMax) {
        dx = (dx / len) * this.joyMax;
        dy = (dy / len) * this.joyMax;
      }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.input.setVirtualMove(dx / this.joyMax, -dy / this.joyMax, true);
    };

    this.joyZone.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault();
      e.stopPropagation();
      if (this.joyId !== null) return;
      this.joyId = e.pointerId;
      const rect = this.joyZone.getBoundingClientRect();
      this.joyMax = Math.min(46, rect.width * 0.3);
      // The joystick springs to where the thumb lands. It sits inside the joy
      // zone, so its left/top are offsets from the zone, not from the screen.
      const half = (this.joystick.offsetWidth || 118) / 2;
      this.joyCx = Math.min(Math.max(e.clientX, rect.left + half), rect.right - half);
      this.joyCy = Math.min(Math.max(e.clientY, rect.top + half), rect.bottom - half);
      this.joystick.style.left = `${this.joyCx - rect.left - half}px`;
      this.joystick.style.top = `${this.joyCy - rect.top - half}px`;
      this.joystick.style.bottom = 'auto';
      this.joystick.classList.add('active');
      try {
        this.joyZone.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      update(e);
    });
    this.joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyId) return;
      e.preventDefault();
      update(e);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== this.joyId) return;
      this.joyId = null;
      this.resetJoystick();
      this.input.setVirtualMove(0, 0, false);
    };
    this.joyZone.addEventListener('pointerup', end);
    this.joyZone.addEventListener('pointercancel', end);
  }

  private bindLookZone(): void {
    this.lookZone.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault();
      if (this.lookId !== null) return;
      this.lookId = e.pointerId;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
      try {
        this.lookZone.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    });
    this.lookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookId) return;
      e.preventDefault();
      const dx = e.clientX - this.lastLookX;
      const dy = e.clientY - this.lastLookY;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
      this.input.addTouchLook(dx, dy);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== this.lookId) return;
      this.lookId = null;
    };
    this.lookZone.addEventListener('pointerup', end);
    this.lookZone.addEventListener('pointercancel', end);
  }
}
