// スタッフロール（#517）。第5章のフィナーレを読み終えたあとに流す。後日談・リザルトへの進行は ch5.js が担当。
// 決定（2026-10-30）: 縦に流れる文字＋BGM。初回は飛ばせず、2回目からは飛ばせる。
// 同じ名前を連続で流さない。担当を冒頭・音響・制作の三か所に分ける。
// 「2回目」は端末の設定（config.staffRollSeen）で覚えるので、新しく始め直した周回でも飛ばせる。
import { el, sleep } from "../core/util.js";
import { showScreen } from "../core/ui.js";
import { playBgm, stopBgm } from "../core/audio.js";
import { config, saveConfig, state } from "../core/state.js";
import { FLOOR_EXTRAS } from "../daily/floor-extras.js";

import { STORY_BGM } from "../core/story-audio.js";
import { imgFileUrl } from "../core/img-file.js";
import { staffRollFilm, ROLL_SECONDS } from "./staff-roll-film.js";

export const STAFF_ROLL_BGM = STORY_BGM.staffRoll;
export const STAFF_ROLL_MS = ROLL_SECONDS * 1000;
const HOLD_MS = 4800;
const FADE_MS = 1200;

export const STAFF_ROLL_TITLE = "水煙前線 -EN:CODE-";
// 1組につき名前は一度だけ。各行の役職は横に並べる。「作曲」は下の使用楽曲で各作者に付ける。
export const STAFF_CREDITS = Object.freeze({
  story: { lines: [["企画・監督", "シナリオ"], ["キャラクター原案"]], name: "あつき" },
  direction: { lines: [["グラフィック", "演出"], ["選曲・サウンド"]], name: "あつき" },
  production: { lines: [["プログラム", "制作"]], name: "あつき" },
});

