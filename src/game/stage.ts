// Cached arena art. Expensive gradients, buildings and floor geometry are built once per arena.
import type { ArenaDef } from "./arenas";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function skyline(ctx: CanvasRenderingContext2D, arena: ArenaDef, rnd: () => number) {
  if (arena.kind === "jungle") {
    ctx.fillStyle = arena.far;
    ctx.beginPath();
    ctx.moveTo(0, 720);
    for (let x = 0; x <= 1920; x += 160) ctx.lineTo(x, 500 - rnd() * 210);
    ctx.lineTo(1920, 780);
    ctx.lineTo(0, 780);
    ctx.fill();
    for (let x = -30; x < 1950; x += 95) {
      const h = 130 + rnd() * 180;
      ctx.fillStyle = arena.near;
      ctx.fillRect(x + 30, 760 - h, 22, h + 90);
      for (let j = 0; j < 6; j++) {
        ctx.beginPath();
        ctx.ellipse(x + 40 + (rnd() - 0.5) * 110, 750 - h + (rnd() - 0.5) * 80, 58, 28, rnd() * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }
  for (let x = 0; x < 1920; ) {
    const w = 60 + rnd() * 90;
    const h = 170 + rnd() * 300;
    ctx.fillStyle = arena.far;
    ctx.fillRect(x, 760 - h, w, h);
    x += w + 5;
  }
  for (let x = -20; x < 1920; ) {
    const w = 90 + rnd() * 130;
    const h = 110 + rnd() * 250;
    ctx.fillStyle = arena.near;
    ctx.fillRect(x, 770 - h, w, h);
    for (let wy = 770 - h + 16; wy < 740; wy += 28) {
      for (let wx = x + 12; wx < x + w - 14; wx += 23) {
        if (rnd() < 0.4) {
          ctx.fillStyle = rnd() < 0.7 ? "rgba(255,190,90,0.72)" : arena.secondary;
          ctx.fillRect(wx, wy, 10, 13);
        }
      }
    }
    x += w + 10;
  }
}

function props(ctx: CanvasRenderingContext2D, arena: ArenaDef) {
  ctx.strokeStyle = arena.near;
  ctx.fillStyle = arena.near;
  ctx.lineWidth = 18;
  if (arena.kind === "harbor") {
    for (const x of [220, 1540]) {
      ctx.beginPath();
      ctx.moveTo(x, 720);
      ctx.lineTo(x, 280);
      ctx.lineTo(x + 280, 280);
      ctx.stroke();
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x + 220, 280);
      ctx.lineTo(x + 220, 500);
      ctx.stroke();
      ctx.lineWidth = 18;
    }
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? arena.far : arena.near;
      ctx.fillRect(520 + i * 135, 670 - (i % 3) * 48, 125, 90);
    }
  } else if (arena.kind === "rooftop") {
    for (const x of [180, 1650]) {
      ctx.fillRect(x, 350, 18, 410);
      ctx.beginPath();
      ctx.moveTo(x + 9, 350);
      ctx.lineTo(x - 90, 540);
      ctx.moveTo(x + 9, 350);
      ctx.lineTo(x + 110, 540);
      ctx.stroke();
      for (let y = 390; y < 600; y += 60) ctx.fillRect(x - 55, y, 130, 8);
    }
  } else if (arena.kind === "jungle") {
    for (const x of [250, 1670]) {
      ctx.fillStyle = arena.near;
      ctx.fillRect(x - 60, 480, 120, 330);
      ctx.fillStyle = arena.far;
      ctx.fillRect(x - 82, 450, 164, 44);
      ctx.fillRect(x - 82, 580, 164, 30);
      ctx.fillStyle = arena.accent;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x - 12, 530, 24, 170);
      ctx.globalAlpha = 1;
    }
  }
}

