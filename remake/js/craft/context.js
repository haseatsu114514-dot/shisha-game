// 制作の提供先と表示。練習・レッスン・リハーサルに架空の客や審査員を置かない。
const service = { serving: true, title: "提供" };
export function craftContext(cs) {
  if (cs.mode === "home") return { title: "仕上がりの確認", summary: "自分で吸って今夜の味を確かめる",
    recipient: "自分", returned: "今夜の味を確かめられた", waiting: "試し吸いを続けるうちに" };
  if (cs.previewDuel || cs.practiceKind === "rival_battle" || cs.practiceOrder === "naru_match") {
    const recipient = cs.practiceOrder === "naru_match" ? "スミさん" : "常連の3人";
    return { ...service, summary: `${recipient}へシーシャを提供した`,
      recipient, returned: `${recipient}へ戻せた`, waiting: "吸い比べるうちに" };
  }
  if (cs.serviceRecipient) return { ...service, summary: `${cs.serviceRecipient}へ戻し、吸った様子を確かめる`,
    recipient: cs.serviceRecipient, returned: `${cs.serviceRecipient}へ戻せた`, waiting: "お客さんが吸ううちに" };
  const practice=cs.mode==="drill"||cs.mode==="rehearsal"||!!cs.practiceKind;
  // 第5章の最終戦は大会と同じ工程を使うが、提供先は投票するお客さん。
  if(cs.previewCup || (cs.mode==="tournament"&&cs.chapter!==5))return {...service,summary:"審査員へシーシャを提供した",recipient:"審査員",returned:"審査員へ戻せた",waiting:"審査員が吸ううちに"};
  if(cs.mode==="tutorial")return {title:"仕上がりの確認",summary:"スミさんと仕上がりを確かめる",recipient:"スミさん",returned:"スミさんと確かめられた",waiting:"試し吸いをするうちに"};
  if (practice) {
    const summary = cs.practiceOrder === "strawberry_trial" || (cs.chapter === 2 && cs.practiceKind === "rehearsal")
      ? "2回調整してから、スミさんに味を見てもらおう"
      : cs.chapter === 2 && cs.practiceKind === "early"
      ? "スミさんに仕上がりを見てもらう"
      : cs.chapter === 1 && cs.practiceKind === "rehearsal"
      ? "次は15分後の調整。炭を何個替えるか決めよう"
      : "自分で吸って仕上がりを確かめる";
    return {title:"試し吸い",summary,recipient:"自分",returned:"自分で仕上がりを確かめられた",waiting:"試し吸いを続けるうちに"};
  }
  return {...service,summary:"お客さんへシーシャを提供した",recipient:"お客さん",returned:"お客さんへ戻せた",waiting:"お客さんが吸ううちに"};
}

// 制作の表示名は、共用する実行モードよりも今回の練習目的を優先する。
export function craftMode(cs, defaults) {
  if (cs.eventTitle) return cs.eventTitle;
  return cs.practiceKind && cs.practiceKind !== "rehearsal" && cs.mode !== "tutorial"
    ? "PRACTICE" : defaults[cs.mode] || "";
}

export function craftModeNote(cs, defaults) {
  return cs.eventNote || (cs.mode !== "tutorial" && cs.practiceKind
    ? cs.practiceKind === "rehearsal" ? "大会前のリハーサル"
      : cs.practiceKind === "midcheck" ? "手順の中間チェック" : "一台を作る練習"
    : defaults[cs.mode] || "");
}
