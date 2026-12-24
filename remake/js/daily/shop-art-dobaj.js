// Dobaj cartons (2026-12-14): all 17 Dobaj packages redrawn with Nano Banana 3
// (Flow) from the cola master and approved by the owner. Cream box with a black
// left panel, white arch logo and a colored swoosh band; angle, size and
// position follow the AH master window on the 512x512 tile.
const art = (id, box) => ({ url: new URL(`../../img/shop/dobaj/${id}.webp`, import.meta.url).href, size: [512, 512], box });

export const DOBAJ_ART = {
  "cola": art("cola", [104, 51, 306, 408]),
  "cassis": art("cassis", [105, 51, 303, 408]),
  "white_musk": art("white_musk", [104, 51, 306, 408]),
  "dragonfruit": art("dragonfruit", [104, 51, 306, 408]),
  "melon": art("melon", [104, 51, 306, 408]),
  "basil": art("basil", [104, 51, 306, 408]),
  "lavender": art("lavender", [104, 51, 305, 408]),
  "caramel": art("caramel", [104, 51, 306, 408]),
  "cotton_candy": art("cotton_candy", [104, 51, 306, 408]),
  "popcorn": art("popcorn", [104, 51, 306, 408]),
  "hazelnut": art("hazelnut", [104, 51, 306, 408]),
  "cappuccino": art("cappuccino", [104, 51, 305, 408]),
  "coffee": art("coffee", [104, 51, 306, 408]),
  "honey": art("honey", [104, 51, 306, 408]),
  "milk": art("milk", [104, 51, 306, 408]),
  "passion_fruit": art("passion_fruit", [104, 51, 306, 408]),
  "biscuit": art("biscuit", [104, 51, 306, 408]),
  "flower_mix": art("flower_mix", [105, 51, 304, 410]),
};
