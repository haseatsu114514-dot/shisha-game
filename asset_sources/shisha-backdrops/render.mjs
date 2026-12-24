// マイシーシャ用の撮影紙。ローカルで素材と光を計算し、ゲームには完成したWebPだけを渡す。
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { LOCATIONS, SWATCH_COLS as COLS } from "../../remake/js/looks/vertical/shisha-photo.js";

const W = 1080, H = 1350, SIDE = 180;
const { sin, cos, exp, floor, abs, min, max } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const fade = (a, b, x) => ease(min(1, max(0, (x - a) / (b - a))));
const bell = t => exp(-t * t);
const rgb = color => color.match(/../g).map(c => parseInt(c, 16));

// 再現できる粒子と滑らかな凹凸。周波数を変えて繊維、石目、光のムラを作る。
let seed = 1;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const field = Float32Array.from({ length: 1024 * 1024 }, () => random() * 2 - 1);
const sample = (x, y) => field[(x & 1023) + ((y & 1023) << 10)];
function noise(x, y) {
  const i = floor(x), j = floor(y), u = ease(x - i), v = ease(y - j);
  return mix(mix(sample(i, j), sample(i + 1, j), u), mix(sample(i, j + 1), sample(i + 1, j + 1), u), v);
}
function plaster(x, y) {
  return 0.40 * noise(x / 97, y / 97) + 0.32 * noise(x / 39, y / 39) + 0.24 * noise(x / 13, y / 13)
    + 0.18 * noise(x / 5, y / 5) + 0.16 * noise(x / 2, y / 2);
}

// 素材ごとの暗部、明部、光の入れ方、粒の強さ。色はsRGB。
const materials = {
  sumi:      ["161a21", "92918c", "window", 9],
  linen:     ["a69783", "fff6df", "linen", 10],
  twill:     ["0b1427", "5f7899", "cloth", 7],
  clay:      ["71342a", "de996f", "window", 10],
  porcelain: ["a1a6a7", "fffef7", "flute", 4],
  celadon:   ["66877e", "dceedc", "ceramic", 7],
  mica:      ["141515", "786548", "foil", 9],
  steel:     ["39444f", "e1eaf0", "metal", 7],
  walnut:    ["351f1b", "b47c51", "wood", 7],
  verdigris: ["103431", "80ae96", "oxide", 9],
  shell:     ["a3859d", "fff6e6", "pearl", 5],
  copper:    ["56291c", "ed9d64", "hammer", 7],
  gilt:      ["978673", "fff3d4", "foil", 9],
  silk:      ["372845", "c7add1", "silk", 6],
  indigo:    ["0a203b", "527db1", "dye", 9],
  velvet:    ["290d1b", "ae4655", "velvet", 8],
  nacre:     ["162937", "79b5b2", "pearl", 6],
  glass:     ["0b343f", "75c8c7", "flute", 4],
  paper:     ["b78082", "ffe3d1", "paper", 9],
  bamboo:    ["314530", "baca88", "wood", 7],
  brass:     ["4d341c", "ead294", "metal", 8],
  lacquer:   ["111015", "777378", "lacquer", 3],
};

