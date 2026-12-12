import { DESERT_ART } from "../../js/minigames/desert-ride-art.js";

export const scenery = "img/ui/sandboard_astra/";
export const face = who => "img/ui/face_icons/face_" + who + ".webp";
export const rivalName = who => who === "naru" ? "なる" : "ヌール";

// Only decode the current opponents. The run holds the decoded set until its results.
export async function prepare(who) {
  const images = {};
  const poses = ["", "Left", "Right", "Jump", "Brace", "Fall"];
  const names = ["rockLarge", "rockSmall", "fxWake", "fxPlume", "flag", "canyon", "oasis", "sunset", "props"];
  for (const id of who === "practice" ? ["hajime"] : ["hajime", who]) {
    names.push(...poses.map(p => (id === "hajime" ? "rider" : id + "Rider") + p));
    names.push(...["045", "090", "135", "180"].map(angle => id + "Spin" + angle));
  }
  await Promise.all(names.map(async name => {
    const image = new Image();
    image.src = DESERT_ART[name] ? "img/" + DESERT_ART[name].file : scenery + name + ".webp";
    await image.decode();
    images[name] = image;
  }));
  return images;
}
