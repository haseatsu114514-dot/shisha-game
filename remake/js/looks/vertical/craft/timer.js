// 縦画面の作る場面: 蒸らし時間を決めるタイマー（試作の timer・VPL105・VPL127〜VPL130）。上の絵＝縦長のキッチンタイマー（液晶の数字と
// 4つの物理ボタンを重ねる。数字は絵に焼き込まない）、右＝蒸らし後の温度の目安（温度計の針と幅）、下＝早見の 3分・5分・8分 とリセット、
// いちばん下＝分（＋1分）・秒（＋10秒）・スタート。
// 本編の runSteamTimer から時間・操作・目安の幅・雑念回避の長さを直接受け取る。
// 時間の刻み・上限・最短・目安の計算は本編のまま（ここでは数えない）。
// 工程の初回の説明（本編はタイマーを出す前に開く）の間は、説明が指すボタンを押せる形で見せる（本編のボタンが無いので押しても何も起きない）。
// 説明のスポットライト（craft/tutorial.js・VPN32）は、タイマーの絵と液晶→分・秒→早見→温度計（無ければ液晶）→スタートの順に明るく抜く。
import { imgFileUrl } from "../../../core/img-file.js";
import { el } from "../../../core/util.js";
import { TUTORIAL_STEP_HELP } from "../../../craft/bench-ui.js";
import { sessionAtBench } from "../../../craft/session.js";
import { steamPresets, clockTime, steamTimeLabel, STEAM_MINUTE_STEP, STEAM_SECOND_STEP } from "../../../craft/steam-time.js";
import { speech } from "./tutorial.js";

// 縦長のキッチンタイマーの絵（試作の KTIMER）。液晶＝左・上・幅・高さ（絵に対する %）、ボタン＝中心の横・縦・幅・高さ（%）・字の大きさ（cqw）
const KTIMER = { ar: [885, 1207], lcd: [12.54, 12.84, 74.58, 29.16],
  keys: { min: [29.49, 58.74, 33.0, 13.58, 8.4], sec: [69.04, 58.91, 32.54, 13.25, 8.4], reset: [29.27, 77.97, 32.55, 13.59, 5], start: [68.81, 77.8, 32.09, 13.25, 4.6] } };
const KEY_TEXT = { min: ["分"], sec: ["秒"], start: ["スタート", "＆ストップ"], reset: ["リセット"] };
const INCREMENTS = { min: steamTimeLabel(STEAM_MINUTE_STEP), sec: steamTimeLabel(STEAM_SECOND_STEP) };
// 液晶の7つの区画（本編 craft/digital-clock.js と同じ形）
const SEG_DIGITS = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];
const SEG_PATHS = { a: "M6 2h28l4 4-4 4H6L2 6Z", b: "m38 8 4 4v20l-4 4-4-4V12Z", c: "m38 38 4 4v20l-4 4-4-4V42Z", d: "M6 64h28l4 4-4 4H6l-4-4Z",
  e: "m2 38 4 4v20l-4 4-4-4V42Z", f: "m2 8 4 4v20l-4 4-4-4V12Z", g: "M6 33h28l4 4-4 4H6l-4-4Z" };
const lcdSvg = `<svg viewBox="-4 -2 223 80" aria-hidden="true">${[2, 52, 122, 172].map((x) => `<g transform="translate(${x} 0)">${
  Object.values(SEG_PATHS).map((p) => `<path d="${p}"/>`).join("")}</g>`).join("")
}<circle class="on" cx="108" cy="25" r="3"/><circle class="on" cx="108" cy="50" r="3"/></svg>`;
const segments = Object.keys(SEG_PATHS);
const pc = (v) => `${v}%`;
// 本編の説明。チュートリアル・練習の初回は TUTORIAL_STEP_HELP.timer、大会・リハーサルの初回とチュートリアル以外の「?」は
// 本編 craft/timer.js の runSteamTimer が stepPanel に渡す文（TIMER_HINT。本編の文が変わったら、既定の段＝「。」で区切って操作の段を指す、に戻る）。
// この2つの文の時は段を分けて、指す所を決める
const TIMER_HELP = speech(TUTORIAL_STEP_HELP.timer.detail);
const TIMER_HINT = "分・秒ボタンか下の時間で蒸らし時間を設定し スタートで開始する";
const ABOUT_HEAT = /温度|目安/;