function render(id) {
  const [low, high, kind, grain] = materials[id];
  const dark = rgb(low), light = rgb(high);
  seed = parseInt(low, 16);
  const pixels = new Uint8ClampedArray(W * H * 3);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    // 背面から手前の水平面にかけて、表面の奥行き方向を縮める。
    const front = fade(.64, .754, v);
    const Y = y + max(0, y - H * .68) * 2.2;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const a = u + .67 * v;
      const cloud = noise(x / 151, Y / 187);
      const key = bell((u - .39) / .53) * bell((v - .38) / .52);
      const sweep = bell((u - .46) / .55) * bell((v - .83) / .2);
      const edge = fade(.16, .49, abs(u - .5));
      let back = .07 + .73 * key, top = .21 + .49 * sweep;
      let relief = 0, red = 0, green = 0, blue = 0;
      switch (kind) {
        case "window": {
          const s = id === "clay" ? v + .37 * u : a;
          back += .20 * (fade(.41, .54, s) - fade(.84, .98, s)) - .08 * fade(.98, 1.1, s);
          relief = .15 * plaster(x, Y) - .20 * max(0, noise(x / 2, Y / 3) - .59);
          break;
        }
        case "linen":
        case "cloth":
        case "dye": {
          const warp = x + noise(x / 60, Y / 118) * 2;
          const weft = Y + noise(x / 40, Y / 55) * 1.5;
          relief = .08 * noise(warp / 2, weft / 39) + .08 * noise(warp / 48, weft / 2)
            + .055 * cos(1.55 * warp) * cos(1.64 * weft);
          if (kind === "dye") relief += .17 * plaster(x, Y);
          if (kind === "cloth") relief += .046 * sin((warp + weft) * 1.1);
          if (kind === "linen") back += .26 * (1 - fade(.55, .65, a)) - .14 * bell((a - .82) / .065);
          else back += .12 * sin(u * 10 + v * 3) * (.4 + edge);
          break;
        }
        case "flute": {
          const side = id === "glass" ? u : 1 - u;
          const wave = side * (id === "glass" ? 134 : 88);
          const rib = .14 * sin(wave) + .06 * cos(wave * 2.1) + .13 * Math.pow(.5 + .5 * sin(wave), 9);
          back += fade(.60, .89, side) * (.74 * rib + .12) + .17 * bell((a - .48) / .17);
          top += .045 * sin(wave) * fade(.6, 1, side);
          break;
        }
        case "ceramic":
        case "hammer": {
          const r = kind === "hammer" ? 13 : 4;
          const dimple = noise(x / r + .47 * noise(x / 11, Y / 10), Y / r);
          relief = .08 * plaster(x, Y) + (kind === "hammer"
            ? .078 * (dimple - noise((x + 4) / r, (Y + 5) / r))
            : -.26 * fade(.78, .97, dimple));
          back += .24 * bell((u + .31 * v - .34) / .14) + .11 * bell((u - .9) / .15);
          break;
        }
        case "foil":
        case "paper": {
          relief = .11 * plaster(x, Y) + .044 * noise((x + .44 * Y) / 2, Y / 15);
          back += .14 * sin(6 * a - 2);
          if (kind === "foil") {
            const gold = fade(.6, .91, noise(x / 4, Y / 3)) * fade(.02, .59, cloud + edge - .63);
            red += 159 * gold; green += 100 * gold; blue += 31 * gold;
          }
          break;
        }
        case "wood": {
          const t = x + (id === "bamboo" ? 2 : 24) * noise(x / 125, Y / 360) + 1.4 * noise(x / 15, Y / 73);
          const ring = sin(t * .29 + noise(t / 40, Y / 330) * 6);
          relief = .09 * noise(t / 11, Y / 218) + .08 * noise(t / 2, Y / 130)
            + .025 * ring - .045 * Math.pow(.5 + .5 * ring, 17);
          if (id === "bamboo") back += .22 * (fade(.58, .64, a) - fade(.9, 1, a)) - .14 * bell((a - .7) / .027);
          break;
        }
        case "oxide": {
          const patina = plaster(x + cloud * 43, Y);
          relief = .21 * patina;
          const brass = fade(.32, .79, patina + .16 * cloud) * (.46 + .44 * edge);
          red += 77 * brass; green += 11 * brass; blue -= 28 * brass;
          break;
        }
        case "metal": {
          const t = id === "brass" ? u - v * .36 : a;
          back = .20 + .33 * key + .44 * bell((t - .30) / .17) + .23 * bell((t - 1.22) / .1)
            - .14 * bell((t - .52) / .09);
          relief = .082 * noise(x / 42, Y) + .05 * noise(x / 7, Y);
          break;
        }
        case "silk":
        case "velvet": {
          const phase = u + .23 * v + .115 * sin(3 * v + u * 2) + .055 * sin(6 * u + v);
          const fold = sin(phase * 22) + .47 * sin(phase * 41 + 1);
          back += (.035 + .16 * edge) * fold;
          if (kind === "silk") back += (.05 + .13 * edge) * bell((fold - .83) / .61);
          else relief = .068 * plaster(x * 2, Y);
          break;
        }
        case "pearl": {
          const soft = sin(5 * a + 1.3 * sin(u * 4 - v * 2)) * (1 - .66 * front);
          const glint = bell((a + .1 * sin(4 * v) - .42) / .145);
          red += soft * 26; green -= soft * 9; blue += 22 * cos(6 * a) + 15;
          back += .32 * glint + .11 * sin(a * 11);
          break;
        }
        case "lacquer": {
          back = .04 + .83 * key + .26 * bell((a - .41) / .135);
          red += 68 * bell((u + .15 * v - .97) / .14);
          top += .17 * bell((u - .55) / .26);
          break;
        }
      }
      const t = mix(back, top, front) + relief + .018 * cloud;
      const grit = (random() + random() + random() - 1.5) * grain;
      const i = (y * W + x) * 3;
      pixels[i] = mix(dark[0], light[0], t) + red + grit;
      pixels[i + 1] = mix(dark[1], light[1], t) + green + grit;
      pixels[i + 2] = mix(dark[2], light[2], t) + blue + grit;
    }
  }
  if (kind === "paper" || kind === "foil") fibers(pixels);
  return pixels;
}

