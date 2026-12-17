import { prepareImage } from "../../js/core/loading-prefetch.js";
import { DESERT_ART } from "../../js/minigames/desert-ride-art.js";

export const scenery = "img/ui/sandboard_astra/";
export const face = who => who === "noor" ? scenery + "shout_noor.webp" : "img/ui/face_icons/new/face_" + who + ".webp";
export const rivalName = who => who === "naru" ? "なる" : "ヌール";

// Decode one sheet for the current opponent. Practice needs only the player's poses.
export async function prepare(who, signal) {
  const images = {};
  const names = ["rockLarge", "rockSmall", "fxWake", "fxPlume", "dunes", "oasis", "sunset", "props", "ride", "grab", "action"];
  if (who !== "practice") names.push(who);
  await Promise.all(names.map(async name => {
    const src = DESERT_ART[name] ? "img/" + DESERT_ART[name].file : scenery + name + ".webp";
    images[name] = await prepareImage(src, { signal, timeoutMs: 30000 });
  }));
  return images;
}
