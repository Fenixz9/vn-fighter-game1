// CPU opponent: reads a delayed view of the opponent, reacts to spacing and actions,
// learns simple habits, and drives its fighter through the same input bitmask a human uses.
import { B } from "./input";
import type { Fighter } from "./fighter";
import type { Projectile } from "./match";

const FWD = 1 << 12;
const BACK = 1 << 13;

interface Step {
  m: number;
  f: number;
}

interface Snap {
  st: string;
  x: number;
  vy: number;
  vx: number;
  moveId: string | null;
  mt: number;
  startup: number;
  active: number;
  total: number;
  low: boolean;
  overhead: boolean;
  crouch: boolean;
  blocking: boolean;
}

export type DummyMode = "cpu" | "idle" | "block" | "jump";

function snap(f: Fighter): Snap {
  const m = f.move;
  return {
    st: f.st,
    x: f.x,
    vy: f.vy,
    vx: f.vx,
    moveId: m ? m.id : null,
    mt: f.mt,
    startup: m ? m.startup : 0,
    active: m ? m.active : 0,
    total: m ? m.startup + m.active + m.recovery : 0,
    low: m ? !!m.low : false,
    overhead: m ? !!m.overhead : false,
    crouch: f.crouching,
    blocking: f.st === "block",
  };
}

export class AI {
  dummy: DummyMode = "cpu";
  private plan: Step[] = [];
  private hist: Snap[] = [];
  private frame = 0;
  private cool = 0;
  private reacted = "";
  private habit = { jumps: 0, crouchBlocks: 0, standBlocks: 0 };
  private prevOppSt = "";

  constructor(readonly level: number) {}

  private get delay() {
    return Math.round(24 - this.level * 18);
  }

  private chance(base: number, scale: number) {
    return Math.random() < base + scale * this.level;
  }

  think(me: Fighter, opp: Fighter, projs: Projectile[]): number {
    this.frame++;
    if (this.dummy === "idle") return 0;
    if (this.dummy === "block") return B.block;
    if (this.dummy === "jump") return this.frame % 50 < 3 ? B.up : 0;

    const now = snap(opp);
    this.hist.push(now);
    if (this.hist.length > 40) this.hist.shift();
    const seen = this.hist[Math.max(0, this.hist.length - 1 - this.delay)] ?? now;
    this.learn(now);
    if (this.cool > 0) this.cool--;
    const dist = Math.abs(opp.x - me.x);

    if (me.free) {
      const def = this.defend(me, seen, dist, projs);
      if (def) this.plan = def;
    }
    if (this.plan.length === 0 && (me.free || me.st === "jump")) this.plan = this.decide(me, seen, dist);
    return this.output(me);
  }

  private learn(now: Snap) {
    if (now.st === "jump" && this.prevOppSt !== "jump") this.habit.jumps++;
    if (now.st === "block" && this.prevOppSt !== "block") {
      if (now.crouch) this.habit.crouchBlocks++;
      else this.habit.standBlocks++;
    }
    this.prevOppSt = now.st;
  }

  private defend(me: Fighter, seen: Snap, dist: number, projs: Projectile[]): Step[] | null {
    // React once to each attack the opponent starts.
    if (seen.st === "attack" && seen.moveId) {
      const id = seen.moveId + ":" + (this.frame - seen.mt);
      if (this.reacted !== id && dist < 380 && seen.mt < seen.startup + seen.active) {
        this.reacted = id;
        if (this.chance(0.2, 0.65)) {
          const hold = Math.max(8, seen.total - seen.mt + 6);
          return [{ m: B.block | (seen.low ? B.down : 0), f: hold }];
        }
      }
    }
    // Anti-air a descending jump-in.
    if (seen.st === "jump" && seen.vy > -6 && dist < 330) {
      const id = "air:" + Math.floor(this.frame / 40);
      if (this.reacted !== id) {
        this.reacted = id;
        const boost = Math.min(0.25, this.habit.jumps * 0.03);
        if (this.chance(0.1 + boost, 0.6)) {
          const idx = me.def.specials.indexOf("rising");
          if (idx >= 0) return [{ m: B.special | (idx === 1 ? B.down : 0), f: 2 }, { m: 0, f: 6 }];
          return [{ m: B.punch, f: 2 }, { m: 0, f: 4 }];
        }
        return [{ m: B.block, f: 20 }];
      }
    }
    // Incoming projectile.
    for (const p of projs) {
      if (p.owner === me.side) continue;
      const toward = (me.x - p.x) * p.vx > 0;
      const d = Math.abs(me.x - p.x);
      if (!toward || d > 480) continue;
      const id = "proj:" + Math.round(p.life / 200);
      if (this.reacted === id) continue;
      this.reacted = id;
      if (d > 250 && this.chance(0.1, 0.5)) return [{ m: B.up | FWD, f: 3 }, { m: 0, f: 16 }, { m: B.kick, f: 2 }];
      if (this.chance(0.2, 0.6)) return [{ m: B.block, f: 28 }];
    }
    return null;
  }

