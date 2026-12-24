import { IMAGE_DOWNLOAD_STARTED } from "../core/share-image.js";
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { canvasFontReady } from "../core/vn-fonts.js";
import { craftReviewLines } from "./advice.js";
import { evaluationOf } from "./feedback.js";
import { smokeUrl } from "./smoke-art.js";
import { buildResultCardData, renderResultCard, resultCardFilename } from "./result-card.js";
import { flavorCardButton } from "./flavor-card-share.js";

export function resultSaveButton(cs) {
  const status = el("small", { role: "status" });
  const button = el("button.btn", { text: "画像を保存", type: "button", dataset: { test: "result-save" }, onclick: async () => {
    button.disabled = true;
    status.textContent = "";
    try {
      await canvasFontReady();
      const smoke = new Image();
      smoke.src = smokeUrl("title");
      // An unavailable decorative image must not prevent saving the result.
      const image = await smoke.decode().then(() => smoke, () => null);
      const grade = evaluationOf(cs.total || 0);
      const data = buildResultCardData({ mix: cs.mix, flavors: DB.flavorById,
        grade: `${grade.mark} ${grade.label}`, advice: craftReviewLines(cs) });
      const link = el("a", { href: renderResultCard(document.createElement("canvas"), data, image), download: resultCardFilename() });
      document.body.append(link);
      link.click();
      link.remove();
      status.textContent = IMAGE_DOWNLOAD_STARTED;
    } catch {
      status.textContent = "画像を保存できませんでした。もう一度お試しください";
    } finally {
      button.disabled = false;
    }
  } });
  // 同じ一台を、店で渡す紙のフレーバーカードにして保存・共有する（#4793）。
  return el("div.rt-save", [button, flavorCardButton({ mix: cs.mix, event: "SMOKE CROWN CUP" }), status]);
}
