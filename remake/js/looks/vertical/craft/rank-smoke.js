// 左右の煙は舞台転換と共通の煙の絵。火の粉は両端だけに散らす。
// 画面の大きな層は描き直さず、昇格と降格で煙の流れを変える。
import { el } from "../../../core/util.js";

export function createRankLighting() {
  const embers = el("canvas.vtc-rank-embers", { width: 585, height: 675 });
  const wall = el("div.vtc-rank-light", { hidden: true, "aria-hidden": "true" }, [
    el("i.vtc-smoke-left"), el("i.vtc-smoke-right"), embers, el("i.vtc-rank-flare"),
  ]);
  const ctx = embers.getContext("2d");
  if (ctx) {
    ctx.scale(1.5, 1.5);
    // 斜めに吹き上がる細い炭火と、その奥の小さな光。
    for (let i = 1; i <= 92; i++) {
      const side = i % 2 ? 1 : -1;
      const x = (side > 0 ? 0 : 390) + side * (Math.sin(i * 71) ** 4 * 104);
      const y = 445 - i * 107.3 % 387;
      const size = .35 + Math.sin(i * 13) ** 4;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 6);
      glow.addColorStop(0, "#ffb52caa");
      glow.addColorStop(1, "#ff571600");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 9, y - 9, 18, 18);
      ctx.fillStyle = i % 3 ? "#ffe998" : "#fffbe4";
      ctx.beginPath();
      ctx.ellipse(x, y, size * .6, size * (1 + i % 3), side * .45 + Math.cos(i) * .4, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  return wall;
}