// 使用楽曲（他の作者の曲）。
// 根拠は asset_sources/music/README.md と confirmed-tournament-bgm-20261009.md（両配布元とも表記の形の指定は無い）。
// 配布元・作曲者が記録に無い曲は仮の文言を入れずに出さない。確かめたら1行足せば出る。
export const STAFF_MUSIC = Object.freeze([
  { title: "Overture!", composer: "秋山裕和", source: "H/MIX GALLERY" },
  { title: "Mind Duel", composer: "shimtone", source: "OpenTracks" },
  { title: "間接照明とブラックコーヒー", composer: "オオヒラセイジ", source: "OpenTracks" },
  { title: "おいしいお菓子を捧げよ！", composer: "Napi", source: "M-ART" },
  { title: "民族12 アラブの商人", composer: "魔王魂", source: "魔王魂" },
  { title: "民族08 ピラミッド アレンジ版", composer: "魔王魂", source: "魔王魂" },
  { title: "民族05", composer: "魔王魂", source: "魔王魂" },
  { title: "月明かりの灯台", composer: "甘茶", source: "甘茶の音楽工房" },
  { title: "Firebrand", composer: "Kevin MacLeod", source: "incompetech.com・CC BY 4.0",
    license: "音楽：Kevin MacLeod（incompetech.com）– Licensed under Creative Commons: By Attribution 4.0 License http://creativecommons.org/licenses/by/4.0/",
    edit: "原曲の一部を抜粋し ループと音量を調整",
    url: "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100830" },
  { title: "EMGコール", source: "BGMer – https://bgmer.net/" },
  // TRPGのシナリオ別BGM（OpenGameArt・CC0。オーナー「クレジットは載せる」2026-11-10。出典は asset_sources/music/trpg-audio/）
  { title: "Chest of Adventure", composer: "Eldritch Grim", source: "OpenGameArt・CC0" },
  { title: "musicbox2_cute_tune", composer: "Aureolus_Omicron", source: "OpenGameArt・CC0" },
  { title: "Covert Action", composer: "congusbongus", source: "OpenGameArt・CC0" },
  { title: "Treasure Hunter", composer: "TAD", source: "OpenGameArt・CC0" },
  { title: "Magic Town", composer: "controllerhead", source: "OpenGameArt・CC0" },
  { title: "Space Music: Out There", composer: "yd", source: "OpenGameArt・CC0" },
  { title: "Hot Springs Town", composer: "Kistol", source: "OpenGameArt・CC0" },
  { title: "Death Waltz", composer: "northivanastan", source: "OpenGameArt・CC0" },
  { title: "Apparitions Ball", composer: "Bobjt", source: "OpenGameArt・CC0" },
  { title: "musicbox1_spooky_waltz", composer: "Aureolus_Omicron", source: "OpenGameArt・CC0" },
  // 本編の仮BGM（OpenGameArt・CC0。2026-11-10。差し替えしやすいよう中央対応表に載せる。出典は asset_sources/music/main-placeholder-audio/）
  { title: "Chill lofi inspired", composer: "omfgdude", source: "OpenGameArt・CC0" },
  { title: "Tension Theme", composer: "Umplix", source: "OpenGameArt・CC0" },
  { title: "Daisy", composer: "Kistol", source: "OpenGameArt・CC0" },
  { title: "Cool City", composer: "MintoDog", source: "OpenGameArt・CC0" },
  { title: "Desert theme", composer: "yd", source: "OpenGameArt・CC0" },
  { title: "Dare The Bustloro Way", composer: "Spring Spring", source: "OpenGameArt・CC0" },
  { title: "Dark Horse", composer: "Centurion_of_war", source: "OpenGameArt・CC0" },
  { title: "The Rush", composer: "tebruno99", source: "OpenGameArt・CC0" },
  // 第2章の街・柚ヶ谷の仮BGM（2026-11-12。J04 の曲ができたら差し替える）
  { title: "Mocha Frapp", composer: "Pro Sensory", source: "OpenGameArt・CC0" },
].map(song => Object.freeze(song)));
// TRPGの卓の効果音（CC0・asset_sources/music/trpg-audio/）。
export const STAFF_SOUND_TRPG = Object.freeze(["効果音（TRPG）：Kenney – Casino Audio / RPG Audio / Music Jingles（CC0） – https://kenney.nl/"]);
export const STAFF_SOUND_CREDIT = "効果音：ポケットサウンド – https://pocket-se.info/";
// 2行目は本編の効果音 第1弾（2026-11-11。CC0。出典は asset_sources/music/main-se-20261111/）。CC0 で義務はないが載せる（オーナー「クレジットは載せる」2026-11-10）。
export const STAFF_SOUND_MAIN = Object.freeze([
  "効果音（本編UI・場面転換）：Kenney – Interface Sounds / Music Jingles（CC0） – https://kenney.nl/",
  "効果音（本編）：OpenGameArt – eXpl0it3r「Applause in a large hall or church」/ Spring Spring「Purchasing Sound Effect」「Pleasing Bell Sound Effect」/ syncopika「coin sounds」/ Till Behrend「Glass Break」/ themightyglider「Camera」/ Kerzoven「Cat Purr & Meow」/ IgnasD「Meow」/ AntumDeluge「Fire Crackling」（CC0） – https://opengameart.org/",
  // 本編第2弾（2026-11-13。同じ台帳）。
  "効果音（本編）：OpenGameArt – Iwan Gabovitch「Door open, door close」/ Brandon Morris「Completion sound.」/ isaiah658「Ambient Bird Sounds」（CC0） – https://opengameart.org/",
  "効果音（福引）：Soundza – SoundKit ／ flush – 16bit Success sound ／ Aidan_Walker – Boardgame piece wobbles（CC0）",
]);
export const STAFF_ROLL_CLOSING = "Thank you for playing";
// 斧投げの効果音（CC0・asset_sources/music/minigame-se/）。オーナー「クレジットは載せる」2026-11-10。
export const STAFF_SOUND_AXE = Object.freeze([
  "効果音（斧投げ）：Kenney – Impact Sounds（CC0） – https://kenney.nl/",
  "効果音（斧投げ）：Freesound – Jofae「Swing Woosh」/ craigsmith「R15-11-Axe Thuds」/ qubodup「Short Crowd Cheer」/ plasterbrain「Tada Fanfare A」/ IndyArts「Sad, Downwards Jingle (Tremolo Version)」（CC0）",
]);
// ラクダレース・サンドボードの効果音（2026-11-10 採用。出典は asset_sources/music/minigame-sfx-swap/）。CC0 も含めて載せる。
export const STAFF_SOUND_CAMEL = Object.freeze([
  "効果音（ラクダレース）：Mixkit Sound Effects（Free License） – https://mixkit.co/",
  "効果音（ラクダレース）：Kenney – Interface Sounds / Music Jingles（CC0） – https://kenney.nl/",
  "効果音（ラクダレース）：Joseph Sardin（BigSoundBank / La Sonothèque）（CC0） – https://bigsoundbank.com/",
  "効果音（ラクダレース）：AntumDeluge（原音 craigsmith / Freesound 437937）（CC0） – https://opengameart.org/content/camel-groan",
]);
export const STAFF_SOUND_DESERT = Object.freeze([
  "効果音（サンドボード）：Mixkit Sound Effects（Free License） – https://mixkit.co/",
  "効果音（サンドボード）：Kenney – Interface Sounds / RPG Sound Effects / Digital Sound Effects（CC0） – https://kenney.nl/",
  "効果音（サンドボード）：Joseph Sardin（BigSoundBank / La Sonothèque）（CC0） – https://bigsoundbank.com/",
]);

