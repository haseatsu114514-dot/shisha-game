// 炭の上面の傾きに合わせて左手前と右奥を挟む。奥の腕は奥行きの分だけ短く見える。
import { state } from "../../../core/state.js";
import { equippedSkin } from "../../../core/tool-skins.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { toolImage, toolTint } from "../tool-art.js";
import { tongArt as moonlightTongArt, tongPreview as moonlightTongPreview } from "../tong-preview.js";

let nextId = 0;
const jawUrl = skin => imgFileUrl(`tongs/jaws/${skin.id}.webp`);

// 炭に触れる歯先を (16, 165) に合わせて、同じ手元を基点に奥側だけ縮める。
function arm(id, near, skin) {
  const art = skin && !toolTint(skin) ? skinnedJaw(skin) : steelJaw(id, near);
  return `<g transform="scale(${near ? "-1 1" : "1 .75"})">
    <g class="vtc-tong-jaw" data-side="${near ? "near" : "far"}">${art}</g>
  </g>`;
}

function skinnedJaw(skin) {
  // 幅256 mmの片腕。原点は柄、終点は (230, -4) mm。内側の歯に炭の照り返しを足す。
  return `<path d="M16 165 L14.3 161.8 L15.1 158.4 L17.5 163Z" fill="#ffc081" stroke="#431e28" stroke-width=".65"/>
    <image href="${jawUrl(skin)}" x="-13" y="-32" width="256" height="64" transform="translate(7 7) rotate(85.4) scale(.684)"/>`;
}

function steelJaw(id, near) {
  const inset = near ? "#d4c4cc" : "#918794";
  return `<path fill="url(#${id}${near ? "" : "-far"})" stroke="#261f2c" stroke-width="1.4" stroke-linejoin="round"
        d="M16 165${"l1 -2 -1.6 -2".repeat(9)}
          C8 111 4 84 3 65 S1 29 1 14 L11 14
          C10 37 20 49 20 72 Q21 117 18 161 Q18 165 16 165Z"/>
      <path fill="#fff9fa" d="M10 18 C10 41 19 48 19 74 L19 105 Q18 67 14 55 Q9 33 10 18Z"/>
      <path fill="#463c4b" d="M2 23 Q3 75 15 153 L11 117 Q5 72 2 23Z"/>
      <path fill="#ffbb85" d="M8 104 L16 161 14 139Z"/>
      <path fill="#32293d" d="M11 121 L17 161 19 114 16 135Z"/>
      <path fill="#ffeddf" d="M19 106 L17 159 17 132Z"/>
      <g transform="rotate(-4 10 60)">
        <rect x="7" y="54" width="6.5" height="66" rx="3.25" fill="#493f50" stroke="#fffbff" stroke-width="1.2"/>
        <rect x="8" y="55" width="4.4" height="63" rx="2" fill="${inset}"/>
        <path fill="#fff8fc" d="M9 57 L11 115 Q9 119 8.5 115Z"/>
      </g>`;
}