function buildStage(arena: ArenaDef): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 1920;
  cv.height = 1080;
  const ctx = cv.getContext("2d");
  if (!ctx) return cv;
  const rnd = seeded(arena.id.length * 97 + 42);
  const sky = ctx.createLinearGradient(0, 0, 0, 850);
  sky.addColorStop(0, arena.sky[0]);
  sky.addColorStop(0.45, arena.sky[1]);
  sky.addColorStop(0.8, arena.sky[2]);
  sky.addColorStop(1, arena.sky[3]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1920, 1080);

  if (arena.kind !== "harbor") {
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    for (let i = 0; i < 70; i++) {
      ctx.globalAlpha = 0.2 + rnd() * 0.65;
      ctx.fillRect(rnd() * 1920, rnd() * 390, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
  }

  const sx = arena.kind === "rooftop" ? 1450 : 960;
  const sun = ctx.createLinearGradient(0, 260, 0, 690);
  sun.addColorStop(0, arena.kind === "jungle" ? "#e8ffb0" : "#ffe46b");
  sun.addColorStop(1, arena.kind === "rooftop" ? "#d36bff" : arena.accent);
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, 520, arena.kind === "rooftop" ? 150 : 235, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = sun;
  ctx.fillRect(sx - 250, 260, 500, 500);
  ctx.fillStyle = arena.sky[1];
  for (let i = 0; i < 7; i++) ctx.fillRect(sx - 250, 470 + i * 27, 500, 4 + i * 1.5);
  ctx.restore();

  skyline(ctx, arena, rnd);
  props(ctx, arena);

  ctx.fillStyle = arena.near;
  ctx.fillRect(0, 770, 1920, 85);
  ctx.fillStyle = arena.far;
  ctx.fillRect(0, 840, 1920, 10);
  ctx.fillStyle = arena.accent;
  ctx.globalAlpha = 0.65;
  ctx.fillRect(0, 850, 1920, 3);
  ctx.globalAlpha = 1;

  const floor = ctx.createLinearGradient(0, 850, 0, 1080);
  floor.addColorStop(0, arena.floor[0]);
  floor.addColorStop(1, arena.floor[1]);
  ctx.fillStyle = floor;
  ctx.fillRect(0, 853, 1920, 227);
  ctx.strokeStyle = arena.accent;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 2;
  for (let i = -14; i <= 14; i++) {
    ctx.beginPath();
    ctx.moveTo(960 + i * 40, 853);
    ctx.lineTo(960 + i * 260, 1080);
    ctx.stroke();
  }
  for (let j = 0; j < 6; j++) {
    const y = 853 + Math.pow(j / 6, 1.7) * 227;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1920, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(960, 950, 20, 960, 950, 700);
  glow.addColorStop(0, arena.secondary + "33");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 850, 1920, 230);
  return cv;
}

const cache = new Map<string, HTMLCanvasElement>();

export function drawStage(ctx: CanvasRenderingContext2D, time: number, arena: ArenaDef) {
  let art = cache.get(arena.id);
  if (!art) {
    art = buildStage(arena);
    cache.set(arena.id, art);
  }
  ctx.drawImage(art, 0, 0);

  // Only small elements animate each frame; the costly background stays cached.
  const flick = Math.sin(time * 0.55) > -0.92 ? 1 : 0.3;
  ctx.save();
  ctx.font = "bold 64px 'Russo One', 'Arial Black', sans-serif";
  ctx.textAlign = "center";
  ctx.shadowColor = arena.accent;
  ctx.shadowBlur = 24 * flick;
  ctx.fillStyle = arena.secondary;
  ctx.globalAlpha = 0.75 + flick * 0.25;
  ctx.fillText(arena.sign, arena.kind === "rooftop" ? 420 : 370, 300);
  ctx.restore();

  for (let i = 0; i < 38; i++) {
    const x = i * 52 + 12;
    const bob = Math.abs(Math.sin(time * 0.065 + i * 1.7)) * 8;
    ctx.fillStyle = i % 3 === 0 ? arena.far : arena.near;
    ctx.beginPath();
    ctx.arc(x, 770 - bob, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 17, 781 - bob, 34, 58);
    if (i % 6 === 0) ctx.fillRect(x + 9, 738 - bob, 7, 34);
  }
  if (arena.kind === "jungle") {
    ctx.fillStyle = arena.secondary;
    for (let i = 0; i < 12; i++) {
      const x = (i * 173 + Math.sin(time * 0.015 + i) * 70 + 1920) % 1920;
      const y = 420 + Math.sin(time * 0.025 + i * 2) * 160;
      ctx.globalAlpha = 0.35 + Math.sin(time * 0.08 + i) * 0.25;
      ctx.fillRect(x, y, 4, 4);
    }
    ctx.globalAlpha = 1;
  }
}
