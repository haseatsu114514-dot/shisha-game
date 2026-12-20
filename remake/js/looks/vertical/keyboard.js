// PC のキーボードで縦の外枠を操作する（#4867 PCモード）。
// 縦の外枠の十字キー・丸ボタンは画面のボタンだけで、キーを押しても何も起きなかった（地図のピン送り・「〜へ行く」など）。
// ここで ←↑→↓ を十字キー、Enter・Space・Z を丸ボタンへ、押した時と同じ handlers へ送る。
// 分担: 本編の場面（会話の送り・選択肢・MENU・小窓・ミニゲーム）が自分で受けたキー（preventDefault・stopPropagation 済み）には触らない。
// ここは window の bubble 段で最後に受け、まだ誰も使っていないキーだけを外枠へ回す。入力欄・フォーカス中のボタンの Enter／Space はブラウザに任せる。
const DIRS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
const PRESS = new Set(["Enter", " ", "z", "Z"]);
const REPEAT_MS = 140; // 押しっぱなしの十字キーは、ピンが飛びすぎない間隔で送る
const FEEL_MS = 120;

const typing = (target) => !!target?.closest?.("input, select, textarea, [contenteditable]");
// 案内のスポットライトなどが下画面を inert にしている間は、画面のボタンと同じくキーでも押せない
const blocked = (node) => !!node?.closest?.("[inert]");
const onButton = (target) => !!target?.closest?.("button, a[href], [role=button], summary");

/**
 * frame: createFrame の戻り値。handlers: { dir(dir), a() }（vertical.js の振り分け）。
 * active(): 外枠が操作を受けてよい時だけ true（外枠が出ていて、本編そのものを見せる場面ではない）。
 */
export function installVerticalKeyboard(frame, handlers, active) {
  let lastRepeat = 0;
  const feel = (node) => {
    node.classList.add("vt-down");
    const pad = node.classList.contains("vt-dp") ? node.closest(".vt-dpad") : null;
    if (pad) pad.dataset.press = node.dataset.dir;
    setTimeout(() => {
      node.classList.remove("vt-down");
      if (pad && pad.dataset.press === node.dataset.dir) delete pad.dataset.press;
    }, FEEL_MS);
  };
  // 本編の場面のキー処理は、外枠より後に window へ登録されるものもある（小窓・会話の送り）。
  // 登録順に左右されないよう、どれが受けたかは配り終えてから（次のタスクで）見て、誰も使っていなければ外枠を押す。
  const after = (event, act) => setTimeout(() => { if (!event.defaultPrevented && active()) act(); }, 0);
  const onKey = (event) => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (typing(event.target) || !active()) return;
    // 下画面のパッドを出さない場面（タイトルなど layout "full"）は、画面の行をキーで直接選ぶ（場面の dir・a がそのまま受ける）
    const padless = frame.root.dataset.layout === "full";
    const dir = DIRS[event.key], board = frame.root.dataset.scene === "board";
    if (padless && blocked(frame.picture)) return;
    if (dir && padless) {
      if (!board && frame.root.dataset.scene !== "title" && dir !== "up" && dir !== "down") return;
      after(event, () => handlers.dir(dir));
      return;
    }
    if (dir) {
      const key = frame.dpad.querySelector(`.vt-dp-${dir}`);
      if (!key?.classList.contains("live") || blocked(key)) return;
      const now = performance.now();
      if (event.repeat && now - lastRepeat < REPEAT_MS) return;
      lastRepeat = now;
      after(event, () => { if (!key.classList.contains("live") || blocked(key)) return; feel(key); handlers.dir(dir); });
      return;
    }
    const press = PRESS.has(event.key);
    if (board && padless && event.key === "Escape") { after(event, () => handlers.back?.()); return; }
    const back = event.key === "Escape" && frame.buttonA.dataset.face === "close";
    if ((!press && !back) || event.repeat) return;
    // フォーカス中のボタン（補助ボタンの段・小窓の中・丸ボタン自身など）は、そのボタン自身を押す（ブラウザの既定）
    if ((event.key === "Enter" || event.key === " ") && onButton(event.target)) return;
    if (padless) { if (!back) after(event, () => handlers.a()); return; }
    after(event, () => {
      const button = frame.buttonA;
      if (button.disabled || button.classList.contains("idle") || blocked(button)) return;
      feel(button);
      handlers.a();
    });
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}
