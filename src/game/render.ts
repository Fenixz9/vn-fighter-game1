// Procedural 2D art: the arena and the skeletal fighters.
import { type Fighter, GROUND } from "./fighter";
import type { Match, Particle, Projectile } from "./match";

type V = [number, number];
interface Pose {
  lean: number;
  aF: V;
  aB: V;
  lF: V;
  lB: V;
  air: boolean;
}

const IDLE: Pose = { lean: 0.08, aF: [0.75, 1.95], aB: [0.45, 2.15], lF: [0.32, -0.25], lB: [-0.3, -0.18], air: false };
const CROUCH: Pose = { lean: 0.25, aF: [0.9, 1.9], aB: [0.6, 2.0], lF: [1.15, -2.0], lB: [-0.5, -0.9], air: false };
const JUMP: Pose = { lean: 0.1, aF: [1.2, 1.4], aB: [0.6, 1.8], lF: [1.2, -2.2], lB: [0.4, -1.6], air: true };

const ACTIVE: Record<string, Partial<Pose>> = {
  punch: { aF: [1.6, 0.05], aB: [0.4, 2.3], lean: 0.3, lF: [0.5, -0.3], lB: [-0.45, -0.1] },
  kick: { lF: [1.7, -0.05], lB: [-0.15, -0.1], lean: -0.35, aF: [0.9, 1.8], aB: [0.2, 1.6] },
  cpunch: { aF: [1.55, 0.05], lean: 0.4 },
  sweep: { lF: [1.2, 0.0], lean: 0.55, aF: [0.4, 0.6] },
  jpunch: { aF: [1.05, 0.0] },
  jkick: { lF: [1.25, 0.0], lB: [0.4, -1.9], lean: -0.2 },
  orb: { aF: [1.57, 0.0], aB: [1.5, 0.1], lean: 0.2, lF: [0.6, -0.4], lB: [-0.5, 0] },
  rising: { aF: [3.0, 0.0], aB: [0.6, 1.8], lF: [0.6, -1.4], lB: [0.1, -0.3], lean: 0.1, air: true },
  rush: { aF: [1.7, 0.0], aB: [1.2, 1.5], lean: 0.75, lF: [0.75, -0.6], lB: [-0.7, -0.2] },
  slam: { aF: [1.2, 0.0], aB: [1.3, 0.0], lean: 0.5, lF: [0.9, -1.4], lB: [0.2, -1.2], air: true },
};
const WINDUP: Record<string, Partial<Pose>> = {
  punch: { aF: [0.5, 2.4], lean: -0.05 },
  kick: { lF: [1.0, -1.6], lean: -0.15 },
  orb: { aF: [0.3, 1.2], aB: [0.2, 1.3], lean: -0.2 },
  slam: { aF: [3.1, 0.2], aB: [3.0, 0.3], lean: -0.2, air: true },
  rush: { lean: -0.2, aF: [0.4, 2.0] },
};

function lerp(a: number, b: number, k: number) {
  return a + (b - a) * k;
}
function lerpV(a: V, b: V, k: number): V {
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
}
function mix(a: Pose, b: Partial<Pose>, k: number): Pose {
  return {
    lean: lerp(a.lean, b.lean ?? a.lean, k),
    aF: lerpV(a.aF, b.aF ?? a.aF, k),
    aB: lerpV(a.aB, b.aB ?? a.aB, k),
    lF: lerpV(a.lF, b.lF ?? a.lF, k),
    lB: lerpV(a.lB, b.lB ?? a.lB, k),
    air: b.air ?? a.air,
  };
}

