// Game shell: fixed-step loop, scenes (menu, select, fight, results, controls, records) and navigation.
import { ARENAS } from "./arenas";
import type { DummyMode } from "./ai";
import { B, InputManager } from "./input";
import { Match, type Mode } from "./match";
import { addArcadeRun, addResult, loadRecords, saveRecords } from "./records";
import { RemoteHub, getRoomCode } from "./remote";
import { createQr, type QrCodeData } from "./qr";
import { type CharDef, ROSTER } from "./roster";
import { play, unlockAudio, setAudioEnabled } from "./sfx";
import { drawMatchWorld, drawStage } from "./render";
import { drawHud, drawButton, glowText, panel, text, type UIButton } from "./ui";
import { loadSettings, saveSettings, DIFFICULTY, type GameSettings } from "./settings";
import { layoutGame } from "./game-menu";
import { drawArenaSelect, drawCredits, drawSettings, drawMenuArt } from "./screens-extra";
import { drawControls, drawDevices, drawRecords, drawSelect, cardRect } from "./screens";

export type Scene = "menu" | "select" | "fight" | "results" | "controls" | "records" | "arena" | "settings" | "credits";
const MODE_NAMES: Record<Mode, string> = { arcade: "Arcade", versus: "Versus", cpu: "Contra CPU", training: "Treino" };
const DUMMY: DummyMode[] = ["idle", "block", "jump", "cpu"];
const DUMMY_NAMES: Record<DummyMode, string> = { idle: "PARADO", block: "DEFENDE", jump: "PULA", cpu: "CPU" };
const STEP = 1000 / 60;
const PUBLISHED = "https://vn-fighter-game1.lovable.app";
export function controllerOrigin() {
  const h = window.location.hostname;
  if (h.includes("lovableproject") || h.includes("id-preview") || h.includes("preview--") || h === "localhost") return PUBLISHED;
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
  settings = loadSettings();
  diff = this.settings.difficulty;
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
  qr: [QrCodeData | null, QrCodeData | null];
  urls: [string, string];
  private prev: [number, number] = [0, 0];
  private edge: [number, number] = [0, 0];
  private raf = 0;
  private last = 0;
  private acc = 0;
  private resultText = "";
  dummyIdx = 0;
  private running = false;
  private fps = 60;
  private lostFocus = false;

  get arena() {
    return ARENAS[this.arenaIndex] ?? ARENAS[0];
  }

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D indisponível");
    this.ctx = ctx;
    setAudioEnabled(this.settings.sound);
    this.room = getRoomCode();
    this.remote = new RemoteHub(this.room);
    this.input.remote = this.remote;
    const base = controllerOrigin() + "/controller?room=" + this.room + "&p=";
    this.urls = [base + "1", base + "2"];
    // Drawn module by module on the main canvas: no async image step that Tizen can drop.
    this.qr = [createQr(this.urls[0]), createQr(this.urls[1])];
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.input.attach();
    window.addEventListener("blur", this.onFocusLoss);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.canvas.addEventListener("mousemove", this.onMove);
    this.canvas.addEventListener("mousedown", this.onClick);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("blur", this.onFocusLoss);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.input.detach();
    this.remote.close();
    this.canvas.removeEventListener("mousemove", this.onMove);
    this.canvas.removeEventListener("mousedown", this.onClick);
  }

  private onFocusLoss = () => {
    this.input.clear();
    this.prev = [0, 0]; this.edge = [0, 0]; this.acc = 0;
    if (this.scene === "fight") { this.paused = true; this.sel = 0; }
    this.lostFocus = true;
  };
  private onVisibility = () => { if (document.hidden) this.onFocusLoss(); };
  changeSetting<K extends keyof GameSettings>(key: K, value: GameSettings[K]) {
    this.settings[key] = value;
    this.diff = this.settings.difficulty;
    setAudioEnabled(this.settings.sound);
    saveSettings(this.settings);
  }
  private loop = (now: number) => {
    if (!this.running) return;
    if (this.lostFocus) { this.last = now; this.lostFocus = false; }
    const delta = now - this.last;
    this.fps += ((1000 / Math.max(1, delta)) - this.fps) * 0.05;
    this.acc += Math.min(100, now - this.last);
    this.last = now;
    while (this.acc >= STEP) {
      this.step();
      this.acc -= STEP;
    }
    this.render();
    if (this.settings.showFps) text(this.ctx, Math.round(this.fps) + " FPS", 960, 18, 22, "#ffffff");
    // Observable game state also gives the Canvas a useful accessible name.
    if (this.time % 6 === 0) {
      this.canvas.setAttribute("aria-label", "ARCADE FIGHTERS · " + this.scene);
      this.canvas.dataset["scene"] = this.scene;
      this.canvas.dataset["room"] = this.room;
      this.canvas.dataset["phones"] = JSON.stringify([this.remote.connected(0), this.remote.connected(1)]);
      this.canvas.dataset["masks"] = JSON.stringify([this.remote.mask(0), this.remote.mask(1)]);
      this.canvas.dataset["fighters"] = JSON.stringify(this.match?.f.map(f => ({ x: f.x, hp: f.hp, st: f.st })) ?? []);
      this.canvas.dataset["paused"] = String(this.paused);
    }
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
      if (m & B.up) this.cursor[who] = (this.cursor[who] - 6 + n) % n;
      if (m & B.down) this.cursor[who] = (this.cursor[who] + 6) % n;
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
    this.arcade = null;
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
      const ladder = others.map((o) => o.c);
      // Fisher-Yates uses no APIs newer than the TV browser.
      for (let i = ladder.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const a = ladder[i]; const b = ladder[j];
        if (a && b) { ladder[i] = b; ladder[j] = a; }
      }
      ladder.push(p1); // Final bout: the mirror match.
      this.arcade = { char: p1, ladder, stage: 0, score: 0 };
    }
    this.go("arena");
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
    const m = new Match({ mode: this.mode, chars: [p1, p2], cpu, effects: this.settings.effects, roundSeconds: this.settings.roundSeconds });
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
    this.resultText = w === -1 ? "EMPATE" : this.mode !== "versus" && w === 1 ? "DERROTA · TENTE DE NOVO" : "VITÓRIA · " + label(w);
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
  col(labels: Array<[string, () => void, string?]>, y0: number, w = 620, h = 72, gap = 14) {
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

  private layout() { layoutGame(this); }

  cycleDummy() {
    this.dummyIdx = (this.dummyIdx + 1) % DUMMY.length;
    const ai = this.match ? this.match.ai[1] : null;
    if (ai) ai.dummy = DUMMY[this.dummyIdx] ?? "idle";
  }

  nextArcade() {
    if (!this.arcade) return;
    this.arcade.stage++;
    this.startMatch();
  }

  continueArcade() {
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
        drawMenuArt(this);
        glowText(ctx, "ARCADE", 960, 140, 130 + Math.sin(t * 0.035) * 3, "#ffd23f", "#ff3f6e");
        glowText(ctx, "FIGHTERS", 960, 255, 110, "#9ff3ff", "#2f7df6");
        this.drawButtons();
        drawDevices(this, 1030);
        break;
      case "arena": drawArenaSelect(this); this.drawButtons(); break;
      case "settings": drawSettings(this); this.drawButtons(); break;
      case "credits": drawCredits(this); this.drawButtons(); break;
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
          drawMatchWorld(ctx, this.match, t, this.arena, this.settings.hitboxes);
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
