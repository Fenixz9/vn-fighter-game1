// Local settings, validated on load so an old or corrupt save cannot break the game.
export interface GameSettings {
  difficulty: number;
  sound: boolean;
  effects: boolean;
  hitboxes: boolean;
  showFps: boolean;
  roundSeconds: number;
}

export const DIFFICULTY = [
  { label: "FÁCIL", level: 0.2 },
  { label: "NORMAL", level: 0.55 },
  { label: "DIFÍCIL", level: 0.9 },
];

export const DEFAULT_SETTINGS: GameSettings = {
  difficulty: 1,
  sound: true,
  effects: true,
  hitboxes: false,
  showFps: false,
  roundSeconds: 99,
};

const KEY = "af-settings-v1";

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return { ...DEFAULT_SETTINGS };
    const bool = (key: keyof GameSettings, fallback: boolean) => {
      const v: unknown = Reflect.get(value, key);
      return typeof v === "boolean" ? v : fallback;
    };
    const diff: unknown = Reflect.get(value, "difficulty");
    const seconds: unknown = Reflect.get(value, "roundSeconds");
    return {
      difficulty: typeof diff === "number" && diff >= 0 && diff < DIFFICULTY.length ? Math.floor(diff) : 1,
      sound: bool("sound", true),
      effects: bool("effects", true),
      hitboxes: bool("hitboxes", false),
      showFps: bool("showFps", false),
      roundSeconds: seconds === 60 ? 60 : 99,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private browsing or a full disk must not stop a match.
  }
}
