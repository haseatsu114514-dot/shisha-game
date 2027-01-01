// データローダとアセット解決。
// 正本は リポジトリの data/*.json（台詞・キャラ・フレーバー等）。リメイク版はそれを
// 実行時に fetch するだけで、書き換えも二重コピーもしない。
// ページは remake/index.html なので、リポジトリ直下は "../"。

import { portraitStyle } from "./portrait-style.js";
import { characterArtStem, characterPortraitStyle, resolvePortrait } from "./portrait-resolver.js";
import { applyDotPortrait, dotBackgroundRel } from "./dot-art.js";

const ROOT = "../";
// 章の追加台本は必要になった時だけ読み、起動や他章の通信を増やさない。
export const CHAPTER_DIALOGUE_FILES = { ch2Tournament: "ch2_tournament", cityGuests: "ch2_city_guests", ch4Staff: "ch4_staff_work" };
// データローダは状態モジュールを読み込まない。天気側が表示用の読み取り関数を登録する。
let backgroundWeather = () => null;
export function setBackgroundWeatherSource(source) { backgroundWeather = source; }

/** 読み込んだ全データ。起動時に loadAll()、タイトル後に後段ローダが埋める */
export const DB = {
  characters: {},     // id -> キャラ定義（characters.json）
  samechan: {},         // シーシャークの会話・店
  choiceHints: {},
  hiyori: {},         // 登場方法が決まるまで無効のルート定義と、表示確認用台本
  flavors: [],
  flavorById: {},
  equipment: [],
  equipById: {},
  dialogues: {},      // dialogue_id -> dialogue
  confessionDialogueLoaded: false,
  loverEventsLoaded: false, // 節目なしと、台本の取得前を区別する
  relationshipMemories: {}, // 実際に読んだ交流の記憶（id -> 記録）
  relationshipDigests: { digests: [] }, // 好感度イベントのダイジェスト（data/relationship_digests.json の原稿。索引は core/relationship-digests.js）
  lime: [],
  limeTemplates: {}, // 配信条件と動的IDを持たない、実行時の文面雛形

  recipes: [],
  kuji: { meta: {}, grades: {} },
  lover: {},          // 恋人まわりの文面（remake/data/lover.json）
  friends: { friends: {} }, // 友人になった相手からの、たまのLIME・一服の場面（remake/data/friends.json）
  casualLime: { people: {} }, // ♥3〜4の知り合いからの、たまの読むだけの雑談（remake/data/casual_lime.json）
  statusTexts: { statPurpose: {}, statTierFx: {} }, // ステの説明・★効果
  broadcast: { nico: {}, step: {}, mc: {}, rivalFeed: [], ticker: {} }, // 大会の実況コメント（remake/data/broadcast.json）
  manifest: { portraits: {}, backgrounds: [], cgs: [], faceIcons: [], making: [], bgm: [] },
};

const DIALOGUE_FILES = [
  "ch1_main", "ch1_tournament", "ch1_sumi", "ch1_naru", "ch1_adam", "ch1_minto",
  "ch1_tsumugi", "ch1_rio", "ch1_ageha", "ch1_spots", "ch1_events", "ch1_incognito",
  "remake_ch1", // リメイク版の進行で使う短い場面（旧版 web/ は読まない）
  "ch1_interval",
  "ch1_bonds", // 交友の締めくくり（好感度MAX）、途中の恋愛／友情の質問、各章の店主との練習の約束
  "samechan", // 第2章の店先での出会いと、試煙会のあとに開くシーシャーク
  "craft_inner_voice", // 自主練の作業中・工程終了後のはじめの内心
  "venue_hours", // 店主の案内と街の昼夜差分
  "axe_bar_discovery", // BARの噂と、正式な初対面とは独立した匿名目撃
  "growth_lessons", // 心得の盤: 授業（はじめが相談して話を聞く場面。SPEC 2.6）
  "chapter_poems", // 巻頭ポエム（序詩と第1〜5章の章頭詩。brand/chant_poems.md・scenes/chapter-poem.js）
];
// ひよりの参照先は DB.hiyori.route が無い間 disabled に倒れるため、タイトル後に読める。
const DEFERRED_DIALOGUE_FILES = ["hiyori"];
// 映画館と大会制作会話は、それぞれの入口で取得する。
const CINEMA_DIALOGUE_FILE = "cinema";
const TOURNAMENT_CRAFT_DIALOGUE_FILE = "tournament_craft";
// 遊び場へ入った時の、店の人とのやり取り（daily/venue-arrivals.js）。タイトルでは先読みせず、店の入口で読む（小さい台本なので待ちは短い）。
const VENUE_ARRIVAL_DIALOGUE_FILE = "venue_arrivals";
const JSON_TIMEOUT_MS = 15000;
const JSON_CONCURRENCY = 8;

