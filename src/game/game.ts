// Game shell: fixed-step loop, scenes (menu, select, fight, results, controls, records) and navigation.
import QRCode from "qrcode";
import { ARENAS } from "./arenas";
import type { DummyMode } from "./ai";
import { B, InputManager } from "./input";
import { Match, type Mode } from "./match";
import { addArcadeRun, addResult, loadRecords, saveRecords } from "./records";
import { RemoteHub, getRoomCode } from "./remote";
import { type CharDef, ROSTER } from "./roster";
import { play, unlockAudio } from "./sfx";
import { drawMatchWorld, drawStage } from "./render";
import { drawHud, drawButton, glowText, panel, text, type UIButton } from "./ui";
import { drawControls, drawDevices, drawRecords, drawSelect, cardRect } from "./screens";

export type Scene = "menu" | "select" | "fight" | "results" | "controls" | "records";
export const DIFFICULTY = [
  { label: "FÁCIL", level: 0.2 },
  { label: "NORMAL", level: 0.55 },
  { label: "DIFÍCIL", level: 0.9 },
];
const MODE_NAMES: Record<Mode, string> = { arcade: "Arcade", versus: "Versus", cpu: "Contra CPU", training: "Treino" };
const DUMMY: DummyMode[] = ["idle", "block", "jump", "cpu"];
const DUMMY_NAMES: Record<DummyMode, string> = { idle: "PARADO", block: "DEFENDE", jump: "PULA", cpu: "CPU" };
const STEP = 1000 / 60;
const PUBLISHED = "https://vn-fighter-game.lovable.app";

/** Phones can't open the private editor preview, so QR codes point at the public site there. */
function controllerOrigin() {
  const h = window.location.hostname;
  if (h.includes("lovableproject.com") || h.includes("id-preview") || h === "localhost") return PUBLISHED;
  return window.location.origin;
}

export interface ArcadeRun {
  char: CharDef;
  ladder: CharDef[];
  stage: number;
  score: number;
}

export class Game {
  readonly ctx: CanvasRenderingContext2D;
  readonly input = new InputManager();
  readonly remote: RemoteHub;
  readonly room: string;
  scene: Scene = "menu";
  mode: Mode = "versus";
  arenaIndex = 0;
  diff = 1;
  time = 0;
  buttons: UIButton[] = [];
  sel = 0;
  match: Match | null = null;
  paused = false;
  cursor: [number, number] = [0, 1];
  locked: [boolean, boolean] = [false, false];
  pickStage: 0 | 1 = 0;
  private selectDone = 0;
  arcade: ArcadeRun | null = null;
  records = loadRecords();
  qr: [HTMLCanvasElement | null, HTMLCanvasElement | null] = [null, null];
  urls: [string, string];
  private prev: [number, number] = [0, 0];
  private edge: [number, number] = [0, 0];
  private raf = 0;
  private last = 0;
  private acc = 0;
  private resultText = "";
  private dummyIdx = 0;

