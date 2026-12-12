// 試遊ページ共通の page-boot.js が選んだ版のモジュールを読む。
const cover = document.querySelector("#cover").content.cloneNode(true);
const button = cover.querySelector("button");
button.textContent = "夜の支度中…";
button.disabled = true;
const scene = document.querySelector("#scene");
scene.append(cover);
const src = window.SUIEN_BUILD === "dev" ? "./main.js" : "../bundle/astra.js";
import(src).then(m => m.boot()).catch(error => {
  console.error(error);
  scene.innerHTML = '<p role="alert">準備に失敗しました。<a href="">もう一度読み込む</a></p>';
});
