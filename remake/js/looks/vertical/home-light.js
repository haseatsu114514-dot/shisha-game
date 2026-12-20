// 寝る前の台だけに、窓・ランプの映り込みと一口の反応を重ねる。
// Blender の正面図（高さ1000）の水面の中心、管先、水面の半径。特注台は色違いも同じ形。
const GLASS = {
  home_rig_set: [767, 803, 118],
  home_rig_pro: [770, 796, 76],
  stand_stainless: [779, 805, 108],
  stand_walnut: [777, 803, 69],
  stand_custom: [778, 804, 98],
};

// 台の足元。正面図の俯角10°に合わせ、ホースの長さを含めた幅でマットを敷く。
function layMat(rig, id) {
  const { x, y, width, height } = rig;
  const w = width.baseVal.value;
  const cx = x.baseVal.value + w / 2;
  const cy = y.baseVal.value + height.baseVal.value - w * .058;
  rig.insertAdjacentHTML("beforebegin", `
    <g class="vth-mat" transform="translate(${cx} ${cy}) scale(${w / 1000})">
      <defs>
        <linearGradient id="${id}-edge">
          <stop stop-color="#915335"/><stop offset=".21" stop-color="#ffdd93"/>
          <stop offset=".58" stop-color="#a46942"/><stop offset="1" stop-color="#69566c"/>
        </linearGradient>
        <radialGradient id="${id}-leather" cx=".1" cy=".25" r=".94">
          <stop stop-color="#935743"/><stop offset=".52" stop-color="#44252a"/>
          <stop offset="1" stop-color="#221826"/>
        </radialGradient>
      </defs>
      <ellipse cy="19" rx="600" ry="116" fill="url(#${id}-shadow)"/>
      <ellipse cy="10" rx="527" ry="92" fill="#180f17"/>
      <ellipse rx="526" ry="91" fill="url(#${id}-leather)" stroke="url(#${id}-edge)" stroke-width="4"/>
      <ellipse rx="498" ry="83" fill="none" stroke="url(#${id}-edge)" stroke-width="2" stroke-dasharray="9 5"/>
      <ellipse cy="9" rx="480" ry="75" fill="url(#${id}-shadow)"/>
    </g>`);
}

export function lightHomeRig(rig, held) {
  const head = rig.querySelector('image[data-slot="hms"]');
  if (!head) return;
  const model = rig.dataset.homeRig;
  const [surface, tip, radius] = GLASS[model] || GLASS.stand_custom;
  const center = rig.viewBox.baseVal.width / 2;
  // 縦の画面と会話の背景は切替時に共存する。塗りの参照先を分ける。
  const id = held ? "vth-pull" : "vth-desk";
  const size = head.width.baseVal.value;
  const vents = head.y.baseVal.value + size * .32;
  const bubbles = held ? [-26, 15, -9, 32, 4, -17, 21, -31].map((x, i) =>
    `<circle cx="${x}" cy="${tip - surface}" r="${5 + i % 4}" style="animation-delay:-${i * 97}ms"/>`).join("") : "";

  const art = rig.ownerSVGElement;
  art.classList.add("vth-night");
  // 会話中は元の舞台が非表示になるため、影もこちらの絵の中のグラデーションを参照する。
  const shadow = art.querySelector("#home-prop-shadow");
  if (shadow) {
    shadow.id = id + "-shadow";
    for (const ellipse of art.querySelectorAll(':scope > ellipse[fill="url(#home-prop-shadow)"]')) {
      ellipse.setAttribute("fill", `url(#${shadow.id})`);
    }
    layMat(rig, id);
    // ボトルが着くところだけ濃い影を敷く。
    const contact = model === "home_rig_set" ? 931 : 951;
    rig.insertAdjacentHTML("afterbegin", `<ellipse cx="${center}" cy="${contact}" rx="${radius * 1.65}"
      ry="34" fill="url(#${shadow.id})"/>`);
  }
  // 卓上台の軸とサッシが一本に見えないよう窓辺をずらす。机との接点を基準に引き、ランプも残す。
  if (model === "home_rig_set") {
    art.querySelector(":scope > image").setAttribute("transform",
      `translate(${held ? 702 : 713} 500) scale(${held ? .92 : .84}) translate(-640 -500)`);
  }
  rig.style.filter = "drop-shadow(0 3px 3px #10082088)";
  // 光は台と同じ座標で描く。水面は水平から10度。赤い熱はヒーマネの中だけ。
  rig.insertAdjacentHTML("beforeend", `
    <defs>
      <radialGradient id="${id}-heat">
        <stop stop-color="#ffd991"/><stop offset=".32" stop-color="#ff7028" stop-opacity=".9"/>
        <stop offset="1" stop-color="#f9431b" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <g transform="translate(${center} ${surface})">
      <g transform="scale(${radius / 100})" fill="none" stroke-linecap="round">
        <path d="M-97 2C-85 19 35 21 82 10" stroke="#c8f7ff" stroke-width="3.5" opacity=".75"/>
        <path d="M-86 -13Q-72 -30 -59 -35M-101 10l-4 9" stroke="#ffedcd" stroke-width="6" opacity=".88"/>
        <path d="M90 -5q11 12 15 28" stroke="#bbecff" stroke-width="4"/>
        ${held ? '<ellipse class="vth-ripple" rx="88" ry="15" stroke="#f1fcff" stroke-width="4"/>' : ""}
      </g>
      ${held ? `<g class="vth-bubbles" fill="#d3f6ff88" stroke="#e6fbff" stroke-width="2">${bubbles}</g>` : ""}
    </g>
    <g class="vth-ember" transform="translate(${center} ${vents}) scale(${size / 100})">
      <ellipse rx="24" ry="13" fill="url(#${id}-heat)" opacity=".58"/>
      <ellipse cx="-6" cy="-1" rx="8" ry="2.5" fill="url(#${id}-heat)"/>
      <ellipse cx="8" cy="-1" rx="5" ry="2.5" fill="url(#${id}-heat)"/>
    </g>`);
}

// 縦の会話の寄り。卓上・床とも、台をはじめの右手の奥、名前の帯より上に収める。
export function frameHeldRig(rig, host) {
  const art = rig.ownerSVGElement;
  const tabletop = rig.dataset.homeRig === "home_rig_set";
  const height = tabletop ? 504 : art.viewBox.baseVal.height * 1.12;
  const width = height * host.clientWidth / host.clientHeight;
  const half = rig.width.baseVal.value / 2;
  // 短い画面でも卓上のホースの端が袖から飛び出ないようにする。
  const hand = tabletop ? width * .25 + height * .17 : Infinity;
  const axis = Math.min(width * .75, width - half, hand + half);
  const left = rig.x.baseVal.value + half - axis;
  const bottom = rig.y.baseVal.value + rig.height.baseVal.value;
  art.setAttribute("viewBox", `${left} ${bottom - height * (tabletop ? .725 : .765)} ${width} ${height}`);
}
