// 本編のテストと単独の検査の両方から使う。Playwright の読み込み方は呼び出し側に任せる。
export const baseURL = process.env.BASE_URL || "http://127.0.0.1:8123/remake/";
const entry = new URL(baseURL);
entry.searchParams.set("look", "vertical");
entry.searchParams.set("verticalOnly", "1");
export const portraitOptions = {
  entry: entry.href,
  readySelector: '[data-test="vt-title-new"]',
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
};

// 回転の検査中や、移行中の旧描画を検品用の写真に混ぜない。
// 失敗時にも現在の画面を判定する。撮影のために画面を回すと、失敗した状態が消えてしまう。
export async function savePortrait(target, options) {
  const page = target.page?.() ?? target; // Locator または Page
  const view = page.viewportSize();
  if (!view || view.width >= view.height) return;
  const legacy = await page.evaluate(() =>
    document.documentElement.matches('[data-source-stage-fixture]:not([data-look="vertical"])'));
  if (legacy) return;
  return target.screenshot(options);
}
