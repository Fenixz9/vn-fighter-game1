// Fighter physics and state machine. Reads only an input bitmask.
import { B } from "./input";
import { type CharDef, type Move, NORMALS, SPECIALS, SUPER, moveTotal } from "./roster";

export const GROUND = 940;
export const WALL_L = 80;
export const WALL_R = 1840;
export const GRAVITY = 1.7;
export const JUMP_VY = -33;

export type FState = "intro" | "idle" | "walk" | "crouch" | "jump" | "attack" | "block" | "hit" | "down" | "ko" | "win";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function overlap(a: Rect, b: Rect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class Fighter {
  x: number;
  y = GROUND;
  vx = 0;
  vy = 0;
  facing: 1 | -1;
  st: FState = "intro";
  t = 0;
  hp: number;
  redHp: number;
  readonly maxHp: number;
  move: Move | null = null;
  mt = 0;
  hitDone = false;
  chain = 0;
  stun = 0;
  knock = false;
  blockCrouch = false;
  combo = 0;
  comboDmg = 0;
  invuln = 0;
  airUsed = false;
  flash = 0;
  mask = 0;
  pressed = 0;
  landed = 0;
  energy = 0;
  private buffered = 0;
  private bufferFrames = 0;

  constructor(
    readonly def: CharDef,
    readonly side: 0 | 1,
    x: number,
  ) {
    this.x = x;
    this.facing = side === 0 ? 1 : -1;
    this.maxHp = def.health;
    this.hp = def.health;
    this.redHp = def.health;
  }

  reset(x: number) {
    this.x = x;
    this.y = GROUND;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.side === 0 ? 1 : -1;
    this.hp = this.maxHp;
    this.redHp = this.maxHp;
    this.move = null;
    this.stun = 0;
    this.combo = 0;
    this.comboDmg = 0;
    this.knock = false;
    this.mask = 0;
    this.pressed = 0;
    this.buffered = 0;
    this.bufferFrames = 0;
    this.hitDone = false;
    this.chain = 0;
    this.invuln = 0;
    this.airUsed = false;
    this.flash = 0;
    this.landed = 0;
    this.energy = 0;
    this.setSt("intro");
  }

  setSt(s: FState) {
    if (this.st !== s) {
      this.st = s;
      this.t = 0;
    }
  }

  get grounded() {
    return this.y >= GROUND && this.vy >= 0;
  }
  get fwdBit() {
    return this.facing === 1 ? B.right : B.left;
  }
  get backBit() {
    return this.facing === 1 ? B.left : B.right;
  }
  get crouching() {
    if (this.st === "crouch") return true;
    if (this.st === "block") return this.blockCrouch;
    if (this.st === "attack" && this.move) return !!this.move.crouch;
    return false;
  }
  get free() {
    return this.st === "idle" || this.st === "walk" || this.st === "crouch" || this.st === "block";
  }

  hurtbox(): Rect {
    if (this.st === "down" || (this.st === "ko" && this.grounded)) return { x: this.x - 90, y: this.y - 60, w: 180, h: 60 };
    const s = this.def.scale;
    const h = (this.crouching ? 190 : this.grounded ? 320 : 250) * s;
    const top = this.grounded ? this.y - h : this.y - h - 30;
    return { x: this.x - 48 * s, y: top, w: 96 * s, h };
  }

  isActive() {
    const m = this.move;
    return !!m && this.st === "attack" && this.mt >= m.startup && this.mt < m.startup + m.active;
  }

  inRecovery() {
    const m = this.move;
    return !!m && this.st === "attack" && this.mt >= m.startup + m.active;
  }

  hitbox(): Rect | null {
    const m = this.move;
    if (!m || !this.isActive() || m.projectile) return null;
    const [ox, oy, w, h] = m.box;
    const s = this.def.scale;
    const left = this.facing === 1 ? this.x + ox * s : this.x - ox * s - w * s;
    return { x: left, y: this.y + oy * s, w: w * s, h: h * s };
  }

  input(mask: number) {
    const fresh = mask & ~this.mask;
    if (fresh) {
      this.buffered |= fresh;
      this.bufferFrames = 8;
    }
    this.pressed = this.buffered;
    this.mask = mask;
  }

  pickAttack(): Move | null {
    const p = this.pressed;
    const m = this.mask;
    const down = (m & B.down) !== 0;
    if (!this.grounded) {
      if (p & B.kick) return NORMALS.jkick;
      if (p & B.punch) return NORMALS.jpunch;
      return null;
    }
    if ((m & (B.special | B.punch)) === (B.special | B.punch) && (p & (B.special | B.punch)) && this.energy >= 100) return SUPER;
    if (p & B.special) return SPECIALS[this.def.specials[down ? 1 : 0]];
    if (p & B.kick) return down ? NORMALS.sweep : NORMALS.kick;
    if (p & B.punch) return down ? NORMALS.cpunch : NORMALS.punch;
    return null;
  }

  startMove(m: Move) {
    if (m.id === "super") this.energy = Math.max(0, this.energy - 100);
    this.move = m;
    this.mt = 0;
    this.hitDone = false;
    this.buffered = 0;
    this.bufferFrames = 0;
    this.pressed = 0;
    this.setSt("attack");
    this.t = 0;
    if (this.grounded) this.vx = 0;
    if (m.vx0 !== undefined) this.vx = m.vx0 * this.facing;
    if (m.vy0 !== undefined) this.vy = m.vy0;
    if (m.invuln !== undefined) this.invuln = m.invuln;
  }

  /** Blocks when holding defense, or holding back while standing/crouching. */
  isBlockingAgainst(m: Move): boolean {
    if (!this.grounded) return false;
    const holdBack = (this.st === "idle" || this.st === "walk" || this.st === "crouch") && (this.mask & this.backBit) !== 0;
    if (this.st !== "block" && !holdBack) return false;
    const crouchBlock = this.st === "block" ? this.blockCrouch : (this.mask & B.down) !== 0;
    if (m.low && !crouchBlock) return false;
    if (m.overhead && crouchBlock) return false;
    return true;
  }

  update(opp: Fighter, spawn: (f: Fighter) => void) {
    this.t++;
    if (this.bufferFrames > 0) {
      this.bufferFrames--;
      if (this.bufferFrames === 0) {
        this.buffered = 0;
        this.pressed = 0;
      }
    }
    if (this.landed > 0) this.landed--;
    if (this.flash > 0) this.flash--;
    if (this.invuln > 0) this.invuln--;
    if (this.redHp > this.hp && this.stun <= 0) this.redHp = Math.max(this.hp, this.redHp - 7);

    switch (this.st) {
      case "intro":
      case "win":
      case "ko":
        break;
      case "hit":
        this.stun--;
        if (this.grounded && this.stun <= 0) {
          if (this.knock) {
            this.setSt("down");
          } else {
            this.combo = 0;
            this.setSt("idle");
          }
        }
        break;
      case "down":
        if (this.t > 46) {
          this.combo = 0;
          this.knock = false;
          this.invuln = 24;
          this.setSt("idle");
        }
        break;
      case "attack":
        this.updateAttack(spawn);
        break;
      case "jump": {
        const atk = this.airUsed ? null : this.pickAttack();
        if (atk) {
          this.airUsed = true;
          const vx = this.vx;
          this.startMove(atk);
          this.vx = vx;
        }
        break;
      }
      default:
        this.updateFree(opp);
    }
    this.physics();
  }

  private updateAttack(spawn: (f: Fighter) => void) {
    const m = this.move;
    if (!m) {
      this.setSt("idle");
      return;
    }
    this.mt++;
    if (m.projectile && this.mt === m.startup) spawn(this);
    if (m.dashVx !== undefined && this.mt >= m.startup && this.mt < m.startup + m.active) this.vx = m.dashVx * this.facing;
    else if (m.dashVx !== undefined && this.grounded) this.vx *= 0.7;
    // Combo cancels on contact.
    if (this.hitDone && this.mt >= m.startup && !m.air) {
      const next = this.pickAttack();
      if (next && (next.level > m.level || (next.level === 1 && m.level === 1 && this.chain < 2))) {
        this.chain = next.level === m.level ? this.chain + 1 : this.chain;
        this.startMove(next);
        return;
      }
    }
    if (this.mt >= moveTotal(m) && this.grounded) {
      this.endMove();
    }
  }

  private endMove() {
    this.move = null;
    this.chain = 0;
    this.setSt(this.mask & B.down ? "crouch" : "idle");
  }

  private updateFree(opp: Fighter) {
    if (!this.grounded) return;
    if (this.st === "block" && this.stun > 0) {
      this.stun--;
      return;
    }
    this.facing = opp.x >= this.x ? 1 : -1;
    const m = this.mask;
    const atk = this.pickAttack();
    if (atk) {
      this.chain = 0;
      this.startMove(atk);
      return;
    }
    if (m & B.block) {
      this.setSt("block");
      this.blockCrouch = (m & B.down) !== 0;
      this.vx = 0;
    } else if (m & B.up) {
      this.setSt("jump");
      this.airUsed = false;
      this.vy = JUMP_VY;
      const dir = m & B.right ? 1 : m & B.left ? -1 : 0;
      this.vx = dir * 8.8;
    } else if (m & B.down) {
      this.setSt("crouch");
      this.vx = 0;
    } else if (m & (B.left | B.right)) {
      this.setSt("walk");
      const dir = m & B.right ? 1 : -1;
      const backing = (m & this.backBit) !== 0;
      this.vx = dir * this.def.speed * (backing ? 0.75 : 1);
    } else {
      this.setSt("idle");
      this.vx = 0;
    }
  }

  private physics() {
    if (this.y < GROUND || this.vy < 0) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= GROUND) {
        this.y = GROUND;
        this.vy = 0;
        this.land();
      }
    }
    this.x += this.vx;
    if (this.grounded && (this.st === "hit" || this.st === "block" || this.st === "down" || this.st === "ko")) this.vx *= 0.82;
    this.clamp();
  }

  /** Also called after body pushing, which can otherwise push a fighter through a wall. */
  clamp() {
    if (this.x < WALL_L) {
      this.x = WALL_L;
      this.vx = 0;
    }
    if (this.x > WALL_R) {
      this.x = WALL_R;
      this.vx = 0;
    }
  }

  private land() {
    this.landed = 8;
    if (this.st === "jump") {
      this.vx = 0;
      this.setSt("idle");
    } else if (this.st === "attack" && this.move && this.move.air) {
      this.vx = 0;
      this.endMove();
    } else if (this.st === "hit" && this.knock) {
      this.setSt("down");
    }
  }
}
