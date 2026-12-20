// 別ページ内でのみ起動。タイトル、設定の読込、保存機能、クラウド接続は起動しない。
import { enterEphemeralState, newState } from "../../js/core/state.js";
import { initLayers } from "../../js/core/ui.js";
import { initStageFit } from "../../js/core/stage-fit.js";
import { unlockAudio } from "../../js/core/audio.js";
import { loadAll } from "../../js/core/data.js";
import { installRotateGuard, rotateGuarded } from "../../js/core/rotate-guard.js";
import { installNoZoom } from "../../js/core/no-zoom.js";
import { installProposal } from "./proposal.js";
import { play } from "./session.js";

const labels = {
  full: "通しで一台", gear: "機材を比べる", water: "水入れ", mix: "配合", pack: "詰め",
  holes: "穴あけ", heat: "炭焼き", timer: "蒸らし時間", dodge: "雑念回避", pull: "吸い出し", care: "熱管理",
};
const query = new URLSearchParams(location.search);
const entry = Object.hasOwn(labels, query.get("step")) ? query.get("step") : "mix";
const original = query.get("style") === "original";
const room = document.getElementById("room");
const preparing = document.getElementById("preparing");
const chapters = document.getElementById("chapters");
const resume = document.getElementById("resume");
const title = document.getElementById("room-title");
const switchView = document.getElementById("switch-view");
let current = entry, finished = false;
let leaving = false;
window.addEventListener("pagehide", () => { leaving = true; });
window.addEventListener("pageshow", event => {
  if (event.persisted) location.reload();
});

function url(step, old = original) {
  const href = new URL(location.href);
  href.searchParams.set("step", step);
  if (old) href.searchParams.set("style", "original");
  else href.searchParams.delete("style");
  return href.href;
}

// 既存の制作時計が読む一時停止信号。工程を作り直さずに「×」で戻せる。
function pauseClock(paused) {
  if (paused || rotateGuarded()) document.documentElement.dataset.rotateGuard = "true";
  else delete document.documentElement.dataset.rotateGuard;
  document.dispatchEvent(new Event("rotateguardchange"));
}

function menu(message) {
  finished = !!message;
  resume.hidden = finished;
  title.textContent = message || "工程を選ぶ";
  switchView.href = url(current, !original);
  switchView.textContent = original ? "試作の表示に切り替える" : "元の表示と比べる";
  for (const link of room.querySelectorAll("[data-entry]")) {
    link.setAttribute("aria-current", String(link.dataset.entry === current));
  }
  if (!room.open) {
    pauseClock(true);
    room.showModal();
  }
}

for (const [id, label] of Object.entries(labels)) {
  const link = document.createElement("a");
  link.href = url(id);
  link.textContent = label;
  link.dataset.entry = id;
  document.getElementById("sections").append(link);
}
chapters.textContent = original ? "工程・元" : "工程";
chapters.addEventListener("click", () => menu());
resume.addEventListener("click", () => room.close());
room.addEventListener("cancel", event => { if (finished) event.preventDefault(); });
room.addEventListener("close", () => pauseClock(false));
room.addEventListener("keydown", event => event.stopPropagation());
document.addEventListener("rotateguardchange", () => {
  if (room.open && !document.documentElement.dataset.rotateGuard) pauseClock(true);
});

async function start() {
  if (original) document.querySelectorAll("[data-proposal]").forEach(node => node.remove());
  else installProposal();
  installNoZoom();
  initStageFit(document.getElementById("stage"));
  installRotateGuard();
  initLayers();
  window.addEventListener("pointerdown", unlockAudio);
  window.addEventListener("keydown", unlockAudio);
  // 最新の表示定義を登録してから縦の外枠を初期化する。
  const [vertical] = await Promise.all([import("../../js/looks/vertical.js"), loadAll()]);
  enterEphemeralState(newState());
  await vertical.setActive(true);
  const result = await play(entry, id => {
    current = id;
    preparing.hidden = true;
  });
  menu(result);
}

start().catch(error => {
  if (leaving && error.name === "AbortError") return;
  console.error(error);
  preparing.hidden = true;
  menu("試遊を再開してください");
});
