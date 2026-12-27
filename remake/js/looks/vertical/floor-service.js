// 本編の縦画面だけ。進行・入力・収支の処理は FloorScene と同じ。
import { FloorScene } from "./floor-scene.js";
import { imgFileUrl } from "../../core/img-file.js";

// 正方形の背景を一辺430で測った天板の上の点。奥の3卓は遠近に合わせて小さくする。
const SHOPS = {
  tonari: { stand: "walnut", tray: 53, heights: [53, 64],
    // 5卓だけは高いカウンター席。3卓の用件の下に収まる高さを指定する。
    points: [[86, 187], [215, 187], [344, 187], [81, 285], [344, 262, 38]] },
  mukai: { stand: "custom_cyan", tray: 51, heights: [53, 64],
    points: [[75, 179], [205, 179], [335, 179], [94, 288], [336, 288]] },
  dubai: { stand: "custom_gold", tray: 51, heights: [55, 73],
    points: [[86, 181], [215, 181], [344, 181], [116, 297], [314, 297]] },
};
const pct = (n) => `${100 * n / 430}%`;
const asset = (name) => `<img alt="" draggable="false" src="${imgFileUrl("ui/served/" + name + ".webp")}">`;

function placeStand(scene, spot, id) {
  const { stand, tray, heights, points } = SHOPS[scene.venue.id];
  const seat = scene.seats[id - 1];
  const [x, y, height = heights[seat.row]] = points[id - 1];
  const rig = document.createElement("div");
  rig.className = "fl-stand";
  rig.setAttribute("aria-hidden", "true");
  rig.dataset.id = id;
  rig.style.left = pct(x);
  rig.style.top = pct(y);
  rig.style.height = pct(height);
  // 本体は632×1000の透過画像。受け皿の高さに合わせてボウルとハガルを同じ位置で重ねる。
  const size = 20 / (tray + 18.7);
  const center = .5 - (tray / 2 + 2.2) * Math.cos(Math.PI / 18) / (tray + 18.7);
  rig.style.setProperty("--bowl-size", `${size * 100}%`);
  rig.style.setProperty("--bowl-top", `${center * 100}%`);
  rig.innerHTML = `<span>${asset("served_stand_" + stand)}${asset("silicone_bowl")}${asset("lotos_hagal")}</span>`;
  scene.refs.room.querySelector(".fl-floor").append(rig);
  // 台は動かさず、顔と満足度の間を合わせる。奥の卓は台の脚が下の用件に隠れない高さまで。
  const dx = Math.max(-10, Math.min(10, x - seat.x * 4.3));
  const dy = seat.row ? 0 : y + 13 - seat.y * 4.3;
  spot.root.style.setProperty("--card-dx", dx / 430);
  spot.root.style.setProperty("--card-dy", dy / 430);
  return rig;
}

const SYMBOLS = {
  fever: '<path d="M10 2 12.9 9.1 20 12 12.9 14.9 10 22 7.1 14.9 0 12 7.1 9.1Z" fill="#fff59e"/><path fill="#ffbd3e" d="M19 0 20.3 3.7 24 5 20.3 6.3 19 10 17.7 6.3 14 5 17.7 3.7ZM19 16l1 2.6L23 20l-3 1-1 3-1-3-3-1 3-1.4Z"/>',
  tend: '<g stroke-linejoin="round" stroke-linecap="round"><path fill="#ff773a" stroke="#ffb377" stroke-width="1.4" d="M3 12 12 8 21 12 21 19 12 23 3 19Z"/><path d="M3 12 12 16 21 12M12 16V23" fill="#ffca74" stroke="#5c2412" stroke-width="1.7"/><path d="M7 6 5 3m7 2V1m5 5 2-3" fill="none" stroke="#ffe8a5" stroke-width="2.3"/></g>',
  bill: '<path d="M4 1H20V23L16 20.5 12 23 8 20.5 4 23Z" fill="#a3ffde"/><path stroke="#15443b" d="M8 5.5 12 10 16 5.5M8.4 10H15.6M8.4 13.3H15.6M12 10V17" fill="none" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/>'
};
const LABELS = { fever: "フィーバー", tend: "炭の調整", bill: "会計" };

function syncSign(spot) {
  const { root, keys, cue } = spot;
  const { need, tone } = root.dataset;
  const sign = need === "tend" || need === "bill" ? need : !need && tone === "fever" ? "fever" : "";
  if (sign === keys.sign) return;
  keys.sign = sign;
  if (!sign) {
    delete root.dataset.sign;
    // フィーバー中も通常のくつろぎ中も need は空。注文・頼みの操作は元の札を使う。
    if (!need) cue.replaceChildren();
    return;
  }
  root.dataset.sign = sign;
  if (!spot.trim) {
    spot.trim = document.createElement("i");
    spot.trim.className = "fl-trim";
    spot.trim.setAttribute("aria-hidden", "true");
    root.append(spot.trim);
  }
  const arrow = sign === "fever" ? "" : '<svg class="fl-sign-arrow" viewBox="0 0 8 14" aria-hidden="true"><path d="M1.7 2.5 6 7l-4.3 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  cue.innerHTML = `<svg class="fl-symbol" viewBox="0 0 24 24" aria-hidden="true">${SYMBOLS[sign]}</svg><b>${LABELS[sign]}</b>${arrow}`;
}

export class ServiceFloorScene extends FloorScene {
  syncTable(spot, table) {
    super.syncTable(spot, table);
    const served = table.phase === "enjoy" || table.phase === "bill";
    if (served && !spot.stand) {
      spot.stand = placeStand(this, spot, table.id);
      if (!spot.breath) {
        spot.breath = document.createElement("span");
        spot.breath.className = "fl-breath";
        spot.breath.setAttribute("aria-hidden", "true");
        spot.breath.innerHTML = "<i></i><i></i><i></i>";
        spot.root.append(spot.breath);
      }
    } else if (!served && spot.stand) {
      spot.stand.remove();
      spot.stand = null;
    }
    syncSign(spot);
  }

  syncWho(table) {
    const { who } = this.refs;
    const previous = who.dataset.key;
    const text = super.syncWho(table);
    if (previous !== who.dataset.key) {
      const button = who.querySelector('.fl-go:is([data-need="tend"],[data-need="bill"])');
      if (button) {
        button.querySelector("b").textContent = LABELS[button.dataset.need];
        who.querySelector(".fl-guest-top .fl-need")?.remove();
      }
    }
    return text;
  }
}
