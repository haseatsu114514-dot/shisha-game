// 関係の表示は、実際の回答・読了・交際から組み立てる。表示だけで保存データを補わない。
import { DB, loadConfessionDialogue, loadLoverEvents } from "../core/data.js";
import { state } from "../core/state.js";
import { affinityLevel, affinityGateWaiting } from "../core/stats.js";
import { bondQuestion, bondFinale, BOND_FINALES, questionVisitDue, finaleDue, finaleHeart, settledFriend, finaleReachable, beforeTokyoDeparture,
  hiyoriQuestionReady } from "./bonds.js";
import { romanceRouteOpen, romanceRouteEligible, confessionHeld, loverMilestoneDue } from "./romance.js";
import { mashiroTimeSpentToday } from "../chapters/mashiro-time.js";
import { chapterTalkDue, afterChapterVisitDue, naruRiftActive, hasContact } from "./spots.js";
import { bondAfterNext } from "../core/bond-after.js";
import { dubaiTripStatus } from "../chapters/ch5-travel.js";
import { noorCallId } from "../chapters/ch5-noor-calls.js";
import { hiyoriFinaleReady, hiyoriEventStatus } from "../core/hiyori-route.js";
import { shisharkOpen } from "../core/affinity-stages.js";

const meetingPlace = {
  sumi: "tonari", tsumugi: "tonari", naru: "KEMURIYA", adam: "EDEN",
  rio: "夜のDr.fookahの2階", minto: "PEPPERMINT", hiyori: "tonari", samechan: "SHISHARK", ageha: "MELTY PUFF",
  kumicho: "侠煙堂", kuraudo: "貴方ノ為ノ此ノ煙。", mashiro: "mukai", ayatori: "煙幕", noor: "カフェ・オアシス", steve: "Smoke & Glory",
  volk: "鉄の煙", master_hookah: "龍々水煙館", da_silva: "シェイクの屋敷の中庭", sheikh: "シェイクの屋敷",
};
const summary = (kind, label, hint) => ({ kind, label, hint });
// 句点で終わる店名（貴方ノ為ノ此ノ煙。）は、人物ヒントで助詞をつなぐ前に括り、句点と助詞の重なりを避ける（#5592）。
const placeName = id => { const place = meetingPlace[id] || ""; return place.endsWith("。") ? `「${place}」` : place; };

function confessionStatusOpen(id) {
  // 取得前は締めくくりの最終質問があるルートを、実際の回答から案内する。
  return romanceRouteOpen(id) || (!DB.confessionDialogueLoaded && !!bondFinale(id)?.question && romanceRouteEligible(id));
}

export function prepareRelationshipStatus() {
  const candidates = DB.confessionDialogueLoaded ? []
    : Object.keys(state.finales || {}).filter(id => state.met[id] && romanceRouteEligible(id) && !romanceRouteOpen(id));
  // ましろの節目の残りは lover_events を読まないと後編まで含めて確定できない（#5622）。
  const mashiroLover = !DB.loverEventsLoaded && (state.lovers || []).includes("mashiro");
  if (!candidates.length && !mashiroLover) return null;
  const before = candidates.map(id => [id, confessionStatusOpen(id)]);
  const beforeMashiro = mashiroLover ? mashiroMilestonePending() : null;
  const loads = [];
  if (candidates.length) loads.push(loadConfessionDialogue());
  if (mashiroLover) loads.push(loadLoverEvents());
  return Promise.allSettled(loads).then(() =>
    before.some(([id, wasOpen]) => wasOpen !== confessionStatusOpen(id))
    || (mashiroLover && beforeMashiro !== mashiroMilestonePending()));
}

