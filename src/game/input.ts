// Input layer: turns keyboard, gamepads and phones into one bitmask per player.
// The combat system only ever sees these masks, so devices can be swapped freely.
export const B = {
  left: 1,
  right: 2,
  up: 4,
  down: 8,
  punch: 16,
  kick: 32,
  special: 64,
  block: 128,
  start: 256,
} as const;

export type ButtonName = keyof typeof B;
export const DIRS = B.left | B.right | B.up | B.down;

const KEYMAP: [Record<string, number>, Record<string, number>] = [
  {
    KeyA: B.left,
    KeyD: B.right,
    KeyW: B.up,
    KeyS: B.down,
    KeyJ: B.punch,
    KeyK: B.kick,
    KeyL: B.special,
    KeyI: B.block,
    Enter: B.start,
    Escape: B.start,
    Space: B.punch,
  },
  {
    ArrowLeft: B.left,
    ArrowRight: B.right,
    ArrowUp: B.up,
    ArrowDown: B.down,
    Numpad1: B.punch,
    Numpad2: B.kick,
    Numpad3: B.special,
    Numpad0: B.block,
    KeyN: B.punch,
    KeyM: B.kick,
    Comma: B.special,
    Period: B.block,
    NumpadEnter: B.start,
    Backspace: B.start,
    // Samsung smart-TV remote's Return key (keyCode 10009).
    "10009": B.kick,
    XF86Back: B.kick,
  },
];

export interface RemoteSource {
  mask(slot: 0 | 1): number;
  connected(slot: 0 | 1): boolean;
}

export interface DeviceInfo {
  keyboard: boolean;
  gamepad: string | null;
  phone: boolean;
}

/** Standard Gamepad mapping: A=0 B=1 X=2 Y=3 Start=9, d-pad 12-15, left stick axes 0/1. */
export function readGamepad(pad: Gamepad): number {
  let m = 0;
  const btn = (i: number) => {
    const b = pad.buttons[i];
    return b !== undefined && (b.pressed || b.value > 0.5);
  };
  if (btn(0)) m |= B.punch;
  if (btn(1)) m |= B.kick;
  if (btn(2)) m |= B.special;
  if (btn(3)) m |= B.block;
  if (btn(9) || btn(8)) m |= B.start;
  if (btn(12)) m |= B.up;
  if (btn(13)) m |= B.down;
  if (btn(14)) m |= B.left;
  if (btn(15)) m |= B.right;
  const ax = pad.axes[0] ?? 0;
  const ay = pad.axes[1] ?? 0;
  if (ax < -0.5) m |= B.left;
  if (ax > 0.5) m |= B.right;
  if (ay < -0.55) m |= B.up;
  if (ay > 0.55) m |= B.down;
  return m;
}

export class InputManager {
  private keys: Record<string, boolean> = {};
  private keyUsed: [boolean, boolean] = [false, false];
  remote: RemoteSource | null = null;
  padNames: [string | null, string | null] = [null, null];

  private onDown = (e: KeyboardEvent) => {
    const code = e.code || String(e.keyCode);
    this.keys[code] = true;
    if (KEYMAP[0][code] !== undefined) this.keyUsed[0] = true;
    if (KEYMAP[1][code] !== undefined) this.keyUsed[1] = true;
    if (KEYMAP[0][code] !== undefined || KEYMAP[1][code] !== undefined) e.preventDefault();
  };
  private onUp = (e: KeyboardEvent) => {
    this.keys[e.code || String(e.keyCode)] = false;
  };
  private onBlur = () => {
    this.clear();
  };

  clear() {
    this.keys = {};
  }

  attach() {
    window.addEventListener("keydown", this.onDown);
    window.addEventListener("keyup", this.onUp);
    window.addEventListener("blur", this.onBlur);
  }

  detach() {
    window.removeEventListener("keydown", this.onDown);
    window.removeEventListener("keyup", this.onUp);
    window.removeEventListener("blur", this.onBlur);
  }

  private keyMask(slot: 0 | 1): number {
    let m = 0;
    const map = KEYMAP[slot];
    for (const code in map) {
      const bit = map[code];
      if (bit !== undefined && this.keys[code]) m |= bit;
    }
    return m;
  }

  private pads(): Gamepad[] {
    const out: Gamepad[] = [];
    const list = typeof navigator.getGamepads === "function" ? navigator.getGamepads() : [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p && p.connected) out.push(p);
    }
    return out;
  }

  poll(): [number, number] {
    const pads = this.pads();
    const res: [number, number] = [0, 0];
    for (const slot of [0, 1] as const) {
      let m = this.keyMask(slot);
      const pad = pads[slot];
      this.padNames[slot] = pad ? pad.id : null;
      if (pad) m |= readGamepad(pad);
      if (this.remote) m |= this.remote.mask(slot);
      // Opposite directions cancel out.
      if ((m & B.left) && (m & B.right)) m &= ~(B.left | B.right);
      if ((m & B.up) && (m & B.down)) m &= ~(B.up | B.down);
      res[slot] = m;
    }
    return res;
  }

  devices(slot: 0 | 1): DeviceInfo {
    return {
      keyboard: this.keyUsed[slot],
      gamepad: this.padNames[slot],
      phone: this.remote ? this.remote.connected(slot) : false,
    };
  }
}