  get arena() {
    return ARENAS[this.arenaIndex] ?? ARENAS[0];
  }

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D indisponível");
    this.ctx = ctx;
    this.room = getRoomCode();
    this.remote = new RemoteHub(this.room);
    this.input.remote = this.remote;
    const base = controllerOrigin() + "/controller?room=" + this.room + "&p=";
    this.urls = [base + "1", base + "2"];
    for (const i of [0, 1] as const) {
      const cv = document.createElement("canvas");
      QRCode.toCanvas(cv, this.urls[i], { width: 300, margin: 1, color: { dark: "#12051f", light: "#ffffff" } })
        .then(() => {
          this.qr[i] = cv;
        })
        .catch(() => {
          this.qr[i] = null;
        });
    }
  }

  start() {
    this.input.attach();
    this.canvas.addEventListener("mousemove", this.onMove);
    this.canvas.addEventListener("mousedown", this.onClick);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.input.detach();
    this.remote.close();
    this.canvas.removeEventListener("mousemove", this.onMove);
    this.canvas.removeEventListener("mousedown", this.onClick);
  }

  private loop = (now: number) => {
    this.acc += Math.min(100, now - this.last);
    this.last = now;
    while (this.acc >= STEP) {
      this.step();
      this.acc -= STEP;
    }
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  private toCanvas(e: MouseEvent) {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 1920, y: ((e.clientY - r.top) / r.height) * 1080 };
  }

  private hitButton(x: number, y: number) {
    return this.buttons.findIndex((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  }

  private onMove = (e: MouseEvent) => {
    const p = this.toCanvas(e);
    const i = this.hitButton(p.x, p.y);
    if (i >= 0 && i !== this.sel) {
      this.sel = i;
      play("move");
    }
    if (this.scene === "select") {
      const c = this.cardAt(p.x, p.y);
      if (c >= 0) this.cursor[this.activePicker()] = c;
    }
  };

  private onClick = (e: MouseEvent) => {
    unlockAudio();
    const p = this.toCanvas(e);
    const i = this.hitButton(p.x, p.y);
    const b = this.buttons[i];
    if (b) {
      play("select");
      b.action();
      return;
    }
    if (this.scene === "select") {
      const c = this.cardAt(p.x, p.y);
      if (c >= 0) {
        const who = this.activePicker();
        this.cursor[who] = c;
        this.lock(who);
      }
    }
  };

  private cardAt(x: number, y: number) {
    for (let i = 0; i < ROSTER.length; i++) {
      const r = cardRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
    }
    return -1;
  }

  go(scene: Scene) {
    this.scene = scene;
    this.sel = 0;
    this.paused = false;
  }

  // ---------- Step ----------
  private step() {
    this.time++;
    const masks = this.input.poll();
    this.edge = [masks[0] & ~this.prev[0], masks[1] & ~this.prev[1]];
    this.prev = masks;
    if (this.edge[0] | this.edge[1]) unlockAudio();
    this.layout();
    if (this.scene === "select") this.stepSelect();
    else if (this.scene === "fight") this.stepFight(masks);
    else this.nav(this.edge[0] | this.edge[1]);
  }

  private nav(e: number) {
    const n = this.buttons.length;
    if (n === 0) return;
    if (e & (B.up | B.left)) {
      this.sel = (this.sel - 1 + n) % n;
      play("move");
    }
    if (e & (B.down | B.right)) {
      this.sel = (this.sel + 1) % n;
      play("move");
    }
    if (this.sel >= n) this.sel = 0;
    if (e & (B.punch | B.start)) {
      const b = this.buttons[this.sel];
      if (b) {
        play("select");
        b.action();
      }
    } else if (e & B.kick) {
      this.back();
    }
  }

  private back() {
    if (this.scene === "fight" && this.paused) this.paused = false;
    else if (this.scene !== "menu" && this.scene !== "fight") this.go("menu");
  }

  private stepFight(masks: [number, number]) {
    const m = this.match;
    if (!m) return;
    if (this.paused) {
      if ((this.edge[0] | this.edge[1]) & B.start) {
        this.paused = false;
        return;
      }
      this.nav(this.edge[0] | this.edge[1]);
      return;
    }
    if ((this.edge[0] | this.edge[1]) & B.start) {
      this.paused = true;
      this.sel = 0;
      return;
    }
    m.update(masks);
    if (m.phase === "over" && m.phaseT > 90) this.finishMatch(m);
  }

  // ---------- Select ----------
  activePicker(): 0 | 1 {
    if (this.mode === "versus") return this.locked[0] ? 1 : 0;
    return this.pickStage;
  }

  private needsSecondPick() {
    return this.mode !== "arcade";
  }

  private lock(who: 0 | 1) {
    if (this.locked[who]) return;
    this.locked[who] = true;
    play("select");
    if (this.mode !== "versus" && who === 0 && this.needsSecondPick()) {
      this.pickStage = 1;
      if (this.cursor[1] === this.cursor[0]) this.cursor[1] = (this.cursor[0] + 1) % ROSTER.length;
    }
  }

  private stepSelect() {
    this.nav(0);
    const e = this.edge;
    const n = ROSTER.length;
    const move = (who: 0 | 1, m: number) => {
      if (this.locked[who]) return;
      if (m & B.left) this.cursor[who] = (this.cursor[who] - 1 + n) % n;
      if (m & B.right) this.cursor[who] = (this.cursor[who] + 1) % n;
      if (m & (B.left | B.right)) play("move");
    };
    if (this.mode === "versus") {
      for (const who of [0, 1] as const) {
        move(who, e[who]);
        if (e[who] & (B.punch | B.start)) this.lock(who);
        if (e[who] & B.kick) {
          if (this.locked[who]) this.locked[who] = false;
          else if (who === 0) this.go("menu");
        }
      }
    } else {
      const any = e[0] | e[1];
      const who = this.pickStage;
      move(who, any);
      if (any & (B.punch | B.start)) this.lock(who);
      if (any & B.kick) {
        if (who === 1) {
          this.pickStage = 0;
          this.locked = [false, false];
        } else this.go("menu");
      }
    }
    const ready = this.locked[0] && (this.mode === "arcade" || this.locked[1]);
    if (ready) {
      this.selectDone++;
      if (this.selectDone > 40) this.beginFromSelect();
    } else this.selectDone = 0;
  }

  openSelect(mode: Mode) {
    this.mode = mode;
    this.locked = [false, false];
    this.pickStage = 0;
    this.selectDone = 0;
    this.go("select");
  }

  private beginFromSelect() {
    const p1 = ROSTER[this.cursor[0]] ?? ROSTER[0];
    if (!p1) return;
    if (this.mode === "arcade") {
      const others = ROSTER.filter((c) => c.id !== p1.id).map((c) => ({ c, r: Math.random() }));
      const ladder = others.toSorted((a, b) => a.r - b.r).map((o) => o.c);
      ladder.push(p1); // Final bout: the mirror match.
      this.arcade = { char: p1, ladder, stage: 0, score: 0 };
    }
    this.startMatch();
  }

  startMatch() {
    const p1 = ROSTER[this.cursor[0]] ?? ROSTER[0];
    let p2 = ROSTER[this.cursor[1]] ?? ROSTER[1];
    if (!p1 || !p2) return;
    let cpu: [number | null, number | null] = [null, null];
    const lvl = DIFFICULTY[this.diff]?.level ?? 0.55;
    if (this.mode === "cpu") cpu = [null, lvl];
    if (this.mode === "training") cpu = [null, 0.5];
    if (this.mode === "arcade" && this.arcade) {
      const opp = this.arcade.ladder[this.arcade.stage];
      if (opp) p2 = opp;
      cpu = [null, Math.min(0.97, lvl + this.arcade.stage * 0.1)];
    }
    const m = new Match({ mode: this.mode, chars: [p1, p2], cpu });
    m.sfx = play;
    this.match = m;
    this.dummyIdx = 0;
    this.go("fight");
  }

  private finishMatch(m: Match) {
    const [a, b] = m.f;
    const w = m.winner;
    const label = (side: 0 | 1) => {
      const human = m.cfg.cpu[side] === null;
      return side === 0 ? "J1" : human ? "J2" : "CPU";
    };
    this.resultText = w === -1 ? "EMPATE" : label(w) + " VENCEU";
    this.records = addResult(this.records, {
      date: Date.now(),
      mode: MODE_NAMES[this.mode],
      p1: a.def.name,
      p2: b.def.name + (m.cfg.cpu[1] === null ? "" : " (CPU)"),
      winner: w === -1 ? "-" : m.f[w].def.name,
      score: m.wins[0] + " x " + m.wins[1],
    });
    if (this.arcade) {
      this.arcade.score += m.score;
      if (w === 0 && this.arcade.stage >= this.arcade.ladder.length - 1) {
        this.records = addArcadeRun(this.records, this.arcade.score, this.arcade.char.name, this.arcade.stage + 1);
        this.resultText = "ARCADE CONCLUÍDO!";
      } else if (w !== 0) {
        this.records = addArcadeRun(this.records, this.arcade.score, this.arcade.char.name, this.arcade.stage);
      }
    }
    saveRecords(this.records);
    this.go("results");
  }

  // ---------- Layout ----------
  private col(labels: Array<[string, () => void, string?]>, y0: number, w = 620, h = 72, gap = 14) {
    this.buttons = labels.map(([label, action, sub], i) => ({
      x: 960 - w / 2,
      y: y0 + i * (h + gap),
      w,
      h,
      label,
      action,
      ...(sub ? { sub } : {}),
    }));
    if (this.sel >= this.buttons.length) this.sel = 0;
  }

  private layout() {
    const m = this.match;
    switch (this.scene) {
      case "menu":
        this.col(
          [
            ["ARCADE", () => this.openSelect("arcade")],
            ["VERSUS LOCAL", () => this.openSelect("versus")],
            ["CONTRA CPU", () => this.openSelect("cpu")],
            ["TREINAMENTO", () => this.openSelect("training")],
            ["CPU: " + (DIFFICULTY[this.diff]?.label ?? ""), () => (this.diff = (this.diff + 1) % DIFFICULTY.length)],
            ["CONTROLES E CELULARES", () => this.go("controls")],
            ["RECORDES", () => this.go("records")],
          ],
          370,
        );
        break;
      case "select":
        this.buttons = [];
        break;
      case "controls":
      case "records":
        this.buttons = [{ x: 800, y: 975, w: 320, h: 70, label: "VOLTAR", action: () => this.go("menu") }];
        break;
      case "fight":
        if (!this.paused || !m) {
          this.buttons = [];
          break;
        }
        this.col(
          [
            ["CONTINUAR", () => (this.paused = false)],
            ...(m.training
              ? ([["BONECO: " + DUMMY_NAMES[DUMMY[this.dummyIdx] ?? "idle"], () => this.cycleDummy()]] as Array<[string, () => void]>)
              : []),
            ["REINICIAR", () => this.startMatch()],
            ["TROCAR LUTADORES", () => this.openSelect(this.mode)],
            ["MENU PRINCIPAL", () => this.go("menu")],
          ],
          420,
        );
        break;
      case "results": {
        const run = this.arcade;
        const won = m ? m.winner === 0 : false;
        let items: Array<[string, () => void]>;
        if (this.mode === "arcade" && run) {
          if (won && run.stage < run.ladder.length - 1) items = [["PRÓXIMO COMBATE", () => this.nextArcade()]];
          else if (won) items = [["JOGAR DE NOVO", () => this.openSelect("arcade")]];
          else items = [["CONTINUAR", () => this.continueArcade()]];
        } else {
          items = [
            ["REVANCHE", () => this.startMatch()],
            ["TROCAR LUTADORES", () => this.openSelect(this.mode)],
          ];
        }
        items.push(["MENU PRINCIPAL", () => this.go("menu")]);
        this.col(items, 780, 560, 66, 12);
        break;
      }
    }
  }

  private cycleDummy() {
    this.dummyIdx = (this.dummyIdx + 1) % DUMMY.length;
    const ai = this.match ? this.match.ai[1] : null;
    if (ai) ai.dummy = DUMMY[this.dummyIdx] ?? "idle";
  }

  private nextArcade() {
    if (!this.arcade) return;
    this.arcade.stage++;
    this.startMatch();
  }

  private continueArcade() {
    if (!this.arcade) return;
    this.arcade.score = 0;
    this.startMatch();
  }

  // ---------- Render ----------
  private render() {
    const ctx = this.ctx;
    const t = this.time;
    switch (this.scene) {
      case "menu":
        drawStage(ctx, t, this.arena);
        ctx.fillStyle = "rgba(8,2,18,0.45)";
        ctx.fillRect(0, 0, 1920, 1080);
        glowText(ctx, "ARCADE", 960, 160, 150, "#ffd23f", "#ff3f6e");
        glowText(ctx, "FIGHTERS", 960, 285, 120, "#9ff3ff", "#2f7df6");
        this.drawButtons();
        drawDevices(this, 1030);
        break;
      case "select":
        drawSelect(this);
        break;
      case "controls":
        drawControls(this);
        this.drawButtons();
        break;
      case "records":
        drawRecords(this);
        this.drawButtons();
        break;
      case "fight":
        if (this.match) {
          drawMatchWorld(ctx, this.match, t, this.arena);
          drawHud(ctx, this.match, t);
        }
        if (this.paused) {
          ctx.fillStyle = "rgba(6,2,14,0.7)";
          ctx.fillRect(0, 0, 1920, 1080);
          glowText(ctx, "PAUSA", 960, 320, 120, "#ffd23f", "#ff3f6e");
          this.drawButtons();
        }
        break;
      case "results":
        this.drawResults();
        break;
    }
  }

  private drawButtons() {
    this.buttons.forEach((b, i) => drawButton(this.ctx, b, i === this.sel, this.time));
  }

  private drawResults() {
    const ctx = this.ctx;
    const m = this.match;
    if (m) drawMatchWorld(ctx, m, this.time, this.arena);
    ctx.fillStyle = "rgba(6,2,14,0.55)";
    ctx.fillRect(0, 0, 1920, 1080);
    glowText(ctx, this.resultText, 960, 200, 120, "#ffd23f", "#ff3f6e");
    if (m) {
      panel(ctx, 560, 320, 800, 420, 0.82);
      const [a, b] = m.f;
      text(ctx, a.def.name + "  " + m.wins[0] + " x " + m.wins[1] + "  " + b.def.name, 960, 380, 54, "#ffffff");
      text(ctx, "Modo: " + MODE_NAMES[this.mode], 960, 450, 32, "#c9b6e8");
      if (this.arcade) {
        text(ctx, "Etapa " + (this.arcade.stage + 1) + " de " + this.arcade.ladder.length, 960, 520, 36, "#9ff3ff");
        text(ctx, "Pontos: " + this.arcade.score.toLocaleString("pt-BR"), 960, 580, 44, "#ffd23f");
        text(ctx, "Recorde: " + this.records.arcadeBest.score.toLocaleString("pt-BR"), 960, 640, 30, "#ffffff");
      } else {
        const w = m.winner === -1 ? null : m.f[m.winner];
        if (w) text(ctx, "Vitórias de " + w.def.name + ": " + (this.records.wins[w.def.name] ?? 0), 960, 540, 36, "#ffd23f");
        text(ctx, "Partidas registradas: " + this.records.totalMatches, 960, 610, 30, "#ffffff");
      }
    }
    this.drawButtons();
  }
}
