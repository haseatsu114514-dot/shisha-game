// 店の背景。制作データが届く前でも、同じ絵を直接指定して出せる。
import { bgUrl } from "../core/data.js";

export const shopScene = bg => bgUrl(bg) ?? `img/backgrounds/${bg}.webp`;
