// Fuwari pouches (2026-12-14): all 3 Fuwari packages redrawn with Nano
// Banana 3 (Flow) as black resealable pouches in the Fumari style, with the
// logo/accent color changed from green to light blue, and approved by the
// owner. The pouch is drawn at its real proportion relative to the AH
// carton on the 512x512 tile (about 360px tall, resting on the same
// baseline y=459), so the box below is the measured pouch window.
const art = (id, box) => ({ url: new URL(`../../img/shop/fuwari/${id}.webp`, import.meta.url).href, size: [512, 512], box });

export const FUWARI_ART = {
  "white_gummy_bear": art("white_gummy_bear", [127, 99, 260, 360]),
  "red_gummy_bear": art("red_gummy_bear", [127, 100, 259, 358]),
  "pistachio": art("pistachio", [127, 100, 259, 358]),
  "lemongrass": art("lemongrass", [127, 100, 259, 358]),
};
