import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type React from "react";
import { z } from "zod";
import { B } from "@/game/input";
import { PadLink, type PadState, type PadStatus } from "@/controller/pad";

export const Route = createFileRoute("/controller")({
  validateSearch: z.object({ room: z.string().default("").catch(""), p: z.string().default("1").catch("1") }),
  head: () => ({ meta: [{ title: "Controle — ARCADE FIGHTERS" }, { name: "description", content: "Controle seu jogador na TV: escolha J1 ou J2 e lute pelo celular." }, { property: "og:title", content: "Controle — ARCADE FIGHTERS" }, { property: "og:description", content: "Dois celulares, dois jogadores, uma arena." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "viewport", content: "width=device-width, initial-scale=1, user-scalable=no" }] }),
  component: Controller,
});

const STATUS: Record<PadStatus, [string, string]> = {
  connecting: ["Conectando…", "#ffd23f"],
  online: ["Conectado — procurando a TV…", "#ffd23f"],
  tv: ["Conectado à TV", "#4dff9a"],
  busy: ["Jogador ocupado por outro celular", "#ff3f6e"],
  offline: ["Sem conexão — tentando de novo", "#ff3f6e"],
};

const DPAD: Array<[string, number, number, number]> = [
  ["▲", B.up, 1, 0],
  ["◀", B.left, 0, 1],
  ["▶", B.right, 2, 1],
  ["▼", B.down, 1, 2],
];
const ACTIONS: Array<[string, number, string]> = [
  ["SOCO", B.punch, "#ff3f6e"],
  ["CHUTE", B.kick, "#2f7df6"],
  ["ESPECIAL", B.special, "#ffd23f"],
  ["DEFESA", B.block, "#4dff9a"],
  ["SUPREMO", B.special | B.punch, "#ff93ed"],
];

