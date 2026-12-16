// VNエンジンの堅牢化（#1362）と scoreStep の入力防御（#1364）の回帰テスト。
// 実モジュールのソースを vm で読み、依存は SyntheticModule で差し替える（vn_cg_lifetime.mjs と同じ方式）。
// ブラウザも素材も使わない。エンジン内部へは末尾に足す port 経由でのみ触る。
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const engineSource = readFileSync(new URL("../js/vn/engine.js", import.meta.url), "utf8");
const sessionSource = readFileSync(new URL("../js/craft/session.js", import.meta.url), "utf8");

let failures = 0;
function check(name, fn) {
  try { fn(); console.log("PASS", name); }
  catch (e) { failures++; console.log("FAIL", name, e.message); }
}

async function loadModule(source, portSource, overrides, globals = {}) {
  const context = vm.createContext({ console, setTimeout, clearTimeout, setInterval, clearInterval, performance, ...globals });
  const modules = new Map();
  const mod = new vm.SourceTextModule(source + portSource, { context });
  await mod.link(async (specifier) => {
    if (modules.has(specifier)) return modules.get(specifier);
    const imports = [...source.matchAll(/import\s*\{([^}]+)\}\s*from\s*"([^"]+)"/g)]
      .filter((m) => m[2] === specifier)
      .flatMap((m) => m[1].split(",").map((n) => n.trim()));
    const dep = new vm.SyntheticModule(imports, function () {
      for (const name of imports) this.setExport(name, overrides[name] ?? (() => {}));
    }, { context });
    modules.set(specifier, dep);
    return dep;
  });
  await mod.evaluate();
  return mod.namespace;
}

// ---------------- VNエンジン（#1362） ----------------
const affinityCalls = [];
const vnState = { stats: {}, money: 0, flags: {}, met: {}, contacts: [] };
const vnDb = {
  dialogues: {
    jump_target: { dialogue_id: "jump_target", lines: [{ text: "jumped" }], branches: {}, metadata: {} },
  },
  flavorById: {},
};
const nameData = await import("../js/core/data.js");
nameData.DB.characters = Object.fromEntries(JSON.parse(readFileSync(new URL("../../data/characters.json", import.meta.url), "utf8")).map(c => [c.id, c]));
const vn = await loadModule(engineSource, `
export const robustPort = { handleCondition, jumpTo, lineDisplayName, getVnWarnings, clearVnWarnings, hooks, dialogueAffinity, completeDialogueAffinity, affinityMetBefore, applyLine, applyCue,
  setRunning: (r) => { running = r; }, getRunning: () => running };
`, { gainAffinity: (...args) => affinityCalls.push(args), state: vnState, DB: vnDb, config: {}, displayName: nameData.displayName, STAT_EN: {}, affinityLevel: () => 0, tournamentFinished: () => false, basicsExperienced: () => false });
const port = vn.robustPort;

{
  const session = new Map();
  let auto = "current AUTO";
  const freshPage = async () => {
    let hide, replace;
    const engine = await loadModule(engineSource, "", {
      on: (event, callback) => { assert.equal(event, "state-replaced"); replace = callback; },
      currentAutoSaveSource: () => auto,
    }, {
      window: { addEventListener(event, callback) { assert.equal(event, "pagehide"); hide = callback; } },
      sessionStorage: {
        setItem: (key, value) => session.set(key, value),
        getItem: key => session.get(key) ?? null,
        removeItem: key => session.delete(key),
      },
    });
    engine.enableLogReload();
    return { lines: engine.backlog(), hide, replace };
  };
  check("LOG: 同じ保存データだけをページ再読込後に復元し、別データと新規開始では消す", () => {
    assert.equal(typeof vn.enableLogReload, "function");
  });
  if (typeof vn.enableLogReload === "function") {
    const current = await freshPage();
    const reopened = await freshPage();
    check("LOG: AUTOと手動の保存原文、上書きされた枠、消費済みの一時記録", () => {
      const line = { name: "", text: "本編の行" };
      current.replace({ sourceRaw: "original manual" });
      current.lines.push(line);
      current.replace({ sourceRaw: "original manual", previousAutoRaw: auto });
      assert.equal(current.lines[0], line);
      current.hide();
      reopened.replace({ sourceRaw: auto, autoResume: true });
      assert.equal(reopened.lines[0]?.text, line.text);
      reopened.replace({ sourceRaw: "original manual", previousAutoRaw: auto });
      assert.equal(reopened.lines[0]?.text, line.text);
      assert.equal(session.size, 0);
      reopened.replace({ sourceRaw: "overwritten manual", previousAutoRaw: auto });
      assert.equal(reopened.lines.length, 0);
      current.hide();
      reopened.replace({ sourceRaw: "different AUTO" });
      assert.equal(reopened.lines.length, 0);
      current.hide();
      reopened.replace({ sourceRaw: null });
      reopened.replace({ sourceRaw: auto });
      assert.equal(reopened.lines.length, 0);
      current.replace({ sourceRaw: null });
      auto = null;
      current.lines.push({ text: "未保存" });
      current.hide();
      assert.equal(session.size, 0);
    });
  }
}

