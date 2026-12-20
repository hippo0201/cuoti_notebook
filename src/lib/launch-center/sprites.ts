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

export const SPRITES = {
  house: [
    "........kkkkkk........",
    "......kkrrrrrrkk......",
    "....kkrrrrrrrrrrkk....",
    "..kkrrrrrrrrrrrrrrkk..",
    "kkrrrrrrrrrrrrrrrrrrkk",
    "kRRRRRRRRRRRRRRRRRRRRk",
    ".k" + "ssssssssssssssssss" + "k.",
    ".k" + "skkkksskkkksskkkks" + "k.",
    ".k" + "skyyksskttksskyyks" + "k.",
    ".k" + "skyyksskttksskyyks" + "k.",
    ".k" + "skkkkssktTksskkkks" + "k.",
    ".k" + "SSSSSSSkttkSSSSSSS" + "k.",
    ".k" + "SSSSSSSkttkSSSSSSS" + "k.",
    ".kkkkkkkkkkkkkkkkkkkk.",
  ],
  workshop: [
    "..kkkkkkkkkkkkkkkkkkkkkkkkkk..",
    ".k" + "d".repeat(26) + "k.",
    "k" + "d".repeat(28) + "k",
    "k" + "D".repeat(28) + "k",
    "k" + "l".repeat(28) + "k",
    "k" + "lkkkkkkllkkkkkkkkkkkklkkkkkk" + "k",
    "k" + "lkyyyykllkoOoOoOoOoOklkyyyyk" + "k",
    "k" + "lkyyyykllkddddddddddklkyyyyk" + "k",
    "k" + "lkkkkkkllkDDDDDDDDDDklkkkkkk" + "k",
    "k" + "lllllllllkddddddddddklllllll" + "k",
    "k" + "lllllllllkDDDDDDDDDDklllllll" + "k",
    "k" + "dddddddddkddddddddddkddddddd" + "k",
    "k".repeat(30),
  ],
  board: [
    "kkkkkkkkkkkkkk",
    "kSSSSSSSSSSSSk",
    "kSkkkkkkkkkkSk",
    "kSkOOkwwwwkkSk",
    "kSkkkkkkkkkkSk",
    "kSkgkwwwwwwkSk",
    "kSkokwwwwwwkSk",
    "kSkkkkkkkkkkSk",
    "kSSSSSSSSSSSSk",
    "kkkkkkkkkkkkkk",
    "......kk......",
    "......kk......",
  ],
  rocket: [
    "....k....",
    "...kxk...",
    "..kxxxk..",
    "..kwwwk..",
    "..kwcwk..",
    "..kwwwk..",
    "..kwwwk..",
    "..kxxxk..",
    "..kwwwk..",
    ".kkwwwkk.",
    "kxkwwwkxk",
    "kxkwwwkxk",
    "kkkkkkkkk",
    "...kDk...",
  ],
  tree: [
    "...kkk...",
    ".kkgggkk.",
    "kgggggGgk",
    "kgGggggGk",
    "kggggGggk",
    "kGgggggGk",
    ".kGGgGGk.",
    "..kkTkk..",
    "...kTk...",
    "...kTk...",
  ],
  testSat: [
    "......O......",
    "......k......",
    "kkkk.kkk.kkkk",
    "kbbk.klk.kbbk",
    "kbbkdklkdkbbk",
    "kbbk.klk.kbbk",
    "kkkk.kkk.kkkk",
  ],
  boat: [
    "......k.......",
    "......kw......",
    "......kww.....",
    "......kwww....",
    "......kwwww...",
    "..kkkkkkkkkkk.",
    "..kxxxxxxxxk..",
    "...kkkkkkkk...",
  ],
  kidA: [
    "..kkkkk..",
    ".kTTTTTk.",
    "kTTTTTTTk",
    "kTTfffffk",
    "kTfkffkfk",
    ".kfffffk.",
    "..kkkkk..",
    ".kccOcck.",
    "kfkccckfk",
    ".kccccck.",
    "..kbbbk..",
    "..kb.bk..",
    "..kk.kk..",
  ],
  kidB: [
    "..kkkkk..",
    ".kTTTTTk.",
    "kTTTTTTTk",
    "kTTfffffk",
    "kTfkffkfk",
    ".kfffffk.",
    "..kkkkk..",
    ".kccOcck.",
    "kfkccckfk",
    ".kccccck.",
    "..kbbbk..",
    ".kb...bk.",
    ".kk...kk.",
  ],
} as const;