function Controller() {
  const { room, p } = Route.useSearch();
  const code = room.toUpperCase();
  const [initial] = useState<0 | 1>(p === "2" ? 1 : 0);
  const [state, setState] = useState<PadState>({ status: "connecting", slot: initial, owners: [null, null], echo: 0 });
  const { status, slot } = state;
  const [mask, setMask] = useState(0);
  const link = useRef<PadLink | null>(null);
  const touches = useRef(new Map<number, number>());

  useEffect(() => {
    if (!/^[A-Z0-9]{5}$/.test(code)) return;
    const l = new PadLink(code, initial, setState);
    link.current = l;
    return () => l.close();
  }, [code, initial]);

  const choose = (s: 0 | 1) => {
    touches.current = new Map();
    apply();
    link.current?.setSlot(s);
  };

  const apply = () => {
    let m = 0;
    touches.current.forEach((b) => (m |= b));
    setMask(m);
    link.current?.setMask(m);
  };

  // Each finger maps to the button under it, so sliding between buttons works.
  const onTouch = (e: TouchEvent) => {
    // Do not cancel touches on the player-choice buttons: Android needs their click.
    const target = e.target;
    if (target instanceof HTMLElement && target.closest("[data-b]")) e.preventDefault();
    const map = new Map<number, number>();
    for (const t of Array.from(e.touches)) {
      const el = document.elementFromPoint(t.clientX, t.clientY);
      const btn = el instanceof HTMLElement ? el.closest<HTMLElement>("[data-b]") : null;
      const v = btn ? Number(btn.dataset["b"]) : 0;
      if (v) map.set(t.identifier, v);
    }
    touches.current = map;
    apply();
    if (navigator.vibrate && map.size) navigator.vibrate(8);
  };
  const root = useRef<HTMLDivElement>(null);
  const handler = useRef(onTouch);
  useEffect(() => {
    handler.current = onTouch;
  });
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const h = (e: TouchEvent) => handler.current(e);
    const up = () => {
      touches.current = new Map();
      apply();
    };
    for (const ev of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) el.addEventListener(ev, h, { passive: false });
    window.addEventListener("mouseup", up);
    window.addEventListener("blur", up);
    const visibility = () => { if (document.hidden) up(); };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      for (const ev of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) el.removeEventListener(ev, h);
      window.removeEventListener("mouseup", up);
      window.removeEventListener("blur", up);
      document.removeEventListener("visibilitychange", visibility);
    };
  });
  const mouse = (v: number) => () => {
    touches.current = v ? new Map([[-1, v]]) : new Map();
    apply();
  };

  if (!/^[A-Z0-9]{5}$/.test(code)) {
    return (
      <div style={wrap}>
        <p style={{ fontSize: 20, textAlign: "center", padding: 24 }}>Código de sala inválido. Leia de novo o QR code da TV.</p>
      </div>
    );
  }

  const [label, color] = STATUS[status];
  const btn = (b: number, bg: string): React.CSSProperties => ({
    background: mask & b ? bg : "rgba(255,255,255,0.08)",
    border: "2px solid " + bg,
    color: mask & b ? "#12051f" : "#fff",
    borderRadius: 16,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 700,
    userSelect: "none",
  });

  return (
    <div ref={root} style={wrap} data-testid="phone-pad" data-slot={slot} data-echo={state.echo}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "8px 14px", fontSize: 14 }}>
        <div style={{ display: "flex", gap: 6 }}>
          {([0, 1] as const).map((s) => {
            const other = state.owners[s] !== null && s !== slot;
            const c = s === 0 ? "#ffd23f" : "#9ff3ff";
            return (
              <button
                key={s}
                type="button"
                onClick={() => choose(s)}
                disabled={other}
                aria-pressed={slot === s}
                style={{ background: slot === s ? c : "transparent", color: slot === s ? "#12051f" : c, border: "2px solid " + c, borderRadius: 10, padding: "6px 10px", fontWeight: 800, fontSize: 13, opacity: other ? 0.45 : 1 }}
              >
                JOGADOR {s + 1}
                {other ? " · em uso" : ""}
              </button>
            );
          })}
        </div>
        <span style={{ fontSize: 12, color: "#8f7aa8" }}>Sala {code}</span>
        <span style={{ color }}>
          ● {status === "tv" ? "Conectado à TV como Jogador " + (slot + 1) : label}
          {status === "tv" && state.echo ? " · TV recebeu ✓" : ""}
        </span>
        <div data-b={B.start} role="button" tabIndex={0} onMouseDown={mouse(B.start)} style={{ ...btn(B.start, "#c9b6e8"), padding: "6px 14px", fontSize: 13 }}>
          START
        </div>
      </div>
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "space-around", gap: 16, padding: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, min(22vw, 22vh, 84px))", gridTemplateRows: "repeat(3, min(22vw, 22vh, 84px))", gap: 6 }}>
          {DPAD.map(([t, b, x, y]) => (
            <div key={b} data-b={b} role="button" tabIndex={0} onMouseDown={mouse(b)} style={{ ...btn(b, "#9ff3ff"), gridColumn: x + 1, gridRow: y + 1, fontSize: 28 }}>
              {t}
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, min(24vw, 26vh, 110px))", gridTemplateRows: "repeat(3, min(20vw, 22vh, 95px))", gap: 10 }}>
          {ACTIONS.map(([t, b, c]) => (
            <div key={b} data-b={b} role="button" tabIndex={0} onMouseDown={mouse(b)} style={{ ...btn(b, c), borderRadius: "50%", fontSize: 13 }}>
              {t}
            </div>
          ))}
        </div>
      </div>
      <p style={{ textAlign: "center", fontSize: 12, color: "#8f7aa8", margin: "0 0 8px" }}>Gire o celular para deitado. Mantenha esta tela aberta.</p>
    </div>
  );
}

const wrap: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "#12051f",
  color: "#fff",
  display: "flex",
  flexDirection: "column",
  touchAction: "none",
  fontFamily: "system-ui, sans-serif",
  overscrollBehavior: "none",
};
