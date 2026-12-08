// PCモードの判定（#4867）。画面は縦画面のまま、PC らしい入力の環境かを <html> に写す。
// data-pc="on|off": マウスなどの細かいポインタで、ホバーできる環境（(hover: hover) and (pointer: fine)）。
// data-input="keyboard|mouse|touch": 最後に使った入力。見た目の出し分け（キーの案内など）を後から CSS で足せるように置くだけで、判定・進行は変えない。
const QUERY = "(hover: hover) and (pointer: fine)";

let installed = false;

export function installPcMode(root = document.documentElement) {
  if (!root || installed) return;
  installed = true;
  const mq = globalThis.matchMedia?.(QUERY);
  const sync = () => { root.dataset.pc = mq?.matches ? "on" : "off"; };
  sync();
  mq?.addEventListener?.("change", sync);
  const setInput = (kind) => { if (root.dataset.input !== kind) root.dataset.input = kind; };
  window.addEventListener("keydown", (event) => {
    if (!event.ctrlKey && !event.metaKey && !event.altKey) setInput("keyboard");
  }, true);
  window.addEventListener("pointerdown", (event) => {
    setInput(event.pointerType === "touch" || event.pointerType === "pen" ? "touch" : "mouse");
  }, true);
}