function fakeRunning(known = []) {
  return {
    id: "root_dlg", currentId: "root_dlg", assetWait: new AbortController(),
    dlg: { dialogue_id: "root_dlg", lines: [], branches: {}, metadata: {} },
    owner: vnState, metAtStart: { ...vnState.met }, metBefore: port.affinityMetBefore(known), affinityKnown: new Set(known), encountered: new Set(), firstAffinity: new Set(),
    queue: [], branches: { yes: [{ text: "YES" }], no: [{ text: "NO" }] },
    visited: ["root_dlg"], slots: {}, context: null,
  };
}
function condition(line) {
  const r = fakeRunning();
  port.setRunning(r);
  port.handleCondition(line);
  return r;
}
const hasWarning = (kind, detail) => port.getVnWarnings().some((w) => w.kind === kind && w.detail === detail);

check("flag_count: 数値の閾値0を保持する（0 >= 0 で true）", () => {
  vnState.flags = { f: 0 };
  const r = condition({ condition_type: "flag_count", flag: "f", threshold: 0, next_true: "yes", next_false: "no" });
  assert.equal(r.queue[0]?.text, "YES");
});
check("flag_count: 文字列の閾値 '0' も同じ結果になる", () => {
  vnState.flags = { f: 0 };
  const r = condition({ condition_type: "flag_count", flag: "f", threshold: "0", next_true: "yes", next_false: "no" });
  assert.equal(r.queue[0]?.text, "YES");
});
check("flag_count: 閾値省略時は従来どおり既定1", () => {
  vnState.flags = { f: 0 };
  const r = condition({ condition_type: "flag_count", flag: "f", next_true: "yes", next_false: "no" });
  assert.equal(r.queue[0]?.text, "NO");
});
check("flag_count: 通常の閾値比較は変えない", () => {
  vnState.flags = { f: 2 };
  assert.equal(condition({ condition_type: "flag_count", flag: "f", threshold: 2, next_true: "yes", next_false: "no" }).queue[0]?.text, "YES");
  vnState.flags = { f: 1 };
  assert.equal(condition({ condition_type: "flag_count", flag: "f", threshold: 2, next_true: "yes", next_false: "no" }).queue[0]?.text, "NO");
});
check("contact: 連絡先（配列／フラグ／固有会話の消化数）を読むだけで判定し、保存値は書き換えない（#2818）", () => {
  const line = { condition_type: "contact", char_id: "minto", threshold: 1, next_true: "yes", next_false: "no" };
  const saved = { flags: vnState.flags, contacts: vnState.contacts, story: vnState.story };
  vnState.flags = {}; vnState.contacts = []; vnState.story = {};
  assert.equal(condition(line).queue[0]?.text, "NO");
  vnState.story = { minto: 1 };
  assert.equal(condition(line).queue[0]?.text, "YES");
  vnState.story = {}; vnState.flags = { _lime_contact_minto: true };
  assert.equal(condition(line).queue[0]?.text, "YES");
  vnState.flags = {}; vnState.contacts = ["minto"];
  assert.equal(condition(line).queue[0]?.text, "YES");
  vnState.contacts = ["naru"];
  assert.equal(condition(line).queue[0]?.text, "NO");
  assert.deepEqual(vnState.contacts, ["naru"]);
  Object.assign(vnState, saved);
});
check("未知の条件タイプ（フックなし）は false 扱い＋警告を集約する", () => {
  port.clearVnWarnings();
  const line = { condition_type: "mystery_kind", next_true: "yes", next_false: "no" };
  assert.equal(condition(line).queue[0]?.text, "NO");
  assert.ok(hasWarning("condition-unknown", "mystery_kind"));
  condition(line); // 同じ警告は重複させない
  assert.equal(port.getVnWarnings().filter((w) => w.kind === "condition-unknown").length, 1);
});
check("未知の条件タイプ: フックが undefined を返したら警告、値を返したら従う", () => {
  port.clearVnWarnings();
  port.hooks.evalCondition = () => undefined;
  assert.equal(condition({ condition_type: "custom_kind", next_true: "yes", next_false: "no" }).queue[0]?.text, "NO");
  assert.ok(hasWarning("condition-unknown", "custom_kind"));
  port.hooks.evalCondition = () => true;
  assert.equal(condition({ condition_type: "custom_kind", next_true: "yes", next_false: "no" }).queue[0]?.text, "YES");
  port.hooks.evalCondition = null;
});
check("解決できない分岐キーは警告する（黙って素通りしない）", () => {
  port.clearVnWarnings();
  vnState.flags = { x: true };
  const r = condition({ condition_type: "flag", flag: "x", next_true: "missing_key" });
  assert.equal(r.queue.length, 0);
  assert.ok(hasWarning("branch-unresolved", "missing_key"));
});
check("jumpTo: 存在しない台本は警告して何もしない", () => {
  port.clearVnWarnings();
  port.setRunning(fakeRunning());
  assert.equal(port.jumpTo("no_such_dlg"), undefined);
  assert.ok(hasWarning("jump-target-missing", "no_such_dlg"));
});
check("jumpTo: currentId を jump 先へ引き継ぎ、開始台本の id は残す", () => {
  const r = fakeRunning();
  port.setRunning(r);
  assert.equal(port.jumpTo("jump_target"), false); // 背景指定なし
  assert.equal(r.currentId, "jump_target");
  assert.equal(r.id, "root_dlg");
  assert.deepEqual(r.visited, ["root_dlg", "jump_target"]);
  assert.equal(r.queue[0]?.text, "jumped");
});

