// 章題・登場ポスター・場面のつなぎは進行側が表示時間と入力を管理し、内容だけを縦画面へ渡す。
// LOAD 等で前の演出が遅れて終了しても、新しい演出を閉じない。
import { emit } from "./bus.js";

const covers = [];
export const portraitCover = () => covers.at(-1);

export function openPortraitCover(view) {
  covers.push(view);
  emit("portraitCover");
  return {
    update(changes) {
      Object.assign(view, changes);
      if (view === portraitCover()) emit("portraitCover");
    },
    close() {
      const index = covers.indexOf(view);
      if (index < 0) return;
      covers.splice(index, 1);
      if (index === covers.length) emit("portraitCover");
    },
  };
}
