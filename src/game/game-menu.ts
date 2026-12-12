// Menu actions are kept separate from the fixed-step game loop.
import type { Game } from "./game";
import { ARENAS } from "./arenas";
import { DIFFICULTY } from "./settings";
const DUMMY_NAMES = ["PARADO", "DEFENDE", "PULA", "CPU"];
export function layoutGame(g: Game) {
  const back: [string, () => void] = ["VOLTAR", () => g.go("menu")];
  switch (g.scene) {
    case "menu": {
      const items: Array<[string, () => void, string]> = [
        ["ARCADE", () => g.openSelect("arcade"), "Conquiste o torneio"],
        ["VERSUS LOCAL", () => g.openSelect("versus"), "J1 × J2 · dois celulares"],
        ["CONTRA CPU", () => g.openSelect("cpu"), "Supere seu adversário"],
        ["TREINAMENTO", () => g.openSelect("training"), "Domine combos e especiais"],
        ["CONTROLES E CELULARES", () => g.go("controls"), "Leia os QR codes da TV"],
        ["HISTÓRICO E RECORDES", () => g.go("records"), "Suas conquistas"],
        ["CONFIGURAÇÕES", () => g.go("settings"), "Som, dificuldade e desempenho"],
        ["CRÉDITOS", () => g.go("credits"), "Um universo original"],
      ];
      g.buttons = items.map(([label, action, sub], i) => ({ x: 460 + (i % 2) * 510, y: 365 + Math.floor(i / 2) * 143, w: 490, h: 118, label, action, sub }));
      break;
    }
    case "select": g.buttons = []; break;
    case "arena":
      g.col([...ARENAS.map((a, i): [string, () => void] => [a.name, () => { g.arenaIndex = i; g.startMatch(); }]), ["VOLTAR AOS LUTADORES", () => g.openSelect(g.mode)]], 565, 680, 68, 16);
      break;
    case "settings":
      g.col([
        ["CPU: " + (DIFFICULTY[g.diff]?.label ?? "NORMAL"), () => g.changeSetting("difficulty", (g.diff + 1) % DIFFICULTY.length)],
        ["SOM: " + (g.settings.sound ? "LIGADO" : "DESLIGADO"), () => g.changeSetting("sound", !g.settings.sound)],
        ["EFEITOS: " + (g.settings.effects ? "COMPLETOS" : "LEVES"), () => g.changeSetting("effects", !g.settings.effects)],
        ["HITBOXES: " + (g.settings.hitboxes ? "VISÍVEIS" : "OCULTAS"), () => g.changeSetting("hitboxes", !g.settings.hitboxes)],
        ["FPS: " + (g.settings.showFps ? "VISÍVEL" : "OCULTO"), () => g.changeSetting("showFps", !g.settings.showFps)],
        ["ROUND: " + g.settings.roundSeconds + " SEGUNDOS", () => g.changeSetting("roundSeconds", g.settings.roundSeconds === 99 ? 60 : 99)], back,
      ], 320, 740, 68, 18);
      break;
    case "controls": case "records": case "credits": g.col([back], 975, 320, 70); break;
    case "fight":
      if (!g.paused || !g.match) { g.buttons = []; break; }
      g.col([
        ["CONTINUAR", () => { g.paused = false; }],
        ...(g.match.training ? [["BONECO: " + (DUMMY_NAMES[g.dummyIdx] ?? "PARADO"), () => g.cycleDummy()] satisfies [string, () => void]] : []),
        ["REINICIAR", () => g.startMatch()], ["TROCAR LUTADORES", () => g.openSelect(g.mode)], ["MENU PRINCIPAL", () => g.go("menu")],
      ], 420);
      break;
    case "results": {
      const run = g.arcade;
      const won = g.match?.winner === 0;
      const items: Array<[string, () => void]> = g.mode === "arcade" && run
        ? won && run.stage < run.ladder.length - 1 ? [["PRÓXIMO COMBATE", () => g.nextArcade()]] : won ? [["JOGAR DE NOVO", () => g.openSelect("arcade")]] : [["CONTINUAR", () => g.continueArcade()]]
        : [["REVANCHE", () => g.startMatch()], ["TROCAR LUTADORES", () => g.openSelect(g.mode)]];
      items.push(["MENU PRINCIPAL", () => g.go("menu")]);
      g.col(items, 780, 560, 66, 12);
      break;
    }
  }
}
