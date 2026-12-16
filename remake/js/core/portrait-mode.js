// #5186。通常起動は縦専用。故障時は ?verticalOnly=0 で同じセーブのまま
// 従来の描画経路に戻せる。旧舞台を検証する専用サーバーでは明示指定で試す。
export function usePortraitRenderer() {
  const flag = new URLSearchParams(location.search).get("verticalOnly");
  return flag === null ? !document.documentElement.hasAttribute("data-source-stage-fixture") : flag === "1";
}

// 縦の外枠が描画を担当する間、ゲーム側の層は状態・操作の受け渡し専用。
// 舞台自体を縦に組む画面（大会・機材選び等）と外部ゲームには適用しない。
export const portraitOnly = () => typeof document !== "undefined" &&
  document.documentElement?.dataset?.vtOnly === "on";

export function stageParked() {
  if (!portraitOnly()) return false;
  const { vt, vtShell } = document.documentElement.dataset;
  return !vt || vtShell === "on";
}

// 描画しない層では getClientRects は常に空。hidden と個々の表示条件を読む。
export function sourceVisible(node) {
  if (!node) return false;
  if (!stageParked() || !node.closest("#stage")) return node.getClientRects().length > 0;
  if (!node.isConnected || node.closest("[hidden]")) return false;
  for (let at = node; at && at.id !== "stage"; at = at.parentElement) {
    if (getComputedStyle(at).display === "none") return false;
  }
  return true;
}

// 地図の看板や商品画像は CSS で指定した原寸で切り抜く。
export function sourceSize(node) {
  if (!stageParked()) return { w: node.offsetWidth, h: node.offsetHeight };
  const style = getComputedStyle(node);
  return { w: Math.round(parseFloat(style.width)) || 0, h: Math.round(parseFloat(style.height)) || 0 };
}

// 画面の所有者と一緒に破棄する。
const destinations = new WeakMap();
export function bindDestinations(owner, pins) {
  destinations.set(owner, pins);
  owner.dataset.verticalMap = "";
}
export const mapDestinations = owner => destinations.get(owner);