check("前夜の初対面ごっこは、指定した行だけ三人の名札を伏せる", () => {
  const r = fakeRunning();
  vnState.met = { hajime: true, mashiro: true, ayatori: true }; vnState.flags = {};
  for (const speaker of ["hajime", "mashiro", "ayatori"]) {
    const name = port.lineDisplayName({ speaker }, r);
    assert.ok(name && name !== "？？？");
    assert.equal(port.lineDisplayName({ speaker, hide_name: true }, r), "？？？");
    assert.equal(port.lineDisplayName({ speaker }, r), name);
  }
  assert.equal(port.lineDisplayName({ speaker: "", hide_name: true }, r), "");
});

check("LIMEの名前表示: 明示metadataだけを使い、既存の公私名・未知名・声を保つ", () => {
  const r = fakeRunning(); r.dlg.metadata.contact_channel = "lime";
  vnState.met = { naru: true, minto: true }; vnState.flags = {};
  assert.equal(port.lineDisplayName({ speaker: "naru" }, r), "なる（LIME）");
  assert.equal(port.lineDisplayName({ speaker: "adam" }, r), "？？？（LIME）");
  assert.equal(port.lineDisplayName({ speaker: "minto" }, r), "みんと（LIME）");
  vnState.flags._minto_name_known = true;
  assert.equal(port.lineDisplayName({ speaker: "minto" }, r), "みんと（LIME）");
  r.context = "private";
  assert.equal(port.lineDisplayName({ speaker: "minto" }, r), `${nameData.DB.characters.minto.private_name}（LIME）`);
  assert.equal(port.lineDisplayName({ speaker: "samechan", voice: "korochan" }, r), "コロちゃん（LIME）");
  assert.equal(port.lineDisplayName({ speaker: "" }, r), "");
  delete r.dlg.metadata.contact_channel; r.id = r.currentId = "filename_lime";
  assert.equal(port.lineDisplayName({ speaker: "naru" }, r), "なる", "IDの字面では経路を推測しない");
});

check("LIMEの名前表示: jump先のmetadataへ切り替わり、対面へ持ち越さない", () => {
  const r = fakeRunning(); r.dlg.metadata.contact_channel = "lime";
  port.setRunning(r); port.jumpTo("jump_target");
  assert.equal(port.lineDisplayName({ speaker: "naru" }, r), "なる");
  vnDb.dialogues.jump_target.metadata.contact_channel = "lime";
  assert.equal(port.lineDisplayName({ speaker: "naru" }, r), "なる（LIME）");
  delete vnDb.dialogues.jump_target.metadata.contact_channel;
});