function poseFor(f: Fighter, time: number): { p: Pose; rot: number } {
  const bob = Math.sin(time * 0.09 + f.side) * 0.06;
  switch (f.st) {
    case "walk": {
      const ph = f.x * 0.035;
      const s = Math.sin(ph);
      return { p: { ...IDLE, lF: [0.15 + s * 0.4, -0.25 - Math.max(0, Math.cos(ph)) * 0.6], lB: [-0.15 - s * 0.4, -0.25 - Math.max(0, -Math.cos(ph)) * 0.6] }, rot: 0 };
    }
    case "crouch":
      return { p: CROUCH, rot: 0 };
    case "jump":
      return { p: f.vy < -18 ? mix(JUMP, { lF: [0.3, -0.4], lB: [-0.2, -0.3] }, 0.6) : JUMP, rot: 0 };
    case "block":
      return { p: mix(f.blockCrouch ? CROUCH : IDLE, { aF: [1.0, 2.6], aB: [0.9, 2.7], lean: f.blockCrouch ? 0.1 : -0.15 }, 1), rot: 0 };
    case "hit": {
      const p = mix(f.grounded ? IDLE : JUMP, { lean: -0.5, aF: [0.2, 0.5], aB: [-0.5, 0.6] }, 1);
      return { p, rot: f.knock && !f.grounded ? -0.5 : 0 };
    }
    case "down":
    case "ko": {
      const p: Pose = { lean: 0, aF: [2.6, 0.2], aB: [2.9, 0.1], lF: [0.15, -0.1], lB: [-0.1, -0.05], air: true };
      if (!f.grounded) return { p: mix(JUMP, { lean: -0.6, aF: [2.2, 0.3] }, 1), rot: -0.9 };
      return { p, rot: -1.5 };
    }
    case "win": {
      const k = Math.min(1, f.t / 14);
      return { p: mix(IDLE, { aF: [3.05, 0.25], aB: [0.4, 2.1], lean: -0.05 }, k), rot: 0 };
    }
    case "attack": {
      const m = f.move;
      if (!m) return { p: IDLE, rot: 0 };
      const base = m.air ? JUMP : m.crouch ? CROUCH : IDLE;
      const act = ACTIVE[m.id] ?? {};
      const wind = WINDUP[m.id];
      if (f.mt < m.startup) {
        const k = f.mt / Math.max(1, m.startup);
        return { p: wind ? mix(base, wind, k) : mix(base, act, k * 0.6), rot: 0 };
      }
      if (f.mt < m.startup + m.active) return { p: mix(base, act, 1), rot: m.id === "rising" ? -0.15 : 0 };
      const k = (f.mt - m.startup - m.active) / Math.max(1, m.recovery);
      return { p: mix(mix(base, act, 1), base, Math.min(1, k * 1.4)), rot: 0 };
    }
    default:
      return { p: { ...IDLE, lean: IDLE.lean + bob * 0.5, aF: [IDLE.aF[0] + bob, IDLE.aF[1]] }, rot: 0 };
  }
}

function dir(a: number, len: number): V {
  return [Math.sin(a) * len, Math.cos(a) * len];
}
function add(a: V, b: V): V {
  return [a[0] + b[0], a[1] + b[1]];
}

export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * k));
  const b = Math.min(255, Math.round((n & 255) * k));
  return "rgb(" + r + "," + g + "," + b + ")";
}