// 曲名は DJ ブースの TRACK CREDITS と共通。原題・出典・編集内容は remake/previews/dj/README.md。
const DJ_CREDITS = [
  ["DJブース SEAM ／ OpenGameArt（CC0）",
    "Of Far Different Nature「Funky House」",
    "Section 31 - Tech「Sewer Nightclub」",
    "W4CK (madworldgames)「Magpie」",
    "MintoDog「Trance City」「Sky Trance」"],
  ["DJブース SEAM ／ OpenGameArt（CC0）",
    "Fupi「Espelhar」「Synthwave House」「Technomania 101」「Disco Boogie」",
    "G_P「Electro Swing」",
    "Centurion_of_war「Dawn of Hope」"],
  ["DJブース SEAM ／ FreePD（CC0）",
    "Alexander Nakarada「Chronos」",
    "Kevin MacLeod「Goodnightmare」「Shenzhen Nightlife」",
    "Bryan Teoh「Keep On Movin'」"],
  ["DJブース SEAM ／ Free Music Archive（CC0）",
    "Bauchamp「Housecopter」「Straight & Ruff」"],
];

// asset_sources/music/{shisha-se,faucet,pakki-slot,versus-score} の採用音源。CC0も掲載。
const CRAFT_SOUNDS = [
  "吸引・注水：oresamp ／ Mullnet（Freesound）",
  "炭・機材・穴あけ：DJ_SoMaR ／ RutgerMuller ／ AmberdeMeillon（Freesound）",
  "入店ベル：3bagbrew（Freesound）",
  "LIME：Joseph SARDIN（BigSoundBank）",
  "操作音：Kenney – UI Audio",
  "ココタンスロット：Fupi「Win Jingle」／ Kenney「Music Jingles」",
];
const VS_SAMPLES = [
  "VSCO 2 Community Edition",
  "Versilian Studios ／ Sam Gossner ／ Simon Dalzell ／ Elan Hickler (Soundemote)",
  "Virtuosity Drums",
  "Versilian Studios ／ Karoryfer Samples ／ 演奏 Austin McMahon",
];
// asset_sources/ui/craft-rank/README.md。モデル・プリセット元の表示で、完成音声へのライセンス表明ではない。
const RANK_VOICE = [
  "Kyutai「Pocket TTS」／ ONNX版：KevinAHM",
  "モデル：CC BY 4.0",
  "https://creativecommons.org/licenses/by/4.0/",
  "合成音声を抜粋し 速度や反響・打音を調整",
];
const RANK_PRESETS = [
  "Cosette：Expresso（Tu Anh Nguyen ほか）",
  "Jean：EARS（Julius Richter ほか）",
  "上記2種の元録音：CC BY-NC 4.0",
  "https://creativecommons.org/licenses/by-nc/4.0/",
  "Javert：Kyutai Voice Donations（CC0）",
  "https://huggingface.co/kyutai/tts-voices",
];