/**
 * Pure character-grid + palette pixel satellites.
 * #001 错题号: mint spiral notebook body, twin red-checked test paper wings, top antenna, orange flame.
 * #002 小盒子号: forest-green wooden workbench body, top radar dish, twin metallic wrench wings, orange flame.
 */
export const SAT_SPRITES = {
  cuoti: [
    ".................kk.................",
    "................kOOk................",
    ".................kk.................",
    "...............kkllkk...............",
    "..............kllwwllk..............",
    "...............kkddkk...............",
    "............kkkkkkkkkkkk............",
    ".kkkkkkkkk..kllnnnnnnnnk..kkkkkkkkk.",
    "kWWWWWWWWWk.kklmmmmmmmmk.kWWWWWWWWWk",
    "kWqqqqqWWxk.kllmmWWWWmmk.kWqqqqqWWxk",
    "kWWWWWWWxWk.kklmmWmmWmmk.kWWWWWWWxWk",
    "kWqqWWWxWWkdkllmmWWWWmmkdkWqqWWWxWWk",
    "kWWWxWxWWWkDkklmmmmmmmmkDkWWWxWxWWWk",
    "kWqqWxWWWWkdkllmmMMMMmmkdkWqqWxWWWWk",
    "kWWWWWWWWWk.kklmmmmmmmmk.kWWWWWWWWWk",
    "kWqqqqqqWWk.kllmmMMMMmmk.kWqqqqqqWWk",
    "kWWWWWWWWWk.kklMMMMMMMMk.kWWWWWWWWWk",
    ".kkkkkkkkk..kkkkkkkkkkkk..kkkkkkkkk.",
    "..............kkddddkk..............",
    "...............kDDDDk...............",
    "...............koOOok...............",
    "................koOk................",
    ".................oo.................",
    ".................O..................",
  ],
  xiaobox: [
    "......................kk..............",
    ".....................kOOk.............",
    "...............kkk..kdkk..............",
    "..............kwwwkkdk................",
    "..............kwwllkk.................",
    "...............klllddk................",
    "................kkddkk................",
    ".................kDDk.................",
    "..kkkkk.....kkkkkkkkkkkkkk.....kkkkk..",
    ".kwwwwkk...kssssssssssssssk...kkwwwwk.",
    "kwwk..kwk..kSSSSSSSSSSSSSSk..kwk..kwwk",
    "kkk...kwwkkkttttttttttttttkkkwwk...kkk",
    "......kwwllkeeeeeeeeeeeeeekllwwk......",
    "kkk...kwwddkfkkkkkffkkkkkfkddwwk...kkk",
    "kwwk..kdk..kfkffOOfkffOOfk..kdk..kwwk.",
    ".kwwwwkk...kfkfffffkfffffk...kkwwwwk..",
    "..kkkkk....kfkkkkkffkkkkkfk...kkkkk...",
    "...........kFFFFFFFFFFFFFFk...........",
    "...........kkkkkkkkkkkkkkkk...........",
    "...............kkddddkk...............",
    "................kDDDDk................",
    "................koOOok................",
    ".................koOk.................",
    "..................oo..................",
  ],
} as const;

export type SatSpriteId = keyof typeof SAT_SPRITES;

/**
 * Pure character-grid + palette original pixel desktop pet:
 * 小河马太空宠 (Pixel Baby Hippo Astronaut) in 4 distinct 24x24 poses.
 */
