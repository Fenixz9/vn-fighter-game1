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
    if (parsed && typeof parsed === "object" && "history" in parsed) return { ...emptyRecords(), ...(parsed as Partial<Records>) };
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
