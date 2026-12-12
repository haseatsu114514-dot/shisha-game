// #5193　秤に載せたストレートハガルの葉量と、蒸らし・持ちの関係を見せる。
import { DB } from "../core/data.js";
import { el } from "../core/util.js";
import { flavorLeafStages } from "../craft/flavor-life.js";
import { mixBowlPreview } from "../craft/art.js";
import { steamTimeLabel } from "../craft/steam-time.js";
import { mixView } from "../looks/vertical/craft/mix.js";
import { leafSteamTarget } from "./leaf-heat.js";
import { mainFlavorId, leafProperties } from "./leaf-properties.js";

function taste(cs, grams) {
  const id = mainFlavorId(cs.mix, DB.flavorById);
  if (!id) return "香りは互角";
  const f = DB.flavorById[id];
  const name = (f.short_name || f.name).split(" ").pop();
  return grams > 12 ? name + "が際立つ" : name + "が主役";
}

export function blendSummary(cs) {
  const grams = cs.mixInfo.total;
  const red = flavorLeafStages(cs.leaf).filter(stage => stage === "red").length;
  return `${grams}gを${steamTimeLabel(cs.steamSeconds)}蒸らした一台。${taste(cs, grams)}。赤い葉が${red}枚残った。`;
}

export function installBlend(cs) {
  const create = mixView.create;
  mixView.create = kit => {
    const view = create(kit);
    const vessel = view.pic.querySelector(".vtc-scale-vessel");
    const life = el("span.ab-life");
    view.pic.append(life);
    let grams = -1, advice = "";
    return {
      ...view,
      coach: () => advice,
      sync(panel, bench) {
        view.sync(panel, bench);
        const total = Object.values(cs.mix).reduce((sum, g) => sum + g, 0);
        if (total === grams) return;
        grams = total;
        // 元の縦画面は、空の器と詰め終わった器を0gで切り替える。
        // 口の中だけ葉を重ねて、少しずつ山を広げる。器・葉の素材は本編と共用。
        if (total > 0) {
          if (vessel.childElementCount === 1) {
            vessel.prepend(mixBowlPreview(cs, 0, 145));
            vessel.lastElementChild.classList.add("ab-pile");
          }
          const radius = Math.sqrt(total / DB.equipById[cs.equip.bowl].capacity);
          vessel.style.setProperty("--fill", String(radius));
        }
        life.textContent = total < 12 ? "12〜20g" : "葉の耐久 ×" + leafProperties.lifeScale(total).toFixed(2);
        if (panel.querySelector(".reg-line:not(.ok)")?.textContent) {
          advice = "レモンを2g以上入れて、合計12〜20gにしよう。";
        } else if (total < 12) {
          advice = "葉を増やすと傷みにくくなる。その分、熱が入りにくいぞ。";
        } else {
          advice = `${taste(cs, total)}。${total}gなら蒸らしは${steamTimeLabel(leafSteamTarget(total))}が目安だ。`;
        }
      },
    };
  };
}
