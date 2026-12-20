import { prepareImage } from "../../js/core/loading-prefetch.js";
import { DESERT_ART } from "../../js/minigames/desert-ride-art.js";

export const scenery = "img/ui/sandboard_astra/";
export const face = who => who === "noor" ? scenery + "shout_noor.webp" : "img/ui/face_icons/new/face_" + who + ".webp";
export const rivalName = who => who === "naru" ? "なる" : "ヌール";

// Keep only the starting sheets (props, player, current rival) across retries.
const sheets = new Map();
export async function prepare(who, signal) {
  const images = {};
  const names = ["rockLarge", "rockSmall", "fxWake", "fxPlume", "dunes", "oasis", "sunset", "props", "ride", "grab", "action"];
  if (who !== "practice") names.push(who);
  await Promise.all(names.map(async name => {
    if (sheets.has(name)) {
      images[name] = sheets.get(name);
      return;
    }
    const src = DESERT_ART[name] ? "img/" + DESERT_ART[name].file : scenery + name + ".webp";
    const image = await prepareImage(src, { signal, timeoutMs: 30000 });
    // First canvas use can still block on rasterizing these large transparent
    // sheets after image.decode(). Resolve them while the other images load.
    if ((name === "props" || name === "ride" || name === who) && typeof createImageBitmap === "function") {
      images[name] = await createImageBitmap(image).catch(() => image);
      if (!signal?.aborted) {
        if (name === who) sheets.delete(who === "noor" ? "naru" : "noor");
        sheets.set(name, images[name]);
      }
    } else images[name] = image;
  }));
  return images;
}