// アイコン、書体、改行処理、復旧用QRコードのライセンス文は配布物に同梱している。
// remake/fonts/OFL-*.txt・ZenOldMincho-Name-OFL.txt、assets/fonts/OFL-DotGothic16.txt、
// remake/js/vn/LICENSE-BudouX.txt、remake/vendor/qr/LICENSE.txt、remake/js/core/LICENSE-PhosphorIcons.txt。
// 設定の「使用素材」（scenes/credits.js）と THIRD_PARTY_NOTICES.md にも同じ物を載せる。
export const STAFF_LICENSES = Object.freeze([
  "操作のアイコン：Phosphor Icons – MIT License",
  "水煙VSのアイコン：Pixel Icon Library（HackerNoon） – CC BY 4.0（creativecommons.org/licenses/by/4.0）・色と一部の形を変更",
  "水煙VSの演出：Free VFX asset pack（CodeManu） – CC0 1.0",
  "フォント：Noto Sans JP（Adobe・Google）／Zen Old Mincho（The Zen Old Mincho Project Authors）／DotGothic16（The DotGothic16 Project Authors） – SIL Open Font License 1.1",
  "フォント：Zen Kaku Gothic New（The Zen Kaku Gothic Project Authors）／Yomogi（The Yomogi Project Authors） – SIL Open Font License 1.1",
  "フォント：Mochiy Pop One（The MochiyPop Project Authors）／Barlow Condensed（The Barlow Project Authors）／Jersey（The Soft Type Project Authors） – SIL Open Font License 1.1",
  "フォント：PixelMplus12（itouhiro・M+ FONTS PROJECT） – M+ FONTS License",
  "日本語の改行：BudouX（Google LLC） – Apache License 2.0",
  "復旧カードのQRコード生成：uqr（Project Nayuki・Anthony Fu） – MIT License",
  "復旧カードのQRコード読取：jsQR – Apache License 2.0",
]);

const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

/** 今このスタッフロールを飛ばせるか（一度最後まで見た端末だけ） */
export const staffRollSkippable = () => config.staffRollSeen === true;

function creditBlock(kind, heading, lines) {
  return el(`section.staff-roll-notes.staff-roll-${kind}`, [
    el("p.staff-roll-heading", { text: heading }),
    ...lines.map(text => el("p", { text })),
  ]);
}

function staffCredit({ lines, name }) {
  return el("section.staff-roll-credit", [
    ...lines.map(roles => el("div.staff-roll-duties", roles.map(role => el("p.staff-roll-role", role)))),
    el("p.staff-roll-name", name),
  ]);
}

function songCredits() {
  // 作曲者と配布元の両方が同じ曲だけをまとめる。個別に表記指定や編集の注記がある曲は独立させる。
  const groups = [];
  for (const song of STAFF_MUSIC) {
    const { composer, source, license, edit, url } = song;
    const shared = composer && !license && !edit && !url;
    const group = shared && groups.find(g => g.shared && g.composer === composer && g.source === source);
    if (group) group.titles.push(song.title);
    else groups.push({ ...song, shared, titles: [song.title] });
  }
  return groups.map(({ titles, composer, source, license, edit, url }) => {
    const credit = !composer ? `音楽：${source}` : composer === source ? `作曲 ${composer}` : `作曲 ${composer}（${source}）`;
    return el("div.staff-roll-song", [
      ...titles.map(title => el("p.staff-roll-song-title", `「${title}」`)),
      el("p.staff-roll-song-credit", credit),
      license && el("p.staff-roll-source", license),
      edit && el("p.staff-roll-edit", edit),
      url && el("p.staff-roll-url", url),
    ]);
  });
}

// 出演承認済みの名簿から、本人が希望した掲載名だけを登録順に読む。
// 今周回の来店履歴には依存せず、掲載名がない人のゲーム内名は使わない。
function extraCredits(reduced) {
  const names = Object.values(FLOOR_EXTRAS)
    .map(({ credit }) => typeof credit === "string" ? credit.trim() : "").filter(Boolean);
  const rows = [];
  for (let i = 0; i < names.length;) {
    const row = [names[i++]];
    // 縦画面の片列には全角8字まで。長い名義と端数は一人で中央に置く。
    if (i < names.length && row[0].length <= 8 && names[i].length <= 8) row.push(names[i++]);
    rows.push(row);
  }

  const blocks = [];
  for (let i = 0; i < rows.length;) {
    // 通常は一続き。静止画では最後の一人だけで改ページしないよう、残りを最大4行ずつに分ける。
    const left = rows.length - i;
    const count = reduced ? Math.ceil(left / Math.ceil(left / 4)) : left;
    const page = [];
    let lines = 0;
    while (page.length < count) {
      const row = rows[i];
      const height = Math.ceil(row[0].length / 16);
      if (reduced && page.length && lines + height > 7) break;
      lines += height;
      page.push(el("div.staff-roll-extra-row", row.map(name => el("p", name))));
      i++;
    }
    blocks.push(el("section.staff-roll-extras", [
      el("p.staff-roll-no", "エキストラ出演"),
      ...page,
    ]));
  }
  return blocks;
}

