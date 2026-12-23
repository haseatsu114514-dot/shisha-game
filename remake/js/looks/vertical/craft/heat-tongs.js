// 炭の上面の傾きに合わせて左手前と右奥を挟む。奥の腕は奥行きの分だけ短く見える。
import { state } from "../../../core/state.js";
import { equippedSkin } from "../../../core/tool-skins.js";
import { el } from "../../../core/util.js";

let nextId = 0;
// 一本の板を曲げた柄から肩と歯までを滑らかにつなぐ。輪郭の始点 (16, 165) が歯先。
function arm(id, near, skin, preview) {
  const inset = near ? skin?.base ?? "#d4c4cc" : skin?.dark ?? "#918794";
  return `<g transform="scale(${near ? "-1 1" : preview ? "1 1" : "1 .75"})">
    <g class="vtc-tong-jaw" data-side="${near ? "near" : "far"}">
      <path fill="url(#${id}${near ? "" : "-far"})" stroke="#261f2c" stroke-width="1.4" stroke-linejoin="round"
        d="M16 165${"l1 -2 -1.6 -2".repeat(9)}
          C8 111 4 84 3 65 S1 29 1 14 L11 14
          C10 37 20 49 20 72 Q21 117 18 161 Q18 165 16 165Z"/>
      <path fill="#fff9fa" d="M10 18 C10 41 19 48 19 74 L19 105 Q18 67 14 55 Q9 33 10 18Z"/>
      <path fill="${skin?.dark ?? "#463c4b"}" d="M2 23 Q3 75 15 153 L11 117 Q5 72 2 23Z"/>
      <path fill="#ffbb85" d="M8 104 L16 161 14 139Z"/>
      <path fill="#32293d" d="M11 121 L17 161 19 114 16 135Z"/>
      <path fill="#ffeddf" d="M19 106 L17 159 17 132Z"/>
      <g transform="rotate(-4 10 60)">
        <rect x="7" y="54" width="6.5" height="66" rx="3.25" fill="${skin?.dark ?? "#493f50"}" stroke="${skin?.light ?? "#fffbff"}" stroke-width="1.2"/>
        <rect x="8" y="55" width="4.4" height="63" rx="2" fill="${inset}"/>
        <path fill="#fff8fc" d="M9 57 L11 115 Q9 119 8.5 115Z"/>
      </g>
    </g>
  </g>`;
}

// 着せ替えでも白い反射と歯先への炭の照り返しは残す。標準色は従来のステンレス。
function tongArt(skin, gripY) {
  const id = `vtc-tong-${++nextId}`;
  const preview = gripY == null;
  const pose = preview ? "translate(33 23) rotate(-79)" : `translate(50 ${gripY})`;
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
    ${arm(id, true, skin, preview)}${arm(id, false, skin, preview)}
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 208 80" aria-hidden="true">${tongArt(skin)}</svg>`;
}

// 立ち絵で手に持つトング。原画（800×1200）のトングの実測位置に合わせ、装備スキンの
// 3色グラデーションで金属そのものを描き直す（blend の単色重ねでは黒いスキンが黒くならない）。
// 指に隠れる部分（x≲250）には塗りを入れない。
export function heldTongFinish() {
  const skin = equippedSkin(state, "tongs");
  if (!skin) return null;

  const id = `held-tong-${++nextId}`;
  const { light, base, dark } = skin;

  // 反射線を基準に、金属の厚み方向へグラデーションを掛ける。
  // 30% の白い反射帯が (x, y) を通り、傾き slope で延びる。
  const metal = (name, x, y, slope, thickness) => `
    <linearGradient id="${id}-${name}" gradientUnits="userSpaceOnUse"
      x1="0" y1="-0.3" x2="0" y2="0.7"
      gradientTransform="matrix(1 ${slope} 0 ${thickness} ${x} ${y})">
      <stop offset="0%" stop-color="${dark}"/>
      <stop offset="23%" stop-color="${base}"/>
      <stop offset="30%" stop-color="#fffbff"/>
      <stop offset="37%" stop-color="${base}"/>
      <stop offset="62%" stop-color="${dark}"/>
      <stop offset="80%" stop-color="${light}"/>
      <stop offset="100%" stop-color="${base}"/>
    </linearGradient>`;

  // 先端は各5山。腕との接合部には輪郭線を引かない。
  const upperTip = `M452 883 V874
    Q458 873 466 878
    Q473 870 480 878
    Q487 869 494 877
    Q501 868 508 876
    Q515 869 522 872
    Q523 889 515 900 L455 907`;

  const lowerTip = `M468 950 V946
    Q475 945 483 950
    Q491 942 499 951
    Q506 943 514 951
    Q522 943 530 952
    Q537 945 545 948
    Q545 963 540 973 L470 977`;

  return el("i.vtc-coal-finish", {
    "aria-hidden": "true",
    dataset: { skin: skin.id },
    html: `<svg viewBox="0 0 800 1200" fill="none"
      style="display:block;width:100%">
      <defs>
        ${metal("upper", 258, 944, -56 / 190, 24)}
        ${metal("upper-tip", 452, 887, -0.07, 28)}
        ${metal("lower", 258, 972, -16 / 204, 17)}
        ${metal("lower-tip", 468, 955.5, -0.02, 29)}
        ${metal("handle", 95, 996, -0.35, 19)}
      </defs>

      <g stroke="${dark}" stroke-width="0.85"
        stroke-linejoin="round" stroke-linecap="round">
        <!-- 上の腕 -->
        <path fill="url(#${id}-upper)"
          d="${upperTip}
            L400 919 L300 943 L252.5 955
            L252.5 938 L300 922 L400 897 Z"/>
        <path fill="url(#${id}-upper-tip)" d="${upperTip}"/>

        <!-- 下の腕 -->
        <path fill="url(#${id}-lower)"
          d="${lowerTip}
            L400 973 L300 980 L252.5 984
            L252.5 968 L300 963 L400 956 Z"/>
        <path fill="url(#${id}-lower-tip)" d="${lowerTip}"/>

        <!-- 手の左下から見える柄の端 -->
        <path fill="url(#${id}-handle)"
          d="M95.5 995
            Q95.5 989 102 987
            L113 985.5 Q118 985 119.5 990
            L118 998 Q113 1005 105 1004.5
            Q97 1003 95.5 995 Z"/>
      </g>

      <!-- 細い白色の鏡面反射 -->
      <g fill="none" stroke="#fff" stroke-linecap="round"
        stroke-width="1.15" opacity="0.8">
        <path d="M258 944 L448 888"/>
        <path d="M258 972 L462 956"/>
      </g>
    </svg>`
  });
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
