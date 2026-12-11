// Real-time phone controllers over a WebSocket channel (Lovable Cloud realtime broadcast).
// The TV owns the slot table: each player slot belongs to one phone id at a time,
// so two phones can never fight over the same player.
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { RemoteSource } from "./input";

export type LinkStatus = "connecting" | "online" | "offline";
export const TIMEOUT_MS = 3000;

export function channelName(room: string) {
  return "arcade-fighters-" + room;
}

export type Owners = [string | null, string | null];

/** Host payload the TV broadcasts: who owns each slot and what it last received. */
export interface HostPayload {
  owners: Owners;
  masks: [number, number];
}

export interface SlotTable {
  owners: Owners;
  seen: [number, number];
}

/**
 * Decides whether phone `id` may drive `slot`. A slot is taken by the first phone
 * and stays with it until that phone leaves or stays silent for TIMEOUT_MS.
 */
export function claimSlot(t: SlotTable, slot: 0 | 1, id: string, now: number): boolean {
  const owner = t.owners[slot];
  const alive = owner !== null && now - t.seen[slot] < TIMEOUT_MS;
  if (alive && owner !== id) return false;
  // A phone that moved to this slot gives up the other one.
  const other = slot === 0 ? 1 : 0;
  if (t.owners[other] === id) t.owners[other] = null;
  t.owners[slot] = id;
  t.seen[slot] = now;
  return true;
}

export function releaseSlot(t: SlotTable, id: string) {
  for (const s of [0, 1] as const) if (t.owners[s] === id) t.owners[s] = null;
}

function readPayload(msg: Record<string, unknown>): { p: 0 | 1; id: string; m: number } | null {
  const pl: unknown = msg["payload"];
  if (!pl || typeof pl !== "object") return null;
  const p: unknown = Reflect.get(pl, "p");
  const id: unknown = Reflect.get(pl, "id");
  const m: unknown = Reflect.get(pl, "m");
  if ((p !== 0 && p !== 1) || typeof id !== "string") return null;
  return { p, id, m: typeof m === "number" ? m : 0 };
}

export class RemoteHub implements RemoteSource {
  status: LinkStatus = "connecting";
  private masks: [number, number] = [0, 0];
  private table: SlotTable = { owners: [null, null], seen: [0, 0] };
  private channel: RealtimeChannel | null = null;
  private beat: ReturnType<typeof setInterval> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private lastSent = 0;
  private pending: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  constructor(
    readonly room: string,
    private client: SupabaseClient = supabase,
  ) {
    this.connect();
    this.beat = setInterval(() => this.heartbeat(), 1000);
  }

  private connect() {
    if (this.closed) return;
    this.status = "connecting";
    const ch = this.client.channel(channelName(this.room), {
      config: { broadcast: { self: false, ack: false } },
    });
    ch.on("broadcast", { event: "input" }, (msg) => {
      const d = readPayload(msg);
      if (!d) return;
      const before = this.table.owners[d.p];
      if (!claimSlot(this.table, d.p, d.id, Date.now())) {
        this.soon(); // tell the intruding phone the slot is taken
        return;
      }
      const changed = this.masks[d.p] !== d.m || before !== d.id;
      this.masks[d.p] = d.m;
      if (changed) this.soon();
    });
    ch.on("broadcast", { event: "hello" }, () => this.soon());
    ch.on("broadcast", { event: "bye" }, (msg) => {
      const d = readPayload(msg);
      if (!d) return;
      for (const s of [0, 1] as const) if (this.table.owners[s] === d.id) this.masks[s] = 0;
      releaseSlot(this.table, d.id);
      this.soon();
    });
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
      if (old) void this.client.removeChannel(old);
      this.connect();
    }, 2000);
  }

  /** Sends the slot table quickly after a change, at most every 60 ms. */
  private soon() {
    if (this.pending) return;
    const wait = Math.max(0, 60 - (Date.now() - this.lastSent));
    this.pending = setTimeout(() => {
      this.pending = null;
      this.heartbeat();
    }, wait);
  }

  private heartbeat() {
    if (!this.channel || this.status !== "online") return;
    this.lastSent = Date.now();
    const owners: Owners = [this.connected(0) ? this.table.owners[0] : null, this.connected(1) ? this.table.owners[1] : null];
    const payload: HostPayload = { owners, masks: [this.mask(0), this.mask(1)] };
    void this.channel.send({ type: "broadcast", event: "host", payload });
  }

  connected(slot: 0 | 1): boolean {
    return this.table.owners[slot] !== null && Date.now() - this.table.seen[slot] < TIMEOUT_MS;
  }

  mask(slot: 0 | 1): number {
    // A silent phone must never leave a button held down.
    return this.connected(slot) ? this.masks[slot] : 0;
  }

  close() {
    this.closed = true;
    if (this.beat) clearInterval(this.beat);
    if (this.retry) clearTimeout(this.retry);
    if (this.pending) clearTimeout(this.pending);
    if (this.channel) void this.client.removeChannel(this.channel);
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
