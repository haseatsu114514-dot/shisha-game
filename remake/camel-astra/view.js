import { stableView } from "./stable.js";

const sound =
  '<path d="M3 9h4l6-5v16l-6-5H3z"/><path class="wave" d="M16 8q4 4 0 8m3-11q7 7 0 14"/><path class="cross" d="m16 9 6 6m0-6-6 6"/>';
const icons = {
  heart: '<path d="M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6z" fill="currentColor"/>',
  sound,
  race: '<path d="M5 22V3c5-4 9 3 16 0v11c-7 3-11-4-16 0"/><path d="M5 3h4v5H5zm4 5 4 1v5l-4-1zm4-4 4 1v5l-4-1zm4 6 4-1v5l-4 1z" fill="currentColor" stroke="none"/>',
  retry: '<path d="M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6"/>',
  cup: '<path d="M6 3h12v5c0 10-12 10-12 0zM6 5H2c0 5 2 7 5 7m11-7h4c0 5-2 7-5 7m-5 3v5m-5 1h10"/>',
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

// 八芒星の格子と尖頭アーチ。ボタンの縁と大会の窓枠だけに同じ意匠を入れる。
const trim = `<svg class="inlay" viewBox="0 0 132 144" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="currentColor">
  <path d="M5 31V18Q6 6 18 6H44Q57 6 66 2Q75 6 88 6H114Q126 6 127 18V31M5 38V119L19 137H53L66 141L79 137H113L127 119V38"/>
  <path d="M5 42V26L20 26V12H39M5 19L13 11L28 26L13 41L5 33M127 42V26H112V12H93M127 19L119 11L104 26L119 41L127 33" opacity=".7"/>
  <path d="M5 126L12 133L5 140L-2 133ZM127 126L134 133L127 140L120 133ZM66 5L70 9L66 13L62 9Z" fill="currentColor"/>
</svg>`;
const skyline = `<svg class="skyline" viewBox="0 0 100 27" aria-hidden="true">
  <path fill="currentColor" d="M0 26V19H5V13L8 10L11 13V20H15V16H21V10L24 6L26 10V21H32Q34 9 43 8Q40 12 42 21H45V17H47V10H49L51 0L52 13H54V18H56V21H60V12L64 8L68 12V19H73V14Q74 10 78 9V20H83V16L88 11V20H93V17H96V23H100V26Z"/>
  <path d="M36 20Q37 13 41 10M63 12V19M65 12V19M7 14V20M85 17V21" stroke="#261d2b" stroke-width="1.4"/>
</svg>`;
const arch = `<svg class="arch" aria-hidden="true" viewBox="0 0 360 156" preserveAspectRatio="none" fill="none" stroke="#e7ac87">
  <path d="M6 156V63Q6 37 34 37H85C143 37 153 20 180 7C207 20 217 37 275 37H326Q354 37 354 63V156M1 63Q1 32 33 32H85C143 32 150 16 180 1C210 16 217 32 275 32H327Q359 32 359 63" stroke-width="1.2"/>
  <path d="M180 12V22M173 29L180 21L187 29L180 37ZM180 37V44M6 78L12 84L6 90M354 78L348 84L354 90"/>
  <path d="M180 25L184 29L180 33L176 29Z" fill="#ffcc90"/>
</svg>`;

// レース場の着順表示。左右の葉と電球は順位の数字の外に置く。
const laurel = `<svg aria-hidden="true" viewBox="0 0 42 72" fill="currentColor">
  <path d="M15 13Q-7 51 38 69Q-2 47 15 13"/>
  <path d="M13 18Q11 7 23 1Q23 11 13 18M10 27Q1 24 5 9Q12 15 10 27M10 32Q12 17 24 16Q20 26 10 32M9 42Q0 39 0 26Q10 29 9 42M11 46Q8 33 20 27Q19 40 11 46M17 55Q4 55 1 43Q13 44 17 55M19 56Q12 46 23 39Q24 50 19 56M30 65Q15 70 9 58Q20 57 30 65M30 65Q19 56 29 48Q33 57 30 65"/>
</svg>`;

export const view = `
<div class="shell" data-screen="title">
  <div class="cover"></div>
  <section class="title" data-test="camel-title">
    <header>
      <h1 class="logo"><img alt="ラクダレース" data-test="camel-logo"></h1>
      <button class="help round" aria-label="遊び方">${icon("help")}</button>
      ${toggle}
      <button class="leave home round" aria-label="戻る" hidden>${icon("back")}</button>
    </header>
    <button class="faris">
      <span class="faris-stage" aria-hidden="true"><img alt=""></span>
      <span class="talk">
        <strong>ファーリス</strong>
        <span class="lines" aria-live="polite" aria-atomic="true"></span>
        <small><span></span>${icon("next")}</small>
      </span>
    </button>
    <div class="menu">
      <div class="pick">
        <button class="prev" aria-label="難易度を下げる">${icon("back")}</button>
        <div><strong class="level"></strong><span class="record"></span></div>
        <button class="next" aria-label="難易度を上げる">${icon("next")}</button>
      </div>
      <div class="club" hidden><i></i><span>DUBAI RACING CLUB</span><i></i></div>
      <button class="start" data-test="camel-start">${icon("race")}<span>レース開始</span>${icon("next")}</button>
      <div class="extras">
        <button class="learn" data-test="camel-learn">${icon("flag")}操作練習</button>
        <button class="visit-stable">${icon("heart")}<span>ハビーバ<small></small></span></button>
        <button class="scout">${icon("cup")}ライバル</button>
      </div>
    </div>
  </section>
  ${stableView(icon)}
  <section class="race">
    <canvas aria-label="4頭で競走するハビーバ、カマル、リーフ、サブールと、車から追うはじめ"></canvas>
    <div class="hud">
      <div class="place"><b>1</b>位<div class="pack" role="group" aria-label="先頭からの順番"></div></div>
      <div class="left">残り <strong></strong> m</div>
      <button class="pause round" data-test="camel-close" aria-label="一時停止">${icon("pause")}</button>
      <div class="progress"><i></i><span></span><span></span><span></span>${icon("flag")}</div>
      <div class="gap"></div><div class="chrono"></div>
    </div>
    <div class="banner" role="status"><span></span></div>
    <div class="contest" hidden>
      <div class="match"><strong>ハビーバ</strong><b>VS</b><strong class="challenger"></strong></div>
      <div class="tug"><i></i></div>
      <div class="situation"><span class="tactic"></span><b></b><span class="clock"></span></div>
    </div>
    <div class="cutin">
      <div>主人公　<b>はじめ</b></div>
      <strong>車から無線でハビーバに指示を出そう！</strong>
    </div>
    <div class="judge" role="status"></div>
    <div class="skill-call" role="status" hidden></div>
    <div class="dashboard">
      <div class="meters">
        <div class="breath">スタミナ <b></b></div>
        <div class="bar"><i></i></div>
        <div class="recover-fx" aria-hidden="true"></div>
      </div>
      <div class="controls">
        <button class="voice" data-test="camel-voice">${trim}<svg class="signal" viewBox="0 0 64 52" aria-hidden="true"><path d="M11 18h10l24-12v35L21 30H11Q5 25 11 18Z" fill="#f0e6d2"/><path d="M17 31l4 13h7l-4-12" fill="#d3b599"/><path d="M21 19v10m19-17v23" stroke="#355658" stroke-width="2.5"/><path d="M50 17q5 6 0 13m6-18q8 10 0 23" stroke="#a3dcd3" stroke-width="3" fill="none" stroke-linecap="round"/></svg><i></i><strong>声掛け</strong><span>輪が重なったら</span></button>
        <div class="speed">${skyline}<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#191723" stroke="#9c7969" stroke-width="1.5"/><circle cx="50" cy="50" r="43" fill="none" stroke="#594653"/> ${dial}</svg><i></i><b></b>km/h</div>
        <button class="whip" data-test="camel-signal">${trim}<svg class="signal" viewBox="0 0 64 52" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke="#f2e1cb"><path d="M10 44l14-18" stroke-width="8"/><path d="M16 31l7 5M8 40l7 5" stroke="#b98269" stroke-width="2.2"/><path d="M23 28Q35 6 47 7C67 8 49 35 35 32S36 16 49 27L59 39" stroke-width="3.4"/></g><path d="M54 36l5-4 3 13Z" fill="#e4ae7e"/></svg><strong>ムチ</strong><i class="counter-time"></i><span>長押しで加速</span></button>
      </div>
    </div>
  </section>
  <div class="photo" role="status" aria-atomic="true">
    <div class="decision">
      <div class="winner"><b>1着</b><strong></strong></div>
      <div class="outcome"></div>
      <div class="difference"></div>
    </div>
  </div>
  <section class="training" data-test="camel-training">
    <div class="coach" aria-live="polite">
      <div class="lesson-id"></div><strong></strong><span></span>
    </div>
    <button class="return-title" data-test="camel-training-back">${icon("back")}タイトルへ</button>
    <div class="summary card" hidden>${arch}
      <div class="kicker">TRAINING COMPLETE</div>
      <h2>出走準備、完了！</h2>
      <div class="skills">${icon("voice")}声掛け<i>✓</i>${icon("whip")}ムチ<i>✓</i>${icon("race")}超加速<i>✓</i></div>
      <p class="notice"></p>
      <button class="primary practice" data-test="camel-training-race">練習レースへ</button>
      <button class="again">もう一度試す</button>
    </div>
  </section>
  <section class="sheet rules">
    <div class="card">${arch}
      <div class="kicker">HABIBA RACING CLUB</div>
      <h2>遊び方</h2>
      <div class="tip"><i>${icon("voice")}</i><div><strong>輪が重なったら、声掛け</strong><br>背中の輪を見て１回タップ。加速してスタミナも回復！</div></div>
      <div class="tip"><i>${icon("whip")}</i><div><strong>ムチは長押し</strong><br>押している間だけ加速。スタミナが20を切る前に離そう。終盤は効果アップ！</div></div>
      <div class="tip"><i>${icon("flag")}</i><div><strong>並んだら、競り合い！</strong><br>ムチを押しながら声掛けでPERFECTなら超加速！ 競り勝つほど終盤に伸びる。</div></div>
      <div class="tip"><i>${icon("race")}</i><div><strong>金色のムチで応戦！</strong><br>相手の加速中にムチを押すか、押し直そう。１度の競り合いで１回、長押し中は最大１秒スタミナ消費なし。</div></div>
      <button class="primary close">戻る</button>
    </div>
  </section>
  <section class="sheet paused">
    <div class="card">${arch}
      ${toggle}<div class="kicker">PAUSE</div><h2>一時停止</h2>
      <button class="primary resume">レースに戻る</button>
      <button class="help">${icon("help")} 遊び方</button>
      <button class="retry">最初から走る</button>
      <button class="home" data-test="camel-pause-quit">タイトルへ</button>
    </div>
  </section>
  <section class="result" data-test="camel-result">
    <div class="racecourse">
      <div class="posts"></div>
      <div class="board">
        <div class="board-name"></div>
        <h2>${laurel}<b></b>着${laurel}</h2>
      </div>
    </div>
    <div class="race-rewards">
      <button class="bond-reward">
        ${icon("heart")}<span><strong></strong><small></small></span>${icon("next")}
      </button>
      <button class="medal-reward">
        <b class="prizes"></b><span>メダル<strong></strong></span>${icon("next")}
      </button>
    </div>
    <div class="result-summary">
      <div class="result-level">${icon("race")}<span></span></div>
      <div class="rating"><small>自己ベスト更新</small><strong></strong><span class="score"></span>点</div>
    </div>
    <div class="result-tabs" role="group" aria-label="表示の切り替え">
      <button class="show-order" aria-controls="finish-order" aria-pressed="true">着順</button>
      <button class="show-stats" aria-controls="finish-stats" aria-pressed="false">走行記録</button>
      <button class="show-review" aria-controls="finish-review" aria-pressed="false">振り返り</button>
    </div>
    <ol class="order" id="finish-order" aria-label="着順とタイム"></ol>
    <dl class="stats" id="finish-stats" hidden>
      <div><dt>声掛け成功 <small class="spam"></small></dt><dd></dd></div>
      <div><dt>最大コンボ</dt><dd></dd></div>
      <div><dt>競り勝ち</dt><dd></dd></div>
      <div><dt>応戦成功</dt><dd></dd></div>
      <div class="skill-log"><dt></dt><dd></dd></div>
      <div><dt>自己ベスト</dt><dd class="best"></dd></div>
    </dl>
    <div role="region" class="review" id="finish-review" hidden aria-label="ハビーバの通過記録">
      <div class="splits"></div>
      <div class="advice"><img alt=""><div><b>調教師　ハリール</b><p></p></div></div>
    </div>
    <div class="result-note" aria-live="polite"></div>
    <div class="result-actions">
      <div class="choices">
        <button class="retry" data-test="camel-retry">${icon("retry")}再挑戦</button>
        <button class="choose" data-test="camel-choose-cup">${icon("cup")}大会選択</button>
      </div>
      <button class="home" data-test="camel-finish">タイトルへ</button>
    </div>
  </section>
  <section class="rivals">
    <header><button class="round return-title" aria-label="タイトルへ">${icon("back")}</button>
      <div class="kicker">HABIBA RACING CLUB</div><h2>ライバル紹介</h2>
    </header>
    <div class="roster" role="group" aria-label="ライバルを選ぶ"></div>
    <div class="profile" aria-live="polite">
      <div class="portrait"><canvas width="780" height="592" aria-hidden="true"></canvas></div>
      <div class="silks"><b></b><strong></strong><span></span></div>
      <div class="timing">
        <div><strong>競り合いの３秒間</strong><span>仕掛ける時間</span></div>
        <div class="timeline" role="img"><i></i><b></b></div>
        <div class="ticks"><span>0秒</span><span>1秒</span><span>2秒</span><span>3秒</span></div>
      </div>
      <div class="comment"><img alt=""><div><b>ファーリス</b><p></p></div></div>
    </div>
    <div class="strategy">金色のムチで応戦！ 押し直しでもＯＫ。<br>長押しで最大１秒、スタミナの消費なし！</div>
  </section>
  <section class="sheet cups" data-test="camel-cups">
    <div class="card">${arch}
      <h2>出走するレース</h2>
      <button class="loadout">${icon("heart")}<strong></strong><span></span>${icon("next")}</button>
      <div class="events"></div>
      <p class="cost"></p>
      <div class="choices"><button class="help">${icon("help")}遊び方</button><button class="return-title">タイトルへ</button></div>
    </div>
  </section>
  <section class="sheet guide">
    <div class="card">${arch}
      <div class="kicker page"></div>
      <div class="dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <h2></h2>
      <slot name="lesson"></slot>
      <p></p>
      <button class="primary read" data-test="camel-tutorial-next"></button>
      <div class="choices"><button class="rewind">${icon("back")}前へ</button><button class="skip" data-test="camel-tutorial-skip">すぐに操作を試す</button></div>
      <button class="return-title">タイトルへ</button>
    </div>
  </section>
</div>`;