export const PET_SPRITES = {
  idle: [
    "........................",
    ".....kkk........kkk.....",
    "....khphk......khphk....",
    "....khhhk.kkkk.khhhk....",
    ".....kkhkkiiiikkhkk.....",
    "......khiiiiiiiiihk.....",
    ".....khiiihhhhhiiihk....",
    "....khhhkwhhhhkwhhhhk...",
    "....khhhkhhhhhkhhhhhk...",
    "....khhpphhhhhhpphhhk...",
    "....khhkuuuuuuuukhhhk...",
    "....khkuukkuukkuukhhk...",
    "....khkuuuuuuuuuukhhk...",
    ".....khkkuuuuuukkhkk....",
    "......kkkoooooookkk.....",
    ".....khhkoooOookhhhk....",
    "....khhhkhoooohkhhhk....",
    "....khHhkhhiiihkhHhk....",
    ".....kkk.khhhhk.kkk.....",
    ".........kHhhHk.........",
    "........kkHkkHkk........",
    "........kHHkkHHk........",
    ".........kk..kk.........",
    "........................",
  ],
  move: [
    "........................",
    "........kkk.......kkk...",
    ".......khphk.....khphk..",
    ".......khhhk.kkkkkhhhk..",
    "........kkhkkiiiikhkk...",
    ".........khiiiiiiiihk...",
    "........khiiihhhhiiihk..",
    ".......khhhhkwhhhkwhhk..",
    ".......khhhhkhhhhkhhhk..",
    "....kkkkhhhpphhhhpphhk..",
    "...kdddkhhhkuuuuuuuuk...",
    "..Okwwwkhhkuukkuukkuuk..",
    ".OoOkddkhhkuuuuuuuuuuk..",
    "..Okdddkhhkkuuuuuukkk...",
    "...kkkk..kkoooooookk....",
    "........khkoooOookhhk...",
    ".......khHkhoooohkhHk...",
    "........kk.khhhik.kk....",
    "..........kHhhHk........",
    ".........kHHkkHHk.......",
    "........kHHk..kHHk......",
    "........kkk....kkk......",
    "........................",
    "........................",
  ],
  happy: [
    "..O..................O..",
    ".OOO.kkk........kkk.OOO.",
    "..O.khphk......khphk.O..",
    "....khhhk.kkkk.khhhk....",
    ".....kkhkkiiiikkhkk.....",
    "......khiiiiiiiiihk.....",
    ".....khiiihhhhhiiihk....",
    "....khhhkhkhhhkhkhhhk...",
    "....khhkhkhhhhhkhkhhk...",
    "....khhpphhhhhhpphhhk...",
    "....khhkuuuuuuuukhhhk...",
    ".kkk.hkuukkuukkuukh.kkk.",
    "khhhk.kuuuuuuuuuuk.khhhk",
    "khHhkk.kkoooooook.kkhHhk",
    ".kkkkhkkhoooOookhkkhkkk.",
    ".....khhkhoooohkhhk.....",
    "......kk.khhhik.kk......",
    ".........kHhhHk.........",
    "........kHHkkHHk........",
    ".......kHHk..kHHk.......",
    ".......kkk....kkk.......",
    "........................",
    "........................",
    "........................",
  ],
  sleep: [
    "........................",
    "...............OOOO.....",
    ".................OO.....",
    "................OO......",
    "...............OOOO.....",
    "..........OOO...........",
    "............O...........",
    "...........O............",
    "..........OOO...........",
    "........................",
    "......kkk......kkk......",
    ".....khphkkkkkkhphk.....",
    "....khhhiiiiiiiiihhk....",
    "...khiiihhhhhhhhhiiihk..",
    "..khhhkkiihhhhhkiikhhhk.",
    "..khhpphhkuuuuuukhhpphk.",
    "..khhhhhkuukkuukkuuhhhk.",
    "..kHhhhhkuuuuuuuuukhhHk.",
    "..kHhhhhkkoooooookhhhHk.",
    "...kHHhhHkoooOookHhhHk..",
    "....kkHHHHhhhhhhHHHkk...",
    "......kkkkkkkkkkkkk.....",
    "........................",
    "........................",
  ],
} as const;

export type PetSpriteState = keyof typeof PET_SPRITES;

/**
 * Pure character-grid + palette 12x12 pixel HUD icons.
 */
