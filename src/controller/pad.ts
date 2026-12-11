// Phone pad: sends the button mask to the TV over the realtime channel and
// follows the TV's slot table to know which player it really drives.
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { channelName, type Owners } from "@/game/remote";

/** tv = the TV accepted this phone as its player; busy = another phone holds that player. */
export type PadStatus = "connecting" | "online" | "tv" | "busy" | "offline";

export interface PadState {
  status: PadStatus;
  slot: 0 | 1;
  owners: Owners;
  /** Buttons the TV says it received from this phone. */
  echo: number;
}

export class PadLink {
  mask = 0;
  readonly id = Math.random().toString(36).slice(2, 10);
  private state: PadState;
  private ch: RealtimeChannel;
  private timer: ReturnType<typeof setInterval>;
  private lastHost = 0;
  private subscribed = false;

  constructor(
    room: string,
    slot: 0 | 1,
    private onState: (s: PadState) => void,
    private client: SupabaseClient = supabase,
  ) {
    this.state = { status: "connecting", slot, owners: [null, null], echo: 0 };
    this.ch = client.channel(channelName(room), { config: { broadcast: { self: false, ack: false } } });
    this.ch.on("broadcast", { event: "host" }, (msg) => {
      const pl: unknown = msg["payload"];
      if (!pl || typeof pl !== "object") return;
      const o: unknown = Reflect.get(pl, "owners");
      const ms: unknown = Reflect.get(pl, "masks");
      if (!Array.isArray(o) || !Array.isArray(ms)) return;
      const owners: Owners = [typeof o[0] === "string" ? o[0] : null, typeof o[1] === "string" ? o[1] : null];
      this.lastHost = Date.now();
      this.applyHost(owners, ms);
    });
    this.ch.subscribe((st) => {
      const s = `${st}`;
      if (s === "SUBSCRIBED") {
        this.subscribed = true;
        if (this.state.status === "connecting" || this.state.status === "offline") this.patch({ status: "online" });
        void this.ch.send({ type: "broadcast", event: "hello", payload: { p: this.state.slot, id: this.id } });
        this.send();
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
        this.subscribed = false;
        this.patch({ status: "offline" });
      }
    });
    // Keep-alive so the TV knows the phone is still here.
    this.timer = setInterval(() => {
      this.send();
      if ((this.state.status === "tv" || this.state.status === "busy") && Date.now() - this.lastHost > 3500) this.patch({ status: "online" });
    }, 150);
  }

  get current(): PadState {
    return this.state;
  }

  private applyHost(owners: Owners, masks: unknown[]) {
    const slot = this.state.slot;
    const mine = owners[slot] === this.id;
    const echoRaw: unknown = masks[slot];
    const echo = mine && typeof echoRaw === "number" ? echoRaw : 0;
    let status: PadStatus = mine ? "tv" : owners[slot] ? "busy" : "online";
    // Our player is taken by another phone but the other one is free: move there.
    const other: 0 | 1 = slot === 0 ? 1 : 0;
    if (status === "busy" && owners[other] === null) {
      this.patch({ owners, echo: 0, status: "online" });
      this.setSlot(other);
      return;
    }
    if (!this.subscribed) status = "offline";
    this.patch({ owners, echo, status });
  }

  private patch(p: Partial<PadState>) {
    const next = { ...this.state, ...p };
    const s = this.state;
    if (next.status === s.status && next.slot === s.slot && next.echo === s.echo && next.owners[0] === s.owners[0] && next.owners[1] === s.owners[1]) return;
    this.state = next;
    this.onState(next);
  }

  setSlot(slot: 0 | 1) {
    if (slot === this.state.slot) return;
    // Free the old player right away so nothing stays pressed there.
    if (this.subscribed) void this.ch.send({ type: "broadcast", event: "bye", payload: { p: this.state.slot, id: this.id } });
    this.patch({ slot, echo: 0, status: this.subscribed ? "online" : this.state.status });
    this.send();
  }

  setMask(m: number) {
    if (m === this.mask) return;
    this.mask = m;
    this.send();
  }

  private send() {
    if (!this.subscribed) return;
    void this.ch.send({ type: "broadcast", event: "input", payload: { p: this.state.slot, m: this.mask, id: this.id } });
  }

  close() {
    clearInterval(this.timer);
    if (this.subscribed) void this.ch.send({ type: "broadcast", event: "bye", payload: { p: this.state.slot, id: this.id } });
    void this.client.removeChannel(this.ch);
  }
}
