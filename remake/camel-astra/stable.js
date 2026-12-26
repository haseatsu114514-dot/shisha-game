import { bondLevel, finishBond, medals, readBond, skills } from "./bond.js";
import { medalArt } from "./medal-art.js";
import { portrait } from "./portrait.js";

const marks = {
  breath: '<path d="M4 13h16a4 4 0 1 0-4-4M2 18h25a4 4 0 1 0-4-4M6 23h11a3 3 0 1 1-3 3"/>',
  grit: '<path d="M18 3 6 20h9l-1 11 13-18h-9z" fill="currentColor"/>',
  wind: '<path d="M3 8q12 2 26-4-1 6-11 9l8-1q-2 6-12 7h7q-4 8-14 6ZM5 29l12-14"/>',
};
const reactions = [
  "手のひらに、そっと鼻先をのせた。",
  "くすぐったそうに耳をぴくり。",
  "ふうっ。あったかい息が手にかかった。",
  "もう一度、と頭をすり寄せてきた。",
];

export const stableView = (icon) => `
  <section class="stable" aria-label="ハビーバ">
    <div class="paddock">
      <button class="stable-back round" aria-label="戻る">${icon("back")}</button>
      <strong>ハビーバ</strong>
      <button class="pet" aria-label="ハビーバをなでる">${portrait}<i>${icon("heart")}</i><span>なでる</span></button>
      <div class="reaction" role="status"></div>
    </div>
    <div class="bond">
      <strong>${icon("heart")} 絆 Lv.<b></b></strong><span></span>
      <small></small><div><i></i></div>
    </div>
    <div class="stable-tabs" role="group" aria-label="ハビーバの記録">
      <button class="show-skills">得意技</button>
      <button class="show-medals">メダル <b></b></button>
    </div>
    <div class="techniques">
      <div class="skill-hint"></div>
      ${skills.map(({ id, name, effect }, i) => `
        <button data-skill="${id}">
          <svg aria-hidden="true" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3">${marks[id]}</svg>
          <strong>${name}</strong><b>絆 Lv.${i + 2}</b><span>${effect}</span>
        </button>`).join("")}
    </div>
    <div class="collection">
      ${medals.map(({ id, name }) => `<button data-medal="${id}">${medalArt(id)}${name}</button>`).join("")}
      <div class="inscription" aria-live="polite"><b></b><span></span></div>
    </div>
  </section>`;