export const HUD_ICONS = {
  sat: [
    ".....kk.....",
    "....kOOk....",
    ".....kk.....",
    "kkkk.kk.kkkk",
    "kcckkllkkcck",
    "kbbkklwkkbbk",
    "kcckkllkkcck",
    "kkkk.kk.kkkk",
    "....kddk....",
    "....koOk....",
    ".....oo.....",
    "............",
  ],
  pet: [
    "..kk....kk..",
    ".khpk..kphk.",
    ".khhkkkkhhk.",
    ".khhhhhhhhk.",
    "khhkhhhhkhhk",
    "khhpphhhpphk",
    "khkuuuuuukhk",
    "kkuukuukuukk",
    ".kuuuuuuuuk.",
    "..kkkoookk..",
    "....koOk....",
    ".....kk.....",
  ],
  moon: [
    "....kkkk....",
    "..kkOOOk....",
    ".kOOOk......",
    ".kOOk...O...",
    "kOOk...OOO..",
    "kOOk....O...",
    "kOOk........",
    ".kOOk...kk..",
    ".kOOOk.kOOk.",
    "..kkOOOkOk..",
    "....kkkkk...",
    "............",
  ],
  sun: [
    ".....oo.....",
    "..o..OO..o..",
    "...o.kk.o...",
    "....kOOk....",
    "..kkOOOOkk..",
    "oOkOOWWOOkOo",
    "oOkOOWWOOkOo",
    "..kkOOOOkk..",
    "....kOOk....",
    "...o.kk.o...",
    "..o..OO..o..",
    ".....oo.....",
  ],
  user: [
    "...kkkkkk...",
    "..kTTTTTTk..",
    ".kTTTTTTTTk.",
    ".kTTffffffk.",
    ".kTfkffkffk.",
    "..kffffffk..",
    "...kkkkkk...",
    "..kcccccck..",
    ".kcccOOccck.",
    ".kcccccccck.",
    ".kkkkkkkkkk.",
    "............",
  ],
} as const;

export type HudIconId = keyof typeof HUD_ICONS;

export const FAVICON_SPRITE: readonly string[] = [
  ".......kk.......",
  "......kxxk......",
  ".....kxxxxk.....",
  ".....kwwwwk.....",
  "....kwwccwwk....",
  "....kwwccwwk....",
  "....kwwwwwwk....",
  "....kxxxxxxk....",
  "....kwwwwwwk....",
  "...kkwwwwwwkk...",
  "..kxkwwwwwwkxk..",
  "..kxkwwwwwwkxk..",
  "..kkkkkkkkkkkk..",
  ".....kDDDDk.....",
  ".....koOOok.....",
  "......kOOk......",
];

export function getSpriteSize(rows: readonly string[]): { width: number; height: number } {
  return {
    width: rows[0]?.length ?? 0,
    height: rows.length,
  };
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  x: number,
  y: number,
  palette: Record<string, string>
): void {
  for (let j = 0; j < rows.length; j += 1) {
    const row = rows[j];
    for (let i = 0; i < row.length; i += 1) {
      const ch = row[i];
      if (ch === ".") continue;
      ctx.fillStyle = palette[ch] || PALETTE[ch];
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  }
}

export function renderSpriteToCanvas(
  canvas: HTMLCanvasElement,
  rows: readonly string[],
  palette: Record<string, string>
): void {
  const { width, height } = getSpriteSize(rows);
  if (width <= 0 || height <= 0) return;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  drawSprite(ctx, rows, 0, 0, palette);
}

export function spriteToSvg(
  rows: readonly string[],
  palette: Record<string, string>
): string {
  const { width, height } = getSpriteSize(rows);
  const rects: string[] = [];
  for (let y = 0; y < height; y += 1) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x += 1;
        continue;
      }
      const color = palette[ch] || PALETTE[ch];
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) {
        run += 1;
      }
      rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${color}"/>`);
      x += run;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${rects.join("")}</svg>`;
}

export function drawPixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string
): void {
  ctx.fillStyle = color;
  for (let y = -ry; y <= ry; y += 1) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1);
  }
}

export function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
