// A phone joins once per page and reconnects after a failed WebSocket subscription.
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { channelName, type Owners } from "@/game/controller-protocol";
export type PadStatus = "connecting" | "online" | "tv" | "busy" | "offline";
export interface PadState { status: PadStatus; slot: 0 | 1; owners: Owners; echo: number }
export class PadLink {
  mask = 0;
  readonly id = Math.random().toString(36).slice(2, 12).padEnd(10, "0");
  private state: PadState;
  private ch: RealtimeChannel | null = null;
  private timer: ReturnType<typeof setInterval>;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private lastHost = 0;
  private subscribed = false;
  private closed = false;
  constructor(private room: string, slot: 0 | 1, private onState: (s: PadState) => void, private client: SupabaseClient = supabase) {
    this.state = { status: "connecting", slot, owners: [null, null], echo: 0 };
    this.connect();
    this.timer = setInterval(() => {
      this.send();
      if ((this.state.status === "tv" || this.state.status === "busy") && Date.now() - this.lastHost > 3500) this.patch({ status: "online", echo: 0 });
    }, 150);
  }
  private connect() {
    if (this.closed) return;
    this.patch({ status: "connecting", echo: 0 });
    const ch = this.client.channel(channelName(this.room), { config: { broadcast: { self: false, ack: false } } });
    this.ch = ch;
    ch.on("broadcast", { event: "host" }, (msg) => {
      if (this.closed || ch !== this.ch) return;
      const pl: unknown = msg["payload"];
      if (!pl || typeof pl !== "object") return;
      const o: unknown = Reflect.get(pl, "owners");
      const ms: unknown = Reflect.get(pl, "masks");
      if (!Array.isArray(o) || !Array.isArray(ms) || o.length !== 2 || ms.length !== 2) return;
      const owners: Owners = [typeof o[0] === "string" ? o[0] : null, typeof o[1] === "string" ? o[1] : null];
      this.lastHost = Date.now();
      const mine = owners[this.state.slot] === this.id;
      const echo: unknown = ms[this.state.slot];
      this.patch({ owners, echo: mine && typeof echo === "number" ? echo : 0, status: mine ? "tv" : owners[this.state.slot] ? "busy" : "online" });
    });
    ch.subscribe((st) => {
      if (this.closed || ch !== this.ch) return;
      if (st === "SUBSCRIBED") {
        this.subscribed = true;
        this.patch({ status: "online" });
        this.transmit("hello", 0);
        this.send();
      } else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT" || st === "CLOSED") this.reconnect();
    });
  }
  private reconnect() {
    if (this.closed || this.retry) return;
    this.subscribed = false;
    this.mask = 0;
    this.patch({ status: "offline", echo: 0, owners: [null, null] });
    this.retry = setTimeout(() => {
      this.retry = null;
      const old = this.ch;
      this.ch = null;
      if (old) this.client.removeChannel(old).catch(() => {});
      this.connect();
    }, 1200);
  }
  get current() { return this.state; }
  private patch(p: Partial<PadState>) {
    const next = { ...this.state, ...p };
    const s = this.state;
    if (next.status === s.status && next.slot === s.slot && next.echo === s.echo && next.owners[0] === s.owners[0] && next.owners[1] === s.owners[1]) return;
    this.state = next;
    this.onState(next);
  }
  setSlot(slot: 0 | 1) {
    if (slot === this.state.slot) return;
    this.transmit("bye", 0);
    this.mask = 0;
    this.patch({ slot, echo: 0, status: this.subscribed ? "online" : this.state.status });
    this.send();
  }
  setMask(m: number) { if (m !== this.mask) { this.mask = m & 511; this.send(); } }
  private transmit(event: string, mask: number) {
    if (!this.subscribed || !this.ch || this.closed) return;
    this.ch.send({ type: "broadcast", event, payload: { p: this.state.slot, m: mask, id: this.id } }).catch(() => this.reconnect());
  }
  private send() { this.transmit("input", this.mask); }
  close() {
    this.transmit("bye", 0);
    this.closed = true;
    clearInterval(this.timer);
    if (this.retry) clearTimeout(this.retry);
    if (this.ch) this.client.removeChannel(this.ch).catch(() => {});
  }
}