export function createStable({ $, action, change, record, save, onEquip, canEnter }) {
  let bond = readBond(record);
  let gained = [];
  let postRace;
  let lastRun;
  let learned;
  let selected, featured;
  let from;
  let pats = 0;
  const skillButton = (id) => $('[data-skill="' + id + '"]');
  const medalButton = (id) => $('[data-medal="' + id + '"]');

  function showLoadout() {
    const skill = skills.find(({ id }) => id === bond.habiba.skill);
    $(".visit-stable small").textContent = skill?.name || "";
    $(".loadout strong").textContent = "絆 Lv." + bondLevel(bond.plays);
    $(".loadout span").textContent = skill ? "得意技　" + skill.name
      : bond.plays ? "得意技を選ぶ" : "初完走で「深呼吸」習得";
  }

  function finish(run) {
    lastRun = run;
    const previous = bond;
    bond = finishBond(previous, run);
    showLoadout();
    save?.(bond);
    gained = bond.habiba.medals.filter((id) => !previous.habiba.medals.includes(id));
    $(".show-medals").classList.toggle("fresh", gained.length > 0);
    learned = skills.find((skill) => skill.plays === bond.plays);
    featured = gained.at(-1) ?? bond.habiba.medals.at(-1);
    selected = featured;
    postRace = run.rank === 1 ? "胸を張って、歓声のほうを見ている。"
      : run.rank === 4 ? "息が整うと、そっと肩に顔を寄せた。" : "砂を払うと、満足そうに目を細めた。";
    const level = bondLevel(bond.plays);
    $(".bond-reward strong").textContent = "絆 Lv." + level + (learned ? " ↑" : "");
    const next = skills[level - 1];
    $(".bond-reward small").textContent = learned ? learned.name + "を習得！"
      : next ? "次の技まであと" + (next.plays - bond.plays) + "走" : "最高レベル";
    $(".medal-reward strong").textContent = gained.length ? "新規 +" + gained.length
      : "所持 " + bond.habiba.medals.length + "/" + medals.length;
    $(".prizes").innerHTML = gained.length ? gained.map(medalArt).join("") : medalArt(featured);
  }

  // 同じ訪問の直近1走を振り返る。累積の絆と、1走ごとの達成条件を混ぜない。
  function hint(id) {
    if (id === "dawn") return "練習レースでも獲得できるよ";
    if (id === "steps") return "あと" + (3 - bond.plays) + "回完走で獲得";
    if (id === "crown") {
      if (!canEnter("expert")) return "標準大会の3位以内で上級大会が開くよ";
      const lead = lastRun?.cup === "expert" ? "前走は" + lastRun.rank + "着。" : "上級大会に挑戦！ ";
      return lead + "最後の直線でムチを使おう";
    }
    if (id === "star") return lastRun ? "前走は" + lastRun.rank + "着。次は先頭を狙おう" : "まずは短い入門大会で挑戦しよう";
    if (id === "bell") return lastRun ? "前走の最大コンボ　" + lastRun.bestCombo + " / 5" : "輪が重なるたびに1回ずつ声をかけよう";
    return lastRun ? "前走の応戦成功　" + lastRun.counters + " / 2" : "金色のムチを押すか、押し直そう";
  }

  function showMedal(id) {
    selected = id;
    for (const medal of medals) medalButton(medal.id).setAttribute("aria-pressed", String(id === medal.id));
    const medal = medals.find((m) => m.id === id);
    const owned = bond.habiba.medals.includes(id);
    $(".inscription b").textContent = (owned ? "獲得済み" : "獲得条件") + "　" + medal.goal;
    $(".inscription span").textContent = owned ? medal.memory : hint(id);
  }

  function showSkills() {
    for (const [i, skill] of skills.entries()) {
      const button = skillButton(skill.id);
      const equipped = bond.habiba.skill === skill.id;
      button.disabled = bond.plays < skill.plays;
      button.setAttribute("aria-pressed", String(equipped));
      button.querySelector("b").textContent = button.disabled ? "絆 Lv." + (i + 2) + " で習得" : equipped ? "✓ 選択中" : "選ぶ";
    }
  }

  function tab(skillsOpen) {
    if (!skillsOpen) $(".show-medals").classList.remove("fresh");
    $(".techniques").hidden = !skillsOpen;
    $(".collection").hidden = skillsOpen;
    $(".show-skills").setAttribute("aria-pressed", String(skillsOpen));
    $(".show-medals").setAttribute("aria-pressed", String(!skillsOpen));
  }

  function open(origin, collection = false) {
    from = origin;
    const { plays, habiba } = bond;
    const level = bondLevel(plays);
    const next = skills[level - 1];
    const max = skills.at(-1).plays;
    $(".bond b").textContent = level;
    $(".bond span").textContent = next ? "あと" + (next.plays - plays) + "回完走で「" + next.name + "」習得" : "最高レベル　通算" + plays + "回完走";
    $(".bond i").style.width = Math.min(1, plays / max) * 100 + "%";
    $(".bond small").textContent = next ? "通算 " + plays + " / " + max + " 走" : "全技習得";
    $(".pet").classList.remove("happy");
    $(".skill-hint").textContent = plays ? "得意技をひとつ選ぼう。発動は1レースに1回。" : "着順にかかわらず、完走するたびに絆が深まるよ。";
    $(".reaction").textContent = origin === "result" ? postRace : plays ? "こちらに気づいて、耳を立てた。" : "ハビーバが、じっとこちらを見ている。";
    $(".show-medals b").textContent = habiba.medals.length === medals.length ? "全種達成！" : habiba.medals.length + "/" + medals.length;
    for (const { id, name } of medals) {
      const owned = habiba.medals.includes(id);
      const button = medalButton(id);
      button.classList.toggle("locked", !owned);
      button.classList.toggle("fresh", gained.includes(id));
      button.setAttribute("aria-label", name + (owned ? " 獲得済み" : " 未獲得"));
    }
    showMedal((collection ? featured : selected) || "dawn");
    showSkills();
    tab(!collection);
    change("stable");
  }

  for (const { id } of skills) {
    action('[data-skill="' + id + '"]', () => {
      bond.habiba.skill = bond.habiba.skill === id ? null : id;
      save?.(bond);
      onEquip?.(bond.habiba.skill);
      showLoadout();
      showSkills();
    });
  }
  for (const { id } of medals) action('[data-medal="' + id + '"]', () => showMedal(id));
  action(".pet", () => {
    $(".reaction").textContent = reactions[pats++ % reactions.length];
    const pet = $(".pet");
    pet.classList.remove("happy");
    void pet.offsetWidth;
    pet.classList.add("happy");
  });
  const back = () => change(from);
  showLoadout();
  action(".loadout", () => open("cups"));
  action(".visit-stable", () => open("title"));
  action(".bond-reward", () => open("result"));
  action(".medal-reward", () => open("result", true));
  action(".stable-back", back);
  action(".show-skills", () => tab(true));
  action(".show-medals", () => tab(false));
  return {
    finish,
    back,
    get skill() { return bond.habiba.skill; },
    get firstWin() { return gained.includes("star"); },
  };
}
