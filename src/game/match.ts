// A best-of-three match: rounds, timer, hit resolution, projectiles and effects.
import { AI } from "./ai";
import { Fighter, GROUND, overlap, type Rect } from "./fighter";
import { type CharDef, type Move, SPECIALS } from "./roster";

export type Mode = "arcade" | "versus" | "cpu" | "training";
export type Phase = "intro" | "fight" | "ko" | "over";

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  owner: 0 | 1;
  life: number;
  color: string;
  alive: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  ring: boolean;
}

export interface MatchConfig {
  mode: Mode;
  chars: [CharDef, CharDef];
  /** CPU level 0..1 per side, or null for a human. */
  cpu: [number | null, number | null];
  effects?: boolean;
  roundSeconds?: number;
}

interface Contact {
  attacker: Fighter;
  defender: Fighter;
  move: Move;
  x: number;
  y: number;
  dir: 1 | -1;
}

export type Sfx = "hit" | "heavy" | "block" | "whoosh" | "ko" | "round" | "fight";

export const ROUND_FRAMES = 99 * 60;
export const WINS_NEEDED = 2;
const START_X: [number, number] = [660, 1260];

export class Match {
  readonly f: [Fighter, Fighter];
  readonly ai: [AI | null, AI | null];
  projectiles: Projectile[] = [];
  particles: Particle[] = [];
  phase: Phase = "intro";
  phaseT = 0;
  round = 1;
  wins: [number, number] = [0, 0];
  timer = ROUND_FRAMES;
  private readonly roundFrames: number;
  hitstop = 0;
  shake = 0;
  frame = 0;
  roundWinner: 0 | 1 | -1 = -1;
  koReason: "ko" | "time" = "ko";
  winner: 0 | 1 | -1 = -1;
  score = 0;
  lastCombo = { hits: 0, dmg: 0 };
  private idleFrames: [number, number] = [0, 0];
  sfx: (s: Sfx) => void = () => {};

  constructor(readonly cfg: MatchConfig) {
    this.roundFrames = (cfg.roundSeconds ?? 99) * 60;
    this.timer = this.roundFrames;
    this.f = [new Fighter(cfg.chars[0], 0, START_X[0]), new Fighter(cfg.chars[1], 1, START_X[1])];
    this.ai = [cfg.cpu[0] === null ? null : new AI(cfg.cpu[0]), cfg.cpu[1] === null ? null : new AI(cfg.cpu[1])];
    if (cfg.mode === "training") {
      this.phase = "fight";
      for (const f of this.f) f.setSt("idle");
      const dummy = this.ai[1];
      if (dummy) dummy.dummy = "idle";
    }
  }

  get training() {
    return this.cfg.mode === "training";
  }

  banner(): { text: string; sub?: string } | null {
    if (this.phase === "intro") {
      if (this.phaseT < 80) return { text: this.round >= 3 && this.wins[0] === 1 && this.wins[1] === 1 ? "ROUND FINAL" : "ROUND " + this.round };
      return { text: "LUTEM!" };
    }
    if (this.phase === "ko" || this.phase === "over") {
      if (this.phaseT < 110 && this.phase === "ko") return { text: this.koReason === "time" ? "TEMPO!" : "K.O." };
      if (this.roundWinner === -1) return { text: "EMPATE" };
      const w = this.f[this.roundWinner];
      const perfect = w.hp === w.maxHp;
      return { text: w.def.name + " VENCE", ...(perfect ? { sub: "PERFEITO!" } : {}) };
    }
    return null;
  }

  update(input: [number, number]) {
    this.frame++;
    this.phaseT++;
    this.updateParticles();
    if (this.shake > 0) this.shake *= 0.85;
    if (this.shake < 0.5) this.shake = 0;
    if (this.hitstop > 0) {
      // Keep human button edges in the short input buffer during hit-stop.
      if (!this.ai[0]) this.f[0].input(input[0]);
      if (!this.ai[1] || (this.training && input[1] !== 0)) this.f[1].input(input[1]);
      this.hitstop--;
      return;
    }
    const [a, b] = this.f;
    const live = this.phase === "fight";
    const masks: [number, number] = [0, 0];
    for (const i of [0, 1] as const) {
      const ai = this.ai[i];
      const me = this.f[i];
      const opp = this.f[i === 0 ? 1 : 0];
      // In training, a human on side 2 takes over the dummy.
      const useAi = ai !== null && !(this.training && i === 1 && input[1] !== 0);
      masks[i] = !live ? 0 : useAi && ai ? ai.think(me, opp, this.projectiles) : input[i];
    }
    a.input(masks[0]);
    b.input(masks[1]);
    if (this.phase === "ko" && this.phaseT < 60 && this.phaseT % 2 === 1) return; // slow motion
    const spawn = (f: Fighter) => this.spawnProjectile(f);
    a.update(b, spawn);
    b.update(a, spawn);
    this.pushApart();
    this.updateProjectiles();
    // Snapshot both attacks before applying either one: simultaneous hits now trade fairly.
    const first = this.findContact(a, b);
    const second = this.findContact(b, a);
    if (first) this.applyContact(first.attacker, first.defender, first.move, first.x, first.y, first.dir, true);
    if (second) this.applyContact(second.attacker, second.defender, second.move, second.x, second.y, second.dir, true);
    if (live && this.phase === "fight" && (a.hp === 0 || b.hp === 0)) {
      if (a.hp === 0 && b.hp === 0) {
        a.setSt("ko"); b.setSt("ko");
        this.roundWinner = -1; this.phase = "ko"; this.phaseT = 0; this.sfx("ko");
      } else if (b.hp === 0) this.knockOut(a, b, a.facing);
      else this.knockOut(b, a, b.facing);
    }
    this.updatePhase();
  }

