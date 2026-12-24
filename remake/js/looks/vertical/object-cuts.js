// 台本を送る操作や既読を増やさず、物が話題になる一行だけ手元へ寄る。
import { el } from "../../core/util.js";
import { motionOK, renderObject } from "../../core/atelier.js";
import { isActiveDialogueLine } from "../../vn/engine.js";

const shots = {
  ch1_opening: [2, "light"],
  ch1_day7_last_night: [0, "tonari-closed"],
  ch2_shift_talk_one_hose: [0, "tonari-dusk"],
  ch2_shift_talk_first_timer: [26, "receipt"],
  ch3_prep_farewell: [0, "tonari-closed"],
  ch5_tsumugi_serving: [0, "tonari-dusk"],
  ch1_tsumugi_sketch: [0, "tsumugi"],
  ch1_adam_third: [13, "adam"],
  bond_after_minto_5: [0, "minto"],
  bond_after_naru_3: [0, "naru"],
  bond_after_steve_2: [0, "steve"],
  ch3_volk_fourth: [10, "volk"],
  ch2_city_ageha_inside: [4, "ageha"],
  ch4_sumi_return: [15, "sumi"],
  ch1_tournament_arrival: [13, "pass"],
  ch1_tournament_reveal: [12, "trophies"],
  ch1_rio_second: [0, "samples"],
  ch2_city_arrival: [22, "cards"],
  ch2_rest_notebook: [0, "desk-2"],
  ch3_tokyo_room_rest_e: [0, "journal"],
  ch5_match_day_arrival: [36, "robot"],
  ch3_prep_opening: [0, "lights"],
  ch5_tsumugi_first_day: [27, "tonari-counter"],
  ch2_city_return: [10, "train"],
  interval_day1_naru_lime: [1, "phone"],
  interval_day2_adam_lime: [1, "phone"],
  interval_day5_eve: [5, "sign"],
  ch2_shift_talk_salaryman: [17, "receipt-roll"],
  ch3_outing_mukai_steve: [19, "page"],
  ch3_club_floor_edge: [0, "ice"],
};

export function focusObject(actors, id, blocked) {
  const shot = Object.hasOwn(shots, id) && shots[id];
  const key = !blocked && shot && isActiveDialogueLine(shot[0]) ? shot[1] : null;
  const old = actors.nextElementSibling;
  const previous = old?.classList.contains("atelier-shot") ? old : null;
  if (previous?.dataset.object === key) return;
  previous?.remove();
  if (key) actors.after(renderObject(key));
}

const shops = {
  tonari: "tonari", adam: "eden", minto: "minto", ch2_ageha: "ageha", ch2_kumicho: "kanzaki", ch2_rei: "kuraudo",
  ageha: "ageha", kumicho: "kanzaki", kuraudo: "kuraudo",
};

export function showShopSign(root, id) {
  if (!Object.hasOwn(shops, id) || !motionOK()) return;
  root.querySelector(".atelier-entry")?.remove();
  const art = renderObject("sign-" + shops[id]);
  const sign = el("div.atelier-entry", { "aria-hidden": "true" }, [art]);
  root.append(sign);
  sign.onanimationend = e => { if (e.target === sign) sign.remove(); };
  setTimeout(() => sign.remove(), 1050);
}