function sections(reduced) {
  // 動き軽減時は曲名と作者を一緒に区切る。長い一覧を1枚にすると上下が見切れる。
  function pages(spec, children, count) {
    if (!reduced) return [el(spec, children)];
    const groups = [];
    let page = [], used = 0;
    for (const entry of children) {
      // ライセンス表記・編集内容・配布元URLを含む曲は単独のページにする。
      const full = entry.querySelector(".staff-roll-url");
      // まとめた曲も曲数分の高さを取る。曲名と作者の間では改ページしない。
      const size = entry.querySelectorAll(".staff-roll-song-title").length || 1;
      if (page.length && (full || used + size > count)) {
        groups.push(el(spec, page));
        page = [];
        used = 0;
      }
      if (full) groups.push(el(spec, [entry]));
      else { page.push(entry); used += size; }
    }
    if (page.length) groups.push(el(spec, page));
    return groups;
  }
  return [
    staffCredit(STAFF_CREDITS.story),
    creditBlock("theme", "エンディングテーマ", ["Smoke Drifts Home", "音楽生成　OpenAI Sound"]),
    ...pages("section.staff-roll-music", [
      el("p.staff-roll-role", { text: "使用楽曲" }),
      el("p.staff-roll-source", { text: "音楽：魔王魂" }),
      el("p.staff-roll-source", { text: "音楽：甘茶の音楽工房" }),
      el("p.staff-roll-source", { text: "音楽：OpenGameArt.org（CC0）" }),
      ...songCredits(),
    ], 4),
    staffCredit(STAFF_CREDITS.direction),
    ...DJ_CREDITS.map(([heading, ...songs]) => creditBlock("dj", heading, songs)),
    creditBlock("duel", "一対一の開幕曲「火花」", ["音楽生成　OpenAI Sound"]),
    creditBlock("samples", "大会開幕曲「針が落ちる」の楽器音源（CC0）", VS_SAMPLES),
    creditBlock("promotion", "制作ランクの昇格ボイス・対戦と大会のコール", [
      "hexgrad「Kokoro-82M」 v1.0（Apache License 2.0）",
      "ONNX版　thewh1teagle",
      "Alice と Emma の声の特徴を半分ずつ使って合成",
    ]),
    creditBlock("voice", "制作ランクの音声合成", RANK_VOICE),
    creditBlock("presets", "制作ランクの音声プリセット", RANK_PRESETS),
    el("section.staff-roll-sound-trpg", STAFF_SOUND_TRPG.map(text => el("p", { text }))),
    el("section.staff-roll-sound", [el("p", { text: STAFF_SOUND_CREDIT })]),
    ...pages("section.staff-roll-sound-main", STAFF_SOUND_MAIN.map(text => el("p", { text })), 2),
    creditBlock("sound-craft", "制作・日常の効果音（CC0）", CRAFT_SOUNDS),
    el("section.staff-roll-sound-camel", STAFF_SOUND_CAMEL.map(text => el("p", { text }))),
    el("section.staff-roll-sound-desert", STAFF_SOUND_DESERT.map(text => el("p", { text }))),
    el("section.staff-roll-sound-axe", STAFF_SOUND_AXE.map(text => el("p", { text }))),
    staffCredit(STAFF_CREDITS.production),
    // 第1〜4章の縦マップ（#4888・#4890・#4917）。https://x.ai/legal/brand-guidelines
    creditBlock("images", "街の地図など一部の画像", ["Created with Grok"]),
    ...pages("section.staff-roll-licenses", STAFF_LICENSES.map(text => el("p", { text })), 2),
    ...extraCredits(reduced),
    el("section.staff-roll-closing", [el("p", { text: STAFF_ROLL_CLOSING })]),
  ].filter(Boolean);
}

/**
 * スタッフロールを最後まで（または飛ばすまで）流す。終わると端末に「見た」を記録する。
 * @param opts.durationMs 流れる時間（テストでだけ短くする）
 * @param opts.skippable 飛ばすボタンを出すか（既定は一度見た端末だけ）
 * @returns {Promise<{ skipped: boolean }>}
 */
