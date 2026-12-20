export type SkyThemeName = "day" | "night";

export interface SkyTheme {
  sky: readonly [string, string, string, string];
  sea: string;
  seaHi: string;
  seaDeep: string;
  shallow: string;
  window: string;
  orbit: string;
  toggle: string;
}

export const PALETTE: Record<string, string> = {
  k: "#14121F",
  w: "#EAF2FF",
  W: "#FBFDF7",
  q: "#C8D6E5",
  r: "#E4572E",
  R: "#A8341A",
  s: "#F2D492",
  S: "#D9B26F",
  g: "#7BC950",
  G: "#4E9A3A",
  t: "#8B5A2B",
  T: "#5E3B1C",
  o: "#FF7F11",
  O: "#FFD60A",
  l: "#C9CED6",
  d: "#7A8291",
  D: "#4A4E57",
  c: "#4CC9F0",
  x: "#D7263D",
  m: "#9BC8A8",
  M: "#6DA67F",
  n: "#C8E6D0",
  f: "#087853",
  F: "#05573C",
  e: "#18A677",
  b: "#3A6EA5",
};

export const KID_PALETTE: Record<string, string> = {
  ...PALETTE,
  f: "#F5C9A0",
};

export const SAT_PALETTE: Record<string, string> = {
  ...PALETTE,
};

export const PET_PALETTE: Record<string, string> = {
  ...PALETTE,
  h: "#8BA4E6",
  H: "#5F78C2",
  i: "#BDD0FA",
  u: "#DCE6FC",
  p: "#F598B2",
};

export const HUD_PALETTE: Record<string, string> = {
  ...PET_PALETTE,
  f: "#F5C9A0",
};

export const SKY_THEMES: Record<SkyThemeName, SkyTheme> = {
  day: {
    sky: ["#3FA9E6", "#5EBBEE", "#86CDF4", "#B5E3F9"],
    sea: "#2E86AB",
    seaHi: "#8FDBF5",
    seaDeep: "#21698A",
    shallow: "#57B3CF",
    window: "#9FD8F5",
    orbit: "rgba(255,255,255,0.75)",
    toggle: "🌙 切到夜里",
  },
  night: {
    sky: ["#090B22", "#10143A", "#191E4D", "#262B63"],
    sea: "#163C6B",
    seaHi: "#4A84C9",
    seaDeep: "#0F2B4F",
    shallow: "#235287",
    window: "#FFD60A",
    orbit: "rgba(234,242,255,0.38)",
    toggle: "☀️ 切到白天",
  },
};
