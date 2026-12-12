// Menu-type screens drawn on the canvas: character select, controls/pairing and records.
import { drawQr } from "./qr";
import { Fighter, GROUND } from "./fighter";
import type { Game } from "./game";
import { ROSTER } from "./roster";
import { drawFighter, drawStage } from "./render";
import { BODY, glowText, panel, text } from "./ui";

const previews = new Map<string, Fighter>();
function preview(i: number, side: 0 | 1): Fighter | null {
  const def = ROSTER[i];
  if (!def) return null;
  const key = def.id + side;
  let f = previews.get(key);
  if (!f) {
    f = new Fighter(def, side, 0);
    f.setSt("idle");
    previews.set(key, f);
  }
  return f;
}

export function cardRect(i: number) {
  const w = 235;
  const gap = 24;
  const cols = 6;
  return { x: 960 - (cols * w + (cols - 1) * gap) / 2 + (i % cols) * (w + gap), y: 205 + Math.floor(i / cols) * 210, w, h: 185 };
}

function drawAt(ctx: CanvasRenderingContext2D, f: Fighter, x: number, y: number, scale: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(0, -GROUND);
  f.x = 0;
  f.y = GROUND;
  drawFighter(ctx, f, t);
  ctx.restore();
}

export function drawSelect(g: Game) {
  const ctx = g.ctx;
  const t = g.time;
  drawStage(ctx, t, g.arena);
  ctx.fillStyle = "rgba(8,2,18,0.6)";
  ctx.fillRect(0, 0, 1920, 1080);
  const who = g.activePicker();
  const title =
    g.mode === "versus" ? "ESCOLHAM SEUS LUTADORES" : who === 0 ? "ESCOLHA SEU LUTADOR" : g.mode === "training" ? "ESCOLHA O BONECO DE TREINO" : "ESCOLHA O ADVERSÁRIO";
  glowText(ctx, title, 960, 120, 72, "#ffd23f", "#ff3f6e");

  for (let i = 0; i < ROSTER.length; i++) {
    const def = ROSTER[i];
    if (!def) continue;
    const r = cardRect(i);
    const c1 = g.cursor[0] === i;
    const c2 = g.cursor[1] === i && (g.mode === "versus" || g.pickStage === 1 || g.locked[1]);
    ctx.save();
    const grad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    grad.addColorStop(0, def.colors.giDark);
    grad.addColorStop(1, "#0d0518");
    ctx.fillStyle = grad;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    const f = preview(i, 0);
    if (f) drawAt(ctx, f, r.x + r.w / 2, r.y + r.h + 45, 0.58, t);
    ctx.restore();
    ctx.lineWidth = 6;
    ctx.strokeStyle = c1 && c2 ? "#ffffff" : c1 ? "#2f9bff" : c2 ? "#ff3f6e" : "rgba(255,255,255,0.25)";
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    text(ctx, def.name, r.x + r.w / 2, r.y + r.h - 22, 30, "#ffffff");
    if (c1) text(ctx, g.locked[0] ? "J1 ✓" : "J1", r.x + 34, r.y + 28, 28, "#7cc4ff");
    if (c2) text(ctx, g.locked[1] ? (g.mode === "versus" ? "J2 ✓" : "✓") : g.mode === "versus" ? "J2" : "CPU", r.x + r.w - 40, r.y + 28, 28, "#ff8fa8");
  }

  for (const side of [0, 1] as const) {
    const show = side === 0 || g.mode === "versus" || g.pickStage === 1 || g.locked[1];
    if (!show) continue;
    const idx = g.cursor[side];
    const def = ROSTER[idx];
    const f = preview(idx, side);
    if (!def || !f) continue;
    const x = side === 0 ? 300 : 1620;
    f.facing = side === 0 ? 1 : -1;
    drawAt(ctx, f, x, 990, 1.0, t);
    const px = side === 0 ? 560 : 1000;
    panel(ctx, px, 640, 360, 320, 0.82);
    text(ctx, def.name, px + 180, 685, 48, side === 0 ? "#7cc4ff" : "#ff8fa8");
    text(ctx, def.style, px + 180, 730, 28, "#ffffff", "center", BODY);
    text(ctx, def.origin, px + 180, 765, 24, "#c9b6e8", "center", BODY);
    text(ctx, "X: " + def.specialNames[0], px + 180, 808, 26, "#ffd23f", "center", BODY);
    text(ctx, "↓ + X: " + def.specialNames[1], px + 180, 848, 26, "#ffd23f", "center", BODY);
    const stat = (label: string, v: number, y: number) => {
      text(ctx, label, px + 40, y, 22, "#ffffff", "left", BODY);
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.fillRect(px + 140, y - 8, 180, 16);
      ctx.fillStyle = "#ff9a3c";
      ctx.fillRect(px + 140, y - 8, 180 * Math.min(1, v), 16);
    };
    stat("Força", def.power / 1.3, 896);
    stat("Velocidade", def.speed / 9, 928);
  }
  const hint = g.mode === "versus" ? "Cada jogador: direcional escolher · A/Soco confirmar · B/Chute voltar" : "Direcional escolher · A/Soco ou clique para confirmar · B/Chute voltar";
  text(ctx, hint, 960, 1040, 28, "#ffffff", "center", BODY);
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, on: boolean) {
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = on ? "#33ff8a" : "#5a4a6e";
  ctx.fill();
}

