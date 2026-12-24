// Forcefect tins (2026-12-14): all 4 Forcefect packages redrawn with Nano
// Banana 3 (Flow) as black round tins in the Trifecta style and approved by
// the owner. Unlike the cartons, the tin is drawn at its real proportion
// relative to the AH carton on the 512x512 tile (about 300px wide, resting on
// the same baseline y=459), so the box below is the measured tin window.
const art = (id, box) => ({ url: new URL(`../../img/shop/forcefect/${id}.webp`, import.meta.url).href, size: [512, 512], box });

export const FORCEFECT_ART = {
  "peppermint_shake": art("peppermint_shake", [108, 176, 298, 282]),
  "death_by_ice": art("death_by_ice", [108, 176, 298, 282]),
  "sakura": art("sakura", [107, 176, 300, 283]),
  "mountain_mist": art("mountain_mist", [107, 175, 300, 284]),
  "dulce": art("dulce", [108, 175, 298, 283]),
  "blue_haven": art("blue_haven", [107, 174, 300, 284]),
};
