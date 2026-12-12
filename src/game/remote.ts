// Real-time phone controllers over a WebSocket channel (Lovable Cloud realtime broadcast).
// The TV owns the slot table: each player slot belongs to one phone id at a time,
// so two phones can never fight over the same player.
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { RemoteSource } from "./input";

export type LinkStatus = "connecting" | "online" | "offline";
import { channelName, claimSlot, releaseSlot, TIMEOUT_MS, type Owners, type SlotTable, type HostPayload } from "./controller-protocol";
export { channelName } from "./controller-protocol";
export type { Owners } from "./controller-protocol";

function readPayload(msg: Record<string, unknown>): { p: 0 | 1; id: string; m: number } | null {
  const pl: unknown = msg["payload"];
  if (!pl || typeof pl !== "object") return null;
  const p: unknown = Reflect.get(pl, "p");
  const id: unknown = Reflect.get(pl, "id");
  const m: unknown = Reflect.get(pl, "m");
  if ((p !== 0 && p !== 1) || typeof id !== "string" || !/^[a-z0-9]{6,32}$/.test(id)) return null;
  return { p, id, m: typeof m === "number" && Number.isInteger(m) ? m & 511 : 0 };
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
      const other = d.p === 0 ? 1 : 0;
      if (this.table.owners[other] === null) this.masks[other] = 0;
      const changed = this.masks[d.p] !== d.m || before !== d.id;
      this.masks[d.p] = d.m;
      if (changed) this.soon();
    });
    ch.on("broadcast", { event: "hello" }, () => this.soon());
    ch.on("broadcast", { event: "bye" }, (msg) => {
      const d = readPayload(msg);
      if (!d) return;
      if (this.table.owners[d.p] === d.id) this.masks[d.p] = 0;
      releaseSlot(this.table, d.id, d.p);
      this.soon();
    });
    ch.subscribe((st) => {
      const state = `${st}`;
      if (state === "SUBSCRIBED") {
        this.status = "online";
        this.heartbeat();
      } else if (!this.closed && ch === this.channel && (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED")) {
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
      if (old) this.client.removeChannel(old).catch(() => {});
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
    this.channel.send({ type: "broadcast", event: "host", payload }).catch(() => this.scheduleReconnect());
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
    if (this.channel) this.client.removeChannel(this.channel).catch(() => {});
  }
}

export function getRoomCode(): string {
  const KEY = "af-room";
  let existing: string | null = null;
  try { existing = window.localStorage.getItem(KEY); } catch { /* Storage is optional. */ }
  if (existing && /^[A-Z0-9]{5}$/.test(existing)) return existing;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
  try { window.localStorage.setItem(KEY, code); } catch { /* Keep the room in memory. */ }
  return code;
}