export function drawDevices(g: Game, y: number) {
  const ctx = g.ctx;
  for (const side of [0, 1] as const) {
    const d = g.input.devices(side);
    const x0 = side === 0 ? 120 : 1080;
    panel(ctx, x0, y - 30, 720, 60, 0.7);
    text(ctx, "J" + (side + 1), x0 + 50, y, 30, side === 0 ? "#7cc4ff" : "#ff8fa8");
    dot(ctx, x0 + 110, y, d.keyboard);
    text(ctx, "Teclado", x0 + 128, y, 24, "#ffffff", "left", BODY);
    dot(ctx, x0 + 250, y, !!d.gamepad);
    text(ctx, d.gamepad ? "Controle" : "Sem controle", x0 + 268, y, 24, "#ffffff", "left", BODY);
    dot(ctx, x0 + 450, y, d.phone);
    text(ctx, d.phone ? "Celular conectado" : "Sem celular", x0 + 468, y, 24, "#ffffff", "left", BODY);
  }
}

export function drawControls(g: Game) {
  const ctx = g.ctx;
  drawStage(ctx, g.time, g.arena);
  ctx.fillStyle = "rgba(8,2,18,0.72)";
  ctx.fillRect(0, 0, 1920, 1080);
  glowText(ctx, "CONTROLES", 960, 90, 80, "#ffd23f", "#ff3f6e");
  const status = g.remote.status === "online" ? "Sala " + g.room + " online" : g.remote.status === "connecting" ? "Conectando à sala " + g.room + "…" : "Sala offline — reconectando…";
  text(ctx, status, 960, 160, 30, g.remote.status === "online" ? "#33ff8a" : "#ffb02e", "center", BODY);

  for (const side of [0, 1] as const) {
    const x = side === 0 ? 120 : 1180;
    panel(ctx, x, 200, 620, 560, 0.85);
    text(ctx, "CELULAR J" + (side + 1), x + 310, 245, 40, side === 0 ? "#7cc4ff" : "#ff8fa8");
    drawQr(ctx, g.qr[side], x + 150, 280, 320);
    const on = g.remote.connected(side);
    dot(ctx, x + 180, 640, on);
    text(ctx, on ? "Conectado e enviando comandos" : "Aguardando celular…", x + 200, 640, 28, "#ffffff", "left", BODY);
    text(ctx, "Comandos: " + g.remote.mask(side), x + 310, 668, 22, "#ffd23f");
    text(ctx, "Aponte a câmera do celular para o código", x + 310, 765, 24, "#c9b6e8", "center", BODY);
    text(ctx, g.urls[side].replace(/^https?:\/\//, ""), x + 310, 728, 18, "#8f7aa8", "center", BODY);
  }

  panel(ctx, 120, 790, 1680, 160, 0.85);
  const rows = [
    "CONTROLE: Direcional/analógico mover · A soco · B chute · X especial · Y defesa · Start pausa",
    "TECLADO J1: WASD mover · J soco · K chute · L especial · I defesa · Enter pausa",
    "TECLADO J2: Setas mover · N soco · M chute · , especial · . defesa · Backspace pausa",
    "Combos: soco → soco → chute → especial · ↓ + especial: golpe 2 · soco + especial: Supremo com energia cheia",
  ];
  rows.forEach((r, i) => text(ctx, r, 960, 822 + i * 34, 26, i === 3 ? "#ffd23f" : "#ffffff", "center", BODY));
}

export function drawRecords(g: Game) {
  const ctx = g.ctx;
  const r = g.records;
  drawStage(ctx, g.time, g.arena);
  ctx.fillStyle = "rgba(8,2,18,0.72)";
  ctx.fillRect(0, 0, 1920, 1080);
  glowText(ctx, "RECORDES", 960, 90, 80, "#ffd23f", "#ff3f6e");

  panel(ctx, 120, 170, 620, 780, 0.85);
  text(ctx, "MELHOR ARCADE", 430, 220, 36, "#9ff3ff");
  text(ctx, r.arcadeBest.score.toLocaleString("pt-BR"), 430, 290, 64, "#ffd23f");
  text(ctx, r.arcadeBest.char + " · etapa " + r.arcadeBest.stage, 430, 345, 28, "#ffffff", "center", BODY);
  text(ctx, "VITÓRIAS POR LUTADOR", 430, 430, 32, "#9ff3ff");
  ROSTER.forEach((c, i) => {
    text(ctx, c.name, 200, 480 + i * 31, 32, "#ffffff", "left");
    text(ctx, String(r.wins[c.name] ?? 0), 660, 480 + i * 31, 32, "#ffd23f", "right");
  });
  text(ctx, "Partidas: " + r.totalMatches, 430, 900, 28, "#c9b6e8", "center", BODY);

  panel(ctx, 800, 170, 1000, 780, 0.85);
  text(ctx, "HISTÓRICO RECENTE", 1300, 220, 36, "#9ff3ff");
  if (r.history.length === 0) text(ctx, "Nenhuma partida ainda.", 1300, 400, 30, "#c9b6e8", "center", BODY);
  r.history.slice(0, 11).forEach((h, i) => {
    const y = 280 + i * 60;
    const d = new Date(h.date);
    const when = d.getDate() + "/" + (d.getMonth() + 1) + " " + d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
    text(ctx, when, 840, y, 22, "#8f7aa8", "left", BODY);
    text(ctx, h.mode, 980, y, 24, "#ff9ad0", "left", BODY);
    text(ctx, h.p1 + " vs " + h.p2, 1130, y, 26, "#ffffff", "left", BODY);
    text(ctx, h.score + " · " + h.winner, 1770, y, 26, "#ffd23f", "right", BODY);
  });
}
