// 手帳の日付は通算日で照合し、紙面に出す時だけ章内のDAYに直す。予定は保存しない。
import { chapterDay, chapterFinalDay, departureDay } from "../core/chapter-clock.js";
import { storyDate } from "./story-date.js";
import { invitationSlots } from "./invitations.js";
import { TOURNAMENT_DAY } from "../core/rules.js";
import { CH2_DAY_SCENES } from "../chapters/ch2-story-data.js";
import { CH3_DAILY_PLAN, chapterThreeScenes } from "../chapters/ch3-progress.js";
import { CH4_STORY_NIGHTS, chapterFourTournamentDay, DUBAI_DEADLINES, NARU_TALK_DEADLINES } from "../chapters/ch4-progress.js";
import { cateringRequestById, cateringState } from "../chapters/ch5-catering-model.js";
import { chapterFourStaffNight } from "../chapters/ch4-staff-work-progress.js";

const GOALS = ["", "SMOKE CROWN CUP", "HAZE: OPEN CLOUD", "HAZE: NATIONAL TOKYO", "HAZE: GRAND SMOKE", "博士との勝負"];

export function chapterPlanner(game, { nights = {}, tonight, mornings = {}, invitations = [], nameOf = id => id } = {}) {
  const { chapter, day, flags } = game;
  const departure = departureDay(game);
  const start = departure ?? day - chapterDay(game) + 1;
  const length = departure ? TOURNAMENT_DAY : chapter === 4 ? chapterFourTournamentDay(game) : chapterFinalDay(game);
  const final = length == null ? null : start + length - 1;
  const entries = new Map();
  function add(date, slot, label, kind = "story") {
    if ((slot !== 0 && slot !== 1) || !Number.isInteger(date) || date < day || date > (final ?? Infinity) || !label) return;
    if (!entries.has(date)) entries.set(date, [[], []]);
    const cell = entries.get(date)[slot];
    if (!cell.some(entry => entry.label === label && entry.kind === kind)) cell.push({ label, kind });
  }
  const local = (number, ...entry) => add(start + number - 1, ...entry);
  for (const [date, event] of Object.entries(mornings)) if (!event.done?.()) add(Number(date), 0, event.label);
  for (const [date, event] of Object.entries(nights)) {
    if (event.done?.()) continue;
    if (event.deadline) add(event.deadline, 1, event.label, "deadline");
    else if (event.schedule !== "regular" && (Number(date) !== day || !tonight)) add(Number(date), 1, event.label, "after");
  }
  for (const event of tonight || []) add(day, 1, event.label, "after");
  if (chapter === 1) {
    if (!flags._errand_scout_done) local(1, 0, "仕入れとKEMURIYAの偵察");
    local(1, 1, "初日のシフト");
    // #4822: DAY2の朝は二軒へ届けてから、その帰りに参加登録
    if (!flags._delivery_report_done && !(flags._delivery_adam_done && flags._delivery_minto_done)) local(2, 0, "二軒への配達");
    if (!flags._c_station_registered) local(2, 0, "大会の参加登録");
    if (!flags._ch1_day3_kannon_done) local(3, 0, "観音堂へ", "morning");
  } else if (chapter === 2) {
    for (const scene of CH2_DAY_SCENES) {
      if (!flags[`_ch2_read_${scene.id}`] && (start + scene.day - 1 > day || !scene.when || scene.when(game)))
        local(scene.day, 0, scene.label, scene.keepsAction ? "morning" : "story");
    }
  } else if (chapter === 3) {
    const scenes = chapterThreeScenes(game).slice(flags._ch3_intro?.stage || 0);
    for (const scene of scenes) {
      const plan = flags._ch3_intro?.routeVersion === 3 ? CH3_DAILY_PLAN[scene.id] : scene;
      if (plan) local(plan.day, plan.slot ?? 1, scene.label, plan.kind === "night" ? "after" : "story");
    }
  } else if (chapter === 4 && (departure || flags._ch4?.routeVersion === 2)) {
    const read = flags._ch4?.read || {};
    if (!flags._ch4_tour) local(1, 0, "ドバイの街を回る");
    for (const story of CH4_STORY_NIGHTS) if (!read[story.id] && (start + story.day - 1 > day || !tonight)) local(story.day, 1, story.label, "from");
    for (const [id, date, label] of [["ch4_festa", DUBAI_DEADLINES.festa, "FESTA"], ["ch4_stranger_first", DUBAI_DEADLINES.first, "スーク"], ["ch4_stranger_second", DUBAI_DEADLINES.second, "路地裏のカフェ"]]) {
      if (!read[id]) local(date, 1, label, "deadline");
    }
    NARU_TALK_DEADLINES.forEach((date, i) => {
      if (i >= (flags._ch4_dubai_talks?.naru || 0)) local(date, 1, "なると話す", "deadline");
    });
    for (let date = Math.max(day + 1, start); date < final; date++) {
      const work = chapterFourStaffNight({ ...game, day: date });
      if (work) add(date, 1, work.label, "after");
    }
    local(length - 1, 1, "大会前夜祭");
  }
  if (chapter === 5) {
    const { offer } = cateringState(game);
    if (offer) {
      const job = cateringRequestById(offer.id);
      if (offer.assigned === "tsumugi") add(offer.jobDay, job.slot, `つむぎの出張・${job.title}`, "booked");
      else add(offer.until, job.slot, offer.accepted == null ? `${job.title}の返事` : job.title, "deadline");
    }
  }
  if (departure) add(departure, 0, chapter === 3 ? "東京へ出発" : "ドバイへ出発");
  const person = id => nameOf(id) || "連絡先";
  for (const item of invitations) add(item.day, item.slot, `${person(item.sender)}からの誘い`, "offer");
  const invite = game.pendingInvite;
  if (invite) {
    const label = invite.event === "__sumi_baito__" ? "tonariのシフト" : invite.event === "__mukai_baito__" ? "mukaiの店番"
      : `${person(invite.sender)}と${invite.afterClose ? "閉店後に会う" : "会う"}`;
    for (let slot = invite.slot; slot < Math.min(2, invite.slot + invitationSlots(invite.event)); slot++) add(invite.day ?? day, slot, label, "booked");
  }
  if (chapter === 3) for (const visit of game.tokyoVisits?.plans || []) {
    if (visit.status === "returned") continue;
    if (!visit.met && visit.meetup) add(visit.meetup.day, visit.meetup.slot, `${person(visit.characterId)}を東京駅へ迎えに`, "booked");
    if (!visit.dateDone && visit.date) add(visit.date.day, visit.date.slot, `${person(visit.characterId)}と東京を歩く`, "booked");
  }
  const end = final ?? Math.max(day + 6, ...entries.keys());
  const days = [];
  for (let date = day; date <= end; date++) {
    const prep = departure && date < departure;
    days.push({ date, calendar: storyDate(game, date), number: prep ? date - day + chapterDay(game) : date - start + 1,
      prep: !!prep, today: date === day, goal: date === final, slots: entries.get(date) || [[], []] });
  }
  return { days, goal: GOALS[chapter], left: final === null ? null : Math.max(0, final - day) };
}
