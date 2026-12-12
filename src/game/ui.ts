// Canvas UI helpers and the in-fight HUD, sized for TV viewing distance.
import type { Match } from "./match";

export const FONT = "'Russo One', 'Arial Black', Impact, sans-serif";
export const BODY = "'Rajdhani', 'Arial', sans-serif";

export interface UIButton {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  action: () => void;
}

export function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "center",
  font = FONT,
) {
  ctx.font = size + "px " + font;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(10,4,20,0.9)";
  ctx.lineWidth = Math.max(4, size * 0.14);
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

export function glowText(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, c1: string, c2: string) {
  ctx.save();
  ctx.font = size + "px " + FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.shadowColor = c2;
  ctx.shadowBlur = 40;
  ctx.strokeStyle = "#12051f";
  ctx.lineWidth = size * 0.16;
  ctx.strokeText(s, x, y);
  const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.45, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillText(s, x, y);
  ctx.restore();
}

export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha = 0.78) {
  ctx.save();
  ctx.fillStyle = "rgba(14,6,30," + alpha + ")";
  ctx.strokeStyle = "rgba(255,90,190,0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 18, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - 18, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawButton(ctx: CanvasRenderingContext2D, b: UIButton, selected: boolean, time: number) {
  ctx.save();
  const pulse = selected ? 0.5 + 0.5 * Math.sin(time * 0.12) : 0;
  ctx.beginPath();
  ctx.moveTo(b.x + 22, b.y);
  ctx.lineTo(b.x + b.w, b.y);
  ctx.lineTo(b.x + b.w - 22, b.y + b.h);
  ctx.lineTo(b.x, b.y + b.h);
  ctx.closePath();
  if (selected) {
    const g = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
    g.addColorStop(0, "#ff3fa4");
    g.addColorStop(1, "#ff9a3c");
    ctx.fillStyle = g;
    ctx.shadowColor = "#ff3fa4";
    ctx.shadowBlur = 20 + pulse * 20;
  } else {
    ctx.fillStyle = "rgba(20,8,40,0.82)";
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = selected ? "#ffffff" : "rgba(255,120,200,0.45)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 - (b.sub ? 10 : 0), b.h > 70 ? 40 : 32, selected ? "#ffffff" : "#f3e6ff");
  if (b.sub) text(ctx, b.sub, b.x + b.w / 2, b.y + b.h / 2 + 24, 22, selected ? "#fff4d6" : "#b99fd6", "center", BODY);
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ratio: number, red: number, flip: boolean) {
  ctx.save();
  const slant = 22;
  const shape = (rx: number, rw: number) => {
    ctx.beginPath();
    ctx.moveTo(rx + slant, y);
    ctx.lineTo(rx + rw + (flip ? 0 : 0), y);
    ctx.lineTo(rx + rw - slant, y + h);
    ctx.lineTo(rx, y + h);
    ctx.closePath();
  };
  shape(x - 6, w + 12);
  ctx.fillStyle = "#0d0518";
  ctx.fill();
  ctx.strokeStyle = "#ffd76a";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  shape(x, w);
  ctx.clip();
  ctx.fillStyle = "#3a0f1a";
  ctx.fillRect(x, y, w, h);
  const rw = w * red;
  ctx.fillStyle = "#ff2d4a";
  ctx.fillRect(flip ? x + w - rw : x, y, rw, h);
  const hw = w * ratio;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  const low = ratio < 0.3;
  g.addColorStop(0, low ? "#ffb3b3" : "#fff7a8");
  g.addColorStop(0.5, low ? "#ff5050" : "#ffd23f");
  g.addColorStop(1, low ? "#b5121b" : "#f08a00");
  ctx.fillStyle = g;
  ctx.fillRect(flip ? x + w - hw : x, y, hw, h);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(x, y + 4, w, 5);
  ctx.restore();
  ctx.restore();
}

export function drawHud(ctx: CanvasRenderingContext2D, m: Match, time: number) {
  const [a, b] = m.f;
  bar(ctx, 90, 48, 740, 46, a.hp / a.maxHp, a.redHp / a.maxHp, true);
  bar(ctx, 1090, 48, 740, 46, b.hp / b.maxHp, b.redHp / b.maxHp, false);
  text(ctx, a.def.name, 100, 128, 40, "#ffffff", "left");
  text(ctx, b.def.name, 1820, 128, 40, "#ffffff", "right");
  if (m.cfg.cpu[1] !== null && !m.training) text(ctx, "CPU", 1820, 170, 26, "#ff9ad0", "right");
  // Round pips.
  for (const side of [0, 1] as const) {
    for (let i = 0; i < 2; i++) {
      const x = side === 0 ? 800 - i * 40 : 1120 + i * 40;
      ctx.beginPath();
      ctx.arc(x, 126, 13, 0, Math.PI * 2);
      ctx.fillStyle = m.wins[side] > i ? "#ffd23f" : "rgba(255,255,255,0.15)";
      ctx.fill();
      ctx.strokeStyle = "#12051f";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
  // Timer.
  panel(ctx, 880, 30, 160, 110, 0.9);
  const secs = m.training ? "∞" : String(Math.ceil(m.timer / 60));
  const low = !m.training && m.timer < 600 && Math.floor(time / 15) % 2 === 0;
  text(ctx, secs, 960, 86, 76, low ? "#ff4d6d" : "#ffffff");

  // Energy earned by making or receiving contact. Supremo costs a full gauge.
  for (const side of [0, 1] as const) {
    const x = side === 0 ? 90 : 1510;
    const f = m.f[side];
    ctx.fillStyle = "#150b29"; ctx.fillRect(x, 1000, 320, 18);
    ctx.fillStyle = f.energy >= 100 ? "#ff93ed" : f.def.colors.glow;
    ctx.fillRect(x, 1000, f.energy * 3.2, 18);
    text(ctx, f.energy >= 100 ? "SUPREMO PRONTO · SOCO + ESPECIAL" : "ENERGIA " + f.energy + "%", x + 160, 1040, 22, "#ffffff", "center", BODY);
  }
  // Combo counters.
  for (const side of [0, 1] as const) {
    const victim = m.f[side === 0 ? 1 : 0];
    if (victim.combo >= 2 && (victim.st === "hit" || victim.st === "down")) {
      const x = side === 0 ? 120 : 1800;
      const al = side === 0 ? "left" : "right";
      text(ctx, victim.combo + " HITS", x, 300, 64, "#ffd23f", al);
      text(ctx, victim.comboDmg + " DANO", x, 356, 30, "#ffffff", al, BODY);
    }
  }

  const ban = m.banner();
  if (ban) {
    const k = Math.min(1, m.phaseT / 10);
    ctx.save();
    ctx.globalAlpha = k;
    glowText(ctx, ban.text, 960, 470, ban.text.length > 8 ? 120 : 170, "#ffd23f", "#ff3f6e");
    if (ban.sub) glowText(ctx, ban.sub, 960, 600, 70, "#9ff3ff", "#2f7df6");
    ctx.restore();
  }

  if (m.training) {
    panel(ctx, 80, 900, 760, 130, 0.75);
    text(ctx, "TREINAMENTO", 110, 935, 30, "#62ffa8", "left");
    text(ctx, "Último combo: " + m.lastCombo.hits + " golpes · " + m.lastCombo.dmg + " de dano", 110, 980, 28, "#ffffff", "left", BODY);
    text(ctx, "Start: pausa e opções do boneco", 110, 1012, 22, "#c9b6e8", "left", BODY);
  }
}
