// ゲームのデータやセーブを待たず、起動直後から本編と同じ一品を出す。
import { LOADING_FLAVORS } from "./loading-flavors.js";
import { imgFileUrl } from "./img-file.js";
import { prepareImage } from "./loading-prefetch.js";
import { el } from "./util.js";

const SHOWN = "suien_remake_loading_flavors_shown";
let sessionHistory, nextFlavor;
function history() {
  if (sessionHistory) return sessionHistory;
  try {
    const ids = JSON.parse(localStorage.getItem(SHOWN));
    if (Array.isArray(ids)) return ids.filter(id => typeof id === "string");
  } catch { /* 保存できないときは、この起動中だけで一巡する。 */ }
  return [];
}

export function recordFlavor({ id }) {
  const ids = history();
  if (ids.at(-1) === id) return;
  sessionHistory = [...ids.filter(old => old !== id), id].slice(-LOADING_FLAVORS.length);
  try { localStorage.setItem(SHOWN, JSON.stringify(sessionHistory)); sessionHistory = null; } catch { /* 記録は任意 */ }
}

export function selectFlavor(flavors = LOADING_FLAVORS) {
  if (flavors.length < 2) return flavors[0];
  const ids = history();
  const unseen = flavors.filter(item => !ids.includes(item.id));
  // 一巡したら最後に見てから最も間の空いたものから出す。
  if (!unseen.length) return flavors.reduce((a, b) => ids.indexOf(a.id) < ids.indexOf(b.id) ? a : b);
  return unseen.find(item => item.id === nextFlavor)
    ?? unseen[crypto.getRandomValues(new Uint32Array(1))[0] % unseen.length];
}

export function warmNextFlavor() {
  const item = selectFlavor();
  nextFlavor = item.id;
  const img = new Image();
  img.fetchPriority = "low";
  img.src = imgFileUrl(item.src);
}

export async function prepareFlavor(flavors = LOADING_FLAVORS, options) {
  const item = selectFlavor(flavors);
  if (!item) return null;
  const image = await prepareImage(imgFileUrl(item.src), options);
  image.className = "loading-package";
  image.alt = ""; // 同じ名前を見出しでもう一度読ませない。
  const content = el("article.loading-flavor", { "aria-label": "フレーバー解説" }, [
    el("div.loading-still", { "data-shape": item.shape, "data-clean": item.clean ? "" : null }, [image]),
    el("p.loading-flavor-maker", { text: item.maker }),
    el("h2.loading-flavor-name", { text: item.name }),
    el("p.loading-flavor-note", item.lines.map(text => el("span", { text }))),
  ]);
  return { item, content };
}

