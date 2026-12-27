// 四つの味の印。配合の棚（葉に付く印と絞り込み）と、水煙VSの審査員データで同じ物を使う。
// 配合棚の name、審査員の好みと店番の label は同じ表記にする。
function genre(name, color, icon) {
  return { name, label: name, color, icon };
}

export const GENRES = {
  fruit: genre("フルーティ", "#ff8f6b", '<path d="M12 8.2c-1.7-1.3-4.7-1.1-6.1 1.1-1.6 2.5-.6 6.8 1.7 9.3 1.3 1.5 2.9 1.6 4.4.7 1.5.9 3.1.8 4.4-.7 2.3-2.5 3.3-6.8 1.7-9.3-1.4-2.2-4.4-2.4-6.1-1.1z" fill="currentColor"/><path d="M12 8.2c0-2.2 1-3.9 3.2-4.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  sweet: genre("スイート", "#f7a8d8", '<circle cx="12" cy="12" r="4.6" fill="currentColor"/><path d="M7.6 12 3 8.2v7.6zM16.4 12 21 8.2v7.6z" fill="currentColor"/>'),
  fresh: genre("刺激", "#7fd8e8", '<path d="M10.5 3H19l-5.6 7.1H18L4.7 21l4.4-8H4.6z" fill="currentColor"/>'),
  deep: genre("リラックス", "#b9a6ff", '<path d="M19.6 14.9A8.2 8.2 0 1 1 9.1 4.4a6.6 6.6 0 0 0 10.5 10.5z" fill="currentColor"/>'),
};
