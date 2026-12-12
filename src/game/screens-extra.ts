// TV-sized arena previews, settings, credits and animated menu fighters.
import type { Game } from "./game";
import { ARENAS } from "./arenas";
import { Fighter, GROUND } from "./fighter";
import { ROSTER } from "./roster";
import { drawFighter, drawStage } from "./render";
import { BODY, glowText, panel, text } from "./ui";
let menuFighters: [Fighter, Fighter] | null = null;
export function drawMenuArt(g: Game) {
  if (!menuFighters) {
    const a = ROSTER[8]; const b = ROSTER[10];
    if (!a || !b) return;
    menuFighters = [new Fighter(a, 0, 0), new Fighter(b, 1, 0)];
    for (const f of menuFighters) f.setSt("idle");
  }
  for (const side of [0, 1] as const) {
    const f = menuFighters[side];
    g.ctx.save(); g.ctx.translate(side === 0 ? 230 : 1700, 940); g.ctx.scale(1.5, 1.5); g.ctx.translate(0, -GROUND);
    drawFighter(g.ctx, f, g.time); g.ctx.restore();
  }
  text(g.ctx, "12 LUTADORES · 4 ARENAS · DOIS CELULARES", 960, 320, 25, "#c9b6e8", "center", BODY);
}
function background(g: Game, title: string, sub: string) {
  drawStage(g.ctx, g.time, g.arena);
  g.ctx.fillStyle = "rgba(8,2,18,0.76)"; g.ctx.fillRect(0, 0, 1920, 1080);
  glowText(g.ctx, title, 960, 110, 76, "#ffd23f", "#ff3f6e");
  text(g.ctx, sub, 960, 210, 30, "#c9b6e8", "center", BODY);
}
export function drawArenaSelect(g: Game) {
  background(g, "ESCOLHA A ARENA", "Direcional escolher · soco confirmar · chute voltar");
  const arena = ARENAS[g.sel] ?? g.arena;
  g.ctx.save(); g.ctx.translate(635, 250); g.ctx.scale(650 / 1920, 285 / 1080);
  drawStage(g.ctx, g.time, arena); g.ctx.restore();
  g.ctx.strokeStyle = arena.accent; g.ctx.lineWidth = 4; g.ctx.strokeRect(635, 250, 650, 285);
}
export function drawSettings(g: Game) {
  background(g, "CONFIGURAÇÕES", "Salvas neste dispositivo · alterações de combate valem na próxima partida");
  text(g.ctx, "Offline: após carregar online · celulares precisam de internet", 960, 960, 28, "#9ff3ff", "center", BODY);
}
export function drawCredits(g: Game) {
  background(g, "CRÉDITOS", "ARCADE FIGHTERS · um universo de combate original");
  panel(g.ctx, 420, 290, 1080, 590, 0.85);
  const lines = [
    ["12 LUTADORES. UMA ARENA. SUA HISTÓRIA.", "#ffd23f"],
    ["Personagens, estilos e cenários originais", "#ffffff"],
    ["Arte e animações procedurais em Canvas 2D", "#ffffff"],
    ["Controles de celular em tempo real por Lovable Cloud", "#9ff3ff"],
    ["QR codes: biblioteca qrcode (MIT)", "#c9b6e8"],
    ["Tipografia: Russo One e Rajdhani (Google Fonts / OFL)", "#c9b6e8"],
    ["Sem personagens ou sprites de outras franquias", "#ffffff"],
    ["Obrigado por jogar!", "#ff93ed"],
  ];
  lines.forEach(([line, color], i) => { if (line && color) text(g.ctx, line, 960, 355 + i * 64, i === 0 ? 32 : 29, color, "center", BODY); });
}
