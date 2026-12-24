// AF master cartons (2026-12-14): all 23 Al Fakher packages redrawn from ONE master
// box (the AH lemon package, generated with Nano Banana 3 in Flow and approved by
// the owner) so angle, size and position are identical across the whole maker.
// Every entry shares the same measured window: box [104, 51, 306, 408] on 512x512.
const art = (id, box = [104, 51, 306, 408]) => ({ url: new URL(`../../img/shop/af-master/${id}.webp`, import.meta.url).href, size: [512, 512], box });

export const AF_MASTER_ART = {
  "lemon": art("lemon"),
  "mint": art("mint"),
  "double_apple": art("double_apple"),
  "blueberry": art("blueberry"),
  "strawberry": art("strawberry"),
  "vanilla": art("vanilla"),
  "pineapple": art("pineapple"),
  "grape": art("grape"),
  "orange": art("orange"),
  "watermelon": art("watermelon"),
  "guava": art("guava"),
  "kiwi": art("kiwi"),
  "cinnamon": art("cinnamon"),
  "grapefruit": art("grapefruit"),
  "lime": art("lime"),
  "gum_cinnamon": art("gum_cinnamon"),
  "coconut": art("coconut"),
  "mango": art("mango"),
  "rose": art("rose"),
  "peach": art("peach"),
  "banana": art("banana"),
  "cardamom": art("cardamom"),
  "chocolate": art("chocolate"),
  "chamomile": art("chamomile", [105, 51, 305, 408]),
  "geki_mint": art("geki_mint", [105, 51, 305, 408]),
};
