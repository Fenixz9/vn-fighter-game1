// Match history and records, kept on this device.
export interface ResultEntry {
  date: number;
  mode: string;
  p1: string;
  p2: string;
  winner: string;
  score: string;
}

export interface Records {
  history: ResultEntry[];
  wins: Record<string, number>;
  arcadeBest: { score: number; char: string; stage: number };
  totalMatches: number;
}

const KEY = "af-records-v1";

export function emptyRecords(): Records {
  return { history: [], wins: {}, arcadeBest: { score: 0, char: "-", stage: 0 }, totalMatches: 0 };
}

export function loadRecords(): Records {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return emptyRecords();
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const base = emptyRecords();
      const h: unknown = Reflect.get(parsed, "history");
      const w: unknown = Reflect.get(parsed, "wins");
      const a: unknown = Reflect.get(parsed, "arcadeBest");
      const t: unknown = Reflect.get(parsed, "totalMatches");
      // Stored by this app only; shape is trusted once the top-level types match.
      if (Array.isArray(h)) base.history = h.filter((e): e is ResultEntry => !!e && typeof e === "object");
      if (w && typeof w === "object") {
        // Object.fromEntries is not available in Chromium 69 on Tizen 5.5.
        for (const entry of Object.entries(w)) {
          if (typeof entry[1] === "number") base.wins[entry[0]] = entry[1];
        }
      }
      if (a && typeof a === "object") {
        const s: unknown = Reflect.get(a, "score");
        const c: unknown = Reflect.get(a, "char");
        const st: unknown = Reflect.get(a, "stage");
        if (typeof s === "number" && typeof c === "string" && typeof st === "number") base.arcadeBest = { score: s, char: c, stage: st };
      }
      if (typeof t === "number") base.totalMatches = t;
      return base;
    }
  } catch {
    // Corrupt storage: start fresh.
  }
  return emptyRecords();
}

export function saveRecords(r: Records) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    // Storage full or unavailable.
  }
}

export function addResult(r: Records, e: ResultEntry): Records {
  const wins = { ...r.wins };
  if (e.winner !== "-") wins[e.winner] = (wins[e.winner] ?? 0) + 1;
  return { ...r, history: [e, ...r.history].slice(0, 12), wins, totalMatches: r.totalMatches + 1 };
}

export function addArcadeRun(r: Records, score: number, char: string, stage: number): Records {
  if (score <= r.arcadeBest.score) return r;
  return { ...r, arcadeBest: { score, char, stage } };
}
