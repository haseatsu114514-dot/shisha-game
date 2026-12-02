// 複数の signal のどれかが止まったら止まる signal を返す（AbortSignal.any 相当）。
// AbortSignal.any は Safari / iOS 17.4 未満に無く、存在を確かめずに呼ぶと
// 斧投げが「読み込み中」のまま止まった（#4612）。あるときはそのまま使う。
export function anySignal(signals) {
  if (typeof AbortSignal.any === "function") return AbortSignal.any(signals);
  const controller = new AbortController();
  const listeners = [];
  const abort = signal => {
    for (const [source, listener] of listeners) source.removeEventListener("abort", listener);
    controller.abort(signal.reason);
  };
  for (const signal of signals) {
    if (signal.aborted) { abort(signal); break; }
    const listener = () => abort(signal);
    listeners.push([signal, listener]);
    signal.addEventListener("abort", listener, { once: true });
  }
  return controller.signal;
}
