// 水煙VSの会話専用。座標はドット原寸（EDENは252×448、ほかは640×360）。
// lamps は灯りの中心と光の幅、reflection は反射の中心・幅・高さ・傾き。
import { bgUrl } from "../core/data.js";
import { el } from "../core/util.js";

const rooms = {
  kemurikusa: {
    lamps: [[234, 59, 34], [273, 76, 25], [294, 86, 21], [474, 96, 20]],
    reflection: [225, 180, 58, 10, -14],
  },
  bg_ageha_shop: {
    lamps: [[192, 94, 30], [263, 30, 23], [314, 46, 20], [398, 34, 22], [381, 88, 37]],
    reflection: [247, 101, 66, 104, 0],
  },
  bg_eden_shop: {
    lamps: [[79, 66, 41], [100, 100, 25], [138, 89, 29], [194, 104, 26],
      [19, 275, 25], [108, 221, 17], [202, 220, 17], [237, 255, 20]],
    reflection: [165, 153, 63, 53, 0],
  },
  peppermint: {
    lamps: [[213, 43, 43], [274, 64, 28], [310, 72, 32], [412, 78, 26]],
    reflection: [248, 183, 70, 12, -6],
  },
  bg_smoke_lab_duel_day: {
    lamps: [[196, 42, 20], [315, 66, 48], [442, 42, 20]],
    reflection: [226, 112, 57, 76, -28],
  },
  bg_tonari_inside_night: {
    lamps: [[210, 65, 36], [239, 83, 25], [257, 97, 20], [272, 46, 30],
      [359, 60, 24], [385, 87, 33], [406, 53, 36], [433, 93, 19], [440, 190, 18]],
    reflection: [290, 211, 42, 11, -1],
  },
};

// 先読みと見渡しも同じ絵を使う。専用画像が届かなければ元の店舗絵に戻す。
// night＝灯りを落とした部屋。昼の絵を暗くして見せる（css/versus-story.css）。
export function backdrop({ bg, night }) {
  if (!Object.hasOwn(rooms, bg)) return el("img.vt-bgimg", { src: bgUrl(bg), alt: "", dataset: night ? { night: "" } : {} });
  const image = el("img.vt-bgimg", { alt: "", dataset: { room: bg } });
  image.addEventListener("error", () => {
    delete image.dataset.room;
    image.src = bgUrl(bg);
  }, { once: true });
  image.src = "img/ui/versus/fine/" + bg + ".webp";
  return image;
}

export function mountBackdrop(frame, image) {
  frame.setAmbient(image.src);
  frame.picture.append(image);
  const key = image.dataset.room;
  if (!key) return;
  // 先読みが間に合わない場面でも、光だけが先に浮かないようにする。
  const illuminate = () => {
    if (image.dataset.room) image.after(roomLight(key));
  };
  if (image.complete && image.naturalWidth) illuminate();
  else {
    image.addEventListener("load", illuminate, { once: true });
    image.addEventListener("error", () => frame.setAmbient(image.src), { once: true });
  }
}

function roomLight(key) {
  const { lamps, reflection } = rooms[key];
  const [w, h] = key === "bg_eden_shop" ? [252, 448] : [640, 360];
  const position = (x, y, width, height) => ({
    left: (x - width / 2) / w * 100 + "%", top: (y - height / 2) / h * 100 + "%",
    width: width / w * 100 + "%", height: height / h * 100 + "%",
  });
  // 本編と同じ中央切り抜き用の面と lamp-glow。絵に描かれた電球には光だけを重ねる。
  const plane = el("div.vt-detail", { style: { "--ratio": w / h, "--x": .5, "--y": .5 } });
  const now = (document.timeline?.currentTime ?? 0) / 1000;
  lamps.forEach(([x, y, size], i) => {
    const period = 4.8 + (x % 13) * .13;
    plane.append(el("span.lamp.lamp-opal", {
      dataset: { loaded: "yes" },
      style: { ...position(x, y, size, size), "--power": .65, "--period": period + "s",
        "--phase": -((now + i * 2.17) % period) + "s" },
    }));
  });
  const [x, y, width, height, angle] = reflection;
  plane.append(el("i.vs-reflection", { style: { ...position(x, y, width, height), rotate: angle + "deg" } }));
  return el("div.vs-room-light", { "aria-hidden": "true" }, [plane]);
}
