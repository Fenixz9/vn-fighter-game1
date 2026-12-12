// Characters and move data. Add a fighter by appending to ROSTER.
export type SpecialKind = "orb" | "rising" | "rush" | "slam" | "spin" | "burst";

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
  punch: { id: "punch", startup: 3, active: 3, recovery: 7, dmg: 45, hitstun: 15, blockstun: 10, push: 7, box: [30, -245, 122, 52], level: 1 },
  kick: { id: "kick", startup: 6, active: 4, recovery: 12, dmg: 75, hitstun: 18, blockstun: 13, push: 11, box: [34, -210, 160, 64], level: 2 },
  cpunch: { id: "cpunch", startup: 3, active: 3, recovery: 7, dmg: 35, hitstun: 14, blockstun: 9, push: 6, box: [28, -165, 118, 48], level: 1, crouch: true },
  sweep: { id: "sweep", startup: 7, active: 4, recovery: 17, dmg: 70, hitstun: 28, blockstun: 13, push: 8, box: [24, -62, 180, 58], level: 2, low: true, knockdown: true, crouch: true },
  jpunch: { id: "jpunch", startup: 4, active: 9, recovery: 25, dmg: 55, hitstun: 17, blockstun: 12, push: 6, box: [18, -215, 116, 82], level: 1, overhead: true, air: true },
  jkick: { id: "jkick", startup: 5, active: 11, recovery: 25, dmg: 70, hitstun: 19, blockstun: 13, push: 8, box: [24, -158, 146, 84], level: 2, overhead: true, air: true },
};

export const SUPER: Move = { id: "super", startup: 7, active: 16, recovery: 26, dmg: 250, hitstun: 38, blockstun: 22, push: 22, box: [10, -310, 230, 290], level: 4, dashVx: 13, invuln: 10, knockdown: true, chip: 20 };

export const SPECIALS: Record<SpecialKind, Move> = {
  spin: { id: "spin", startup: 5, active: 15, recovery: 14, dmg: 105, hitstun: 25, blockstun: 15, push: 12, box: [10, -220, 185, 110], level: 3, dashVx: 10, knockdown: true, chip: 10 },
  burst: { id: "burst", startup: 8, active: 8, recovery: 16, dmg: 115, hitstun: 28, blockstun: 17, push: 17, box: [-20, -310, 200, 280], level: 3, launch: -18, knockdown: true, chip: 12 },
  orb: { id: "orb", startup: 11, active: 1, recovery: 22, dmg: 90, hitstun: 20, blockstun: 14, push: 14, box: [0, 0, 0, 0], level: 3, projectile: true, chip: 12 },
  rising: { id: "rising", startup: 3, active: 14, recovery: 27, dmg: 120, hitstun: 30, blockstun: 16, push: 10, box: [0, -340, 110, 250], level: 3, launch: -22, vy0: -27, vx0: 4, invuln: 9, knockdown: true, air: true, chip: 10 },
  rush: { id: "rush", startup: 6, active: 18, recovery: 16, dmg: 110, hitstun: 26, blockstun: 16, push: 20, box: [24, -265, 112, 195], level: 3, dashVx: 21, knockdown: true, chip: 12 },
  slam: { id: "slam", startup: 11, active: 16, recovery: 27, dmg: 130, hitstun: 28, blockstun: 18, push: 14, box: [14, -240, 132, 240], level: 3, overhead: true, knockdown: true, vx0: 9, vy0: -24, air: true, chip: 14 },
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
  hair: "spike" | "tail" | "bald" | "mohawk" | "long" | "cap";
  build?: "balanced" | "lean" | "heavy";
  detail?: "belt" | "armor" | "jacket" | "wrap";
  colors: { skin: string; gi: string; giDark: string; pants: string; accent: string; hair: string; glow: string };
}

