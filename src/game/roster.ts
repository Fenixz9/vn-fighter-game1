// Characters and move data. Add a fighter by appending to ROSTER.
export type SpecialKind = "orb" | "rising" | "rush" | "slam";

export interface Move {
  id: string;
  startup: number;
  active: number;
  recovery: number;
  dmg: number;
  hitstun: number;
  blockstun: number;
  push: number;
  /** Hitbox relative to the feet: forward offset, y (negative = up), width, height. */
  box: [number, number, number, number];
  /** Cancel level: a move can be cancelled on contact into a higher level. */
  level: number;
  low?: boolean;
  overhead?: boolean;
  knockdown?: boolean;
  launch?: number;
  air?: boolean;
  crouch?: boolean;
  projectile?: boolean;
  dashVx?: number;
  vx0?: number;
  vy0?: number;
  invuln?: number;
  chip?: number;
}

export const NORMALS: Record<"punch" | "kick" | "cpunch" | "sweep" | "jpunch" | "jkick", Move> = {
  punch: { id: "punch", startup: 4, active: 3, recovery: 9, dmg: 45, hitstun: 16, blockstun: 11, push: 7, box: [25, -245, 120, 50], level: 1 },
  kick: { id: "kick", startup: 8, active: 4, recovery: 15, dmg: 75, hitstun: 19, blockstun: 14, push: 11, box: [30, -205, 155, 60], level: 2 },
  cpunch: { id: "cpunch", startup: 4, active: 3, recovery: 9, dmg: 35, hitstun: 15, blockstun: 10, push: 6, box: [25, -165, 115, 45], level: 1, crouch: true },
  sweep: { id: "sweep", startup: 9, active: 4, recovery: 20, dmg: 70, hitstun: 30, blockstun: 14, push: 8, box: [20, -60, 175, 55], level: 2, low: true, knockdown: true, crouch: true },
  jpunch: { id: "jpunch", startup: 5, active: 9, recovery: 30, dmg: 55, hitstun: 17, blockstun: 12, push: 6, box: [15, -215, 110, 80], level: 1, overhead: true, air: true },
  jkick: { id: "jkick", startup: 6, active: 11, recovery: 30, dmg: 70, hitstun: 19, blockstun: 13, push: 8, box: [20, -155, 140, 80], level: 2, overhead: true, air: true },
};

export const SPECIALS: Record<SpecialKind, Move> = {
  orb: { id: "orb", startup: 14, active: 1, recovery: 26, dmg: 90, hitstun: 20, blockstun: 14, push: 14, box: [0, 0, 0, 0], level: 3, projectile: true, chip: 12 },
  rising: { id: "rising", startup: 3, active: 14, recovery: 30, dmg: 120, hitstun: 30, blockstun: 16, push: 10, box: [0, -340, 100, 240], level: 3, launch: -22, vy0: -27, vx0: 4, invuln: 9, knockdown: true, air: true, chip: 10 },
  rush: { id: "rush", startup: 8, active: 18, recovery: 18, dmg: 110, hitstun: 26, blockstun: 16, push: 20, box: [20, -265, 105, 190], level: 3, dashVx: 21, knockdown: true, chip: 12 },
  slam: { id: "slam", startup: 14, active: 16, recovery: 30, dmg: 130, hitstun: 28, blockstun: 18, push: 14, box: [10, -235, 125, 235], level: 3, overhead: true, knockdown: true, vx0: 9, vy0: -24, air: true, chip: 14 },
};

export interface CharDef {
  id: string;
  name: string;
  style: string;
  origin: string;
  speed: number;
  power: number;
  health: number;
  scale: number;
  specials: [SpecialKind, SpecialKind];
  specialNames: [string, string];
  hair: "spike" | "tail" | "bald" | "mohawk";
  colors: { skin: string; gi: string; giDark: string; pants: string; accent: string; hair: string; glow: string };
}

export const ROSTER: CharDef[] = [
  {
    id: "kaira", name: "KAIRA", style: "Karatê de plasma", origin: "Neo-Kyoto",
    speed: 7.6, power: 1, health: 1000, scale: 1,
    specials: ["orb", "rising"], specialNames: ["Orbe de Plasma", "Ascensão Celeste"],
    hair: "tail",
    colors: { skin: "#e8b48f", gi: "#2f7df6", giDark: "#173f8f", pants: "#1c2f66", accent: "#ffd23f", hair: "#1b1424", glow: "#4fd8ff" },
  },
  {
    id: "brutus", name: "BRUTUS", style: "Luta livre pesada", origin: "Porto Ferro",
    speed: 5.7, power: 1.25, health: 1150, scale: 1.12,
    specials: ["rush", "slam"], specialNames: ["Investida Touro", "Martelo Sísmico"],
    hair: "bald",
    colors: { skin: "#b9774f", gi: "#d8312b", giDark: "#7d1612", pants: "#3a1d1a", accent: "#f4f4f4", hair: "#2a1a12", glow: "#ff7a2f" },
  },
  {
    id: "vex", name: "VEX", style: "Kickboxing neon", origin: "Distrito 9",
    speed: 8.5, power: 0.9, health: 950, scale: 0.97,
    specials: ["orb", "rush"], specialNames: ["Pulso Neon", "Corte Relâmpago"],
    hair: "mohawk",
    colors: { skin: "#d9a27c", gi: "#9b3cf0", giDark: "#4d1683", pants: "#18122b", accent: "#33ffb5", hair: "#ff3fa4", glow: "#d36bff" },
  },
  {
    id: "tala", name: "TALA", style: "Capoeira de jade", origin: "Vale Esmeralda",
    speed: 6.9, power: 1.1, health: 1050, scale: 1.03,
    specials: ["rising", "slam"], specialNames: ["Meia-Lua Jade", "Queda da Serpente"],
    hair: "spike",
    colors: { skin: "#8d5a3b", gi: "#1fae6a", giDark: "#0c5a35", pants: "#e9d9a8", accent: "#ffb12b", hair: "#120b07", glow: "#62ffa8" },
  },
];

export function moveTotal(m: Move) {
  return m.startup + m.active + m.recovery;
}