function limb(ctx: CanvasRenderingContext2D, a: V, b: V, w: number, color: string) {
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0b0814";
  ctx.lineWidth = w + 7;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function ball(ctx: CanvasRenderingContext2D, c: V, r: number, color: string) {
  ctx.beginPath();
  ctx.arc(c[0], c[1], r + 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#0b0814";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c[0], c[1], r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export function drawFighter(ctx: CanvasRenderingContext2D, f: Fighter, time: number) {
  const s = f.def.scale;
  const c = f.def.colors;
  const white = f.flash > 0;
  const col = (hex: string, k = 1) => (white ? "#ffffff" : shade(hex, k));
  const { p, rot } = poseFor(f, time);
  const T1 = 76;
  const T2 = 74;
  const TORSO = 112;
  const UA = 56;
  const LA = 54;

  // Ground shadow.
  const lift = Math.max(0, GROUND - f.y);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0," + (0.45 - Math.min(0.3, lift / 900)) + ")";
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND + 6, 90 * s * (1 - Math.min(0.5, lift / 800)), 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing * s, s);

  // Legs and hip placement.
  const legEnd = (l: V): V => add(dir(l[0], T1), dir(l[0] + l[1], T2));
  const fF = legEnd(p.lF);
  const fB = legEnd(p.lB);
  const hipH = p.air ? 150 : Math.max(fF[1], fB[1]);
  let hip: V = [0, -hipH];
  if (rot !== 0) {
    ctx.translate(0, -34);
    ctx.rotate(rot);
    hip = [0, f.grounded && (f.st === "down" || f.st === "ko") ? 0 : -hipH + 34];
  }
  if (f.invuln > 0 && f.st !== "attack" && Math.floor(time / 3) % 2 === 0) ctx.globalAlpha = 0.55;

  const neck = add(hip, [Math.sin(p.lean) * TORSO, -Math.cos(p.lean) * TORSO]);
  const shF = add(neck, [6, 10]);
  const shB = add(neck, [-10, 12]);
  const head = add(neck, [Math.sin(p.lean) * 34, -Math.cos(p.lean) * 34]);
  const armPts = (sh: V, a: V): [V, V] => {
    const el = add(sh, dir(p.lean + a[0], UA));
    return [el, add(el, dir(p.lean + a[0] + a[1], LA))];
  };
  const [eF, hF] = armPts(shF, p.aF);
  const [eB, hB] = armPts(shB, p.aB);
  const kF = add(hip, dir(p.lF[0], T1));
  const kB = add(hip, dir(p.lB[0], T1));
  const ftF = add(hip, fF);
  const ftB = add(hip, fB);

  // Back limbs.
  limb(ctx, hip, kB, 30, col(c.pants, 0.7));
  limb(ctx, kB, ftB, 26, col(c.pants, 0.7));
  limb(ctx, ftB, add(ftB, [16, 2]), 14, col(c.giDark, 0.8));
  limb(ctx, shB, eB, 22, col(c.skin, 0.75));
  limb(ctx, eB, hB, 20, col(c.skin, 0.75));
  ball(ctx, hB, 14, col(c.accent, 0.75));

  // Torso.
  ctx.lineJoin = "round";
  const perp: V = [Math.cos(p.lean), Math.sin(p.lean)];
  const quad = (w1: number, w2: number) => {
    ctx.beginPath();
    ctx.moveTo(hip[0] - perp[0] * w1, hip[1] - perp[1] * w1);
    ctx.lineTo(neck[0] - perp[0] * w2, neck[1] - perp[1] * w2 + 6);
    ctx.lineTo(neck[0] + perp[0] * w2, neck[1] + perp[1] * w2 + 6);
    ctx.lineTo(hip[0] + perp[0] * w1, hip[1] + perp[1] * w1);
    ctx.closePath();
  };
  quad(30, 40);
  ctx.strokeStyle = "#0b0814";
  ctx.lineWidth = 8;
  ctx.stroke();
  const grad = ctx.createLinearGradient(-40, neck[1], 40, hip[1]);
  grad.addColorStop(0, col(c.gi, 1.25));
  grad.addColorStop(0.55, col(c.gi));
  grad.addColorStop(1, col(c.giDark));
  ctx.fillStyle = grad;
  ctx.fill();
  // Chest opening and belt.
  ctx.strokeStyle = col(c.skin, 0.9);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(neck[0] - 12, neck[1] + 10);
  ctx.lineTo(lerp(neck[0], hip[0], 0.45), lerp(neck[1], hip[1], 0.45));
  ctx.lineTo(neck[0] + 12, neck[1] + 10);
  ctx.stroke();
  limb(ctx, add(hip, [-perp[0] * 30, -perp[1] * 30 - 8]), add(hip, [perp[0] * 30, perp[1] * 30 - 8]), 10, col(c.accent));
  const tail = Math.sin(time * 0.15) * 6;
  limb(ctx, add(hip, [-24, -6]), add(hip, [-40, 26 + tail]), 7, col(c.accent));

  // Head.
  ball(ctx, head, 27, col(c.skin));
  ctx.fillStyle = col(c.hair);
  ctx.beginPath();
  if (f.def.hair === "spike") {
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.95 + i * 0.36;
      ctx.moveTo(head[0] + Math.cos(a) * 24, head[1] + Math.sin(a) * 24);
      ctx.lineTo(head[0] + Math.cos(a + 0.18) * 48, head[1] + Math.sin(a + 0.18) * 48);
      ctx.lineTo(head[0] + Math.cos(a + 0.36) * 24, head[1] + Math.sin(a + 0.36) * 24);
    }
    ctx.arc(head[0], head[1] - 4, 25, Math.PI, Math.PI * 2);
  } else if (f.def.hair === "tail") {
    ctx.arc(head[0], head[1] - 3, 27, Math.PI * 0.95, Math.PI * 2.05);
    ctx.moveTo(head[0] - 20, head[1] - 12);
    ctx.quadraticCurveTo(head[0] - 70, head[1] - 4 + tail, head[0] - 64, head[1] + 40 + tail);
    ctx.quadraticCurveTo(head[0] - 40, head[1] + 6, head[0] - 18, head[1] + 2);
  } else if (f.def.hair === "mohawk") {
    ctx.moveTo(head[0] - 18, head[1] - 18);
    ctx.lineTo(head[0] - 6, head[1] - 62);
    ctx.lineTo(head[0] + 6, head[1] - 52);
    ctx.lineTo(head[0] + 14, head[1] - 22);
  } else {
    ctx.arc(head[0], head[1] + 8, 22, 0.2, Math.PI - 0.2);
  }
  ctx.fill();
  // Headband with trailing ribbon.
  limb(ctx, add(head, [-26, -8]), add(head, [24, -10]), 8, col(c.accent));
  limb(ctx, add(head, [-26, -8]), add(head, [-56, 2 + tail * 1.5]), 6, col(c.accent));
  // Eye.
  ctx.fillStyle = "#0b0814";
  ctx.fillRect(head[0] + 10, head[1] - 4, 11, 5);

  // Front limbs.
  limb(ctx, hip, kF, 32, col(c.pants));
  limb(ctx, kF, ftF, 28, col(c.pants));
  limb(ctx, ftF, add(ftF, [18, 2]), 15, col(c.giDark));
  limb(ctx, shF, eF, 24, col(c.skin));
  limb(ctx, eF, hF, 22, col(c.skin));
  limb(ctx, eF, hF, 6, col(c.skin, 1.2));
  ball(ctx, hF, 16, col(c.accent));

  // Special move aura.
  if (f.st === "attack" && f.move && f.move.level === 3 && f.mt < f.move.startup + f.move.active) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.5;
    const g = ctx.createRadialGradient(hF[0], hF[1], 4, hF[0], hF[1], 80);
    g.addColorStop(0, c.glow);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(hF[0] - 80, hF[1] - 80, 160, 160);
  }
  ctx.restore();
}