export const ROSTER: CharDef[] = [
  {
    id: "kaira", name: "KAIRA", style: "Karatê de plasma", origin: "Neo-Kyoto",
    speed: 7.6, power: 1, health: 1000, scale: 1,
    specials: ["orb", "rising"], specialNames: ["Orbe de Plasma", "Ascensão Celeste"],
    hair: "tail", build: "balanced", detail: "belt",
    colors: { skin: "#e8b48f", gi: "#2f7df6", giDark: "#173f8f", pants: "#1c2f66", accent: "#ffd23f", hair: "#1b1424", glow: "#4fd8ff" },
  },
  {
    id: "brutus", name: "BRUTUS", style: "Luta livre pesada", origin: "Porto Ferro",
    speed: 5.7, power: 1.25, health: 1150, scale: 1.12,
    specials: ["rush", "slam"], specialNames: ["Investida Touro", "Martelo Sísmico"],
    hair: "bald", build: "heavy", detail: "wrap",
    colors: { skin: "#b9774f", gi: "#d8312b", giDark: "#7d1612", pants: "#3a1d1a", accent: "#f4f4f4", hair: "#2a1a12", glow: "#ff7a2f" },
  },
  {
    id: "vex", name: "VEX", style: "Kickboxing neon", origin: "Distrito 9",
    speed: 8.5, power: 0.9, health: 950, scale: 0.97,
    specials: ["orb", "rush"], specialNames: ["Pulso Neon", "Corte Relâmpago"],
    hair: "mohawk", build: "lean", detail: "jacket",
    colors: { skin: "#d9a27c", gi: "#9b3cf0", giDark: "#4d1683", pants: "#18122b", accent: "#33ffb5", hair: "#ff3fa4", glow: "#d36bff" },
  },
  {
    id: "tala", name: "TALA", style: "Capoeira de jade", origin: "Vale Esmeralda",
    speed: 6.9, power: 1.1, health: 1050, scale: 1.03,
    specials: ["rising", "slam"], specialNames: ["Meia-Lua Jade", "Queda da Serpente"],
    hair: "spike", build: "balanced", detail: "belt",
    colors: { skin: "#8d5a3b", gi: "#1fae6a", giDark: "#0c5a35", pants: "#e9d9a8", accent: "#ffb12b", hair: "#120b07", glow: "#62ffa8" },
  },
  {
    id: "ronin", name: "RONIN", style: "Kenjutsu de aço", origin: "Fortaleza Kuro",
    speed: 6.5, power: 1.18, health: 1080, scale: 1.05,
    specials: ["rising", "slam"], specialNames: ["Lâmina Ascendente", "Sentença de Aço"],
    hair: "cap", build: "heavy", detail: "armor",
    colors: { skin: "#d3a17d", gi: "#37415f", giDark: "#151b31", pants: "#20253b", accent: "#e5c76b", hair: "#111522", glow: "#b9d5ff" },
  },
  {
    id: "nyx", name: "NYX", style: "Ninjutsu das sombras", origin: "Setor Umbra",
    speed: 8.8, power: 0.88, health: 920, scale: 0.96,
    specials: ["orb", "rush"], specialNames: ["Shuriken Noturna", "Passo Fantasma"],
    hair: "long", build: "lean", detail: "wrap",
    colors: { skin: "#c78f70", gi: "#31345f", giDark: "#11132d", pants: "#15172d", accent: "#ff5bd8", hair: "#271541", glow: "#b77bff" },
  },
  {
    id: "atlas", name: "ATLAS", style: "Pancrácio vulcânico", origin: "Forja de Magma",
    speed: 5.4, power: 1.32, health: 1200, scale: 1.15,
    specials: ["rush", "slam"], specialNames: ["Tremor Titânico", "Impacto Vulcânico"],
    hair: "bald", build: "heavy", detail: "armor",
    colors: { skin: "#80513b", gi: "#e05b24", giDark: "#6f2515", pants: "#2e2628", accent: "#ffd166", hair: "#21130e", glow: "#ff653a" },
  },
  {
    id: "luna", name: "LUNA", style: "Taekwondo lunar", origin: "Observatório Selene",
    speed: 7.9, power: 0.96, health: 980, scale: 1,
    specials: ["orb", "rising"], specialNames: ["Disco Lunar", "Órbita Crescente"],
    hair: "long", build: "lean", detail: "jacket",
    colors: { skin: "#edb899", gi: "#e5e9ff", giDark: "#737bb8", pants: "#293061", accent: "#7df9ff", hair: "#d9e5ff", glow: "#a9b8ff" },
  },
  {
    id: "razor", name: "RAZOR", style: "Boxe de rua elétrico", origin: "Vila Circuito",
    speed: 8.2, power: 1.02, health: 1000, scale: 1.04,
    specials: ["rush", "burst"], specialNames: ["Punho de Voltagem", "Explosão de Rua"],
    hair: "spike", build: "balanced", detail: "jacket",
    colors: { skin: "#c8946f", gi: "#dfae32", giDark: "#624320", pants: "#17283c", accent: "#a0efff", hair: "#33261b", glow: "#65eaff" },
  },
  {
    id: "soren", name: "SOREN", style: "Kung fu das tempestades", origin: "Templo Nimbus",
    speed: 8.6, power: 0.94, health: 960, scale: 1,
    specials: ["spin", "rising"], specialNames: ["Ciclone Azul", "Dragão do Céu"],
    hair: "tail", build: "lean", detail: "belt",
    colors: { skin: "#e2af86", gi: "#37bfc8", giDark: "#155461", pants: "#ebdfbd", accent: "#ffd758", hair: "#182033", glow: "#80fff1" },
  },
  {
    id: "drake", name: "DRAKE", style: "Combate de ferro", origin: "Bastião Rubro",
    speed: 6.3, power: 1.22, health: 1120, scale: 1.1,
    specials: ["burst", "slam"], specialNames: ["Reator Carmesim", "Queda do Bastião"],
    hair: "mohawk", build: "heavy", detail: "armor",
    colors: { skin: "#9b684e", gi: "#913843", giDark: "#351d30", pants: "#192b30", accent: "#ffb15e", hair: "#d8d4c6", glow: "#ff655b" },
  },
  {
    id: "onix", name: "ONIX", style: "Arte marcial do eclipse", origin: "Cidadela Ônix",
    speed: 7.7, power: 1.08, health: 1020, scale: 1.03,
    specials: ["orb", "spin"], specialNames: ["Esfera do Eclipse", "Corte Obsidiana"],
    hair: "long", build: "balanced", detail: "wrap",
    colors: { skin: "#a77861", gi: "#453659", giDark: "#171626", pants: "#202432", accent: "#f1a9ff", hair: "#171321", glow: "#df8aff" },
  },
];

export function moveTotal(m: Move) {
  return m.startup + m.active + m.recovery;
}
