// 本編のセーブ・起動処理を通さず、発表だけを繰り返し再生する。
import { DB, realName, useManifest } from "./core/data.js";
import { unlockAudio } from "./core/audio.js";
import { TOURNAMENT_PANELS } from "./core/judge-preferences.js";
import { CH1_CONTESTANTS } from "./craft/ch1-votes.js";
import { CONTESTANTS as CH2_CONTESTANTS } from "./chapters/ch2-tournament-state.js";
import { CONTESTANTS as CH3_CONTESTANTS } from "./chapters/ch3-tournament-state.js";
import { CH4_CONTESTANTS } from "./chapters/ch4-tournament-state.js";
import { chapterFourNameOf } from "./chapters/ch4-standings.js";
import { RIVAL_BATTLE_BASE } from "./daily/rival-battle.js";
import { showVoteRoulette, showRivalVerdict } from "./craft/vote-roulette.js";

const rounds = [
  { label: "地元大会", title: TOURNAMENT_PANELS[1].event, contestants: CH1_CONTESTANTS },
  { label: "県大会", title: TOURNAMENT_PANELS[2].event, contestants: CH2_CONTESTANTS },
  { label: "全国大会", title: TOURNAMENT_PANELS[3].event, contestants: CH3_CONTESTANTS },
  { label: "世界大会", title: TOURNAMENT_PANELS[4].event, contestants: CH4_CONTESTANTS,
    names: Object.fromEntries(CH4_CONTESTANTS.map(id => [id, chapterFourNameOf(id)])) },
  { title: "二台分の挙手", contestants: ["hajime", "shisha_9000"], resultLabel: "勝者" },
];
const match = document.querySelector("#match");
const winner = document.querySelector("#winner");
const play = document.querySelector("#play");
const controls = document.querySelector("fieldset");
const error = document.querySelector("#error");
const dots = document.querySelector(".dots");
const faceFolders = { 24: "coarse/", 32: "", 64: "fine/" };

function faceUrl(id) {
  const size = dots.querySelector(":checked").value;
  return `img/ui/vote-roulette/${faceFolders[size]}${id}.png`;
}

async function preview() {
  const [manifest, characters] = await Promise.all(["data/manifest.json", "../data/characters.json"]
    .map(async path => (await fetch(path)).json()));
  useManifest(manifest);
  DB.characters = Object.fromEntries(characters.map(c => [c.id, c]));

  rounds.forEach(({ label, title }, i) => match.add(new Option(`第${i + 1}章　${label ?? title}`, i)));
  for (const rival of Object.keys(RIVAL_BATTLE_BASE)) {
    match.add(new Option(`一台勝負　対${realName(rival)}`, rounds.length));
    rounds.push({ rival, contestants: ["hajime", rival] });
  }
  function renderFaces() {
    const faces = Array.from(winner.options).slice(1).map(option => {
      const img = new Image();
      img.src = faceUrl(option.value);
      img.alt = option.textContent;
      return img;
    });
    document.querySelector("#cast").replaceChildren(...faces);
  }
  function lineup() {
    const { contestants, names } = rounds[match.value];
    winner.replaceChildren(new Option("おまかせ", ""));
    for (const id of contestants) winner.add(new Option(names?.[id] ?? realName(id), id));
    renderFaces();
    play.textContent = "開票する";
  }
  match.addEventListener("change", lineup);
  dots.addEventListener("change", renderFaces);
  play.addEventListener("click", async () => {
    controls.disabled = true;
    error.textContent = "";
    try {
      unlockAudio({ warm: false });
      const round = rounds[match.value];
      const ids = round.contestants;
      const id = winner.value || ids[Math.floor(Math.random() * ids.length)];
      if (round.rival) await showRivalVerdict(round.rival, id === "hajime" ? "win" : "lose", () => true, faceUrl);
      else await showVoteRoulette({ ...round, winner: id, faceUrl });
      play.textContent = "もう一度開票する";
    } catch (err) {
      error.textContent = `開票できませんでした。 ${err.message}`;
    } finally {
      controls.disabled = false;
      play.focus();
    }
  });
  const params = new URLSearchParams(location.search);
  const size = params.get("dots");
  if (Object.hasOwn(faceFolders, size)) dots.querySelector(`[value="${size}"]`).checked = true;
  lineup();
  const selected = params.get("winner");
  if (rounds[match.value].contestants.includes(selected)) winner.value = selected;
  controls.disabled = false;
}

preview().catch(err => { error.textContent = `データを読み込めませんでした。 ${err.message}`; });