  private combo(me: Fighter): Step[] {
    const steps: Step[] = [
      { m: B.punch, f: 2 },
      { m: 0, f: 3 },
    ];
    if (this.level > 0.4) steps.push({ m: B.punch, f: 2 }, { m: 0, f: 3 });
    steps.push({ m: B.kick, f: 2 }, { m: 0, f: 5 });
    if (this.level > 0.5) {
      const idx = me.def.specials[0] === "orb" ? 1 : 0;
      steps.push({ m: B.special | (idx === 1 ? B.down : 0), f: 2 });
    }
    steps.push({ m: 0, f: 14 });
    return steps;
  }

  private special(me: Fighter, kind: string): Step[] | null {
    const idx = me.def.specials.indexOf(kind as (typeof me.def.specials)[0]);
    if (idx < 0) return null;
    return [
      { m: B.special | (idx === 1 ? B.down : 0), f: 2 },
      { m: 0, f: 20 },
    ];
  }

  private wait() {
    return [{ m: 0, f: 6 + Math.round((1 - this.level) * 18 * Math.random()) }];
  }

  private decide(me: Fighter, seen: Snap, dist: number): Step[] {
    if (me.st === "jump") return [{ m: 0, f: 1 }];
    const L = this.level;
    const r = Math.random();
    const recovering = seen.st === "attack" && seen.mt >= seen.startup + seen.active;
    if (recovering && dist < 280 && this.chance(0.2, 0.7)) return this.combo(me);
    if ((seen.st === "down" || seen.st === "hit") && dist > 200) return [{ m: FWD, f: 10 }];

    if (dist > 620) {
      if (this.cool <= 0 && this.chance(0.2, 0.35)) {
        this.cool = Math.round(90 - 50 * L);
        const s = this.special(me, "orb");
        if (s) return s;
      }
      if (r < 0.12) {
        const s = this.special(me, "rush");
        if (s && dist < 760) return s;
      }
      return [{ m: FWD, f: 16 + Math.round(Math.random() * 20) }];
    }
    if (dist > 270) {
      const jumpBias = 0.1 + Math.min(0.15, this.habit.crouchBlocks * 0.03);
      if (r < jumpBias) return [{ m: B.up | FWD, f: 3 }, { m: 0, f: 13 + Math.round(Math.random() * 4) }, { m: B.kick, f: 2 }, { m: 0, f: 20 }];
      if (r < 0.55) return [{ m: FWD, f: 10 + Math.round(Math.random() * 12) }];
      if (r < 0.68 && this.cool <= 0) {
        this.cool = 80;
        const s = this.special(me, "orb") ?? this.special(me, "rush");
        if (s) return s;
      }
      if (r < 0.8) return [{ m: BACK, f: 8 + Math.round(Math.random() * 10) }];
      return this.wait();
    }
    // Close range mix-up, biased against the opponent's blocking habits.
    const lowBias = Math.min(0.2, this.habit.standBlocks * 0.03);
    const highBias = Math.min(0.2, this.habit.crouchBlocks * 0.03);
    const options: Array<[number, () => Step[]]> = [
      [0.3 + 0.3 * L, () => this.combo(me)],
      [0.12 + lowBias, () => [{ m: B.down | B.kick, f: 2 }, { m: B.down, f: 24 }]],
      [0.06 + highBias, () => [{ m: B.up | FWD, f: 3 }, { m: 0, f: 12 }, { m: B.punch, f: 2 }, { m: 0, f: 18 }]],
      [0.14, () => [{ m: B.block | (seen.crouch ? B.down : 0), f: 16 }]],
      [0.12, () => [{ m: BACK, f: 14 }]],
      [0.08 + 0.1 * L, () => this.special(me, me.def.specials[1]) ?? this.wait()],
      [0.3 * (1 - L), () => this.wait()],
    ];
    let total = 0;
    for (const o of options) total += o[0];
    let pick = Math.random() * total;
    for (const o of options) {
      pick -= o[0];
      if (pick <= 0) return o[1]();
    }
    return this.wait();
  }

  private output(me: Fighter): number {
    const step = this.plan[0];
    if (!step) return 0;
    step.f--;
    if (step.f <= 0) this.plan.shift();
    let m = step.m & 0xfff;
    if (step.m & FWD) m |= me.fwdBit;
    if (step.m & BACK) m |= me.backBit;
    return m;
  }
}
