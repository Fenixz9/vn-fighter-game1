// Tiny synthesized sound effects (Web Audio, no files).
import type { Sfx } from "./match";

let ctx: AudioContext | null = null;
let enabled = true;

export function setAudioEnabled(value: boolean) {
  enabled = value;
  if (!value && ctx) void ctx.suspend();
}

export function unlockAudio() {
  if (!enabled) return;
  if (!ctx) {
    if (typeof window.AudioContext !== "function") return;
    ctx = new window.AudioContext();
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + dur);
}

function noise(dur: number, vol: number) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  g.gain.value = vol;
  src.buffer = buf;
  src.connect(g);
  g.connect(ctx.destination);
  src.start();
}

export function play(s: Sfx | "select" | "move") {
  if (!enabled || !ctx) return;
  switch (s) {
    case "hit":
      noise(0.08, 0.35);
      tone(180, 0.1, "square", 0.15, -100);
      break;
    case "heavy":
      noise(0.16, 0.5);
      tone(110, 0.2, "sawtooth", 0.2, -70);
      break;
    case "block":
      tone(900, 0.06, "triangle", 0.15, -300);
      break;
    case "whoosh":
      tone(300, 0.25, "sawtooth", 0.08, 500);
      break;
    case "ko":
      tone(220, 0.8, "sawtooth", 0.2, -180);
      noise(0.4, 0.4);
      break;
    case "round":
      tone(440, 0.15, "square", 0.12);
      break;
    case "fight":
      tone(660, 0.3, "square", 0.14, 220);
      break;
    case "select":
      tone(880, 0.08, "square", 0.1, 200);
      break;
    case "move":
      tone(520, 0.04, "triangle", 0.08);
      break;
  }
}