// 和紙に漉き込んだ短い繊維。一本の両端を細くし、卓上では奥行きを縮める。
function fibers(pixels) {
  for (let i = 0; i < 3900; ++i) {
    const x = random() * W, y = random() * H;
    const angle = random() * Math.PI, bend = random() * 3 - 1.5;
    const length = 6 + random() * 30, shade = (random() - .46) * 32;
    const depth = 1 - .57 * fade(.64, .75, y / H);
    for (let j = 1; j < length; ++j) {
      const w = sin(Math.PI * j / length);
      const u = floor(x + j * cos(angle) - bend * w * sin(angle));
      const v = floor(y + depth * (j * sin(angle) + bend * w * cos(angle)));
      if (u < 0 || u >= W || v >= H || v < 0) continue;
      for (let c = 0; c < 3; c++) pixels[(v * W + u) * 3 + c] += w * shade;
    }
  }
}

function write(name, pixels, width, height) {
  const path = fileURLToPath(new URL("../../remake/img/ui/my-shisha/" + name + ".webp", import.meta.url));
  const result = spawnSync("magick", ["-size", width + "x" + height, "-depth", "8", "rgb:-", "-quality", "81", path], { input: pixels });
  if (result.status !== 0) throw result.error ?? Error(result.stderr.toString());
}

// 原寸の中央を6×6ピクセルずつ平均してサムネイルを作る。
const rows = Math.ceil(LOCATIONS.length / COLS);
const small = new Uint8ClampedArray(COLS * rows * SIDE * SIDE * 3);
const scale = W / SIDE;
for (const { index, material } of LOCATIONS) {
  const pixels = render(material);
  write(material, pixels, W, H);
  const left = index % COLS * SIDE, top = floor(index / COLS) * SIDE;
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const src = ((y * scale + (H - W) / 2) * W + x * scale) * 3;
    const dst = ((y + top) * SIDE * COLS + x + left) * 3;
    for (let c = 0; c < 3; c++) {
      let total = 0;
      for (let i = 0; i < scale; i++) for (let j = 0; j < scale; j++) total += pixels[src + (i * W + j) * 3 + c];
      small[dst + c] = total / (scale * scale);
    }
  }
}
write("swatches", small, SIDE * COLS, SIDE * rows);
