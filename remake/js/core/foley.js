// 独立した AudioContext を持つミニゲーム用。各ゲームが最初の操作で必要な音だけ読み、
// 未読込の打点には false を返す。読込完了を待って過去の操作音を鳴らさない。
const base = new URL("../../../assets/audio/se/foley/", import.meta.url);

export function prepareFoley(context, ...names) {
  const buffers = new Map();
  async function load(name) {
    try {
      const response = await fetch(new URL(name + ".wav", base));
      if (!response.ok || context.state === "closed") return;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (context.state !== "closed") buffers.set(name, buffer);
    } catch { /* 取得・復号失敗時は呼び出し元の合成音を使う */ }
  }
  if (context.decodeAudioData && typeof fetch === "function") names.forEach(load);

  return (name, output, gain, at = context.currentTime) => {
    const buffer = buffers.get(name);
    if (!buffer || context.state === "closed") return false;
    const voice = context.createBufferSource(), level = context.createGain();
    voice.buffer = buffer;
    level.gain.value = gain;
    voice.connect(level);
    level.connect(output);
    voice.onended = () => { voice.disconnect(); level.disconnect(); };
    voice.start(at);
    return true;
  };
}
