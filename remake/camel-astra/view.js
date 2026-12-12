const sound =
  '<path d="M3 9h4l6-5v16l-6-5H3z"/><path class="wave" d="M16 8q4 4 0 8m3-11q7 7 0 14"/><path class="cross" d="m16 9 6 6m0-6-6 6"/>';
const icons = {
  sound,
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  back: '<path d="M14 5l-7 7 7 7"/>',
  next: '<path d="M10 5l7 7-7 7"/>',
  go: '<path d="M5 5l6 7-6 7m9-14 6 7-6 7" stroke-width="3"/>',
  voice: '<path d="M3 9h5l11-6v17L8 14H3zM7 14l2 7h4l-2-6M8 9v5m14-5v5"/>',
  whip: '<path d="M2 21l8-8 2 2-8 8zm9-7C20 3 5 2 4 8s18 4 17-6"/>',
  flag: '<path d="M4 21V4c6-5 10 4 16-1v11c-6 5-10-4-16 1"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1"/>',
  bolt: '<path d="M14 2 4 14h7l-1 8 10-13h-7Z" fill="currentColor"/>',
};
const icon = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  icons[name] +
  "</svg>";
const toggle = '<button aria-label="サウンド" class="sound round">' + icon("sound") + "</button>";
const back = '<button class="home">タイトルへ</button>';

export const view = `
<div class="shell" data-screen="title">
  <div class="cover"></div>
  <section class="title">
    ${toggle}
    <div class="logo">
      <div class="kicker"><i></i>DUBAI &nbsp; ◆ &nbsp; 800 M<i></i></div>
      <h1 data-text="ラクダレース">ラクダレース</h1>
      <div class="ribbon">CAMEL RACE</div>
    </div>
    <div class="menu">
      <div class="pick">
        <button class="prev" aria-label="難易度を下げる">${icon("back")}</button>
        <div><strong class="level"></strong><span class="record"></span></div>
        <button class="next" aria-label="難易度を上げる">${icon("next")}</button>
      </div>
      <button class="primary start">レース開始 ${icon("go")}</button>
      <button class="help">${icon("help")} 遊び方</button>
    </div>
  </section>
  <section class="race">
    <canvas aria-label="ドバイの砂漠を走るハビーバとカマル、並走する車"></canvas>
    <div class="hud">
      <div class="place"><b>1</b>位 <span>/ 2</span></div>
      <div class="left">残り <strong></strong> m</div>
      <button class="pause round" aria-label="一時停止">${icon("pause")}</button>
      <div class="progress"><i></i>${icon("flag")}</div>
      <div class="gap"></div><div class="chrono"></div>
    </div>
    <div class="banner" role="status"><span></span><div><i></i></div></div>
    <div class="judge" role="status"></div>
    <div class="dashboard">
      <div class="meters">
        <div class="breath">${icon("bolt")}スタミナ <b></b></div>
        <div class="bar"><i></i></div>
        <div class="speed"><b></b> km/h</div>
      </div>
      <div class="controls">
        <button class="voice"><i>${icon("voice")}</i><strong>声掛け</strong><span>輪が重なったら</span></button>
        <button class="whip"><i>${icon("whip")}</i><strong>ムチ</strong><span>長押しで加速</span></button>
      </div>
    </div>
  </section>
  <section class="sheet rules">
    <div class="card">
      <div class="kicker">DUBAI &nbsp; ◆ &nbsp; 800 M</div>
      <h2>遊び方</h2>
      <p>車から赤いゼッケンのハビーバに指示を出し、カマルより先にゴールしよう。</p>
      <div class="tip"><i>${icon("voice")}</i><div><strong>輪が重なったら、声掛け</strong><br>背中の輪が小さくなり、白い輪と重なる瞬間に１回タップ。加速してスタミナも回復！</div></div>
      <div class="tip"><i>${icon("whip")}</i><div><strong>ムチは長押し</strong><br>押す間だけ加速。スタミナが20を切ると減速するので、早めに離そう。残り200mで効果アップ！</div></div>
      <div class="tip"><i>${icon("flag")}</i><div><strong>競り合いは３秒勝負</strong><br>声掛けとムチで前に出よう。競り勝つほどカマルの終盤の伸びが鈍る。</div></div>
      <button class="primary close">戻る</button>
    </div>
  </section>
  <section class="sheet paused">
    <div class="card">
      ${toggle}<div class="kicker">PAUSE</div><h2>一時停止</h2>
      <button class="primary resume">レースに戻る</button>
      <button class="help">${icon("help")} 遊び方</button>
      <button class="retry">最初から走る</button>${back}
    </div>
  </section>
  <section class="sheet result">
    <div class="card">
      <div class="kicker result-level"></div><h2></h2>
      <div class="margin"></div>
      <div class="time"></div><div class="best"></div>
      <div class="stats"><div>声掛け成功<b></b></div><div>最大コンボ<b></b></div><div>競り勝ち<b></b></div></div>
      <p class="advice"></p>
      <button class="primary retry">もう一度走る ${icon("go")}</button>${back}
    </div>
  </section>
</div>`;
