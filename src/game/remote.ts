// Real-time phone controllers over a WebSocket channel (Lovable Cloud realtime broadcast).
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { RemoteSource } from "./input";

export type LinkStatus = "connecting" | "online" | "offline";
const TIMEOUT_MS = 3000;

export function channelName(room: string) {
  return "arcade-fighters-" + room;
}

export interface InputPayload {
  p: number;
  m: number;
  id: string;
}

export class RemoteHub implements RemoteSource {
  status: LinkStatus = "connecting";
  private masks: [number, number] = [0, 0];
  private seen: [number, number] = [0, 0];
  private channel: RealtimeChannel | null = null;
  private beat: ReturnType<typeof setInterval> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  constructor(readonly room: string) {
    this.connect();
    this.beat = setInterval(() => this.heartbeat(), 1000);
  }

  private connect() {
    if (this.closed) return;
    this.status = "connecting";
    const ch = supabase.channel(channelName(this.room), {
      config: { broadcast: { self: false, ack: false } },
    });
    ch.on("broadcast", { event: "input" }, (msg) => {
      const pl: unknown = msg["payload"];
      if (!pl || typeof pl !== "object") return;
      const m: unknown = Reflect.get(pl, "m");
      const p: unknown = Reflect.get(pl, "p");
      if (typeof m !== "number") return;
      if (p === 0 || p === 1) {
        this.masks[p] = m;
        this.seen[p] = Date.now();
      }
    });
    ch.on("broadcast", { event: "hello" }, () => this.heartbeat());
    ch.subscribe((st) => {
      const state = `${st}`;
      if (state === "SUBSCRIBED") {
        this.status = "online";
        this.heartbeat();
      } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED") {
        this.status = "offline";
        this.scheduleReconnect();
      }
    });
    this.channel = ch;
  }

  private scheduleReconnect() {
    if (this.closed || this.retry) return;
    this.retry = setTimeout(() => {
      this.retry = null;
      const old = this.channel;
      this.channel = null;
      if (old) void supabase.removeChannel(old);
      this.connect();
    }, 2000);
  }

  private heartbeat() {
    if (!this.channel || this.status !== "online") return;
    void this.channel.send({
      type: "broadcast",
      event: "host",
      payload: { players: [this.connected(0), this.connected(1)], t: Date.now() },
    });
  }

  connected(slot: 0 | 1): boolean {
    return Date.now() - this.seen[slot] < TIMEOUT_MS;
  }

  mask(slot: 0 | 1): number {
    // A silent phone must never leave a button held down.
    return this.connected(slot) ? this.masks[slot] : 0;
  }

  close() {
    this.closed = true;
    if (this.beat) clearInterval(this.beat);
    if (this.retry) clearTimeout(this.retry);
    if (this.channel) void supabase.removeChannel(this.channel);
  }
}

export function getRoomCode(): string {
  const KEY = "af-room";
  const existing = window.localStorage.getItem(KEY);
  if (existing && /^[A-Z0-9]{5}$/.test(existing)) return existing;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
  window.localStorage.setItem(KEY, code);
  return code;
}
