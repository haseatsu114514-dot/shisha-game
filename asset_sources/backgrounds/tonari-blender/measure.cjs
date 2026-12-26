// Compare exported RGB values using a common 8-bit display scale.
const { execFileSync } = require("node:child_process");
const [reference, pilot, width] = process.argv.slice(2);
const w = Number(width);
const rgb = file => execFileSync("magick", [file, "-depth", "8", "rgb:-"], { maxBuffer: 5000000 });
const a = rgb(reference), b = rgb(pilot);
const h = a.length / w / 3;
if (a.length !== b.length || !Number.isInteger(h)) throw Error("Wrong dimensions");

function area(left, right, top, bottom) {
  let sum = [0, 0, 0], absolute = 0, deltaY = 0, absoluteY = 0, n = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      let luma = 0;
      for (let c = 0; c < 3; c++) {
        const i = (y * w + x) * 3 + c;
        const d = b[i] - a[i];
        sum[c] += d;
        absolute += Math.abs(d);
        luma += d * [.2126, .7152, .0722][c];
      }
      n++;
      deltaY += luma;
      absoluteY += Math.abs(luma);
    }
  }
  return [...sum, deltaY, absoluteY, absolute / 3].map(v => (v / n).toFixed(2)).join(" ");
}
console.log("region dR dG dB dY MAE-Y MAE-RGB");
console.log("all", area(0, w, 0, h));
if (w === 720) {
  for (const [name, box] of Object.entries({
    lanterns: [0, 720, 0, 240], foliage: [328, 549, 245, 366],
    daylight: [228, 418, 238, 402], window: [588, 720, 234, 424],
    tree: [95, 228, 281, 482], sofa: [215, 569, 402, 500],
    candles: [210, 517, 483, 560], rug: [140, 636, 602, 781],
    floor: [131, 720, 801, 940],
  })) console.log(name, area(...box));
}
