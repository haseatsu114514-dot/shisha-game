// Afsahr cartons (2026-12-14): all 12 Afsahr packages redrawn with Nano Banana 3
// (Flow) in the Afzal style and approved by the owner. Full-bleed per-flavor
// color gradient with a subtle swirl pattern, gold calligraphy-style logo at
// the top, flavor motif in the center and a bottom band; angle, size and
// position follow the AH master window on the 512x512 tile.
const art = (id, box) => ({ url: new URL(`../../img/shop/afsahr/${id}.webp`, import.meta.url).href, size: [512, 512], box });

export const AFSAHR_ART = {
  "raspberry": art("raspberry", [104, 51, 306, 408]),
  "cherry": art("cherry", [104, 51, 306, 408]),
  "bombshell": art("bombshell", [104, 51, 306, 408]),
  "siga": art("siga", [104, 51, 306, 408]),
  "lychee": art("lychee", [104, 51, 306, 408]),
  "clove": art("clove", [104, 51, 306, 408]),
  "black_pepper": art("black_pepper", [104, 51, 306, 408]),
  "ginger": art("ginger", [104, 51, 306, 408]),
  "jasmine": art("jasmine", [104, 51, 306, 408]),
  "black_tea": art("black_tea", [104, 51, 306, 408]),
  "absal_earlgrey": art("absal_earlgrey", [104, 51, 306, 408]),
  "afsahr_strawberry": art("afsahr_strawberry", [104, 51, 306, 408]),
  "spring_water": art("spring_water", [104, 51, 306, 408]),
  "panrazna": art("panrazna", [105, 50, 303, 411]),
  "pomegranate": art("pomegranate", [104, 51, 305, 409]),
  "dubai_chocolate": art("dubai_chocolate", [104, 50, 307, 412]),
};