export function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, time: number) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const r = 44 + Math.sin(time * 0.6) * 5;
  const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.35, p.color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(p.x - Math.sign(p.vx) * 50, p.y, 60, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, list: Particle[]) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const p of list) {
    const k = p.life / p.max;
    ctx.globalAlpha = k;
    if (p.ring) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 8 * k;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - k) + 4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * k + 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------- Arena ----------
let skyline: HTMLCanvasElement | null = null;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function buildSkyline(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 2200;
  cv.height = 700;
  const ctx = cv.getContext("2d");
  if (!ctx) return cv;
  const rnd = seeded(42);
  // Far layer.
  for (let x = 0; x < 2200; ) {
    const w = 60 + rnd() * 90;
    const h = 180 + rnd() * 300;
    ctx.fillStyle = "#2a1748";
    ctx.fillRect(x, 700 - h, w, h);
    x += w + 4;
  }
  // Near layer with windows.
  for (let x = -20; x < 2200; ) {
    const w = 90 + rnd() * 130;
    const h = 120 + rnd() * 260;
    ctx.fillStyle = "#170c2c";
    ctx.fillRect(x, 700 - h, w, h);
    for (let wy = 700 - h + 16; wy < 690; wy += 26)
      for (let wx = x + 12; wx < x + w - 14; wx += 22) {
        if (rnd() < 0.42) {
          ctx.fillStyle = rnd() < 0.7 ? "rgba(255,190,90,0.75)" : "rgba(90,220,255,0.7)";
          ctx.fillRect(wx, wy, 10, 13);
        }
      }
    x += w + 10;
  }
  return cv;
}