// 段階の仕組み（♥3で方向を選ぶ・♥5で特別なイベントと贈り物）は人間関係タブの全体ガイドに一度だけ置く。
// ここでは次の一手だけを示し、各人の行では反復しない。
function finaleHint(id) {
  const def = bondFinale(id);
  const plan = appointment(id);
  if (plan) return plan;
  if (id === "minto" && state.chapter === 5) {
    if (!state.flags._ch5_shop_talks?.minto || (state.story?.minto || 0) < 5) return "PEPPERMINTに通って、まだ聞いていない話を聞こう。";
    if (!state.flags._minto_name_known) return "地元でLIMEを確認しよう。私服で会う約束の続きがある。";
    if (state.story?.minto === 5) return "夜、PEPPERMINTで話の続きを聞こう。";
  }
  if (finaleDue(id)) {
    if (id === "sumi") return "昼からtonariのシフトに入ると、閉店後に話せる。";
    if (id === "hiyori" && state.chapter === 5) return HIYORI_CH5_SEAT + "、特別なイベントへ。";
    if (afterChapterVisitDue(id) || chapterTalkDue(id)) return `${placeName(id)}で、まず今の章の話を聞こう。`;
    if (def.invite) return "LIMEの私的な約束で、特別なイベントへ。";
    return `${def.night ? "夜、" : "次に"}${placeName(id) || "いつもの場所"}で会うと、特別なイベントへ。`;
  }
  if (state.chapter === 5 && def?.homeDialogue) return `${placeName(id)}で、まず帰国後の話を聞こう。`;
  // 章や滞在地域が違うときは、次の来店を約束しない。
  if (!finaleReachable(id)) return "";
  if (id === "tsumugi" && state.chapter === 1 && state.day < 12 && !state.flags._tsumugi_contest_submitted) {
    return "つむぎの課題の提出を見届けよう。特別なイベントは、その後に。";
  }
  if (id === "minto" && !(state.flags._minto_identity_revealed && state.flags._minto_name_known)) {
    return "LIMEの私的な約束で、仕事を離れた彼女と話そう。";
  }
  if (id === "rio" && state.chapter === 1 && state.story?.rio === 4) {
    return "配合は任意。ローズとライチはDr.fookahの1階で買える。話の続きは夜の2階で。";
  }
  if (id === "rio" && state.chapter <= 2) {
    return "地元のDr.fookahで、凛想がいる夜に2階へ。話を重ねると、特別なイベントへ。";
  }
  return "まだ聞いていない話を進めよう。個別の交流が揃うと、特別なイベントへ。";
}

/** その人との直近の思い出（実際に読んだ交流の記憶）を一つ返す。無ければ null。 */
export function recentMemoryEcho(id) {
  const ids = Array.isArray(state.relationshipMemories) ? state.relationshipMemories : [];
  for (let i = ids.length - 1; i >= 0; i--) {
    const memory = DB.relationshipMemories[ids[i]];
    if (memory && memory.char_id === id) return memory.echo;
  }
  return null;
}

// 実際に会える場所や次に来る連絡だけを伝える。未読を読む・連絡先を追加する操作はしない。
function appointment(id) {
  const pending = state.pendingInvite;
  if (pending?.sender === id && (pending.day ?? state.day) === state.day)
    return pending.afterClose ? "今夜、閉店後に会う約束をしている。仕事を選ばなくても自動で会いに行く。" : pending.slot === 1 ? "今夜、会う約束をしている。" : "今日の昼に会う約束をしている。";
  if (state.inbox?.some(i => !i.done && i.msg?.sender === id && i.msg.type === "invitation" && i.day === state.day))
    return "今日の誘いが届いている。LIMEで返事をしよう。";
  return "";
}

// ましろの節目が残っている日は、同日に過ごした後でも mukai の枠が開く（chapters/mashiro-time.js の例外）。
// 節目の台本が未読込の間は「節目なし」と断定できないため、既読と絆の段から残っている可能性を見る。
// 後編（_b）も節目の一つ（loverMilestoneDue と同じ並び）。ましろの後編は Lv2〜Lv4 にある（lover_events.json）。
// 未読込の間は後編の既読も数え、読み込み後は loverMilestoneDue の判定で確定する（#5622）。
function mashiroMilestonePending() {
  if (DB.loverEventsLoaded) return !!loverMilestoneDue("mashiro");
  const seen = state.loverEventsSeen || [];
  const level = Math.min(5, state.loveLevel?.mashiro || 0);
  for (let n = 1; n <= level; n++) {
    if (!seen.includes(`lover_mashiro_lv${n}`)) return true;
    if (n >= 2 && n <= 4 && !seen.includes(`lover_mashiro_lv${n}_b`)) return true;
  }
  return false;
}