check("初対面: 行・選択肢・好感度キュー・metadataは読了時の♥1一回へ集約", () => {
  affinityCalls.length=0;vnState.met={};const r=fakeRunning();port.setRunning(r);
  port.applyLine({affinity:{naru:2}});port.hooks.contextChar='naru';port.applyCue({'好感度':3});
  r.dlg.metadata.add_affinity={naru:2};vnState.met.naru=true;
  assert.equal(affinityCalls.length,0,'initial line/choice cannot commit before completion');
  port.completeDialogueAffinity(r);
  assert.equal(affinityCalls.length,1);assert.deepEqual(affinityCalls[0].slice(0,2),['naru',1]);assert.equal(affinityCalls[0][2].firstMeeting,true);
});
check("初対面: 名乗りのみでも♥1、主人公は対象外、既知の同席者には通常報酬", () => {
  affinityCalls.length=0;vnState.met={adam:true};const r=fakeRunning();port.setRunning(r);
  vnState.met.minto=true;vnState.met.hajime=true;r.dlg.metadata.add_affinity={adam:1};
  port.completeDialogueAffinity(r);
  assert.equal(affinityCalls.length,2);
  assert.deepEqual(affinityCalls[0].slice(0,2),['adam',6]);
  assert.equal(affinityCalls[0][2].dialogueEnd, r.assetWait.signal);
  assert.equal(affinityCalls[0][2].remote, false);
  assert.equal(affinityCalls[1][0],'minto');
});
check("対面以外のLIME・恋人の私的報酬・旧stateの読了を初対面報酬へ変換しない", () => {
  affinityCalls.length=0;vnState.met={};const r=fakeRunning();r.dlg.metadata.contact_channel='lime';r.dlg.metadata.add_affinity={naru:1};
  port.completeDialogueAffinity(r);assert.equal(affinityCalls[0][0],'naru');assert.equal(affinityCalls[0][1],6);assert.equal(affinityCalls[0][2].remote,true);
  affinityCalls.length=0;delete r.dlg.metadata.contact_channel;vnState.lovers=['naru'];
  port.completeDialogueAffinity(r);
  assert.equal(affinityCalls.length,1);
  assert.deepEqual(affinityCalls[0].slice(0,2),['naru',6]);
  assert.equal(affinityCalls[0][2].dialogueEnd, r.assetWait.signal);
  assert.equal(affinityCalls[0][2].remote, false);
  vnState.lovers=[];
  affinityCalls.length=0;r.owner={};port.completeDialogueAffinity(r);assert.equal(affinityCalls.length,0);
});

check("中断した初対面pendingは無関係な相手の会話では精算せず、本人と再開した時だけ精算", () => {
  affinityCalls.length=0;vnState.met={naru:true,sumi:true};vnState.flags={_affinity_first_meeting_pending_naru:true};
  const r=fakeRunning();r.encountered.add('sumi');port.completeDialogueAffinity(r);
  assert.equal(affinityCalls.length,0);assert.equal(vnState.flags._affinity_first_meeting_pending_naru,true);
  r.encountered.add('naru');port.completeDialogueAffinity(r);
  assert.equal(affinityCalls.length,1);assert.equal(affinityCalls[0][0],'naru');assert.equal(affinityCalls[0][2].firstMeeting,true);
  affinityCalls.length=0;r.dlg.metadata.contact_channel='lime';r.dlg.metadata.add_affinity={naru:1};
  port.completeDialogueAffinity(r);assert.equal(affinityCalls.length,1);assert.equal(affinityCalls[0][1],6);assert.equal(affinityCalls[0][2].remote,true);
  vnState.flags={};
});