  private pushApart() {
    const [a, b] = this.f;
    if (Math.abs(a.y - b.y) > 160) return;
    const min = 46 * (a.def.scale + b.def.scale);
    const dx = b.x - a.x;
    if (Math.abs(dx) < min) {
      const push = (min - Math.abs(dx)) / 2;
      const dir = dx === 0 ? (a.facing === 1 ? 1 : -1) : Math.sign(dx);
      a.x -= push * dir;
      b.x += push * dir;
      a.clamp();
      b.clamp();
    }
  }

  private spawnProjectile(f: Fighter) {
    if (this.projectiles.some((p) => p.alive && p.owner === f.side)) return;
    this.projectiles.push({ x: f.x + f.facing * 110, y: f.y - 215 * f.def.scale, vx: f.facing * 15, owner: f.side, life: 140, color: f.def.colors.glow, alive: true });
    this.sfx("whoosh");
  }

  private updateProjectiles() {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.x += p.vx;
      p.life--;
      if (p.life <= 0 || p.x < -100 || p.x > 2020) p.alive = false;
      if (this.frame % 2 === 0) this.emit(p.x - p.vx, p.y, p.color, 1, 3, 8, false);
    }
    // Projectiles clash.
    const live = this.projectiles.filter((p) => p.alive);
    for (const p of live)
      for (const q of live)
        if (p.owner !== q.owner && Math.abs(p.x - q.x) < 70 && Math.abs(p.y - q.y) < 80) {
          p.alive = false;
          q.alive = false;
          this.emit((p.x + q.x) / 2, p.y, "#ffffff", 18, 10, 10, true);
        }
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      const d = this.f[p.owner === 0 ? 1 : 0];
      const box: Rect = { x: p.x - 38, y: p.y - 38, w: 76, h: 76 };
      if (d.invuln > 0 || d.st === "down" || d.st === "ko") continue;
      if (overlap(box, d.hurtbox())) {
        p.alive = false;
        this.applyContact(this.f[p.owner], d, SPECIALS.orb, p.x, p.y, p.vx > 0 ? 1 : -1);
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  private findContact(a: Fighter, d: Fighter): Contact | null {
    const m = a.move;
    if (!m || a.hitDone) return null;
    const hb = a.hitbox();
    if (!hb) return null;
    if (d.invuln > 0 || d.st === "down" || d.st === "ko") return null;
    const hurt = d.hurtbox();
    if (!overlap(hb, hurt)) return null;
    a.hitDone = true;
    const x = (Math.max(hb.x, hurt.x) + Math.min(hb.x + hb.w, hurt.x + hurt.w)) / 2;
    const y = (Math.max(hb.y, hurt.y) + Math.min(hb.y + hb.h, hurt.y + hurt.h)) / 2;
    return { attacker: a, defender: d, move: m, x, y, dir: a.facing };
  }

  /** Damage scaling for long combos. */
  static scale(combo: number) {
    return Math.max(0.4, 1 - 0.1 * combo);
  }

  applyContact(a: Fighter, d: Fighter, m: Move, x: number, y: number, dir: 1 | -1, deferKo = false) {
    if (this.phase !== "fight") return;
    a.energy = Math.min(100, a.energy + 12);
    d.energy = Math.min(100, d.energy + 8);
    if (d.isBlockingAgainst(m)) {
      d.setSt("block");
      d.blockCrouch = (d.mask & 8) !== 0;
      d.stun = m.blockstun;
      d.vx = dir * m.push * 0.9;
      if (!this.training) d.hp = Math.max(1, d.hp - Math.round((m.chip ?? 0) * a.def.power));
      a.vx -= dir * 2;
      this.hitstop = 3;
      this.emit(x, y, "#8fd8ff", 10, 7, 7, false);
      this.emit(x, y, "#8fd8ff", 1, 0, 30, true);
      this.sfx("block");
      return;
    }
    const dmg = Math.round(m.dmg * a.def.power * Match.scale(d.combo));
    d.hp = Math.max(0, d.hp - dmg);
    d.combo++;
    d.comboDmg = d.combo === 1 ? dmg : d.comboDmg + dmg;
    this.lastCombo = { hits: d.combo, dmg: d.comboDmg };
    d.move = null;
    d.stun = m.hitstun;
    d.knock = !!m.knockdown || !d.grounded;
    d.setSt("hit");
    d.vx = dir * m.push;
    if (m.launch !== undefined) d.vy = m.launch;
    else if (d.knock) d.vy = d.grounded ? -12 : -9;
    d.flash = 6;
    const heavy = m.level >= 2;
    this.hitstop = heavy ? 6 : 4;
    this.shake = this.cfg.effects === false ? 0 : heavy ? 11 : 4;
    this.emit(x, y, "#fff3a0", heavy ? 18 : 10, heavy ? 14 : 9, 9, false);
    this.emit(x, y, a.def.colors.glow, 1, 0, heavy ? 60 : 40, true);
    this.sfx(heavy ? "heavy" : "hit");
    if (d.hp <= 0) {
      if (this.training) {
        d.hp = 1;
      } else {
        if (!deferKo) this.knockOut(a, d, dir);
      }
    }
  }

  private knockOut(a: Fighter, d: Fighter, dir: 1 | -1) {
    d.hp = 0;
    d.setSt("ko");
    d.vy = -16;
    d.vx = dir * 9;
    this.roundWinner = a.side;
    this.koReason = "ko";
    this.phase = "ko";
    this.phaseT = 0;
    this.shake = this.cfg.effects === false ? 0 : 16;
    this.sfx("ko");
  }

  private updatePhase() {
    const [a, b] = this.f;
    if (this.phase === "intro") {
      if (this.phaseT === 1) this.sfx("round");
      if (this.phaseT === 80) this.sfx("fight");
      if (this.phaseT >= 120) {
        this.phase = "fight";
        this.phaseT = 0;
        a.setSt("idle");
        b.setSt("idle");
      }
      return;
    }
    if (this.phase === "fight") {
      if (this.training) {
        this.trainingRefill();
        return;
      }
      this.timer--;
      if (this.timer <= 0) {
        this.timer = 0;
        const ra = a.hp / a.maxHp;
        const rb = b.hp / b.maxHp;
        this.roundWinner = ra > rb ? 0 : rb > ra ? 1 : -1;
        this.koReason = "time";
        this.phase = "ko";
        this.phaseT = 0;
        this.sfx("ko");
      }
      return;
    }
    if (this.phase === "ko") {
      const w = this.roundWinner === -1 ? null : this.f[this.roundWinner];
      if (this.phaseT === 110 && w && w.st !== "ko") {
        w.move = null;
        w.vx = 0;
        w.setSt("win");
      }
      if (this.phaseT === 110) {
        for (const f of this.f) if (f !== w && f.st !== "ko") f.setSt("intro");
      }
      if (this.phaseT >= 230) this.endRound();
    }
  }

  private endRound() {
    const w = this.roundWinner;
    if (w !== -1) {
      this.wins[w]++;
      if (w === 0) {
        const f = this.f[0];
        this.score += f.hp * 10 + Math.ceil(this.timer / 60) * 100 + (f.hp === f.maxHp ? 30000 : 0);
      }
    }
    const done = this.wins[0] >= WINS_NEEDED || this.wins[1] >= WINS_NEEDED || this.round >= 5;
    if (done) {
      this.winner = this.wins[0] > this.wins[1] ? 0 : this.wins[1] > this.wins[0] ? 1 : -1;
      this.phase = "over";
      this.phaseT = 0;
      return;
    }
    this.round++;
    this.timer = this.roundFrames;
    this.projectiles = [];
    this.roundWinner = -1;
    this.f[0].reset(START_X[0]);
    this.f[1].reset(START_X[1]);
    this.phase = "intro";
    this.phaseT = 0;
  }

  private trainingRefill() {
    for (const i of [0, 1] as const) {
      const f = this.f[i];
      if (f.st === "hit" || f.st === "down") this.idleFrames[i] = 0;
      else this.idleFrames[i]++;
      if (this.idleFrames[i] > 60 && f.hp < f.maxHp) {
        f.hp = f.maxHp;
        f.redHp = f.maxHp;
      }
    }
  }

  emit(x: number, y: number, color: string, n: number, speed: number, size: number, ring: boolean) {
    const count = this.cfg.effects === false ? Math.min(n, ring ? 1 : 3) : n;
    for (let i = 0; i < count && this.particles.length < 160; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.8);
      const life = ring ? 16 : 14 + Math.floor(Math.random() * 14);
      this.particles.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (ring ? 0 : 2), life, max: life, color, size, ring });
    }
  }

  private updateParticles() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (!p.ring) p.vy += 0.4;
      if (p.y > GROUND + 10) p.vy *= -0.4;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}
