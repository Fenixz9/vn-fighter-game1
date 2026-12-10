// Phone pad: sends the button mask to the TV over the realtime channel.
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { channelName } from "@/game/remote";

export type PadStatus = "connecting" | "online" | "tv" | "offline";

export class PadLink {
  mask = 0;
  status: PadStatus = "connecting";
  private ch: RealtimeChannel;
  private timer: ReturnType<typeof setInterval>;
  private lastHost = 0;
  private id = Math.random().toString(36).slice(2, 10);

  constructor(room: string, private slot: 0 | 1, private onStatus: (s: PadStatus) => void) {
    this.ch = supabase.channel(channelName(room), { config: { broadcast: { self: false, ack: false } } });
    this.ch.on("broadcast", { event: "host" }, () => {
      this.lastHost = Date.now();
      this.set("tv");
    });
    this.ch.subscribe((st) => {
      const s = `${st}`;
      if (s === "SUBSCRIBED") {
        this.set("online");
        void this.ch.send({ type: "broadcast", event: "hello", payload: { p: this.slot } });
        this.send();
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") this.set("offline");
    });
    // Keep-alive so the TV knows the phone is still here.
    this.timer = setInterval(() => {
      this.send();
      if (this.status === "tv" && Date.now() - this.lastHost > 3500) this.set("online");
    }, 150);
  }

  private set(s: PadStatus) {
    if (this.status !== s) {
      this.status = s;
      this.onStatus(s);
    }
  }

  setMask(m: number) {
    if (m === this.mask) return;
    this.mask = m;
    this.send();
  }

  private send() {
    if (this.status === "connecting" || this.status === "offline") return;
    void this.ch.send({ type: "broadcast", event: "input", payload: { p: this.slot, m: this.mask, id: this.id } });
  }

  close() {
    clearInterval(this.timer);
    void supabase.removeChannel(this.ch);
  }
}
