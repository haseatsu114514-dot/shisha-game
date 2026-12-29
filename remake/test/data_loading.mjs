// ブラウザを開かず、本番のローダを実データで検証する。
// node --experimental-vm-modules remake/test/data_loading.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { flavorMakerProblems } from "../js/craft/temperature-model.js";

const dataFile = fileURLToPath(new URL("../js/core/data.js", import.meta.url));
const documentRoot = fileURLToPath(new URL("../", import.meta.url));
const source = fs.readFileSync(dataFile, "utf8");
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function loader(fetch, timers = {}) {
  const context = vm.createContext({
    console, AbortController, setTimeout, clearTimeout, ...timers, fetch,
  });
  const mod = new vm.SourceTextModule(source, {
    context, identifier: dataFile,
    // ローダ単体では画面を起動せず、ひより取得後に参照する登録表だけを渡す。
    async importModuleDynamically(specifier) {
      assert.equal(specifier, "../daily/bonds.js");
      const catalog = new vm.SyntheticModule(["hiyoriBondDefinitions"], function () {
        this.setExport("hiyoriBondDefinitions", () => ({ finale: { gift: "fixture_gift" }, question: { flag: "fixture_flag" } }));
      }, { context });
      await catalog.link(() => {});
      await catalog.evaluate();
      return catalog;
    },
  });
  const modules = new Map([[dataFile, mod]]);
  await mod.link((specifier, parent) => {
    assert(specifier.startsWith("./"), "loader dependencies must stay in core");
    const filename = path.resolve(path.dirname(parent.identifier), specifier);
    assert.equal(path.dirname(filename), path.dirname(dataFile));
    if (!modules.has(filename)) modules.set(filename, new vm.SourceTextModule(fs.readFileSync(filename, "utf8"), { context, identifier: filename }));
    return modules.get(filename);
  });
  await mod.evaluate();
  return mod.namespace;
}

function realJSON(url) {
  return JSON.parse(fs.readFileSync(path.resolve(documentRoot, url), "utf8"));
}
const fixtureFetch = async (url) => ({ ok: true, status: 200, json: async () => realJSON(url) });

