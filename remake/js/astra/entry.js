// page-boot.js が選んだ版と同じフォルダから、試遊専用のコードを読む。
const src = window.SUIEN_BUILD === "dev" ? "./main.js" : "../bundle/astra.js";
let leaving = false;
window.addEventListener("pagehide", () => { leaving = true; });
window.addEventListener("pageshow", () => { leaving = false; });
import(src).then(m => m.boot()).catch(error => {
  if (leaving && error.name === "AbortError") return;
  console.error(error);
  const notice = document.getElementById("trial-loading");
  notice.innerHTML = '<p>作業台を開けませんでした。<a href="">もう一度読み込む</a></p>';
  notice.hidden = false;
});