export function drawStage(ctx: CanvasRenderingContext2D, time: number, camX: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, 760);
  sky.addColorStop(0, "#0d0628");
  sky.addColorStop(0.45, "#4a1458");
  sky.addColorStop(0.8, "#e0475f");
  sky.addColorStop(1, "#ffaa5c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1920, 1080);

  // Stars.
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  const rnd = seeded(7);
  for (let i = 0; i < 80; i++) {
    const tw = 0.5 + 0.5 * Math.sin(time * 0.05 + i);
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(rnd() * 1920, rnd() * 360, 2.5, 2.5);
  }
  ctx.globalAlpha = 1;

  // Striped retro sun.
  const sx = 960 - camX * 0.05;
  const sun = ctx.createLinearGradient(0, 230, 0, 650);
  sun.addColorStop(0, "#ffe46b");
  sun.addColorStop(1, "#ff3d7f");
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, 520, 240, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = sun;
  ctx.fillRect(sx - 240, 280, 480, 480);
  ctx.fillStyle = "#c03566";
  for (let i = 0; i < 7; i++) ctx.fillRect(sx - 240, 470 + i * 26 + ((time * 0.3) % 26), 480, 4 + i * 1.6);
  ctx.restore();

  if (!skyline) skyline = buildSkyline();
  ctx.drawImage(skyline, -140 - camX * 0.25, 60);

  // Neon sign.
  const flick = Math.sin(time * 0.7) > -0.92 ? 1 : 0.25;
  ctx.save();
  ctx.font = "bold 64px 'Russo One', 'Arial Black', sans-serif";
  ctx.textAlign = "center";
  ctx.shadowColor = "#ff3fa4";
  ctx.shadowBlur = 30 * flick;
  ctx.fillStyle = flick > 0.5 ? "#ffd1ec" : "#6b2a52";
  ctx.fillText("ARCADE", 380 - camX * 0.4, 300);
  ctx.shadowColor = "#4fd8ff";
  ctx.fillStyle = "#c9f4ff";
  ctx.fillText("ファイト", 1560 - camX * 0.4, 260);
  ctx.restore();

  // Crowd behind the railing.
  const crowdY = 760;
  ctx.fillStyle = "#12071f";
  ctx.fillRect(0, crowdY, 1920, 90);
  for (let i = 0; i < 46; i++) {
    const x = i * 44 + 10 - ((camX * 0.6) % 44);
    const bob = Math.abs(Math.sin(time * 0.08 + i * 1.7)) * 10;
    ctx.fillStyle = i % 3 === 0 ? "#1f0f33" : "#26123c";
    ctx.beginPath();
    ctx.arc(x, crowdY - 6 - bob, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 18, crowdY + 6 - bob, 36, 60);
    if (i % 5 === 0) {
      ctx.fillRect(x + 10, crowdY - 46 - bob, 8, 36); // raised arm
    }
  }
  // Railing.
  ctx.fillStyle = "#3b1d5c";
  ctx.fillRect(0, 835, 1920, 10);
  ctx.fillStyle = "#ff3fa4";
  ctx.globalAlpha = 0.6;
  ctx.fillRect(0, 845, 1920, 3);
  ctx.globalAlpha = 1;

  // Floor with perspective lines.
  const floor = ctx.createLinearGradient(0, 848, 0, 1080);
  floor.addColorStop(0, "#3a1d4f");
  floor.addColorStop(1, "#140a22");
  ctx.fillStyle = floor;
  ctx.fillRect(0, 848, 1920, 232);
  ctx.strokeStyle = "rgba(255,120,200,0.22)";
  ctx.lineWidth = 2;
  const vx = 960 - camX;
  for (let i = -14; i <= 14; i++) {
    ctx.beginPath();
    ctx.moveTo(vx + i * 40, 848);
    ctx.lineTo(vx + i * 260, 1080);
    ctx.stroke();
  }
  for (let j = 0; j < 6; j++) {
    const y = 848 + Math.pow(j / 6, 1.7) * 232;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1920, y);
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(960, 950, 20, 960, 950, 700);
  glow.addColorStop(0, "rgba(255,170,120,0.22)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 848, 1920, 232);
}

export function drawMatchWorld(ctx: CanvasRenderingContext2D, m: Match, time: number) {
  const [a, b] = m.f;
  const camX = (a.x + b.x) / 2 - 960;
  const sh = m.shake;
  ctx.save();
  if (sh > 0) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
  drawStage(ctx, time, camX);
  // Attacker drawn on top.
  const order = a.st === "attack" ? [b, a] : [a, b];
  for (const f of order) drawFighter(ctx, f, time);
  for (const p of m.projectiles) drawProjectile(ctx, p, time);
  drawParticles(ctx, m.particles);
  ctx.restore();
}