function loverHint(id) {
  if (state.flags._story_shuraba_unresolved) return "今は、一人ずつ話し直そう。";
  const plan = appointment(id);
  if (plan) return plan;
  const here = state.flags._ch2_region || "home";
  if (id === "mashiro") {
    if (here === "tokyo") return mashiroTimeSpentToday(state) && !mashiroMilestonePending()
      ? "今日は一緒に過ごした。また別の日にmukaiで。"
      : "mukaiに入ると、二人の時間を過ごせる。";
    // 移動手段は滞在地で違う（ドバイからは飛行機、地元からは配送便）ため、手段を断定しない（#5592）。
    return state.chapter === 5 ? "東京のmukaiに入ると、二人の時間を過ごせる。" : "東京のmukaiでまた会える。";
  }
  if (id === "noor") {
    if (here === "dubai") return "砂丘に出かけて、二人で過ごそう。";
    if (state.chapter === 5 && here === "home") {
      if (state.slot === 0 && noorCallId(state)) return "今日の昼、自宅で休むとテレビ電話が届く。";
      if (noorCallId(state, { night: true })) return "今夜、自宅で休むとテレビ電話が届く。";
      return "自宅で休むと、時々テレビ電話が届く。";
    }
    return "ドバイでまた会える。離れている間はLIMEで話そう。";
  }
  if (state.chapter === 3 || state.chapter === 4) return "遠出の間はLIMEや、旅先での約束を確かめよう。";
  if (here === "tokyo" || here === "dubai") return "地元に帰ると、デートの約束ができる。";
  if (id === "minto" && !state.limeRead?.includes("_lover_private_account_minto")) return "まずは私用のLIMEに届く、栞さんからの挨拶を読もう。";
  if (id === "rio" && state.chapter <= 2 && !state.loverEventsSeen?.includes("lover_rio_lv1"))
    return "初デートの約束はLIMEで。今は自分から誘えない。夜の予定が空いている日の朝に、凛想からの誘いを待とう。";
  if (id !== "samechan" && !state.loverEventsSeen?.includes(`lover_${id}_lv1`))
    return state.chapter === 5 ? "初デートの約束はLIMEで。「こちらから誘う」も確認しよう。" : "初デートの約束はLIMEで。最初の誘いを待とう。";
  return state.chapter === 5 ? "LIMEの「こちらから誘う」で、デートに誘える日がある。" : "次のデートの誘いはLIMEに届く。";
}

const contactKnown = id => hasContact(id, { remember: false });

function friendHint(id) {
  const plan = appointment(id);
  if (plan) return plan;
  const here = state.flags._ch2_region || "home";
  if (id === "sheikh") {
    if (here === "dubai") return "滞在中はシェイクの屋敷で会える。帰国の2日後には、また手紙が届く。";
    const trip = dubaiTripStatus(state);
    return trip.daysLeft ? `次の手紙は${trip.daysLeft === 1 ? "明日" : "2日後"}に届く。往復の切符も一緒だ。`
      : "手紙の切符でドバイへ。シェイクの屋敷で話せる。";
  }
  if (id === "da_silva") return "ドバイのシェイクの屋敷の中庭で会える。";
  if (id === "noor") return "ドバイのカフェ・オアシスで会える。";
  if (id === "master_hookah" && state.chapter === 4) return "ドバイの龍々水煙館で話せる。";
  if (id === "master_hookah" && state.chapter === 5) {
    const came = state.inbox?.some(i => (i.originId || i.msg?.origin_id || i.id) === "lime_wang_tonari_visit" && i.completed);
    return came ? "tonariで「王煙楼に電話する」を選べる。" : "来日の誘いが届いたら、LIMEで返事をしよう。";
  }
  if (["mashiro", "ayatori", "steve", "volk"].includes(id)) return `東京の${placeName(id)}でまた会える。`;
  if (id === "naru" && state.chapter < 5 && naruRiftActive(state))
    return here === "dubai" ? "宿のロビーで「なると会う」を選べる。" : "次の再会は物語の中で。";
  if (here === "tokyo" || here === "dubai") return "地元に戻ったら、また会いに行こう。";
  if (id === "sumi") return "昼からtonariのシフトに入ると、閉店後に話せる。";
  if (id === "hiyori") return state.chapter === 5 ? "夜のtonariで「ひよりと相席する」を選べる。" : "tonariや、LIMEの約束でまた会える。";
  if (id === "tsumugi") return "tonariにいる日に、お客さんとして一服しよう。";
  const place = placeName(id);
  const invite = state.chapter === 5 && contactKnown(id) && DB.friends?.friends?.[id]?.invite;
  if (place && bondAfterNext(state, id)?.kind === "story")
    return `${place}で、まだ聞いていない話がある。${invite ? "LIMEから一服にも誘える。" : ""}`;
  if (invite) return "LIMEの「こちらから誘う」で、一緒に一服できる。";
  return "お店やLIMEで、これからも交流できる。";
}