// 炭をつかむときの反射と照り返し。標準色は従来のステンレス。
function tongArt(skin, gripY) {
  if (skin?.moonlight) return moonlightTongArt(skin, gripY);
  const id = `vtc-tong-${++nextId}`;
  const pose = `translate(50 ${gripY})`;
  return `<defs>
    <linearGradient id="${id}" x1="0" y1=".3" x2="1" y2=".28">
      <stop stop-color="${skin?.dark ?? "#3b3141"}"/><stop offset=".19" stop-color="${skin?.base ?? "#9c909f"}"/>
      <stop offset=".36" stop-color="#fffbff"/><stop offset=".56" stop-color="${skin?.base ?? "#e0d6e2"}"/>
      <stop offset=".76" stop-color="${skin?.dark ?? "#777082"}"/><stop offset=".95" stop-color="${skin?.light ?? "#ffeff7"}"/>
      <stop offset="1" stop-color="${skin?.base ?? "#776e7b"}"/>
    </linearGradient>
    <linearGradient id="${id}-far">
      <stop stop-color="${skin?.dark ?? "#393142"}"/><stop offset=".28" stop-color="${skin?.base ?? "#736d7b"}"/>
      <stop offset=".58" stop-color="${skin?.light ?? "#ccc2d0"}"/><stop offset=".83" stop-color="${skin?.base ?? "#8a8191"}"/>
      <stop offset="1" stop-color="${skin?.light ?? "#e9dfed"}"/>
    </linearGradient>
    <linearGradient id="${id}-handle" href="#${id}" x1="0" y1=".1" x2="1" y2=".05"/>
  </defs>
  <g transform="${pose}">
    ${arm(id, true, skin)}${arm(id, false, skin)}
    <g class="vtc-tong-grip">
      <path fill="url(#${id}-handle)" fill-rule="evenodd"
        d="M-8 -25 Q0 -28 8 -25 L9 -13 C19 0 11 5 11 21 L9 39
          Q3 31 0 25 Q-4 33 -9 42 L-11 21 C-11 5 -19 0 -9 -13Z
          M-6.5 0a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0"/>
      <path fill="none" stroke="#261f2c" stroke-width="1.5"
        d="M-11 21 C-11 5 -19 0 -9 -13 L-8 -25 Q0 -28 8 -25 L9 -13 C19 0 11 5 11 21"/>
      <path fill="#fff9fa" d="M-7 -23 Q0 -25 7 -23 L7 -20 Q0 -22 -7 -20Z M-9 -10 Q-15 0 -9 14 L-8 31 Q-8 16 -11 3 Q-12 -2 -9 -10Z"/>
      <path fill="${skin?.dark ?? "#4c404d"}" d="M-8 -19 L8 -21 8 -17 -8 -16Z M-2 12 L0 24 2 30 3 14Z"/>
      <circle r="7" fill="none" stroke="#fff5fc" stroke-width="1.1"/>
      <path d="M-7 0A7 7 0 0 1 7 0" fill="none" stroke="#413648" stroke-width="1.6"/>
    </g>
  </g>`;
}

export function tongPreview(skin) {
  if (skin?.moonlight) return moonlightTongPreview(skin);
  const tint = toolTint(skin);
  const model = skin && !tint ? skin.id : "silver";
  return toolImage(imgFileUrl(`tongs/${model}.webp`), 1280, 456, tint);
}

// 先読みと立ち絵で、装備中の一本だけを下地・指と一緒に使う。
export function coalHeroArt(skin = equippedSkin(state, "tongs")) {
  const id = skin?.portrait ?? (skin && !toolTint(skin) ? skin.id : "silver");
  return {
    base: imgFileUrl("ui/vertical-craft/craft-coal-hajime-base.webp"),
    tongs: imgFileUrl(`ui/vertical-craft/craft-coal-tongs-${id}.webp`),
    fingers: imgFileUrl("ui/vertical-craft/craft-coal-hajime-fingers.webp"),
    ...(id !== "silver" ? { jaw: jawUrl(skin) } : {}),
  };
}

export function grabCoal(button) {
  const skin = equippedSkin(state, "tongs");
  const tool = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  tool.classList.add("vtc-coal-tong");
  tool.setAttribute("aria-hidden", "true");
  tool.setAttribute("viewBox", "0 0 100 80.5");
  if (skin) tool.dataset.skin = skin.id;
  // 各画像の上面に合わせる。フラットの歯先は (34, 46) と (66, 4.75)、キューブは13上。
  tool.innerHTML = tongArt(skin, button.dataset.shape === "cube" ? -132 : -119);
  button.append(tool);
  // ほぼ閉じて降ろす → 前後の縁を歯先で挟む → 20ms 静止して親の炭と一緒に上がる。
  tool.animate([
    { transform: "translateY(-158%)", opacity: 0 },
    { opacity: 1, offset: .24 },
    { transform: "translateY(0)", opacity: 1 },
  ], { duration: 120, easing: "cubic-bezier(.28,.05,.32,1)" });
  for (const jaw of tool.querySelectorAll(".vtc-tong-jaw")) {
    // 開くと手前は少し下、奥は少し上に投影される。閉じる間も丸穴の位置は固定する。
    const reach = jaw.dataset.side === "near" ? 1.02 : .975;
    jaw.animate([
      { transform: `scaleY(${reach}) rotate(-1deg)` },
      { transform: "scaleY(1) rotate(0deg)" },
    ], { delay: 114, duration: 86, easing: "ease-in-out", fill: "backwards" });
  }
}
