// 自分で組んだ一台に名前をつける小窓（RCP01・#5265）。家で吸った後（daily/home-shisha.js）と、MENU のレシピ帳（daily/menu.js）から開く。
// 残すのは任意。名前を書かなければ、葉の名前がそのまま入る。
import { el } from "../core/util.js";
import { modal, toast } from "../core/ui.js";
import { DB } from "../core/data.js";
import { state } from "../core/state.js";
import { addOwnRecipe, cleanOwnName, OWN_NAME_MAX, ownRecipes, removeOwnRecipe, renameOwnRecipe } from "../core/own-recipes.js";

const leafName = id => String(DB.flavorById[id]?.short_name || DB.flavorById[id]?.name || id).split(" ").pop();
/** 「オレンジ 8g・ミント 4g」。多く入れた葉から。 */
export const ownMixText = mix => Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([id, g]) => `${leafName(id)} ${g}g`).join("・");

/** 書かなかった時の名前。「オレンジとミント」。長くなる時は主役の葉だけにする。 */
export function plainOwnName(mix) {
  const leaves = [...new Set(Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([id]) => leafName(id)))];
  const all = leaves.join("と");
  return Array.from(all).length <= OWN_NAME_MAX ? all : cleanOwnName(`${leaves[0]}の一台`);
}

/** 名前を聞く。やめたら null。 */
async function askName({ title, mix, value = "", confirm, cancel, test }) {
  const fallback = value || plainOwnName(mix);
  const input = el("input.own-name", { type: "text", value, placeholder: fallback, maxlength: OWN_NAME_MAX,
    autocomplete: "off", enterkeyhint: "done", "aria-label": "一台の名前", dataset: { test: `${test}-name` } });
  // 変換を決める Enter では閉じない。書き終えたらキーボードをしまうだけにする
  input.addEventListener("keydown", event => { if (event.key === "Enter" && !event.isComposing) input.blur(); });
  const parts = [el("p.own-name-mix", { text: ownMixText(mix) }), input,
    el("p.own-name-note", { text: "オリジナルレシピとして残る。名前は、レシピ帳でいつでも変えられる。" })];
  const ok = await modal({ title, className: "own-name-dialog", body: () => el("div.own-name-body", parts),
    verticalSheet: { tree: { tag: "div", cls: "own-name-body", children: parts } },
    options: [{ label: confirm, value: true, primary: true, test: `${test}-ok` }, { label: cancel, value: false, test: `${test}-cancel` }] });
  return ok ? cleanOwnName(input.value) || fallback : null;
}

/** 名前をつけてレシピ帳に残す。残した一台か null。保存は呼び出し側。 */
export async function keepOwnRecipe(mix, { day } = {}) {
  const owner = state;
  const name = await askName({ title: "名前をつける", mix, confirm: "レシピ帳に残す", cancel: "残さない", test: "own-recipe" });
  if (name === null || state !== owner) return null;
  const entry = addOwnRecipe(owner, { name, mix, ...(day ? { day } : {}) });
  if (entry) toast(`📖 オリジナルレシピ「${entry.name}」をレシピ帳に残した`, { kind: "good", se: "page" });
  else toast("オリジナルレシピがいっぱい。使わない一台を外すと残せる", { kind: "warn" });
  return entry;
}

/** 名前を変える。変えた一台か null。 */
export async function renameOwn(id) {
  const owner = state, entry = ownRecipes(owner, DB.flavorById).find(item => item.id === id);
  if (!entry) return null;
  const name = await askName({ title: "名前を変える", mix: entry.mix, value: entry.name, confirm: "この名前にする", cancel: "やめる", test: "own-rename" });
  return name === null || state !== owner ? null : renameOwnRecipe(owner, id, name);
}

/** レシピ帳から外す。外したら true。 */
export async function removeOwn(id) {
  const owner = state, entry = ownRecipes(owner, DB.flavorById).find(item => item.id === id);
  if (!entry) return false;
  // 名前はプレイヤーが書いた文字なので、本文の文字列（HTML として読まれる）には混ぜず、文字のまま渡す
  const text = `「${entry.name}」を外す？ 元には戻せない。`;
  const ok = await modal({ title: "レシピ帳から外す", body: () => el("p", { text }), verticalLead: () => el("span", { text }),
    options: [{ label: "やめる", value: false, primary: true, test: "own-remove-cancel" }, { label: "外す", value: true, test: "own-remove-ok" }] });
  return ok && state === owner ? removeOwnRecipe(owner, id) : false;
}
