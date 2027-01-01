import { questions, diagnose } from "./quiz.js";
import { flavors, flavorSlug, titleHtml } from "./flavors.js";
import { resultImage } from "./cards.js";
import {
  buildShareText, buildXIntentUrl, canShareImageFile, canvasToBlob, exportFilename,
  IMAGE_DOWNLOAD_STARTED, saveImageBlob, SHARE_GAME_URL,
} from "../core/share-image.js";

const $ = id => document.getElementById(id);
const answers = [];
let started = null;
let elapsed = 0;
let shareText = "";
let currentResult;

function show(section, heading) {
  for (const page of document.querySelectorAll("main > section")) page.hidden = page.id !== section;
  window.scrollTo(0, 0);
  heading.focus({ preventScroll: true });
}

// ページを離れている間と選択後の切り替え時間は含めない。
function pause() {
  if (started !== null) elapsed += performance.now() - started;
  started = null;
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
  else if (!$("question").hidden && !$("choices").inert) started = performance.now();
});

function ask() {
  const index = answers.length;
  const question = questions[index];
  $("progress").textContent = `第 ${index + 1} 問 ／ 全 ${questions.length} 問`;
  for (const [i, step] of [...$("steps").children].entries()) {
    step.className = i < index ? "done" : i === index ? "current" : "";
  }
  $("prompt").textContent = question.prompt;
  $("back").disabled = false;
  $("choices").inert = false;
  $("choices").replaceChildren(...question.choices.map(([label, traits], i) => {
    const button = document.createElement("button");
    button.dataset.letter = "ABCD"[i];
    button.textContent = label;
    button.onclick = () => {
      if ($("back").disabled) return;
      pause();
      $("choices").inert = true;
      $("back").disabled = true;
      button.classList.add("picked");
      answers.push({ traits, ms: elapsed });
      setTimeout(answers.length === questions.length ? finish : ask, 240);
    };
    return button;
  }));
  show("question", $("prompt"));
  elapsed = 0;
  started = document.hidden ? null : performance.now();
}

function reset() {
  pause();
  currentResult = null;
  answers.length = 0;
  show("intro", document.querySelector("h1"));
}

$("back").onclick = () => {
  if (!answers.length) return reset();
  answers.pop();
  ask();
};
$("again").onclick = reset;

// リンクは外部の画像が届かないときも、商品名のまま使える。
function packagePreview(container, flavor) {
  const image = new Image();
  image.referrerPolicy = "no-referrer";
  image.alt = flavor.name + "のパッケージ";
  image.onerror = () => image.replaceWith(flavor.name);
  container.replaceChildren(image);
  image.src = flavor.product.photo;
}

// 水煙VS（#6072）が同じサイトに公開されるまでは、予告から公式サイトへ案内する。
async function checkVersus() {
  try {
    const response = await fetch("versus.html", { method: "HEAD", cache: "no-store" });
    if (!response.ok) return;
    $("versus").href = "versus.html";
    $("vs-link").textContent = "今すぐ遊ぶ";
  } catch { /* オフラインでも結果やシェアを使えるようにする。 */ }
}

export function flavorPost(flavor) {
  return buildShareText({
    lead: `私をシーシャに例えると「${flavor.name}」でした！\n${flavor.quip}\n\n私とミックスするなら あなたは何味？\n#シーシャフレーバー診断 #${flavor.name}`,
    url: new URL(`flavor-quiz/${flavorSlug(flavor)}.html`, SHARE_GAME_URL).href,
  });
}

const seconds = ms => Math.max(.1, ms / 1000).toFixed(1);
async function finish() {
  const result = diagnose(answers);
  currentResult = result;
  const { key, pace, median, slowest } = result;
  const flavor = flavors[key];
  $("result").style.setProperty("--accent", flavor.color);
  $("name").textContent = flavor.name;
  $("title").innerHTML = titleHtml(flavor);
  $("story").textContent = flavor.story;
  $("quip").textContent = flavor.quip;
  $("pace").textContent = `${pace}　回答時間の中央値 ${seconds(median)}秒`;
  $("reflection").textContent = `一番迷ったのは「${questions[slowest].scene}」（${seconds(answers[slowest].ms)}秒）`;
  $("product").href = flavor.product.url;
  $("brand").textContent = flavor.product.brand;
  $("source").textContent = "出典 " + flavor.product.source + " ↗";
  packagePreview($("package"), flavor);
  checkVersus();
  shareText = flavorPost(flavor);
  $("tweet").href = buildXIntentUrl(shareText);
  $("status").textContent = "";
  $("manual").hidden = true;
  $("share").hidden = !navigator.share;
  $("share").disabled = true;
  $("share").onclick = () => share();
  $("save").disabled = true;
  show("result", $("name"));

  // 共有メニューはタップした瞬間に開けるよう、画像は結果表示時に用意しておく。
  try {
    const blob = await canvasToBlob(await resultImage(flavor, pace));
    if (currentResult !== result) return;
    const filename = exportFilename("suien-flavor");
    $("save").disabled = false;
    $("save").onclick = () => {
      try {
        saveImageBlob(blob, filename);
        $("status").textContent = IMAGE_DOWNLOAD_STARTED;
      } catch { $("status").textContent = "画像を保存できませんでした"; }
    };
    if (navigator.share && window.File) {
      const file = new File([blob], filename, { type: blob.type });
      if (canShareImageFile(file, { text: shareText }).withText) $("share").onclick = () => share(file);
    }
  } catch {
    if (currentResult === result) $("status").textContent = "画像を作れませんでした 文章でシェアできます";
  } finally {
    if (currentResult === result) $("share").disabled = false;
  }
}

async function share(file) {
  try {
    await navigator.share(file ? { text: shareText, files: [file] } : { text: shareText });
  } catch (error) {
    if (error.name !== "AbortError") $("status").textContent = "端末で共有できませんでした 「結果をコピー」をお使いください";
  }
}

$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(shareText);
    $("manual").hidden = true;
    $("status").textContent = "診断結果とリンクをコピーしました";
  } catch {
    $("status").textContent = "下の文章を選択してコピーしてください";
    $("manual").value = shareText;
    $("manual").hidden = false;
    $("manual").focus();
    $("manual").select();
  }
};

for (const _ of questions) $("steps").append(document.createElement("span"));
const deck = document.querySelectorAll(".deck a");
const featured = [flavors.憶独直, flavors.冒独考, flavors.憶人考];
$("deck-source").textContent = featured[0].product.source;
featured.forEach((flavor, i) => {
  deck[i].href = flavor.product.url;
  packagePreview(deck[i], flavor);
});
$("start").onclick = ask;
$("start").disabled = false;