export const timerView = {
  id: "timer",
  step: "steam", // 本編は蒸らしの工程の中で時間を決める（パネルの工程は steam のまま）
  match: panel => panel.craftStep?.id === "timer",
  intro: true, // runSteamTimer はタイマーを出す前に初回の説明を開く（雑念回避の説明は場を出してから）
  // 説明のスポットライトの段（craft/tutorial.js）。温度計は、蒸らし時間を決め始めてから本編が出す（初回の説明の間は無いので液晶を指す）
  tutorial: ({ text, lines, extras }) => {
    // 補足（「?」に本編が足す雑念回避と温度の話）: 温度の話なら温度計、ほかは液晶を指す
    const extra = extras.map((line) => ({ ...line, target: ABOUT_HEAT.test(line.say) ? ["thermo", "lcd"] : "lcd" }));
    if (text === TIMER_HELP) return [
      { target: "timer", label: "時計はゲーム内の時間だ 実際は短い弾よけに挑むぞ", say: "葉全体に熱をなじませる工程だ" }, // 本編の文のまま
      { target: "presets", say: "3分・5分・8分は押せば一発だ 迷ったら5分" }, // 足した文（早見の札。「迷ったら5分」は作る場面の一言と同じ）
      { target: ["thermo", "lcd"], label: "緑に届かなくても次の吸い出しで温度を上げられる", say: "熱の目安を見て 3〜10分の範囲で時間を決めろ" }, // 本編の文のまま
      // 「分は1分、秒は10秒ずつ」（ボタンに＋1分・＋10秒とある）と「時間を決めたら、スタートだ」は省いた（2026-12-19 オーナー・TRIM10）
    ];
    // 本編の文は一文で3行になるので、スミさんの口調の2つの段に分ける（練習の時間は案内しない）
    if (text === TIMER_HINT) return [
      { target: "set", say: "分・秒か下の時間で 蒸らし時間を決めろ" }, // 足した文（本編の「分・秒ボタンか下の時間で蒸らし時間を設定し」を口調に）
      ...extra,
    ];
    return [...lines.map((say) => ({ target: "ctrl", say })), ...extra];
  },
  create({ sync, cs, presetMinutes = steamPresets() }) {
    const versus = cs?.practiceKind === "versus";
    let panel = null, sig = "", started = false, seconds = 0;
    let shownDigits = "";
    const lcd = el("output.vtc-lcd", { "aria-live": "polite", dataset: { test: "vt-timer-lcd" },
      html: lcdSvg,
      style: { left: pc(KTIMER.lcd[0]), top: pc(KTIMER.lcd[1]), width: pc(KTIMER.lcd[2]), height: pc(KTIMER.lcd[3]) } });
    const digitGroups = [...lcd.querySelectorAll("g")];
    const keys = {};
    for (const [id, [x, y, w, h, fs]] of Object.entries(KTIMER.keys)) {
      // 水煙VSは押すとすぐ雑念回避へ進む。実機の「ストップ」は使わない。
      const captions = versus && INCREMENTS[id] ? ["＋" + INCREMENTS[id]]
        : versus && id === "start" ? ["スタート"] : KEY_TEXT[id];
      keys[id] = el(`button.vtc-kt.vtc-kt-${id}`, { type: "button",
        "aria-label": versus && INCREMENTS[id] ? INCREMENTS[id] + "足す" : null,
        dataset: { key: id, test: `vt-timer-key-${id}` },
        style: { left: pc(x), top: pc(y), width: pc(w), height: pc(h), fontSize: `${fs}cqw` } },
        captions.flatMap((line, i) => (i ? [el("br"), line] : [line])));
    }
    const ktimer = el("div.vtc-ktimer", { style: { "--ar": String(KTIMER.ar[0] / KTIMER.ar[1]), aspectRatio: `${KTIMER.ar[0]} / ${KTIMER.ar[1]}` } }, [
      el("img", { src: imgFileUrl("ui/vertical-craft/ui-ktimer-tall.webp"), alt: "", draggable: "false" }), lcd, ...Object.values(keys),
    ]);
    const shorten = el("button.vtc-shorten", { type: "button", hidden: true, dataset: { test: "vt-timer-shorten" } });
    const stage = el("div.vtc-timer", [ktimer]);
    const pic = el("div.vtc-timer-pic", [stage, shorten]);
    const presets = presetMinutes.map((m) => el("button.vtc-preset", { type: "button", text: `${m}分`, dataset: { key: `p${m}`, test: `vt-timer-preset-${m}` } }));
    const presetReset = el("button.vtc-preset.reset", { type: "button", text: "リセット", dataset: { key: "reset", test: "vt-timer-preset-reset" } });
    const presetRow = el("div.vtc-presets", [...presets, presetReset]);
    const round = (key, label, text, lab) => el(`button.vtc-ok.vtc-t-${key}`, { type: "button", "aria-label": label, dataset: { key, test: `vt-timer-${key}` } }, [
      el("span.vtc-ok-t", { text }), lab ? el("small.vtc-lab", { text: lab }) : null,
    ]);
    const tMin = round("min", INCREMENTS.min + "足す", "分", "＋" + INCREMENTS.min);
    const tSec = round("sec", INCREMENTS.sec + "足す", "秒", "＋" + INCREMENTS.sec);
    const tStart = round("start", "スタート", "スタート");
    const duration = versus && el("small.vtc-lab", { hidden: true });
    if (duration) tStart.append(duration);
    const ctrl = el("div.vtc-timer-ctrl", [presetRow, tMin, tSec, tStart]);

    const hitMotion = new Map();
    /** 押した印（絵の物理ボタンが一瞬沈む）。下の段の分・秒・スタート・リセットも同じボタンを押したことにする */
    const hit = (key) => {
      const kt = keys[key];
      if (!kt) return;
      hitMotion.get(key)?.cancel();
      hitMotion.set(key, kt.animate([
        { ...(versus ? { filter: "brightness(.82)" } : { backgroundColor: "#0003" }), transform: "translate(-50%, calc(-50% + 0.25cqw))" },
        { ...(versus ? { filter: "none" } : { backgroundColor: "transparent" }), transform: "translate(-50%, -50%)" },
      ], { duration: 200, easing: "ease-out" }));
    };
    function press(key) {
      if (started) return; // スタートを押した後は、本編が次の工程へ移るまで受けない
      const step = panel?.craftStep;
      if (step?.id !== "timer" || step.disabled[key] || panel.closest("[inert]")) return;
      hit(key);
      if (key === "start") { started = true; stage.classList.add("go"); }
      step.press(key);
      sync();
    }
    for (const button of [...Object.values(keys), ...presets, presetReset, tMin, tSec, tStart]) {
      button.addEventListener("click", () => press(button.dataset.key));
    }
    shorten.addEventListener("click", () => press("shorten"));

    return {
      pic, ctrl,
      spots: { timer: ktimer, lcd, dial: [tMin, tSec], presets: presetRow, set: [presetRow, tMin, tSec], start: tStart },
      // 大会とリハーサルは、本編も練習の決まった時間を案内しない（craft/session.js の explainStepOnce）。
      // 雨の日は、湿気で熱が入りにくい（RNY02。蒸らし後の温度が晴れの日より低い）ので、長めに蒸らすよう言う
      coach: (bench) => {
        const hint = panel?.craftStep?.steveHint;
        if (hint) return hint;
        if (sessionAtBench(bench)?.environment?.rainy) return "雨で熱が入りにくい いつもより長めに蒸らせ";
        return ["tournament", "rehearsal"].includes(bench.dataset.mode) ? "時間を決めたら スタートだ" : "時間を決めろ 迷ったら5分";
      },
      thermo() {
        const step = panel?.craftStep;
        if (!step?.forecast) return null;
        const { bands, bounds, text } = step.forecast;
        return { bands, bounds, timer: step, seconds, mode: "forecast", note: "目安",
          label: bounds ? `蒸らし後の温度の目安 ${text} ${step.main}` : "蒸らし後の温度の目安" };
      },
      get seconds() { return seconds; },
      sync(livePanel) {
        panel = livePanel;
        const step = panel.craftStep;
        seconds = step?.seconds || 0;
        const clock = clockTime(seconds);
        const state = step?.disabled || {};
        const next = JSON.stringify([clock, state, step?.canShorten, step?.shortened, started]);
        if (next === sig) return;
        sig = next;
        if (duration) {
          const show = !state.start && step?.dodgeSeconds > 0;
          duration.hidden = !show;
          duration.textContent = show ? "約" + step.dodgeSeconds + "秒" : "";
          tStart.setAttribute("aria-label", show ? "スタート、回避は" + duration.textContent : "スタート");
        }
        const digits = clock.replace(":", "").padStart(4, "0");
        if (digits !== shownDigits) {
          digitGroups.forEach((group, i) => {
            if (digits[i] === shownDigits[i]) return;
            const lit = SEG_DIGITS[Number(digits[i])] || "";
            segments.forEach((segment, j) => group.children[j].classList.toggle("on", lit.includes(segment)));
          });
          shownDigits = digits;
          lcd.setAttribute("aria-label", `蒸らし時間 ${Math.floor(seconds / 60)}分${seconds % 60}秒`);
        }
        for (const button of presets) button.setAttribute("aria-pressed", String(seconds === Number(button.dataset.key.slice(1)) * 60));
        for (const [key, off] of Object.entries(state)) {
          keys[key].disabled = off || started;
          const button = { min: tMin, sec: tSec, start: tStart }[key];
          if (button) button.disabled = off || started;
        }
        presetReset.disabled = state.reset || started;
        for (const button of presets) button.disabled = started;
        // 慣れた人だけの「雑念回避を短めにする」（本編の steam-shorten。初回・チュートリアルには無い）
        shorten.hidden = !step?.canShorten;
        if (step?.canShorten) {
          const on = !!step.shortened;
          shorten.setAttribute("aria-pressed", String(on));
          const duration = step.dodgeSeconds ? ` 約${step.dodgeSeconds}秒` : "";
          shorten.textContent = on ? `雑念回避：短め${duration}（戻す）` : `雑念回避${duration}を短く`;
          shorten.disabled = started;
        }
      },
      leave() { for (const motion of hitMotion.values()) motion.cancel(); panel = null; },
    };
  },
};
