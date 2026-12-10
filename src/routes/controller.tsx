import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type React from "react";
import { z } from "zod";
import { B } from "@/game/input";
import { PadLink, type PadStatus } from "@/controller/pad";

export const Route = createFileRoute("/controller")({
  validateSearch: z.object({ room: z.string().default("").catch(""), p: z.string().default("1").catch("1") }),
  head: () => ({ meta: [{ title: "Controle — ARCADE FIGHTERS" }, { name: "viewport", content: "width=device-width, initial-scale=1, user-scalable=no" }] }),
  component: Controller,
});

const STATUS: Record<PadStatus, [string, string]> = {
  connecting: ["Conectando…", "#ffd23f"],
  online: ["Conectado — procurando a TV…", "#ffd23f"],
  tv: ["Conectado à TV", "#4dff9a"],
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
];

function Controller() {
  const { room, p } = Route.useSearch();
  const slot: 0 | 1 = p === "2" ? 1 : 0;
  const code = room.toUpperCase();
  const [status, setStatus] = useState<PadStatus>("connecting");
  const [mask, setMask] = useState(0);
  const link = useRef<PadLink | null>(null);
  const touches = useRef(new Map<number, number>());

  useEffect(() => {
    if (!/^[A-Z0-9]{5}$/.test(code)) return;
    const l = new PadLink(code, slot, setStatus);
    link.current = l;
    return () => l.close();
  }, [code, slot]);

  const apply = () => {
    let m = 0;
    touches.current.forEach((b) => (m |= b));
    setMask(m);
    link.current?.setMask(m);
  };

  // Each finger maps to the button under it, so sliding between buttons works.
  const onTouch = (e: TouchEvent) => {
    e.preventDefault();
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
    return () => {
      for (const ev of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) el.removeEventListener(ev, h);
      window.removeEventListener("mouseup", up);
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
    <div ref={root} style={wrap}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 14px", fontSize: 14 }}>
        <span style={{ color: slot === 0 ? "#ffd23f" : "#9ff3ff", fontWeight: 700 }}>JOGADOR {slot + 1} · Sala {code}</span>
        <span style={{ color }}>● {label}</span>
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
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, min(24vw, 26vh, 110px))", gridTemplateRows: "repeat(2, min(24vw, 26vh, 110px))", gap: 10 }}>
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