// 起動時は36ファイル（casual_lime.json・巻頭ポエムの chapter_poems.json・交流の記録の relationship_digests.json（#5332）を含む。旧バイトの接客台本 baito_events.json は TFL63 で廃止）を読み、同時接続が8本を超えない。
const bootFiles = 36;
const requests = [];
let active = 0, maximum = 0;
const all = await loader(async (url, options) => {
  requests.push(url);
  assert.equal(options.cache, "no-cache");
  assert(options.signal instanceof AbortSignal);
  maximum = Math.max(maximum, ++active);
  await pause(2);
  return { ok: true, status: 200, json: async () => {
    try { await pause(2); return realJSON(url); }
    finally { active--; }
  } };
});
const progress = [];
// manifest読込前のPNG経路でも、旧版の顔画像キャッシュを使わない。
assert.equal(all.img("sprites/characters/ageha/chr_ageha_sad.png"), "../assets/sprites/characters/ageha/chr_ageha_sad.png?v=portrait-standard-20261102");
// タイトルは要る分だけで開き、続く loadAll は残りだけを読む（#6012）。
await all.loadTitleData();
assert.deepEqual(requests, ["data/manifest.json"], "The title waits for the manifest only");
assert(all.DB.manifest.webp.length);
await all.loadTitleData({ bonds: true });
assert.deepEqual(requests.slice(1), ["../data/characters.json", "../data/relationship_digests.json"], "The memories row adds only its own data");
assert(all.DB.characters.tsumugi && all.DB.relationshipDigests.digests.length);
await all.loadAll((p) => progress.push(p));
// 制作だけの試遊で、無関係な章詩・交流の通信を待たない。機材・内心・講評は本編とそろえる。
const previewRequests = [];
const preview = await loader(async url => {
  previewRequests.push(url);
  return fixtureFetch(url);
});
await preview.loadCraftPreviewData();
assert.equal(previewRequests.length, 8);
assert(!previewRequests.includes("../data/dialogue/chapter_poems.json"));
for (const file of ["craft_inner_voice", "ch1_tournament"]) {
  const lines = realJSON(`../data/dialogue/${file}.json`).dialogues;
  assert(lines.length);
  for (const d of lines) assert.deepEqual(preview.DB.dialogues[d.dialogue_id], all.DB.dialogues[d.dialogue_id]);
}
for (const key of ["characters", "manifest", "flavorById", "equipById", "recipes", "broadcast"]) {
  // 別々の VM の索引はプロトタイプが異なるので、データ本体を同一の領域で比較する。
  assert.deepEqual(structuredClone(preview.DB[key]), structuredClone(all.DB[key]), key);
}
const failedPreview = await loader(url => url === "../data/equipment.json" ? { ok: false, status: 404 } : fixtureFetch(url));
await assert.rejects(failedPreview.loadCraftPreviewData(), /equipment\.json: HTTP 404/);
assert.equal(Object.keys(failedPreview.DB.characters).length, 0);
console.log("[craft preview] 8 JSON files, craft dialogues and catalog, equipment error: PASS");
// The restored catalog keeps the saved vanilla ID and the lottery reward aligned.
const vanilla = all.DB.flavorById.vanilla;
assert.equal(vanilla.maker, "af");
assert.equal(vanilla.name, "アルファーヘブン バニラ");
assert.equal(vanilla.short_name, "バニラ");
assert.equal(vanilla.price, 1700);
const vanillaReward = Object.values(realJSON("../data/kuji.json").grades).flatMap(grade => grade.prizes).find(item => item.flavorId === "vanilla");
assert(vanillaReward.name.startsWith(vanilla.short_name));
for (const id of ["minto", "ageha"]) {
  for (const face of all.DB.manifest.portraits[id].faces) {
    const version = id === "ageha" || face === "normal" ? "?v=portrait-standard-20261102" : "";
    assert.equal(all.portraitInfo(id, face, "classic").src, `img/sprites/characters/${id}/chr_${id}_${face}.webp${version}`);
  }
  // 顔アイコンは会話の立ち絵と同じ画風（#2680）。現行の版は改訂の版数付き、既定は採用済みの新版。
  assert.equal(all.faceIconUrl(id, null, { style: "classic" }), `img/ui/face_icons/face_${id}.webp?v=portrait-standard-20261102`);
  assert.equal(all.faceIconUrl(id), `img/ui/face_icons/new/face_${id}.webp`);
  assert(all.allFaceIconUrls().includes(all.faceIconUrl(id)), "preload and display use the same icon URL");
}
assert.equal(all.portraitInfo("minto", "normal").style, "new");
for (const id of ["hajime", "hazime"]) {
  for (const face of [...all.DB.manifest.portraits.hajime.faces, "wink"]) {
    const expected = all.portraitInfo("hajime", face, "classic");
    assert.deepEqual(all.portraitInfo(id, face, "new"), expected);
    assert.match(expected.src, /sprites\/characters\/hajime\//);
  }
  assert.equal(all.faceIconUrl(id), "img/ui/face_icons/face_hajime.webp");
}
assert(all.allFaceIconUrls().includes(all.faceIconUrl("hajime")));
assert(!all.allFaceIconUrls().includes("img/ui/face_icons/new/face_hajime.webp"));
assert.equal(all.portraitInfo("minto", "normal").src, "img/sprites/character_variants/new/handdrawn/minto/chr_minto_normal.webp");
for (const [id, faces] of Object.entries(all.DB.manifest.handdrawnPortraits)) {
  for (const face of faces) {
    const current = all.portraitInfo(id, face);
    assert.equal(current.face, face);
    assert.ok(current.src.includes("/new/handdrawn/"), current.src);
    const previous = all.portraitInfo(id, face, "new");
    assert.ok(!previous.src.includes("/handdrawn/"));
    if (id === "hiyori" && face.startsWith("axe_rage")) assert.equal(previous.face, "office_mukii");
  }
}
assert.match(all.portraitInfo("oneesan", "smile").src, /handdrawn\/minto\/chr_minto_ura_smile\.webp$/);
assert.match(all.portraitInfo("minto", "smile", undefined, "swim").src, /handdrawn\/minto\/chr_minto_swim_smile\.webp$/);
assert.match(all.portraitInfo("mashiro", "sleep").src, /handdrawn\/mashiro\/chr_mashiro_sleep\.webp$/);
assert.match(all.portraitInfo("mashiro", "sleep", "new").src, /new\/mashiro\/chr_mashiro_sleep\.webp$/);
assert.equal(all.img("backgrounds/bg_tonari_inside_day.png"), "img/backgrounds/bg_tonari_inside_day.webp");
assert.equal(all.faceIconUrl("oneesan", null, { style: "classic" }), "img/ui/face_icons/face_minto_private.webp");
assert.equal(all.faceIconUrl("oneesan"), "img/ui/face_icons/new/face_minto_private.webp");
assert.equal(all.portraitInfo("oneesan", "normal").face, "ura_normal");
assert.equal(requests.length, bootFiles);
assert(!requests.some(path => path.endsWith("ng_mixes.json")), "廃止した配合の減点表を読まない");
assert.equal(new Set(requests).size, bootFiles);
assert(!requests.some((path) => path.endsWith("baito_events.json")), "旧バイトの接客台本は読まない（TFL63）");
for (const file of ["hiyori", "cinema", "tournament_craft", "confession", "lover_events"]) {
  assert(!requests.includes(`../data/dialogue/${file}.json`));
}
assert.equal(maximum, 8);
assert.equal(active, 0);
assert.equal(progress.length, bootFiles);
assert.equal(all.DB.loverEventsLoaded, false);
assert.equal(all.DB.dialogues.samechan_cinema_introduction, undefined);
assert.equal(all.DB.dialogues.cinema_first_screening, undefined);
assert.equal(progress.at(-1), 1);
assert(progress.every((p, i) => p > (progress[i - 1] || 0)));
// LIMEは単一の正本から、ファイル順・IDを保って一度だけ読み込む。
const limeMessages = realJSON("../data/lime_messages.json").messages;
assert.deepEqual(JSON.parse(JSON.stringify(all.DB.lime)), limeMessages);
assert.equal(new Set(all.DB.lime.map(m => m.id)).size, all.DB.lime.length);
const limeIds = Array.from(all.DB.lime, m => m.id);
const samechanOpening = limeIds.indexOf("lime_samechan_opening");
const storyLimeStart = limeIds.indexOf("lime_ch3_sumi_tokyo_settle");
const numberedLimeStart = limeIds.indexOf("L01");
assert(samechanOpening >= 0 && storyLimeStart > samechanOpening && numberedLimeStart > storyLimeStart);
assert.deepEqual(limeIds.slice(samechanOpening, storyLimeStart), [
  "lime_samechan_opening",
  "lime_outing_samechan_1", "lime_after_outing_samechan", "lime_outing_rio_1", "lime_after_outing_rio",
  "lime_outing_hiyori_1", "lime_after_outing_hiyori", "lime_hiyori_charm", "lime_hiyori_peach", "lime_hiyori_dream",
]);
// 第3〜5章の物語のLIME（東京・ドバイ・帰郷後。#2024）は L01 の直前に残る。王煙楼（龍々水煙館で交換）の9通と第5章の tonari への誘い（#4010）・太陽（FESTAで交換）の6通、
// ヌールの帰国後の時差の2通（第5章の地元・恋人だけ）もここ
assert.deepEqual(limeIds.slice(storyLimeStart, numberedLimeStart), [
  "lime_ch3_sumi_tokyo_settle", "lime_ch4_sumi_settle", "lime_ch4_tsumugi_counter", "lime_ch4_mashiro_mukai",
  "lime_ch4_ageha_melty", "lime_ch4_ayatori_stream", "lime_ch4_ayatori_steve_note", "lime_ch4_sumi_eve",
  ...["ayatori", "kumicho", "kuraudo"].flatMap(id => [`lime_ch5_${id}_title`, `lime_ch5_${id}_title_guest`]),
  ...Array.from({ length: 9 }, (_, i) => `lime_wang_0${i + 1}`), "lime_wang_tonari_visit", ...Array.from({ length: 6 }, (_, i) => `lime_taiyo_0${i + 1}`),
  "lime_noor_after_sunset", "lime_noor_missed_call", "lime_noor_noon_call", "lime_mashiro_glass_cloth",
]);
// 番号付きの増量分は番号順でひとまとまり。L21（スミさんの灰捨て）は #4823 の作り直しで廃止され、つむぎの初LIME（lime_tsumugi_first）に置き換わった。
assert.deepEqual(limeIds.slice(numberedLimeStart, numberedLimeStart + 42), Array.from({ length: 42 }, (_, i) => `L${String(i + 1 + (i >= 20 ? 1 : 0)).padStart(2, "0")}`));
assert.deepEqual(JSON.parse(JSON.stringify(all.DB.limeTemplates)), realJSON("../data/lime_messages.json").templates);
assert(limeIds.includes("lime_tsumugi_note_day5"));
assert(limeIds.includes("lime_tsumugi_note_day10"));
assert.equal(all.DB.lime.length, 245); // 博士が叩かれる夜の翌朝2（なる・王煙楼。#6376）。 第1章のサメちゃんの大会の応援1を削除（#5293。第2章で出会う）。139 + 王煙楼8・アダム2・クラウド2（好感度キャラのLIMEをそろえる）+ 太陽6（RVE03）+ 王煙楼の大会後1（RVE07）+ スティーブ×洞吹の後日1（#3468 C案）+ ヌールの帰国後の時差2 + ひよりの夢の話1（SPC11）+ 神崎・クラウドの♥3の外出の誘いと後日4（#3097） + サメちゃん・スミさん（鉄仮面さん）の第2章の後日2（#3097 PR-I） + 行き帰りの電車の小品の後日2（スミさん・つむぎ・#3097 PR-B） + 王煙楼の第5章の tonari への誘い1（#4010） + 洞吹・スティーブ・ヴォルクの♥3の外出の誘いと後日6（#3097 PR-H） + 第2〜5章の雑談60（#3097） + サメちゃんの全国大会の中継の朝と優勝の後2（#4688 案C） + ドバイ観戦後の祝辞3
assert(!all.DB.lime.some(m => m.accept_event === "__hiyori_shop__"));
assert.equal(all.DB.samechan.lime, undefined);
assert.equal(all.DB.characters.tsumugi.id, "tsumugi");
assert.equal(all.DB.baito, undefined, "旧バイトの接客台本（いつものシフト）は廃止（TFL63）");
assert(!requests.includes("data/gallery.json"), "the gallery no longer needs a separate catalog");
assert.equal(all.DB.characters.hiyori.name, "泡沫ひより");
assert.equal(all.DB.characters.hiyori.reading, "うたかた ひより");
assert.equal(all.DB.characters.ayatori.name, "洞吹 陣（ほらぶき じん）");
assert.equal(all.DB.characters.kuraudo.reading, "くらうど");
assert.equal(all.realName("ayatori"), "洞吹陣");
assert.equal(all.realName("kuraudo"), "†黒羅雨℃†");
assert.equal(all.realName("hiyori"), "ひより");
assert.equal(all.DB.characters.hiyori.age, 25);
assert.equal(all.DB.hiyori.route, undefined);
assert.equal(all.DB.dialogues.hiyori_meeting, undefined);
assert(all.DB.lover.dates.hiyori && all.DB.friends.friends.hiyori);
assert(all.portraitInfo("hiyori", "normal"));
assert(all.faceIconUrl("hiyori"));
assert.equal(all.DB.relationshipMemories.tsumugi_creature.char_id, "tsumugi");
assert(all.DB.dialogues.ch1_tsumugi_third);
assert(all.DB.dialogues.remake_midcheck);
assert.equal(all.DB.characters.uranaishi, undefined);
assert(!Object.keys(all.DB.dialogues).some(id => id.includes("fortune")));
assert(Object.keys(all.DB.choiceHints.choices).length > 0);
assert.equal(all.DB.dialogues.craft_inner_heat_watch.lines[0].speaker, "hajime");
assert(all.DB.dialogues.craft_inner_heat_watch.lines[0].text);
assert.equal(all.DB.dialogues.tournament_craft_packed_intro, undefined);
assert.equal(all.DB.dialogues.tournament_craft_care_recovered, undefined);
assert.equal(all.DB.characters.maki.display_name, "斧崎マキ");
assert.equal(all.DB.characters.sai.display_name, "六角サイ");
assert(all.DB.dialogues.venue_maki_greet.lines[0].text);
assert(all.DB.dialogues.ch1_tsumugi_bond_finale && all.DB.dialogues.ch1_rio_bond_question); // 交友の締めくくり（ch1_bonds）
assert(all.DB.friends.friends.naru.chats.length > 0); // 友人のたまのLIME（remake/data/friends.json）
assert(all.DB.manifest.backgrounds.includes("bg_tonari_inside_day.png"));
assert(all.DB.flavors.every((f) => (f.leaf || "blond") === "blond"));
// DB.flavors はローダがブロンドのみに絞るため、メーカー検証は演出用の2種を含む生データ全113種を対象にする。
const rawFlavors = realJSON("../data/flavors.json").flavors;
assert.equal(rawFlavors.length, 113);
const makerProblems = flavorMakerProblems(rawFlavors);
assert.equal(makerProblems.length, 0, `Invalid flavor makers: ${JSON.stringify(makerProblems)}`);
assert.deepEqual(flavorMakerProblems([
  { id: "missing" },
  { id: "unknown", maker: "unknown" },
  { id: "inherited_key", maker: "toString" },
  { id: "valid", maker: "fuwari" },
]), [
  { id: "missing", reason: "missing maker" },
  { id: "unknown", reason: "invalid maker: unknown" },
  { id: "inherited_key", reason: "invalid maker: toString" },
]);

// タイトル後の後段読みは同じ Promise を共有し、ひよりの全体データと台詞を公開する。
const deferred = all.loadDeferredDialogues();
assert.equal(all.loadDeferredDialogues(), deferred);
await deferred;
assert.equal(requests.length, bootFiles + 1);
assert.equal(requests.at(-1), "../data/dialogue/hiyori.json");
assert.equal(all.DB.hiyori.route.enabled, true);
assert.equal(all.DB.hiyori.route.finale.gift, "fixture_gift");
assert.equal(all.DB.hiyori.route.question.flag, "fixture_flag");
assert(all.DB.dialogues.hiyori_meeting);
assert(all.DB.dialogues.hiyori_preview_gap.lines[0].inner);
assert.equal(all.loadDeferredDialogues(), deferred);
assert.equal(requests.length, bootFiles + 1);
assert.equal(all.DB.dialogues.cinema_first_screening, undefined);
assert.equal(all.DB.dialogues.tournament_craft_packed_intro, undefined);

// 専用ローダも同じ Promise を共有し、必要な入口で完了を待てる。
const cinema = all.loadCinemaDialogue();
assert.equal(all.loadCinemaDialogue(), cinema);
const tournament = all.loadTournamentCraftDialogue();
assert.equal(all.loadTournamentCraftDialogue(), tournament);
await Promise.all([cinema, tournament]);
assert.equal(requests.length, bootFiles + 3);
assert(requests.includes("../data/dialogue/cinema.json"));
assert(requests.includes("../data/dialogue/tournament_craft.json"));
assert(all.DB.dialogues.samechan_cinema_introduction);
assert(all.DB.dialogues.cinema_first_screening);
assert.equal(all.DB.dialogues.tournament_craft_packed_intro.lines[0].speaker, "pakki");
assert(all.DB.dialogues.tournament_craft_care_recovered.lines[0].text);
assert.equal(all.loadCinemaDialogue(), cinema);
assert.equal(all.loadTournamentCraftDialogue(), tournament);
assert.equal(requests.length, bootFiles + 3);

for (const [file, method, dialogue] of [
  ["cinema", "loadCinemaDialogue", "cinema_first_screening"],
  ["tournament_craft", "loadTournamentCraftDialogue", "tournament_craft_packed_intro"],
  ["confession", "loadConfessionDialogue", "confession_mashiro"],
  ["lover_events", "loadLoverEvents", "lover_mashiro_lv1"],
]) {
  let attempts = 0;
  const retry = await loader(async (url) => {
    assert.equal(url, `../data/dialogue/${file}.json`);
    if (++attempts === 1) return { ok: false, status: 503 };
    return fixtureFetch(url);
  });
  const attempt = retry[method]();
  assert.equal(retry[method](), attempt);
  await assert.rejects(attempt, new RegExp(`${file}\\.json: HTTP 503`));
  assert.equal(retry.DB.dialogues[dialogue], undefined);
  assert.equal(retry.DB.loverEventsLoaded, false);
  await retry[method]();
  assert.equal(attempts, 2);
  assert(retry.DB.dialogues[dialogue]);
  assert.equal(retry.DB.loverEventsLoaded, file === "lover_events");
}

// 起動データは、失敗した1本だけを次の呼び出しで取り直す。読めた分は取り直さない（#6012）。
{
  const urls = [], broken = new Set(["../data/relationship_digests.json", "../data/recipes.json"]);
  const partial = await loader(async (url) => {
    urls.push(url);
    return broken.delete(url) ? { ok: false, status: 503 } : fixtureFetch(url);
  });
  await assert.rejects(partial.loadTitleData({ bonds: true }), /relationship_digests\.json: HTTP 503/);
  await partial.loadTitleData({ bonds: true });
  assert.deepEqual(urls, ["data/manifest.json", "../data/characters.json", "../data/relationship_digests.json", "../data/relationship_digests.json"]);
  await assert.rejects(partial.loadAll(), /recipes\.json: HTTP 503/);
  assert.equal(partial.DB.recipes.length, 0, "A failed load publishes no story data");
  await partial.loadAll();
  assert.equal(urls.length, bootFiles + 2, "Only the two failed files are requested twice");
  assert(partial.DB.recipes.length && partial.DB.dialogues.remake_midcheck);
}

// 後段読みの失敗はキャッシュせず、次の呼び出しで再試行できる。
let deferredAttempts = 0;
const retryDeferred = await loader(async (url) => {
  assert.equal(url, "../data/dialogue/hiyori.json");
  if (++deferredAttempts === 1) return { ok: false, status: 503 };
  return fixtureFetch(url);
});
await assert.rejects(retryDeferred.loadDeferredDialogues(), /hiyori\.json: HTTP 503/);
assert.equal(retryDeferred.DB.hiyori.route, undefined);
assert.equal(retryDeferred.DB.dialogues.hiyori_meeting, undefined);
await retryDeferred.loadDeferredDialogues();
assert.equal(deferredAttempts, 2);
assert.equal(retryDeferred.DB.hiyori.route.enabled, true);
assert(retryDeferred.DB.dialogues.hiyori_meeting);

// LIMEの素材参照は本文とlogを合わせて検証する。既存テキスト形式も受理する。
function validateLimeMedia(messages, catalog) {
  for (const thread of messages) {
    let count = 0, previousMedia = false;
    for (const line of [...(thread.messages || []), ...(thread.log || [])]) {
      if (typeof line === "string" || line.note) { previousMedia = false; continue; }
      const kinds = ["text", "stamp", "image"].filter(key => key in line);
      assert.equal(kinds.length, 1, `${thread.id}: mixed message kinds`);
      const kind = kinds[0];
      if (kind === "text") { previousMedia = false; continue; }
      const asset = catalog[line[kind]];
      assert(asset, `${thread.id}: unknown media ID`);
      assert.equal(asset.kind, kind);
      assert.equal(asset.owner, thread.sender, `${thread.id}: media owner mismatch`);
      if (line.sender) assert.equal(line.sender, thread.sender, `${thread.id}: media owner mismatch`);
      assert(!line.me, "player media is unsupported");
      assert(!previousMedia, `${thread.id}: adjacent media`);
      assert(++count <= 1, `${thread.id}: multiple media`);
      previousMedia = true;
    }
  }
}
const catalog = all.DB.manifest.limeMedia;
assert.deepEqual(JSON.parse(JSON.stringify(catalog)), realJSON("data/lime_media.json"));
assert.equal(Object.keys(catalog).length, 38);
// CI quick は画像を含まない sparse checkout のため、画像が展開されている環境でのみ実在チェックを行う
const imgDir = path.resolve(documentRoot, "img");
const hasImageTree = fs.existsSync(imgDir) && Object.values(catalog).some(asset => fs.existsSync(path.resolve(documentRoot, asset.src)));
for (const asset of Object.values(catalog)) {
  if (hasImageTree) assert(fs.existsSync(path.resolve(documentRoot, asset.src)), asset.src);
  assert(asset.alt && asset.preview);
  assert.equal(asset.width, asset.kind === "stamp" ? 320 : 960);
  assert.equal(asset.height, asset.kind === "stamp" ? 320 : 720);
}
validateLimeMedia(all.DB.lime, catalog);
const stamp = { sender: "adam", stamp: "st_adam_bless" };
for (const [lines, error] of [
  [[{ ...stamp, stamp: "missing" }], /unknown media/],
  [[{ ...stamp, sender: "naru" }], /owner mismatch/],
  [[{ ...stamp, text: "text" }], /mixed message/],
  [[stamp, "text", stamp], /multiple media/],
  [[stamp, stamp], /adjacent media/],
]) assert.throws(() => validateLimeMedia([{ id: "invalid", sender: "adam", messages: lines }], catalog), error);
validateLimeMedia([{ sender: "adam", messages: ["legacy", { text: "text" }, stamp] }], catalog);
console.log("[LIME media] catalog, files, unknown ID, owner, mixed kinds, count, adjacency: PASS");

// HTTP・通信・JSONの各失敗にはファイル名が付き、失敗の後は新しいファイルを読み始めず、DBも公開しない。
// 失敗する1本を、同時に始まった残り3本より先に返す。残りが後から終わっても次を始めないことを見る（#3500 A-18）。
const badPath = "../data/relationship_memories.json";
for (const [response, expected] of [
  [async () => ({ ok: false, status: 404 }), /relationship_memories\.json: HTTP 404/],
  [async () => { throw new TypeError("connection reset"); }, /relationship_memories\.json: connection reset/],
  [async () => ({ ok: true, status: 200, json: async () => JSON.parse("{broken") }), /relationship_memories\.json:/],
]) {
  const started = [];
  const failed = await loader(async (url) => {
    started.push(url);
    return url === badPath ? response() : pause(5).then(() => fixtureFetch(url));
  });
  await assert.rejects(failed.loadAll(), expected);
  await pause(20); // 同時に始まった残りのリクエストを終わらせる
  assert.equal(started.length, 8);
  assert.equal(Object.keys(failed.DB.characters).length, 0);
  assert.equal(Object.keys(failed.DB.dialogues).length, 0);
}

// 応答前の停止と、HTTP 200後の本文受信の停止をともに15秒で中断する。
// 時計だけを早め、AbortSignalによる中断と本番のエラー処理はそのまま通す。
for (const phase of ["headers", "body"]) {
  const scheduled = [], pending = new Set(), started = [];
  let aborted = false;
  const timers = {
    setTimeout(fn, ms) {
      scheduled.push(ms);
      const handle = setTimeout(() => { pending.delete(handle); fn(); }, 15);
      pending.add(handle);
      return handle;
    },
    clearTimeout(handle) { pending.delete(handle); clearTimeout(handle); },
  };
  const stalled = await loader(async (url, { signal }) => {
    started.push(url);
    if (url !== badPath) return fixtureFetch(url);
    const waitForAbort = () => new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => {
        aborted = true;
        reject(new DOMException("Request aborted", "AbortError"));
      }, { once: true });
    });
    return phase === "headers" ? waitForAbort() : { ok: true, status: 200, json: waitForAbort };
  }, timers);
  await assert.rejects(stalled.loadAll(), /relationship_memories\.json: .*15秒.*タイムアウト/);
  // 1本が止まっても、残りは同時4本の枠で読み進める（組ごとの全員待ちをしない）。中断の後は新しく始めない（#3500 A-18）。
  const startedAtFailure = started.length;
  await pause(50); // 中断の時点で読んでいた残りを終わらせる
  assert(aborted, `${phase} was not aborted`);
  assert(scheduled.every((ms) => ms === 15000));
  assert.equal(pending.size, 0);
  assert(startedAtFailure > 4, `${phase}: the stalled file held back the others (${startedAtFailure} started)`);
  assert.equal(started.length, startedAtFailure);
}

console.log(`[remake data] ${bootFiles} boot JSON files, deferred dialogues and retry, max 8 requests, venue hosts, progress, HTTP/network/JSON errors, headers/body timeout: PASS`);

assert.equal(all.DB.limeTemplates.sumi_baito.accept_reply.stamp, "st_sumi_ack");
assert.equal(all.DB.limeTemplates.sumi_baito.reasons.length, 3);
assert(!all.DB.lime.some(m => m.accept_event === "__sumi_baito__"));

assert.deepEqual(Object.keys(all.DB.limeTemplates.temporary_closure_preface).sort(), ["adam", "fallback", "kumicho", "minto", "naru"]); // kumicho: ♥3の外出の誘い（#3097）