export async function playStaffRoll({ durationMs = STAFF_ROLL_MS, skippable = staffRollSkippable() } = {}) {
  const reduced = reducedMotion();
  const parts = sections(reduced);
  const logo = el("img", { src: imgFileUrl("ui/ui_title_logo_rich.webp"), alt: "", onload: () => logo.classList.add("loaded") });
  const title = el("header.staff-roll-title", [
    el("h1", [logo, el("span", { text: STAFF_ROLL_TITLE })]),
    el("span.staff-roll-rule", { text: "STAFF ROLL" }),
  ]);
  // つむぎの黒板と、スミさんから預かった店の鍵。最後の一行はスクロールから外して残す。
  const closing = parts.pop();
  closing.prepend(
    el("span.staff-roll-welcome", { text: "はじめての方も どうぞ" }),
    el("div.staff-roll-key", { "aria-hidden": "true", html: `
      <svg viewBox="0 0 168 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round">
        <circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="13" stroke-width="1.5"/>
        <path d="M42 20h116v8h-5v12h-8v-6h-9v6h-9V28H42M51 15h7v18h-7zM65 18v12"/>
      </svg>` }),
  );
  const { film, draw, pages } = staffRollFilm(reduced, state, parts);
  const track = el("div.staff-roll-track", parts);
  const view = el("div.staff-roll-view", [track]);
  let skip = null;
  const skipped = new Promise(resolve => { skip = resolve; });
  const button = skippable
    ? el("button.staff-roll-skip", { type: "button", dataset: { test: "staff-roll-skip" }, text: "SKIP", onclick: () => skip(true) })
    : null;
  const host = el("main.staff-roll", {
    dataset: { test: "staff-roll", mode: reduced ? "pages" : "scroll", skippable: skippable ? "yes" : "no" },
    "aria-label": "スタッフロール",
  }, [film, view, title, closing, button]);
  const onKey = event => {
    if (!skippable || !["Escape", "Enter", " "].includes(event.key)) return;
    event.preventDefault();
    skip(true);
  };
  showScreen("staff-roll", host);
  playBgm(STAFF_ROLL_BGM);
  window.addEventListener("keydown", onKey);
  // 画像の切り替え、文字、最後の一行を一つの時計で進める。音を切っていても同じ尺で終わる。
  const full = durationMs >= STAFF_ROLL_MS;
  const hold = full ? HOLD_MS : Math.round(durationMs * 0.1);
  let height = 0, distance = 0;
  // 縦画面の準備、フォントの確定、画面サイズ変更で変わる。非表示中の高さ0を固定しない。
  const slip = film.querySelector(".staff-roll-slip");
  const resize = new ResizeObserver(() => {
    height = view.clientHeight;
    distance = height + track.offsetHeight;
    // 長い器の名前や炭の内訳が改行されたら、紙の傾きも含めて上の絵に収める。
    if (slip?.offsetHeight) {
      const tilted = slip.offsetHeight + slip.offsetWidth * Math.sin(4 * Math.PI / 180);
      slip.style.scale = Math.min(1, .95 * slip.parentElement.clientHeight / tilted);
    }
  });
  resize.observe(view);
  resize.observe(track);
  if (slip) resize.observe(slip);
  let page = null;
  const start = performance.now();
  function paint(time) {
    draw(time);
    if (reduced) {
      const index = Math.floor((time - 6) / 96 * pages.length);
      const current = time < 6 ? title : time >= 102 ? closing : pages[index];
      if (current !== page && current.isConnected) {
        page?.classList.remove("on");
        current.classList.add("on");
        page = current;
      }
      return;
    }
    title.style.opacity = Math.min(1, time / 1.6, Math.max(0, 6 - time));
    closing.style.opacity = Math.max(0, (time - 103) / 3);
    const progress = Math.max(0, Math.min(1, (time - 5) / 97));
    track.style.transform = `translate3d(0,${height - distance * progress}px,0)`;
  }
  let handle, timer;
  const tick = () => {
    const progress = Math.min(1, (performance.now() - start) / Math.max(1, durationMs));
    paint(progress * ROLL_SECONDS);
    if (progress < 1) handle = requestAnimationFrame(tick);
  };
  try {
    tick();
    // 描画の停止や音源の読み込み失敗でクリア記録が止まらないよう、完了は別途保証する。
    const finished = new Promise(resolve => {
      timer = setTimeout(() => {
        cancelAnimationFrame(handle);
        paint(ROLL_SECONDS);
        timer = setTimeout(() => resolve(false), hold);
      }, durationMs);
    });
    const result = await Promise.race([finished, skipped]);
    cancelAnimationFrame(handle);
    clearTimeout(timer);
    config.staffRollSeen = true;
    saveConfig();
    host.classList.add("ending");
    stopBgm(FADE_MS / 1000);
    if (full) await sleep(FADE_MS);
    return { skipped: result };
  } finally {
    window.removeEventListener("keydown", onKey);
    resize.disconnect();
    cancelAnimationFrame(handle);
    clearTimeout(timer);
  }
}