check("章で保証された既知は台詞分岐を変えず、面識欠損の修復を初対面へ戻さない", () => {
  affinityCalls.length=0;vnState.met={};vnState.flags={_affinity_first_meeting_pending_dr_charcoal:true};
  const r=fakeRunning(['dr_charcoal']);
  assert.equal(vnState.met.dr_charcoal,undefined,'the existing doctor_first recognition branch stays available');
  assert.equal(r.metBefore.dr_charcoal,true);vnState.met.dr_charcoal=true;r.encountered.add('dr_charcoal');
  port.completeDialogueAffinity(r);assert.equal(affinityCalls.length,0);
  const unrelated=fakeRunning();unrelated.encountered.add('sumi');port.completeDialogueAffinity(unrelated);
  assert.equal(affinityCalls.length,0);
  assert.match(engineSource,/markMet\(m\[1\], \{ known: r\.affinityKnown\.has\(m\[1\]\) \}\)/);
  vnState.flags={};
});

// ---------------- scoreStep（#1364） ----------------
const craft = await loadModule(sessionSource, `
export const robustPort = { scoreStep };
`, { state: { chapter: 1, flags: {}, flavorMastery: {}, equip: {}, day: 1 }, rand: () => 0 });
const scoreStep = craft.robustPort.scoreStep;
const freshCs = () => ({ arcade: { total: 0, parts: {} } });

check("scoreStep: 通常の工程点は従来どおり（穴あけ100点で20000）", () => {
  const cs = freshCs();
  assert.equal(scoreStep(cs, "holes", 100), 20000);
  assert.equal(scoreStep(cs, "mix", 50), 20000 + 2500);
});
check("scoreStep: 100を超える点は100に丸める", () => {
  const cs = freshCs();
  scoreStep(cs, "holes", 101);
  assert.equal(cs.arcade.parts.holes, 20000);
  scoreStep(cs, "heat", 100000);
  assert.equal(cs.arcade.parts.heat, 20000);
});
check("scoreStep: Infinity / NaN は 0 として扱い、記録へ伝播させない", () => {
  const cs = freshCs();
  scoreStep(cs, "holes", Infinity);
  assert.equal(cs.arcade.parts.holes, 0);
  scoreStep(cs, "steam", NaN);
  assert.equal(cs.arcade.parts.steam, 0);
  assert.ok(Number.isFinite(cs.arcade.total));
});
check("scoreStep: 負数と undefined は従来どおり 0", () => {
  const cs = freshCs();
  scoreStep(cs, "pull", -30);
  assert.equal(cs.arcade.parts.pull, 0);
  scoreStep(cs, "pull", undefined);
  assert.equal(cs.arcade.parts.pull, 0);
});


// #2446: 本名は身分証ではなく本人の名乗りで知る。正体既知/未知・旧セーブの全経路を読む。
check("みんとの名乗りは正体の既読に依存せず、名前欄は本人が名乗った後だけ", () => {
  const scenes = JSON.parse(readFileSync(new URL("../../data/dialogue/ch1_minto.json", import.meta.url), "utf8")).dialogues;
  const all = Array.isArray(scenes) ? scenes : Object.values(scenes);
  function readScene(id, flags) {
    vnState.flags = { ...flags };
    const dlg = all.find(d => d.dialogue_id === id);
    assert(dlg, id);
    const r = { ...fakeRunning(), dlg, context: dlg.metadata?.private_scene ? "private" : null, branches: dlg.branches || {}, queue: [...dlg.lines] };
    const seen = [];
    port.setRunning(r);
    while (r.queue.length) {
      const line = r.queue.shift();
      if (line.type === "condition") port.handleCondition(line);
      else if (line.type === "set_flag") vnState.flags[line.flag] = true;
      else if (line.text) seen.push({ text: line.text, name: port.lineDisplayName(line, r) });
    }
    return seen;
  }
  for (const known of [false, true]) for (const checked of [false, true]) {
    const seen = readScene("ch1_minto_fifth", { _minto_identity_revealed: known, _oneesan_id_checked: checked });
    const intro = seen.findIndex(line => line.text.includes("名前は、木成頼栞"));
    assert(intro >= 0);
    assert(seen.slice(0, intro + 1).every(line => !line.name?.includes("栞")));
    assert(!seen.some(line => /身分証で|名前は、あの時見てた/.test(line.text)));
    assert.equal(vnState.flags._minto_name_known, true);
    assert(seen.slice(intro + 1).some(line => line.name === "栞"));
  }
  for (const known of [false, true]) {
    const seen = readScene("ch1_minto_private_1", { _minto_name_known: known });
    assert.equal(seen.some(line => line.text.includes("私、木成頼栞")), !known);
    assert.equal(vnState.flags._minto_name_known, true);
  }
});

process.exitCode = failures ? 1 : 0;
