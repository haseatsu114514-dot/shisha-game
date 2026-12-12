const sound =
  '<path d="M3 9h4l6-5v16l-6-5H3z"/><path class="wave" d="M16 8q4 4 0 8m3-11q7 7 0 14"/><path class="cross" d="m16 9 6 6m0-6-6 6"/>';
const icons = {
  sound,
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  back: '<path d="M14 5l-7 7 7 7"/>',
  next: '<path d="M10 5l7 7-7 7"/>',
  voice: '<path d="M3 9h5l11-6v17L8 14H3zM7 14l2 7h4l-2-6M8 9v5m14-5v5"/>',
  whip: '<path d="M2 21l8-8 2 2-8 8zm9-7C20 3 5 2 4 8s18 4 17-6"/>',
  flag: '<path d="M4 21V4c6-5 10 4 16-1v11c-6 5-10-4-16 1"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1"/>',
};
const icon = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  icons[name] +
  "</svg>";
const toggle = '<button aria-label="サウンド" class="sound round">' + icon("sound") + "</button>";
const dial = Array.from(
  { length: 23 },
  (_, i) =>
    '<path transform="rotate(' +
    (-90 + (i * 180) / 22) +
    ' 50 50)" d="M50 11v' +
    (i % 2 ? 4 : 8) +
    '" stroke="' +
    (i >= 18 ? "#df8d73" : "#e4d9ce") +
    '" stroke-width="' +
    (i % 2 ? 1.5 : 2) +
    '"/>',
).join("");

export const view = `
<div class="shell" data-screen="title">
  <div class="cover"></div>
  <section class="title">
    ${toggle}
    <div class="logo">
      <div class="kicker"><i></i>DUBAI &nbsp; ◆ &nbsp; HABIBA<i></i></div>
      <h1 data-text="ラクダレース">ラクダレース</h1>
      <div class="ribbon">CAMEL RACE</div>
    </div>
    <div class="menu">
      <div class="pick">
        <button class="prev" aria-label="難易度を下げる">${icon("back")}</button>
        <div><strong class="level"></strong><span class="record"></span></div>
        <button class="next" aria-label="難易度を上げる">${icon("next")}</button>
      </div>
      <button class="primary start">レース開始 </button>
      <button class="help">${icon("help")} 遊び方</button>
    </div>
  </section>
  <section class="race">
    <canvas aria-label="4頭で競走するハビーバ、カマル、リーフ、サブールと、車から追うはじめ"></canvas>
    <div class="hud">
      <div class="place"><b>1</b>位<span>/4</span></div>
      <div class="left">残り <strong></strong> m</div>
      <button class="pause round" data-test="camel-close" aria-label="一時停止">${icon("pause")}</button>
      <div class="progress"><i></i><span></span><span></span><span></span>${icon("flag")}</div>
      <div class="gap"></div><div class="chrono"></div>
    </div>
    <div class="banner" role="status"><span></span><div><i></i></div></div>
    <div class="cutin">
      <div>主人公　<b>はじめ</b></div>
      <strong>車から無線でハビーバに指示を出そう！</strong>
    </div>
    <div class="judge" role="status"></div>
    <div class="dashboard">
      <div class="meters">
        <div class="breath">スタミナ <b></b></div>
        <div class="bar"><i></i></div>
      </div>
      <div class="controls">
        <button class="voice" data-test="camel-voice"><svg class="signal" viewBox="0 0 64 52" aria-hidden="true"><path d="M11 18h10l24-12v35L21 30H11Q5 25 11 18Z" fill="#f0e6d2"/><path d="M17 31l4 13h7l-4-12" fill="#d3b599"/><path d="M21 19v10m19-17v23" stroke="#355658" stroke-width="2.5"/><path d="M50 17q5 6 0 13m6-18q8 10 0 23" stroke="#a3dcd3" stroke-width="3" fill="none" stroke-linecap="round"/></svg><i></i><strong>声掛け</strong><span>輪が重なったら</span></button>
        <div class="speed"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#191723" stroke="#9c7969" stroke-width="1.5"/><circle cx="50" cy="50" r="43" fill="none" stroke="#594653"/> ${dial}</svg><i></i><b></b>km/h</div>
        <button class="whip" data-test="camel-signal"><svg class="signal" viewBox="0 0 64 52" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke="#f2e1cb"><path d="M10 44l14-18" stroke-width="8"/><path d="M16 31l7 5M8 40l7 5" stroke="#b98269" stroke-width="2.2"/><path d="M23 28Q35 6 47 7C67 8 49 35 35 32S36 16 49 27L59 39" stroke-width="3.4"/></g><path d="M54 36l5-4 3 13Z" fill="#e4ae7e"/></svg><strong>ムチ</strong><span>長押しで加速</span></button>
      </div>
    </div>
  </section>
  <section class="sheet rules">
    <div class="card">
      <div class="kicker">HABIBA RACING CLUB</div>
      <h2>遊び方</h2>
      <div class="tip"><i>${icon("voice")}</i><div><strong>輪が重なったら、声掛け</strong><br>ハビーバの背中の輪が重なる瞬間に１回タップ。加速してスタミナも回復！</div></div>
      <div class="tip"><i>${icon("whip")}</i><div><strong>ムチは長押し</strong><br>押している間だけ加速。スタミナが20を切る前に離そう。終盤は効果アップ！</div></div>
      <div class="tip"><i>${icon("flag")}</i><div><strong>並んだら、競り合い！</strong><br>カメラが寄ったら声とムチで前へ。競り勝つほど終盤の伸びが増す。</div></div>
      <button class="primary close">戻る</button>
    </div>
  </section>
  <section class="sheet paused">
    <div class="card">
      ${toggle}<div class="kicker">PAUSE</div><h2>一時停止</h2>
      <button class="primary resume">レースに戻る</button>
      <button class="help">${icon("help")} 遊び方</button>
      <button class="retry">最初から走る</button>
      <button class="home" data-test="camel-pause-quit">タイトルへ</button>
    </div>
  </section>
  <section class="sheet result" data-test="camel-result">
    <div class="card">
      <div class="kicker result-level"></div>
      <div class="headline"><h2></h2><span class="score"></span></div>
      <div class="subline"><span class="margin"></span><span class="best"></span></div>
      <ol class="order"></ol>
      <div class="stats"><div>声掛け成功<b></b></div><div>最大コンボ<b></b></div><div>競り勝ち<b></b></div></div>
      <p class="advice"></p>
      <button class="primary home" data-test="camel-finish">タイトルへ</button>
      <div class="choices"><button class="retry" data-test="camel-retry">再挑戦</button><button class="choose" data-test="camel-choose-cup">大会選択</button></div>
    </div>
  </section>
  <section class="sheet cups" data-test="camel-cups">
    <div class="card">
      <div class="kicker">HABIBA RACING CLUB</div>
      <h2>出走するレース</h2>
      <div class="events"></div>
      <p class="cost"></p>
      <div class="choices"><button class="help">${icon("help")}遊び方</button><button class="home">戻る</button></div>
    </div>
  </section>
  <section class="sheet guide">
    <div class="card">
      <div class="kicker page"></div>
      <h2></h2>
      <slot name="lesson"></slot>
      <p></p>
      <button class="primary read" data-test="camel-tutorial-next"></button>
      <button class="skip" data-test="camel-tutorial-skip">説明をとばして走る</button>
      <button class="home">戻る</button>
    </div>
  </section>
</div>`;
