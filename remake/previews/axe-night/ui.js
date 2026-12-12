const paths = {
  sound: "M3 9H7L12 5V19L7 15H3Z M16 9Q19 12 16 15 M19 6Q25 12 19 18",
  mute: "M3 9H7L12 5V19L7 15H3Z M16 10L21 15M21 10L16 15",
  help: "M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.1M22 12A10 10 0 1 1 2 12A10 10 0 0 1 22 12",
  arrow: "M8 5L15 12L8 19",
  pause: "M8 5V19M16 5V19",
  close: "M5 5L19 19M19 5L5 19",
  target: "M20.5 12a8.5 8.5 0 1 1-17 0a8.5 8.5 0 1 1 17 0M12 1v6M12 17v6M1 12h6M17 12h6M12 12h.1",
  swords: "M3 3L7 4L21 21M3 3L4 7L15 18M13 20L20 13M21 3L17 4L15 6M21 3L20 7L17 10M9 15L3 21M4 13L11 20",
  trophy: "M6 3H18V8Q18 15 12 15Q6 15 6 8ZM6 6H2Q2 13 8 13M18 6H22Q22 13 16 13M12 15V20M7 21H17",
  focus: "M9 3H4V8M15 3H20V8M9 21H4V16M15 21H20V16M16 12a4 4 0 1 1-8 0a4 4 0 0 1 8 0",
  redo: "M4 10A8.5 8.5 0 1 1 5 17M4 4V10H10",
  up: "M6 14L12 8L18 14 M6 20L12 14L18 20 M6 8L12 2L18 8",
  play: "M7 4L20 12L7 20Z",
  diamond: "M12 2L22 12L12 22L2 12ZM12 9L15 12L12 15L9 12Z",
};
export function icon(id) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${id === "play" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="${id === "pause" ? 5 : 2.3}" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[id]}"/></svg>`;
}

export const portrait = (id, face) => {
  if (id === "maki") return "../../img/ui/face_icons/new/face_maki.webp";
  const key = id === "shark" ? "samechan" : id;
  return `../../img/sprites/character_variants/new/${key}/chr_${key}_${face}.webp`;
};

export function playScreen() {
  return `<section class="screen play">
    <header class="hud">
      <div class="total"></div>
      <div class="track"><div class="round"></div><div class="slots"></div></div>
      <button class="square" data-action="pause" aria-label="一時停止">${icon("pause")}</button>
    </header>
    <div class="lane">
      <button class="board" aria-label="的をタップして操作"><canvas></canvas><canvas></canvas></button>
      <div class="burst" hidden></div>
    </div>
    <div class="dialogue">
      <div class="cut"><img alt=""></div>
      <div class="bubble"><b></b><p></p></div>
    </div>
    <div class="console">
      <div class="tools">
        <button data-action="call" class="call"></button>
        <button data-action="focus">${icon("focus")}<span>集中</span></button>
        <button data-action="reset">${icon("redo")}構え直す</button>
      </div>
      <div class="steps"><span>❶ 横</span><span>❷ 縦</span><span>❸ 回転</span></div>
      <div class="legend"><span><i></i>5点</span><span><i></i>6点</span><span><i></i>宣言で7・8点</span></div>
      <div class="rail"><div class="band"></div><div class="needle"></div></div>
      <div class="advice" aria-live="polite"></div>
      <button class="playbtn primary action"></button>
    </div>
  </section>`;
}
export const titles = { practice: "3投練習", league: "10投チャレンジ", versus: "対戦", lesson: "マキの1投レッスン" };
export const help = `
  <h3>横 → 縦 → 回転</h3>
  <p>構えたら、白い線が狙いに重なる瞬間に横・縦の順でタップ。黄色の三角は狙いの目安。白い縦棒が着地点の予測です。</p>
  <p>最後はボタンを押し続け、緑の帯で離します。的かボタンから上に弾いても投げられます。斜めに弾くと横に流れます。</p>
  <p>回転は54〜70%が理想。42%未満・82%超は落下。時間や力みで揺れが増えるので、1投に1度の「集中」で1.2秒だけ抑えましょう。構え直しても集中は戻りません。</p>
  <h3>得点と部門</h3>
  <p>外から1・2・3・4点。5か所の白い円は5点、赤は6点。縦4インチの刃が触れた中で最も高い点になります。黒線は外側の点。板の外や落下は0点。</p>
  <p>レクは赤も白も開いたまま。アマは当てた色が閉じ、閉じた赤は5点、閉じた白は下のリング点。プロは円全体が閉じ、再び触れると0点。10投では5投後にレーンを替え、赤と白を開き直します。</p>
  <h3>青を宣言して7・8点</h3>
  <p>構える前に青を1つ選択。宣言した青の中心は8点、外側は7点、それ以外はすべて0点。宣言なしなら通常のリングで採点します。</p>
  <p>宣言は2回。外れても消費し、成功した高さは左右ともゲーム終了まで閉鎖。最終投以外で落下すると1回追加されます。追加分は直前の宣言と反対の高さ限定です。</p>
  <h3>対戦</h3>
  <p>あなたが先攻で交互に10投。同点なら左上から時計回りに同じ青を狙うサドンデス。3組目以降は両者が外しても青に近い方が勝ち。落下は距離判定で不利になります。2本先取ではゲームを2つ取れば勝利。</p>`;
