// 試遊の手元メモ。記録するのは本の題と到達点のみ。保存領域も通信も使わない。
import { el } from "../core/util.js";

const action = (id, text, onclick) => el("button.trpg-button", {
  type: "button", dataset: { test: "trpg-feedback-" + id }, text, onclick,
});

function sheet(host, title, contents, actions) {
  const screen = el("section.trpg-root.trpg-feedback", { tabindex: "-1", "aria-label": title }, [
    el("div.trpg-feedback-sheet", [
      el("h1", { text: title }), ...contents, el("div.trpg-feedback-actions", actions),
    ]),
  ]);
  host.replaceChildren(screen);
  screen.focus({ preventScroll: true });
}

export function offerTrialNotes(host, start) {
  sheet(host, "ボドゲカフェの試遊", [
    el("p", { text: "好きな本を選んで、自由に遊んでください。記録する場合は、本棚の右上にある「終了」で試遊を終えられます。" }),
    el("p", { text: "遊びやすさを確かめるため、本の題と、最初の判定や結末まで進んだかを記録してもよいですか？" }),
    el("p.trpg-feedback-note", { text: "記録はこの画面だけに残ります。外部には送信しません。終了時に自分で保存できます。" }),
  ], [
    action("accept", "同意して遊ぶ", () => start(trialNotes())),
    action("decline", "記録せず遊ぶ", () => start(null)),
  ]);
}

function trialNotes() {
  const finished = [];
  let next = null;
  return {
    // 初回の結末後に、新しい卓で初めて判定を終えた本だけを記録。表紙や過去の再生は含めない。
    firstCheck(title) {
      if (finished.length === 1 && next === null) next = title;
    },
    complete(title) { finished.push(title); },
    report(host, exit) {
      const step = !finished.length ? "対象外" : !next ? "新しい卓の判定なし"
        : next === finished[0] ? "同じ本で最初の判定まで進んだ" : "別の本で最初の判定まで進んだ（" + next + "）";
      const record = [
        "遊び終えた本　" + (finished.length ? finished.join(" → ") : "なし"),
        "初回の結末のあと　" + step,
      ].join("\n");
      const comment = el("textarea", { maxlength: 160, autocomplete: "off", spellcheck: "false",
        dataset: { test: "trpg-feedback-comment" } });
      function download() {
        const extra = comment.value.trim();
        const text = "ボドゲカフェの試遊\n" + record + (extra ? "\nひとこと　" + extra : "") + "\n";
        const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
        el("a", { href: url, download: "trpg-note.txt" }).click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      sheet(host, "試遊の記録", [
        el("p.trpg-feedback-record", { text: record, tabindex: "0", dataset: { test: "trpg-feedback-record" } }),
        el("label", ["続けた理由や、ここで終える理由は？（任意）", comment]),
        el("p.trpg-feedback-note", { text: "名前や連絡先は書かないでください。記録は送信されず、画面を閉じると消えます。" }),
      ], [
        action("download", "端末に保存", download),
        action("exit", "閉じてタイトルへ", exit),
      ]);
    },
  };
}
