// ほかの操作を調べる検査でも、初めての体力案内を読んでから地図へ進む。
// ラムネは「今は使わない」を選び、体力・所持数・検査対象の行動を変えない。
// 案内そのものの回帰は suite の readStaminaGuide: false で実際のボタンを操作する。
export async function installStaminaGuideReader(page) {
  await page.addInitScript(() => {
    if (window.top !== window) return;
    setInterval(() => {
      const dialog = document.querySelector("#modal.show")?.lastElementChild;
      const button = dialog?.querySelector('[data-test="stamina-tutorial-ok"], [data-test="ramune-skip"]');
      if (button && !button.disabled) button.click();
    }, 100);
  });
}