// 第5章では昔の来店イベントを読めない通い店もある。期限後に古い問いや告白を案内しない。
// 凛想とサメちゃんは第5章も店で続きを読める（RMC02）。
// あげはは第5章のMELTY PUFFで、♥3の問いと告白の続きを読める（RMC03。chapters/ch5-shops.js）。
// ましろは第5章の東京の mukai で、問い・締めくくり・休日のお茶の続きを読める（RMC05。chapters/ch5-tokyo.js）。
// ひよりは、tonariで再会した後なら、第5章の夜のtonariの相席で続きを読める（RMC04。daily/hiyori.js の hiyoriChapterFiveStep）。
// 再会より前も、スミさんの話・地元の夜の店の相席・スミさんのLIMEから再会へ進める（RMC06。daily/hiyori.js の hiyoriShopLocation）。
const pastRoute = id => state.chapter === 4 && ["ageha", "mashiro"].includes(id)
  || state.chapter === 5 && id === "master_hookah";
const HIYORI_CH5_SEAT = "夜のtonariで「ひよりと相席する」と";

/** 好感度と恋愛の方向、成立済みの関係を分けて案内する（読み取り専用）。 */
export function relationshipStatus(id) {
  if ((state.lovers || []).includes(id)) return summary("lover", "恋人", `絆Lv${state.loveLevel?.[id] || 1}　${loverHint(id)}`);
  if (settledFriend(id)) return summary("friend", id === "sheikh" ? "友達・手紙で交流" : "友達", friendHint(id));
  if (confessionStatusOpen(id)) {
    const wait = state.finales?.[id]?.waitUntil ?? (!state.flags._confession_due || state.flags._confession_due === id ? state.flags._confession_wait : 0);
    if (id === "mashiro") return summary("romance", "告白を選べる", state.chapter === 5
      ? "東京のmukaiで話すと、休日にましろの部屋でお茶をする日へ。"
      : "寄り道から、休日にましろの部屋でお茶をする日へ。");
    if (id === "noor") {
      // 修羅場が未解決の間は砂丘の招待が無効（ch4-desert-progress.js の noorConfessionWaiting）で告白へ進めない。
      // 約束の有無と実行可否を分け、保留中は告白も無料も予告しない（#5266）。
      if (state.flags._story_shuraba_unresolved)
        return summary("romance", "夕日の約束は保留中", "今は砂丘で競走だけできる。まず、あの日のことを話し直そう");
      return summary("romance", "告白を選べる", "次の砂丘（ツアー代なし）で、滑ったあとの夕日の時間へ。");
    }
    // 出発前の準備・東京・ドバイでは帰り道の告白を始めない（romance.js の confessionHeld・IR33）
    return summary("romance", "告白を選べる", confessionHeld()
      ? "出発前と遠出のあいだは胸にしまっておく。帰ってから、夜の帰り道で伝えられる。"
      : wait > state.day
      ? "今は想いを胸にしまっている。後日の夜に、伝えるかどうかをもう一度選べる。"
      : "予定の合う夜の帰り道で、想いを伝えるか選べる。LIMEでの約束は不要。夜に休んだり、早く寝たりすると後日に。");
  }

  if (pastRoute(id)) {
    const hint = id === "master_hookah" ? friendHint(id) : id === "hiyori" ? "LIMEで近況を確かめよう。"
      : id === "mashiro" ? "東京のmukaiでまた会える。" : `${placeName(id)}でまた話せる。`;
    return summary("neutral", "交流中", hint);
  }
  const lv = affinityLevel(id);
  const answers = Object.values(state.romanceChoices || {}).filter(a => a?.char === id && Number.isFinite(a.value));
  const friend = !!state.flags[`_friend_${id}`] || answers.some(a => a.value === 0);
  const romance = !friend && answers.some(a => a.value > 0);
  if (friend || romance) {
    // あげは（#1988・#2023）: 恋愛ルートで♥5なら、締めくくりの有無にかかわらず帰郷後の再会の翌日に本人から言葉がある。
    const agehaWords = id === "ageha" && romance && lv >= 5 && (state.chapter >= 3 && !beforeTokyoDeparture() || !!state.finales?.[id]);
    const hint = agehaWords ? (state.chapter === 5 ? "MELTY PUFFに通えば、帰り際に本人の言葉を聞ける。"
        : state.chapter >= 3 ? "帰郷してMELTY PUFFを訪ねた翌日に、本人の言葉を聞ける。"
        : "県大会のあとも、店に通う約束は続く。本人の言葉は、そのあとで。")
      : state.finales?.[id] ? "相手との大切な交流を見届けた。"
      : id === "hiyori" && !bondFinale(id)?.gift ? "ひよりとの交流を続けよう。関係の続きは、これからの物語で。"
      : id === "hiyori" && !hiyoriFinaleReady() ? (state.chapter === 5 ? HIYORI_CH5_SEAT + "、まだ聞いていない話の続きを読める。"
        : "まだ聞いていないひよりの話がある。斧投げや仕事の話の後に、次の節目へ。")
      : id === "ageha" ? (lv >= 5 && (state.chapter === 2 || beforeTokyoDeparture()) ? finaleHint(id) : "")
      : lv >= 5 ? finaleHint(id)
      : ""; // ♥5までの道のりと贈り物の説明は全体ガイドにまとめ、各人の行では直近の思い出を前に出す
    return summary(romance ? "romance" : "friend", romance ? "恋愛ルート" : "友人ルート", hint);
  }

  if (state.finales?.[id]) return summary("neutral", "交流の節目", "相手との大切な交流を見届けた。");

  // 後発キャラは現在の物語の範囲で案内し、未接続の告白を約束しない。
  if (id === "hiyori") {
    if (lv >= 3 && affinityGateWaiting(id)) return summary("choice", "スミさんとの再会待ち", "スミさんから誘いが届いたら、昼の行動前にLIMEで返事をしよう。");
    // 第5章のtonariでの再会より前（RMC06）。スミさんにまだ話していなければtonariで、話した後は地元の夜の店で相席する
    if (state.chapter === 5 && !state.flags._hiyori_tonari_return_done) return summary("neutral", "交流中",
      hiyoriEventStatus("sumi_message") === "ready" ? "tonariで「スミさんと話す」と、ひよりの話を聞ける。" : "夜の地元の店で、仕事帰りのひよりと相席できることがある。");
    const q = bondQuestion(id);
    const script = DB.dialogues[q?.dialogue];
    if (!script?.lines?.length || script.metadata?.preview_only) {
      return summary("neutral", "交流中", "スミさんやひよりとの交流を、少しずつ深めよう。");
    }
  }
  if (id === "samechan" && !shisharkOpen(state)) {
    return summary("neutral", "交流中", "今はLIMEで連絡を取り合える。SHISHARKは第2章の試煙会の次の日に開く。");
  }

  // あげはの第5章の問いは、MELTY PUFFの台本を読み込む前から案内する（RMC03）
  if (id === "ageha" && state.chapter === 5) return lv >= 3
    ? summary("choice", "関係を考える会話待ち", "MELTY PUFFに通うと、恋愛・友情の方向を選べる。")
    : summary("neutral", "交流中", "");
  const question = bondQuestion(id);
  const canChoose = !!DB.dialogues[question?.dialogue] || id === "samechan" && !!DB.dialogues.samechan_shop_bond_question;
  if (canChoose) {
    if (lv < 3) return summary("neutral", "交流中", ""); // ♥3の節目の説明は全体ガイドに集約
    const hint = id === "hiyori" && state.chapter === 5
      ? HIYORI_CH5_SEAT + (hiyoriQuestionReady() ? "、恋愛・友情の方向を選べる。" : "、まだ聞いていない話の続きを読める。")
      : questionVisitDue(id)
      ? `次に${placeName(id) || "いつもの場所"}で会うと、恋愛・友情の方向を選べる。`
      : id === "minto" ? "私服で会うLIMEの約束を進めると、恋愛・友情を選ぶ会話へ。"
      : "相手の話を進めると、恋愛・友情を選ぶ会話へ。";
    return summary("choice", "関係を考える会話待ち", hint);
  }
  if (BOND_FINALES[id]) return summary("neutral", "交流中", lv >= finaleHeart(id) ? finaleHint(id) : "");
  return summary("neutral", "交流中", "これからの物語で、少しずつ仲を深めよう。");
}