// sakae.webp の原画（1254px四方）に合わせ、車輪の背後のガラス面と手前の支柱は固定。
// スポークと一緒に移動するゴンドラは、CSSで同じ角度だけ逆回転して床を水平に保つ。
function cityScene() {
  const count = 20, radius = 69;
  const spokes = [], cabins = [];
  for (let i = 0; i < count; i++) {
    const angle = i * 2 * Math.PI / count;
    const x = (Math.sin(angle) * radius).toFixed(2);
    const y = (-Math.cos(angle) * radius).toFixed(2);
    spokes.push(`M0 0L${x} ${y}`);
    cabins.push(`<g transform="translate(${x} ${y})">
      <g class="loading-gondola">
        <path d="M-6 2Q-7-6 0-6T6 3Q6 6 0 6T-6 2Z" fill="#bd7996" stroke="#e5aabb" stroke-width="1.2"/>
        <path d="M-5 1V-2M-1 2V-4M3 1V-3" stroke="${i % 3 ? "#ffd9c5" : "#fff2d7"}" stroke-width="2.4"/>
        <path d="M-4 3Q1 5 5 2M-4-4L1-6" stroke="#fff4e6" stroke-width="1.3" fill="none"/>
      </g>
    </g>`);
  }
  const oasisRim = "M991 1176.5C999 1192 1222 1178 1239 1161.5C1239 1156 1175 1144 1110 1149C1059 1152 995 1167 991 1176.5Z";
  return `<svg class="loading-city-scene" viewBox="0 0 1254 1254" aria-hidden="true" focusable="false">
    <g class="loading-building">
      <path fill="#252238" d="M89 1092H96V1064H110V1040H125V1026H179V1043H205V1067H219V1137H211V1156H193V1168H175V1182H132V1170H110V1140H89Z"/>
      <path fill="#383551" d="M148 1026L178 1028V1063H148Z"/>
      <path fill="#191831" d="M89 1092L219 1088V1131L89 1137Z"/>
      <path fill="#ce916a" d="M94 1117h44v14H94ZM132 1070h12v4h-12Z"/>
      <path d="M96 1127h41M143 1162h17M188 1161h18M112 1083h24" stroke="#f5c393" opacity=".67" stroke-width="3" stroke-dasharray="5 2 2 1"/>
      <path d="M111 1052l49 2M110 1070L214 1068M93 1106L217 1102M111 1135L209 1132M120 1159L191 1156M111 1066V1138M123 1064V1140M148 1026V1172M178 1043V1165M192 1050V1153M203 1070V1140" stroke="#494160" fill="none"/>
      <path d="M99 1094v43m6-41v40m6-42v44m6-29v27m12-20v20m7-19v15" stroke="#372b40" stroke-width="2"/>
      <path d="M96 1099l40-1M97 1103l18-1M112 1139v19M110 1155l107-3M130 1086l60-3M181 1134l37-2" stroke="#756692" stroke-opacity=".5" stroke-width="2"/>
    </g>
    <g class="loading-ride" transform="translate(156 1103) scale(.83 1)">
      <circle r="61" fill="#a4608718" stroke="#ffd3e0" stroke-width="4" stroke-opacity=".32"/>
      <circle r="58" fill="none" stroke="#d786a5" stroke-width="1.6"/>
      <g class="loading-wheel">
        <circle r="63" fill="none" stroke="#ffc7ce" stroke-width="2.8" stroke-dasharray="2 4 1 3"/>
        <circle r="36" fill="none" stroke="#966788" stroke-width="1.1"/>
        <path d="${spokes.join("")}" stroke="#f6a9bf" stroke-width="1.3"/>
        <path d="${spokes.join("")}" stroke="#df9fbe" transform="rotate(2.6) scale(.93)" opacity=".76"/>
        ${cabins.join("")}
      </g>
    </g>
    <g class="loading-axle">
      <path d="M136 1182L156 1103L179 1181M156 1103V1176" fill="none" stroke="#70475f" stroke-width="4"/>
      <path d="M137 1182L156 1103L180 1181M157 1103V1177" fill="none" stroke="#f8bacd" stroke-width="2.1"/>
      <circle cx="156" cy="1103" r="9" fill="#ff9a9d50"/>
      <circle cx="156" cy="1103" r="4.5" fill="#ffe9cd"/>
    </g>
    <!-- 元絵で明るい部屋には暗い窓を、暗い部屋には室内灯を重ねる。 -->
    <g class="loading-office" style="--office-offset: 0s">
      <path fill="#24243f" d="M76 984l30 3v20l-30 -2Z"/>
      <path stroke="#18172c" d="M85 986v19M95 987v19M78 999l26 3"/>
    </g>
    <g class="loading-office" style="--office-offset: 5.6s">
      <path fill="#c88b74" d="M96 932l8 1v16l-8 -1zM106 934l7 1v16l-7 -1zM115 936l7 1v16l-7 -1z"/>
      <path stroke="#ffdfa0" stroke-width="3" d="M97 936l6 1M107 937l5 1M116 939l5 1"/>
      <path stroke="#7c565e" stroke-width="5" d="M100 949v-5m9 6v-3m10 6v-7"/>
    </g>
    <path class="loading-office" style="--office-offset: 11.5s" fill="#302942" d="M220 1017h29v9h-29zM220 1030h29v10h-29z"/>
    <path class="loading-office" style="--office-offset: 15s" fill="#ffce8a" d="M1076 1039h4v4h-4zM1082 1039h5v4h-5zM1089 1039h5v4h-5zM1096 1039h3v4h-3z"/>
    <path class="loading-office" style="--office-offset: 8.5s" fill="#252440" d="M1177 1032h17v7h-17zM1177 1050h17v13h-17z"/>
    <path class="loading-office" style="--office-offset: 2.3s" fill="#c5ceff" d="M1178 1008h6v4h-6zM1186 1008h6v4h-6zM1178 1017h6v4h-6zM1186 1017h6v4h-6z"/>
    <g transform="translate(994 748)">
      <circle r="10" fill="#282e57" opacity=".88" style="filter:blur(3px)"/>
      <g class="loading-beacon">
        <circle r="13" fill="#ff4563" opacity=".58" style="filter:blur(7px)"/>
        <circle r="5" fill="#ff765d" style="filter:blur(2px)"/>
        <circle r="2.45" fill="#ffe3be"/>
      </g>
    </g>
    <!-- 展望台まで昇る窓の手前に、元絵の鉄骨を重ねる。 -->
    <g class="loading-lift">
      <ellipse cx="996" cy="1106" rx="10" ry="13" fill="#ffac6e" opacity=".86" style="filter:blur(6px)"/>
      <path d="M990 1098h12v15h-12z" fill="#8f6167" opacity=".7"/>
      <path d="M992 1102h3v7h-3zM997 1102h3v7h-3zM991 1099h10v1h-10z" fill="#ffe5ab"/>
    </g>
    <path d="M990 957l11 8M990 973h11M990 993l12-10M990 1000h12M990 1010l12 9M990 1029h12M990 1049l12-9M990 1062h12M990 1076l12 8M990 1099h12" fill="none" opacity=".6" stroke="#9f7b8c" stroke-width="1.2"/>
    <!-- 屋根の縁と同じ軌道を天板にも薄く映す。全ての光を一つの破線の位相で動かす。 -->
    <g class="loading-oasis" fill="none" stroke-linecap="round">
      <path d="${oasisRim}" pathLength="100" stroke="#98c7ff" stroke-width="36" stroke-dasharray="7 93" transform="translate(0 2756) scale(1 -1.24)" opacity=".33" style="filter:blur(24px)"/>
      <path d="${oasisRim}" pathLength="100" stroke="#8e88ff" stroke-width="20" stroke-dasharray="18 82" opacity=".84" style="filter:blur(9px)"/>
      <path d="${oasisRim}" pathLength="100" stroke="#95d6ff" stroke-width="10" stroke-dasharray="9 91" opacity=".85" style="filter:blur(4.5px)"/>
      <path d="${oasisRim}" pathLength="100" stroke="#e0eaff" stroke-width="4" stroke-dasharray="3 97" style="filter:blur(1.6px)"/>
    </g>
  </svg>`;
}

// 起動画面、本編、退場時のフェードで観覧車の角度と街の明かりを引き継ぐ。
export function addCityLights(root, previous) {
  if (root.querySelector(".loading-city-lights")) return;
  const frameTime = document.timeline?.currentTime ?? performance.now();
  root.style.setProperty("--city-phase", `-${frameTime}ms`);
  // 解説と同じく、重ねて描き直さず夜景のSVGを次の表示先へ移す。
  const scene = previous?.querySelector(".loading-city-scene");
  const illumination = previous?.querySelector(".loading-city-lights");
  if (scene && illumination) {
    root.prepend(scene, illumination);
    return;
  }
  const lights = el("div.loading-city-lights", { "aria-hidden": "true" });
  root.prepend(lights);
  lights.insertAdjacentHTML("beforebegin", cityScene());
}

export function showFlavor(root, { content }) {
  root.classList.add("has-flavor");
  addCityLights(root, content.closest?.(".boot-gate"));
  root.querySelector(".loading-card").replaceChildren(content);
}