async function getJSON(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), JSON_TIMEOUT_MS);
  try {
    const res = await fetch(path, { cache: "no-cache", signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json(); // 本文の受信もタイムアウトの対象にする
  } catch (e) {
    const reason = controller.signal.aborted
      ? "読み込みが15秒でタイムアウトしました"
      : e?.message || String(e);
    throw new Error(`${path}: ${reason}`);
  } finally {
    clearTimeout(timer);
  }
}

let deferredDialoguesPromise;
export function loadDeferredDialogues() {
  if (!deferredDialoguesPromise) {
    deferredDialoguesPromise = Promise.all(DEFERRED_DIALOGUE_FILES.map((file) =>
      getJSON(`${ROOT}data/dialogue/${file}.json`).then((data) => [file, data])
    )).then(async (files) => {
      for (const [file, data] of files) {
        if (file === "hiyori") {
          if (data.route) {
            // 正本は bonds.js。台本取得後に従来の route 形式を組み立て、差し替えても正本には書き戻さない。
            const { hiyoriBondDefinitions } = await import("../daily/bonds.js");
            Object.assign(data.route, hiyoriBondDefinitions());
          }
          DB.hiyori = data;
        }
        for (const d of data.dialogues || []) DB.dialogues[d.dialogue_id] = d;
      }
      return DB;
    }).catch((error) => {
      deferredDialoguesPromise = null; // 先読み失敗後は次の呼び出しで再試行できる
      throw error;
    });
  }
  return deferredDialoguesPromise;
}

function dialogueLoader(file, onLoaded = () => {}) {
  let promise;
  return () => {
    if (!promise) {
      promise = getJSON(`${ROOT}data/dialogue/${file}.json`).then((data) => {
        if (!Array.isArray(data.dialogues)) throw new Error(`${file}: 台本の形式を確認してください`);
        Object.assign(DB.dialogues, Object.fromEntries(data.dialogues.map(d => [d.dialogue_id, d])));
        onLoaded();
        return DB;
      }).catch((error) => {
        promise = null; // 先読み失敗後は入口から再試行できる
        throw error;
      });
    }
    return promise;
  };
}

export const loadCinemaDialogue = dialogueLoader(CINEMA_DIALOGUE_FILE);
export const loadTournamentCraftDialogue = dialogueLoader(TOURNAMENT_CRAFT_DIALOGUE_FILE);
export const loadVenueArrivals = dialogueLoader(VENUE_ARRIVAL_DIALOGUE_FILE);
export const loadConfessionDialogue = dialogueLoader("confession", () => { DB.confessionDialogueLoaded = true; });
export const loadLoverEvents = dialogueLoader("lover_events", () => { DB.loverEventsLoaded = true; });

const BOOT_FILES = new Map([
  ["manifest", "data/manifest.json"],
  ["characters", `${ROOT}data/characters.json`],
  ["relationshipMemories", `${ROOT}data/relationship_memories.json`],
  ["relationshipDigests", `${ROOT}data/relationship_digests.json`],
  ["flavors", `${ROOT}data/flavors.json`],
  ["equipment", `${ROOT}data/equipment.json`],
  ["lime", `${ROOT}data/lime_messages.json`],
  ["recipes", `${ROOT}data/recipes.json`],
  ["kuji", `${ROOT}data/kuji.json`],
  ["lover", "data/lover.json"],
  ["friends", "data/friends.json"],
  ["casualLime", "data/casual_lime.json"],
  ["statusTexts", "data/status_texts.json"],
  ["broadcast", "data/broadcast.json"],
  ["choiceHints", "data/choice-hints.json"],
  ...DIALOGUE_FILES.map((f) => [`dlg:${f}`, `${ROOT}data/dialogue/${f}.json`]),
]);
// 取得中・取得済みの起動データ。DB へ入れ終えるまで持ち、loadTitleData で読んだ分を loadAll が取り直さないようにする。
const bootRequests = new Map();
function bootData(key) {
  if (!bootRequests.has(key)) {
    const request = getJSON(BOOT_FILES.get(key));
    bootRequests.set(key, request);
    request.catch(() => bootRequests.delete(key)); // 失敗した分だけ、次の呼び出しで取り直す
  }
  return bootRequests.get(key);
}

const addCharacters = (characters) => { for (const c of characters) DB.characters[c.id] = c; };
const digestsFrom = (raw) => ({ digests: Array.isArray(raw?.digests) ? raw.digests : [] });

/** タイトルの行を出すのに要る分だけを先に読む（#6012）。bonds: 「交流の記録」の行がある（相手の名前と、記録の見出しも要る）。残りは loadAll。 */
export async function loadTitleData({ bonds = false } = {}) {
  const [manifest, characters, digests] = await Promise.all(
    ["manifest", ...(bonds ? ["characters", "relationshipDigests"] : [])].map(bootData));
  useManifest(manifest);
  if (!bonds) return;
  addCharacters(characters);
  DB.relationshipDigests = digestsFrom(digests);
}

async function loadBootFiles(jobs, onProgress = () => {}) {
  globalThis.performance?.setResourceTimingBufferSize?.(1000);
  let done = 0, next = 0, failed = false;
  const results = [];
  // 同時に JSON_CONCURRENCY 本まで（公開側は HTTP/2、手元のプレビューサーバーもスレッド型なので 8 本でも溢れない。#3552 の波状取得対策）。
  // 組ごとに全員を待たず、1本終わるたびに次の1本を始める（遅い1本が組全体を止めない。#3500 A-18）。
  // 失敗したら新しい取得は始めない。
  const worker = async () => {
    while (!failed && next < jobs.length) {
      const i = next++;
      const key = jobs[i];
      try {
        results[i] = [key, await bootData(key)];
      } catch (error) {
        failed = true;
        throw error;
      }
      onProgress(++done / jobs.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(JSON_CONCURRENCY, jobs.length) }, worker));
  const raw = Object.fromEntries(results);

  for (const key of jobs) bootRequests.delete(key);
  return raw;
}

// 本編と制作試遊で、同じ素材・機材・葉・台本の索引を使う。
function applyCraftData(raw) {
  addCharacters(raw.characters);
  DB.flavors = raw.flavors.flavors.filter((f) => (f.leaf || "blond") === "blond"); // はじめはブロンドのみ（正史）
  DB.flavorById = Object.fromEntries(raw.flavors.flavors.map((f) => [f.id, f]));
  DB.equipment = raw.equipment.equipment;
  DB.equipById = Object.fromEntries(DB.equipment.map((e) => [e.id, e]));
  DB.recipes = raw.recipes.recipes;
  DB.broadcast = raw.broadcast;
  useManifest(raw.manifest);
  for (const [key, v] of Object.entries(raw)) {
    if (!key.startsWith("dlg:")) continue;
    for (const d of v.dialogues || []) DB.dialogues[d.dialogue_id] = d;
  }
}

// 独立した作業台では、章詩や日常会話の通信を待たない。工程中の内心と講評は残す。
export async function loadCraftPreviewData() {
  applyCraftData(await loadBootFiles([
    "manifest", "characters", "flavors", "equipment", "recipes", "broadcast",
    "dlg:craft_inner_voice", "dlg:ch1_tournament",
  ]));
  return DB;
}

export async function loadAll(onProgress) {
  const raw = await loadBootFiles([...BOOT_FILES.keys()], onProgress);
  applyCraftData(raw);
  DB.samechan = raw["dlg:samechan"] || {};
  DB.hiyori = raw["dlg:hiyori"] || {};
  DB.relationshipMemories = Object.fromEntries(raw.relationshipMemories.memories.map((m) => [m.id, m]));
  DB.relationshipDigests = digestsFrom(raw.relationshipDigests);
  DB.lime = raw.lime.messages;
  DB.limeTemplates = raw.lime.templates;
  DB.kuji = raw.kuji;
  DB.lover = raw.lover;
  DB.friends = raw.friends;
  DB.casualLime = raw.casualLime;
  DB.statusTexts = raw.statusTexts;
  DB.choiceHints = raw.choiceHints;
  return DB;
}

// ---------------------------------------------------------------- 名前

/** 配合やレシピでは銘柄の末尾の葉名だけを表示する。 */
export function leafName(id) {
  const flavor = DB.flavorById?.[id];
  return String(flavor?.short_name || flavor?.name || id).split(" ").pop();
}

// 最初から知っている相手・モブ。それ以外は名乗るまで「？？？」（master_spec #1）
const ALWAYS_KNOWN = new Set([
  "hajime", "sumi", "tsumugi", "salaryman", "oneesan", "pakki",
  "shop_clerk", "old_man", "customer", "everyone", "staff_choizap", "master_cafe",
  "spice_merchant", "cafe_staff", "traveler",
  "tetsuko", // mukai の看板猫。地の文で最初から名前で呼ぶ
]);
// 立ち絵フォルダ・別名（oneesan はみんとの私服＝ura_* 差分）
export const SPEAKER_ALIAS = { tumugi: "tsumugi", hazime: "hajime", oneesan: "minto" };

/** characters.json の name からあだ名（短い呼び名）を取り出す（master_spec #8） */
export function realName(id) {
  const c = DB.characters[id];
  if (!c) return id;
  if (c.display_name) return c.display_name;
  const name = c.name || id;
  const outer = name.replace(/（[^）]*）/g, "");
  if (outer.includes(" / ")) return outer.split(" / ")[0].trim();
  const inParen = /（[^）]*\/\s*([^）]+)）/.exec(name);
  if (inParen) return inParen[1].trim();
  return outer.replace(/\s+/g, "").trim();
}

/**
 * 名前欄・ログ・LIME などに出す名前。
 * @param opts.context "private"＝仕事を離れた私的な場面（会話の metadata.private_scene・LIME）。
 *   みんとは本人から本名を聞いた後（_minto_name_known）の私的な場面だけ private_name（栞）。
 *   店・大会など営業の場面と、名乗る前は「みんと」のまま（私服を見ただけで本名を出さない）
 */
export function displayName(id, state, { context = null } = {}) {
  if (!id) return "";
  if (id === "???") return "？？？";
  if (id === "oneesan" && state?.flags?._minto_identity_revealed) {
    return state.flags._minto_name_known ? DB.characters.minto?.private_name || "栞" : "みんと";
  }
  if (id === "samechan") {
    if (state?.flags?._samechan_name_known) return DB.characters.samechan?.full_name || realName(id);
    if (state?.flags?._samechan_nickname_known || state?.flags?._lime_contact_samechan || state?.contacts?.includes("samechan")
      || state?.limeRead?.includes("lime_naru_samechan_nickname")) return "サメちゃん";
    return "？？？";
  }
  if (id === "minto" && context === "private" && state?.flags?._minto_name_known && DB.characters.minto?.private_name) {
    return DB.characters.minto.private_name;
  }
  if (ALWAYS_KNOWN.has(id) || !state || state.met[id]) return realName(id);
  return "？？？";
}

/** 地の文・内心で呼ぶときの名前（私的な場面のみんとは「栞さん」）。それ以外は表示名と同じ */
export function callName(id, state, opts = {}) {
  const name = displayName(id, state, opts);
  return id === "minto" && name === DB.characters.minto?.private_name ? `${name}さん` : name;
}

/**
 * LIMEのアカウント名（data/characters.json の lime_name。本人が自分で付けた名前で、LIMEの画面にだけ出す）。
 * 名乗る前（表示名が「？？？」の間）は、アカウント名でも正体を明かさない。lime_name の無い相手は、私的な場面の呼び名
 */
export function limeAccountName(id, state) {
  const shown = displayName(id, state, { context: "private" });
  const own = DB.characters?.[id]?.lime_name;
  return own && shown !== "？？？" ? own : shown;
}

// ---------------------------------------------------------------- アセット

// 表示用の軽い WebP（remake/img/・tools/build_images.py が作る）。一覧に無い画像は assets/ の PNG を読む
let WEBP = new Set();
let imageOverrides;
// #983で採用した顔修正を、同名URLに残った旧画像のキャッシュと区別する。
// 2026-10-28: #1081 I03 でみんと通常を斜め向きへ復元したため revision を更新。
// 2026-11-02: 立ち絵の規格（TS09）でみんと営業姿の頭を私服の大きさへ作り直したため revision を更新。
const FACE_CORRECTION_REVISION = "portrait-standard-20261102";
function faceCorrectionVersion(rel) {
  return /^(sprites\/characters\/(minto\/chr_minto_normal|ageha\/chr_ageha_[a-z]+)\.png|ui\/face_icons\/face_(minto|ageha)\.png)$/.test(rel)
    ? `?v=${FACE_CORRECTION_REVISION}` : "";
}
/**
 * 本編の読み込み（loadAll）を通らない単体のページ（一台勝負の試遊ページなど）が、manifest だけを読み込んで使うとき。
 * DB.manifest だけを差し替えると WebP の一覧が空のままで、img() が元の PNG を指してしまう（顔アイコンが出ない）ので、一緒にそろえる
 */
export function useManifest(manifest, overrides = null) {
  DB.manifest = manifest;
  WEBP = new Set(manifest.webp || []);
  imageOverrides = overrides;
}
/** assets/ からの相対パス（例 "backgrounds/bg_x.png"）→ 実際に読む URL */
export function img(rel) {
  const url = WEBP.has(rel) ? `img/${rel.replace(/\.png$/, ".webp")}` : `${ROOT}assets/${rel}`;
  return (imageOverrides?.get(url) ?? url) + faceCorrectionVersion(rel);
}

// 旧ファイル名 → 最新版（参照だけ差し替える）
const BG_ALIASES = {
  // 橙須は起動時の先読み・移動中の背景・帰郷場面も正方形の昼夜画に統一する。
  "bg_osu_map_day.png": "bg_osu_map_tall_day.png",
  "bg_osu_map_night.png": "bg_osu_map_tall_night.png",
  "tonari_day.png": "bg_tonari_inside_day.png",
  "tonari_night.png": "bg_tonari_inside_night.png",
  "eden.png": "bg_eden_shop.png",
  "bg_adam_shop.png": "bg_eden_shop.png",
  "bg_naru_shop.png": "kemurikusa.png",
  "bg_fookah_showroom.png": "bg_fookah_showroom.png",
};

// 昼夜の差分がある場所（無印・_day は時間帯で切り替える。明示の _night は演出なのでそのまま）
const BG_TIME_BASE = new Set(["bg_tonari_inside", "bg_tonari_outside", "bg_home", "bg_c_station", "bg_cafe", "bg_street", "bg_kannon", "bg_choizap", "bg_tokyo_park", "bg_tokyo_station", "bg_mukai_backdoor", "bg_shiori_room", "bg_kumogama_studio"]); // bg_mukai_backdoor: てつこといっしょの裏口（TKT01・未着。届くまでは sceneBg が null を返し、画面は bg_street に戻る）
// 昼の版だけが別にある店（第3章の東京の4店。#3282 B3・B4・B8・B9）。無印の絵は窓の外が夕方〜夜で、そのまま夜に使う。
// 昼の版を使うのは、時間帯が「昼」と**明示された**時だけ（時間帯を渡さない呼び出しは今までどおり無印の絵）:
//   時間帯を渡さない呼び出しは、昼か夜かを知らないまま呼んでいる（第3章の夜の場面にも使われる）。昼の絵へ替えると夜の場面が昼になる。
const BG_DAY_VARIANT = new Set(["bg_mukai_shop", "bg_yohaku_shop", "bg_volk_shop", "bg_steve_shop"]);
// 窓の無い店内は外光が入らない＝夜も昼の絵のまま（オーナー指定・旧版と同じ）
// bg_ageha_shop.png は 2026-11-12 に窓から昼の光が入る絵へ描き直した（#3282 B7）ので、ここから外した（夜は色調補正が掛かる）。
const BG_NO_NIGHT_TINT = new Set([
  "bg_rojiura_cinema.png",
  "bg_rojiura_cinema_space.png", "bg_rojiura_cinema_monster.png", "bg_rojiura_cinema_detective.png",
  "bg_eden_shop.png", "bg_shop.png", "bg_fookah_showroom.png",
  "bg_hideaway.png", "kemurikusa.png", "peppermint.png", "bg_tournament_stage.png", "bg_c_station_lobby.png",
]);

// PNGの原画が無く .webp だけで入っている絵（第2章の柚ヶ谷の店と街）。夜の版が別にある場所だけ、夜の絵をここに書く。
const WEBP_ONLY = /(?:^|\/)(assets\/backgrounds\/[\w-]+\.webp)$/;
const WEBP_NIGHT = { "assets/backgrounds/bg_yuzugaya_c_station.webp": "assets/backgrounds/bg_yuzugaya_c_station_night.webp" };

/**
 * 背景の参照（"res://assets/backgrounds/x.png" / "x.png" / "bg_x"）→ { url, tint }。
 * 昼夜差分があれば時間帯で選び、差分の無い外光のある場所だけ夜に色調補正（tint="night"）を掛ける
 */
export function sceneBg(ref, time) {
  // time は "day"／"night"。省くと従来どおり昼として扱うが、昼の版だけの店（BG_DAY_VARIANT）は昼と明示された時だけ昼の絵にする。
  const explicitDay = time === "day";
  const timeOfDay = time === undefined ? "day" : time;
  if (!ref) return { url: null, tint: null };
  let name = String(ref).split("/").pop();
  // 旧台本や友人の誘いが指す煙草屋の絵を、来店時と同じ侠煙堂の応接室に合わせる。
  if (name === "bg_ryuji_shop.png" || name === "bg_ryuji_shop" || name === "bg_ch2_kumicho_entry.webp")
    return { url: "../assets/backgrounds/bg_ch2_kumicho_entry.webp", tint: null };
  // .webp だけの絵は、目録（PNGの名前）を引かずにそのまま出す。見つからない扱いにすると、会話が直前の地図の上に出る。
  // 昼と夜は絵のほうで描き分けてあるので、夜の色は重ねない（来店の ROOMS と同じ）。
  const webp = WEBP_ONLY.exec(ref)?.[1];
  if (webp) return { url: ROOT + (timeOfDay === "night" && WEBP_NIGHT[webp] || webp), tint: null };
  if (!name.endsWith(".png")) name += ".png";
  name = BG_ALIASES[name] || name;
  const list = DB.manifest.backgrounds || [];
  const m = /^(.+?)(_day|_night)?\.png$/.exec(name);
  const base = m[1];
  if (BG_TIME_BASE.has(base) && !(m[2] === "_night" && timeOfDay === "day")) {
    const variant = `${base}_${timeOfDay}.png`;
    if (list.includes(variant)) name = variant;
  }
  if (BG_DAY_VARIANT.has(base) && !m[2] && explicitDay && list.includes(`${base}_day.png`)) name = `${base}_day.png`;
  if (!list.includes(name)) return { url: null, tint: null };
  // 雨天画がある場所では雨の日に優先する。雨粒は weather レイヤーが描く。
  const weather = backgroundWeather();
  if (weather === "cloud" || weather === "rain") {
    const rain = name.replace(/_(day|night)\.png$/, "_rain_$1.png");
    const overcast = name.replace(/_(day|night)\.png$/, "_overcast_$1.png");
    if (weather === "rain" && list.includes(rain)) name = rain;
    else if (list.includes(overcast)) name = overcast;
  }
  const tint = timeOfDay === "night" && !name.endsWith("_night.png") && !BG_NO_NIGHT_TINT.has(name) ? "night" : null;
  const dot = dotArt()?.backgrounds === true ? dotBackgroundRel(name) : null;
  return { url: dot ? `img/${dot}` : img(`backgrounds/${name}`), tint };
}

// 本編の起動時に main.js が端末設定の読取関数を登録する。
let dotArt = () => null;
export function setDotArtSource(read) { dotArt = typeof read === "function" ? read : () => null; }

export const bgUrl = (ref, timeOfDay) => sceneBg(ref, timeOfDay).url;

export function portraitInfo(speaker, face, style = portraitStyle(true), costume) {
  const base = resolvePortrait(DB.manifest, speaker, face, style, costume);
  const resolved = dotArt()?.portraits === true ? applyDotPortrait(DB.manifest, base) : base; // #4447 デバッグのドット絵
  if (!resolved) return null;
  const { folder } = resolved;
  return {
    ...resolved, src: resolved.rel.endsWith(".webp") ? `img/${resolved.rel}` : img(resolved.rel),
    scale: (resolved.style === "new" ? DB.characters[folder]?.spriteScaleVariants?.new : null)
      || DB.characters[folder]?.spriteScale || DB.characters[speaker]?.spriteScale || 1,
  };
}

export function cgUrl(id) {
  return (DB.manifest.cgs || []).includes(`${id}.png`) ? img(`cgs/${id}.png`) : null;
}

/** ギャラリー一覧用サムネイル（元CGの WebP から生成した縮小版・最大512px） */
export function cgThumbUrl(id) {
  return (DB.manifest.cgs || []).includes(`${id}.png`) ? `img/cgs/thumbs/${id}.webp` : null;
}

/**
 * 顔ドット絵アイコン。名前欄と同じ条件で、本名を聞いた後の私的な場面のみんと（栞）は私服の顔
 * （face_minto_private）。私服の「お姉さん」も、営業姿の顔で正体が見た目に出ないよう私服の顔にする
 */
export function faceIconUrl(id, state = null, { context = null, style = portraitStyle() } = {}) {
  const privateMinto = id === "oneesan" || (id === "minto" && context === "private" && state?.flags?._minto_name_known);
  const folder = SPEAKER_ALIAS[id] || id;
  const rel = faceIconRel(privateMinto ? "minto_private" : characterArtStem(folder), style);
  return rel ? img(rel) : null;
}

/**
 * 設定の「会話の立ち絵」の画風に合わせた顔アイコン（assets/ からの相対パス）。
 * 新バージョンを選んでいて、その人の新バージョンの顔アイコンがあればそれ（立ち絵と同じ絵から作ったもの）。
 * 無い人（新バージョンの立ち絵が無い人）は、会話でも現行の絵になるので現行の顔アイコン（2026-11-06）
 */
function faceIconRel(stem, style) {
  const name = `face_${stem}.png`;
  style = characterPortraitStyle(stem, style);
  if (style !== "classic" && (DB.manifest.faceIconVariants?.[style] || []).includes(name)) return `ui/face_icons/${style}/${name}`;
  return (DB.manifest.faceIcons || []).includes(name) ? `ui/face_icons/${name}` : null;
}

/**
 * 顔アイコンと同じ顔の枠（tools/make_face_icons.py の frames()。立ち絵 896×1200 の画素）。
 * { box: [x0, y0, 辺], eye: [頬の中央 x, 目の高さ y], unit: 顔の大きさ }。その画風で測っていなければ null
 */
export function faceFrame(folder, style = "classic") {
  return DB.manifest.faceFrames?.[style]?.[folder] || null;
}

/** 顔アイコンの全URL（起動時の先読み用）。今の画風で出すものを読む */
export function allFaceIconUrls(style = portraitStyle()) {
  return (DB.manifest.faceIcons || []).map((f) => img(faceIconRel(f.slice("face_".length, -".png".length), style)));
}

export function makingUrl(name) {
  return (DB.manifest.making || []).includes(name) ? img(`ui/making/${name}`) : null;
}

export function bgmUrl(key) {
  const files = DB.manifest.bgm || [];
  // コンティニュー側の音量と先読みの扱いを保ち、修羅場と同じ音源を使う。
  if (key === "bgm_continue_urgent" && files.includes("bgm_pinch.bgm")) {
    return `${ROOT}assets/audio/bgm/bgm_pinch.bgm`;
  }
  const file = [`${key}.bgm`, `${key}.mp3`].find((name) => files.includes(name));
  if (file) return `${ROOT}assets/audio/bgm/${file}`;
  // 単独の試遊ページは全データを読まない。そこで使う既知の4曲だけ解決する。
  if (["bgm_camel_race", "bgm_ethnic05", "bgm_ethnic08", "bgm_ethnic12"].includes(key))
    return `${ROOT}assets/audio/bgm/${key}.bgm`;
  if (["bgm_sand_naru", "bgm_sand_noor", "bgm_sand_title", "bgm_camel_title"].includes(key))
    return `${ROOT}assets/audio/bgm/${key}.mp3`;
  return null;
}

export function assetUrl(rel) {
  return img(rel.replace(/^res:\/\//, "").replace(/^assets\//, ""));
}

/**
 * 待たない先読み（preload の timeoutMs 0。会話の立ち絵・CG）の列。
 * 一度に全部を頼むと、スマホの回線では十数枚（立ち絵は1枚約300KB）が帯域を分け合い、すぐ次の行で要る1枚や、
 * 会話の入口で待っている背景・最初の立ち絵が遅れて「場面を準備しています…」が出ていた（2026-11-13 オーナー指摘）。
 * そこで、頼まれた順に1枚ずつ読む（2枚ずつより、次に要る1枚が早く届く。スマホ相当の回線で会話の入口の待ちが
 * 約0.35秒→約0.1秒）。新しく頼まれた組（新しい会話・jump 先）を、前の会話の読み残しより先にする。
 * 実際に表示する行は ui.js の imageReady が直接読むので、この列の順番を待たない。
 */
const BACKGROUND_PRELOAD = { concurrency: 1, pendingMax: 32, rememberMax: 256 };
const backgroundPending = [];
const backgroundLoaded = new Set();
const backgroundLoading = new Set();

function pumpBackgroundPreload() {
  // 通信中に省データに切り替えた場合も、残りの立ち絵・CGは表示する行で読む。
  if (globalThis.navigator?.connection?.saveData === true) {
    backgroundPending.length = 0;
    return;
  }
  while (backgroundLoading.size < BACKGROUND_PRELOAD.concurrency && backgroundPending.length) {
    const url = backgroundPending.shift();
    backgroundLoading.add(url);
    const image = new Image();
    image.onload = image.onerror = () => {
      image.onload = image.onerror = null;
      backgroundLoading.delete(url);
      backgroundLoaded.add(url);
      if (backgroundLoaded.size > BACKGROUND_PRELOAD.rememberMax) backgroundLoaded.delete(backgroundLoaded.values().next().value);
      pumpBackgroundPreload();
    };
    image.src = url;
  }
}

function queueBackgroundPreload(list) {
  const fresh = [...new Set(list)].filter((url) => !backgroundLoaded.has(url) && !backgroundLoading.has(url));
  if (!fresh.length) return;
  const queued = new Set(fresh);
  // 同じ絵がもう列にあれば、新しい組の位置へ移す（今の会話の順番で読む）。
  const rest = backgroundPending.filter((url) => !queued.has(url));
  backgroundPending.splice(0, backgroundPending.length, ...fresh, ...rest);
  backgroundPending.length = Math.min(backgroundPending.length, BACKGROUND_PRELOAD.pendingMax); // 古い読み残しから捨てる
  pumpBackgroundPreload();
}

/**
 * 画像を先読みする（遷移の前に読み込み待ちを挟んで、白飛び・ちらつきを防ぐ）。
 * timeoutMs が 0 のときは待たない先読み: 上の列に入れて順に読み、すぐ解決する。
 */
export function preload(urls, timeoutMs = 4000) {
  const list = urls.filter(Boolean);
  if (timeoutMs === 0) {
    queueBackgroundPreload(list);
    return Promise.resolve();
  }
  return Promise.race([
    Promise.all(list.map((u) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = u; }))),
    new Promise((r) => setTimeout(r, timeoutMs)),
  ]);
}
