// Pure slot arbitration shared by the TV and transport tests.
export const TIMEOUT_MS = 3000;
export type Owners = [string | null, string | null];
export interface SlotTable { owners: Owners; seen: [number, number] }
export interface HostPayload { owners: Owners; masks: [number, number] }
export function channelName(room: string) { return "arcade-fighters-" + room; }
export function claimSlot(t: SlotTable, slot: 0 | 1, id: string, now: number) {
  const owner = t.owners[slot];
  if (owner !== null && now - t.seen[slot] < TIMEOUT_MS && owner !== id) return false;
  const other = slot === 0 ? 1 : 0;
  if (t.owners[other] === id) t.owners[other] = null;
  t.owners[slot] = id;
  t.seen[slot] = now;
  return true;
}
export function releaseSlot(t: SlotTable, id: string, slot: 0 | 1) {
  if (t.owners[slot] === id) t.owners[slot] = null;
}
