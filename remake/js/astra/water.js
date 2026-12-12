// 試遊版の水入れ。水面の反射は本編と共通、こちらでは水音を同期する。
import { waterView } from "../looks/vertical/craft/water.js";

let installed = false;
export function installWater(onFlow) {
  if (installed) return;
  installed = true;
  const create = waterView.create;
  waterView.create = kit => {
    const view = create({ ...kit, reflections: true });
    let meter, source, level = 0;
    const notify = () => {
      const { flow, tilt, overflow } = source.dataset;
      level = Number(meter.getAttribute("aria-valuenow")) / 100;
      onFlow?.({ flow, level, tilt: Number(tilt) / 100, overflow: overflow === "true" });
    };
    const sound = new MutationObserver(notify);
    return {
      ...view,
      sync(panel, bench) {
        view.sync(panel, bench);
        if (meter?.isConnected) return;
        sound.disconnect();
        source = panel?.querySelector('[data-test="water-step"]');
        meter = source?.querySelector('[data-test="water-meter"]');
        if (!meter) return;
        sound.observe(source, { attributes: true, attributeFilter: ["data-flow", "data-tilt", "data-overflow"] });
        sound.observe(meter, { attributes: true, attributeFilter: ["aria-valuenow"] });
        notify();
      },
      leave() {
        sound.disconnect();
        onFlow?.(null);
        view.leave();
      },
    };
  };
}
