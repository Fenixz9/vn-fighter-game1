// Original arenas. Art is generated once and cached by the renderer.
export interface ArenaDef {
  id: string;
  name: string;
  location: string;
  sign: string;
  kind: "city" | "harbor" | "jungle" | "rooftop";
  sky: [string, string, string, string];
  floor: [string, string];
  far: string;
  near: string;
  accent: string;
  secondary: string;
}

export const ARENAS: [ArenaDef, ArenaDef, ArenaDef, ArenaDef] = [
  {
    id: "neo-kyoto",
    name: "NEO-KYOTO",
    location: "Avenida dos hologramas",
    sign: "ARCADE",
    kind: "city",
    sky: ["#0d0628", "#4a1458", "#e0475f", "#ffaa5c"],
    floor: ["#3a1d4f", "#140a22"],
    far: "#2a1748",
    near: "#170c2c",
    accent: "#ff3fa4",
    secondary: "#4fd8ff",
  },
  {
    id: "porto-ferro",
    name: "PORTO FERRO",
    location: "Docas do distrito industrial",
    sign: "CAIS 77",
    kind: "harbor",
    sky: ["#071c2d", "#17455a", "#e7794f", "#ffc067"],
    floor: ["#35434a", "#111a20"],
    far: "#183443",
    near: "#0c202b",
    accent: "#ff9a3c",
    secondary: "#59d8e6",
  },
  {
    id: "vale-esmeralda",
    name: "VALE ESMERALDA",
    location: "Templo da serpente de jade",
    sign: "JADE",
    kind: "jungle",
    sky: ["#071c20", "#0e4c46", "#4b9a64", "#f4c96b"],
    floor: ["#284b37", "#0d1d18"],
    far: "#123f36",
    near: "#09271f",
    accent: "#62ffa8",
    secondary: "#ffd23f",
  },
  {
    id: "distrito-9",
    name: "DISTRITO 9",
    location: "Cobertura do circuito neon",
    sign: "09",
    kind: "rooftop",
    sky: ["#030617", "#111c4c", "#293080", "#bb3c91"],
    floor: ["#20294f", "#090d22"],
    far: "#121d42",
    near: "#090f28",
    accent: "#d36bff",
    secondary: "#33ffb5",
  },
];
