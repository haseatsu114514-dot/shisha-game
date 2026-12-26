import { raceBib } from "./camel.js";
import { profiles, DUEL_LENGTH, ATTACK_LENGTH, attackPhase } from "./model.js";

const tips = {
  kamal: "並んだ瞬間、もう鼻先が出てる。こいつ、ごはんの時も一番乗り！",
  reef: "後ろにいるからって油断した？　ほら、最後に白い鼻がすっと出る。",
  sabur: "隣にぴたりとついてくる。真ん中でぐっと踏み込むから、見逃すなよ！",
};

// セーブや競走の乱数を使わず、仕掛けどころを何度でも予習できる。
export function rivalGuide({ $, action, assets, change, track, motion }) {
  const root = $(".rivals");
  const ctx = $(".portrait canvas").getContext("2d");
  const cursor = $(".timeline b");
  const face = $(".comment img");
  let selected = 0, start, last;
  const buttons = profiles.map((rival, i) => {
    const button = document.createElement("button");
    button.textContent = rival.name;
    button.style.setProperty("--team", raceBib(i + 1).cloth);
    button.dataset.runner = rival.id;
    $(".roster").append(button);
    action('[data-runner="' + rival.id + '"]', () => select(i));
    return button;
  });

  function select(index) {
    selected = index;
    const rival = profiles[index];
    const { cloth, edge, number } = raceBib(index + 1);
    root.style.setProperty("--team", cloth);
    root.style.setProperty("--shine", edge);
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
    $(".silks b").textContent = number;
    $(".silks strong").textContent = rival.name;
    $(".silks span").textContent = rival.style;
    $(".comment p").textContent = tips[rival.id];
    $(".timeline").setAttribute("aria-label", rival.name + "の仕掛けは" + rival.attackAt + "秒から" + (rival.attackAt + ATTACK_LENGTH) + "秒まで");
    $(".timeline i").style.left = (100 * rival.attackAt) / DUEL_LENGTH + "%";
    $(".timeline i").style.width = (100 * ATTACK_LENGTH) / DUEL_LENGTH + "%";
    start = performance.now();
    last = -Infinity;
    draw(start);
  }

  function resize() {
    const { clientWidth, clientHeight, width } = ctx.canvas;
    if (!clientWidth || !clientHeight) return;
    ctx.canvas.height = Math.round(width * clientHeight / clientWidth);
    last = -Infinity;
    draw(performance.now());
  }

  function draw(now) {
    if (now - last < 1000 / 30) return;
    last = now;
    const rival = profiles[selected];
    const elapsed = motion.matches ? rival.attackAt + ATTACK_LENGTH / 2 : Math.max(0, now - start) / 1000;
    const t = elapsed % DUEL_LENGTH;
    const attack = attackPhase(rival, t);
    cursor.style.left = (100 * t) / DUEL_LENGTH + "%";
    // 蹄と砂の位相は３秒ごとに巻き戻さない。
    const pushing = Math.floor(elapsed / DUEL_LENGTH) * ATTACK_LENGTH
      + Math.min(ATTACK_LENGTH, Math.max(0, t - rival.attackAt));
    const meters = (14 + rival.rest) * elapsed + (rival.attack - rival.rest) * pushing;
    const speed = 14 + (attack === null ? rival.rest : rival.attack);
    track.preview(ctx, selected + 1, meters, speed, elapsed, attack);
  }

  action(".scout", () => {
    if (!face.src) face.src = assets("../img/ui/face_icons/new/face_faris.webp");
    change("rivals");
    select(selected);
  });
  return { draw, resize };
}
