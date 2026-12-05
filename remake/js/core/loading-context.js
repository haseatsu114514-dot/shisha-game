// ゲームの中のロード画面（作業台に入る・ミニゲームの前・章の始め・セーブからの再開・起動）で漫画を選ぶ共通の決まり。
// 作業台の登録（contexts: ["craft"]）から、登場人物全員が解放済みの話を、明かす章（minChapter）から出す。
// まだ表示していない話を先に出し、読み終えて自分で先へ進めた話は別に記録する（core/loading-comic-log.js）。
import { comicLoadingRequired } from "./loading.js";
import { hasMetCharacter } from "./title-art-unlock.js";
import { loadingComicHistory, recordLoadingComicRead, recordLoadingComicShown } from "./loading-comic-log.js";

// はじめとtonariの3人は漫画では最初から出せる。鉄仮面さんの本編での面識は従来どおり管理する。
const STARTING_COMIC_CAST = new Set(["hajime", "tsumugi", "sumi", "salaryman"]);

/**
 * save: いまのゲーム（state）か、起動時に見つけた続きのセーブ。record: false なら読んだ記録を書かない（確認用ページ）。
 * 読んだ記録は、漫画を毎回出すプレイヤーの既定（core/loading.js comicLoadingRequired）のときだけ書く。自動操作のブラウザ
 * （既存の検査）は従来どおり何も書かない（遊んでも保存領域が変わらないことを見る検査がある）。
 */
export function gameLoadingOptions(save, { chapter, record = true } = {}) {
  const saved = Number.isInteger(save?.chapter) && save.chapter > 0 ? save.chapter : 1;
  return {
    context: "craft",
    chapter: Number.isInteger(chapter) && chapter > 0 ? chapter : saved,
    isMet: id => STARTING_COMIC_CAST.has(id) || hasMetCharacter(save, id),
    shownHistory: loadingComicHistory,
    onShown: record && comicLoadingRequired() ? recordLoadingComicShown : null,
    onRead: record && comicLoadingRequired() ? comic => recordLoadingComicRead(comic.id) : null,
  };
}
