// 制作の表示だけ。練習・レッスン・リハーサルに架空の客や審査員を置かない。
export function craftContext(cs) {
  if (cs.mode === "home") return { title: "仕上がりの確認", summary: "自分で吸って今夜の味を確かめよう",
    recipient: "自分", returned: "今夜の味を確かめられた", waiting: "試し吸いを続けるうちに" };
  if (cs.practiceKind === "rival_battle") {
    return { title: "提供", recipient: "常連の3人", returned: "常連の3人へ戻せた", waiting: "常連が一服するうちに",
      summary: cs.rival?.who === "dr_charcoal" ? "常連の3人に、博士の記録と比べてもらおう" : "常連の3人に、二人の味を比べてもらおう" };
  }
  if (cs.previewDuel || cs.practiceOrder === "naru_match") {
    const recipient = cs.previewDuel ? "常連の3人" : "スミさん";
    return { title: "提供", summary: `${recipient}へシーシャを提供した。二人の味を比べてもらおう`,
      recipient, returned: `${recipient}へ戻せた`, waiting: "吸い比べるうちに" };
  }
  if (cs.serviceRecipient) return { title: "提供", summary: `${cs.serviceRecipient}へ戻し、吸った様子を確かめよう`,
    recipient: cs.serviceRecipient, returned: `${cs.serviceRecipient}へ戻せた`, waiting: "お客さんが吸ううちに" };
  const practice=cs.mode==="drill"||cs.mode==="rehearsal"||!!cs.practiceKind;
  // 第5章の最終戦は大会と同じ工程を使うが、提供先は投票するお客さん。
  if(cs.previewCup || (cs.mode==="tournament"&&cs.chapter!==5))return {title:"提供",summary:"審査員へシーシャを提供した。しばらく吸ってもらおう",recipient:"審査員",returned:"審査員へ戻せた",waiting:"審査員が吸ううちに"};
  if(cs.mode==="tutorial")return {title:"仕上がりの確認",summary:"スミさんと仕上がりを確かめよう",recipient:"スミさん",returned:"スミさんと確かめられた",waiting:"試し吸いをするうちに"};
  if(practice)return {title:"試し吸い",summary:"自分で吸って仕上がりを確かめよう",recipient:"自分",returned:"自分で仕上がりを確かめられた",waiting:"試し吸いを続けるうちに"};
  return {title:"提供",summary:"お客さんへシーシャを提供した。しばらく吸ってもらおう",recipient:"お客さん",returned:"お客さんへ戻せた",waiting:"お客さんが吸ううちに"};
}

// 制作の表示名は、共用する実行モードよりも今回の練習目的を優先する。
export function craftMode(cs, defaults) {
  if (cs.eventTitle) return cs.eventTitle;
  if (cs.practiceKind === "rival_battle") return "RIVAL BATTLE";
  return cs.practiceKind && cs.practiceKind !== "rehearsal" && cs.mode !== "tutorial"
    ? "PRACTICE" : defaults[cs.mode] || "";
}

export function craftModeNote(cs, defaults) {
  if (cs.practiceKind === "rival_battle") return cs.eventNote || "一台勝負";
  return cs.eventNote || (cs.mode !== "tutorial" && cs.practiceKind
    ? cs.practiceKind === "rehearsal" ? "大会前のリハーサル"
      : cs.practiceKind === "midcheck" ? "手順の中間チェック" : "一台を作る練習"
    : defaults[cs.mode] || "");
}
