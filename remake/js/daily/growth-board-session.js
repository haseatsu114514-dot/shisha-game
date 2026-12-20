// 盤を開くまで描画・演出のモジュールは読み込まない。縦の画面と MENU はここで開閉を知る。
export const boardSession = { current: null };
export const boardControl = () => boardSession.current?.control || null;
