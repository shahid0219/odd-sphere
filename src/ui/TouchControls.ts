import type { Input } from '../core/Input';
import type { EventBus } from '../game/EventBus';

function must<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing touch control element: ${selector}`);
  return el;
}

/**
 * Mobile controls: a floating joystick (left), a look-drag zone (right) and
 * Jump / Flip / Interact buttons. All input is forwarded to the shared Input.
 */
export class TouchControls {
  private root = must('#touch');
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
    this.knob.style.transform = 'translate(0px, 0px)';
    this.input.setVirtualMove(0, 0, false);
    for (const code of ['Space', 'KeyQ', 'KeyE']) this.input.setVirtualDown(code, false);
  }

  private bindButton(btn: HTMLButtonElement, code: string): void {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.classList.add('pressed');
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      this.input.pressVirtual(code);
      this.input.setVirtualDown(code, true);
      if (typeof navigator.vibrate === 'function') navigator.vibrate(8);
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
      const rect = this.joystick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const max = rect.width * 0.36;
      const len = Math.hypot(dx, dy);
      if (len > max) {
        dx = (dx / len) * max;
        dy = (dy / len) * max;
      }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.input.setVirtualMove(dx / max, -dy / max, true);
    };

    this.joystick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.joyId !== null) return;
      this.joyId = e.pointerId;
      this.joystick.classList.add('active');
      try {
        this.joystick.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      update(e);
    });
    this.joystick.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyId) return;
      e.preventDefault();
      update(e);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== this.joyId) return;
      this.joyId = null;
      this.joystick.classList.remove('active');
      this.knob.style.transform = 'translate(0px, 0px)';
      this.input.setVirtualMove(0, 0, false);
    };
    this.joystick.addEventListener('pointerup', end);
    this.joystick.addEventListener('pointercancel', end);
  }

  private bindLookZone(): void {
    this.lookZone.addEventListener('pointerdown', (e) => {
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
