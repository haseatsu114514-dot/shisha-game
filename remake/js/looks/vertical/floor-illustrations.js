// 店番用の挿絵。接客は、店のメニューに描いた道具と吹き出しで選ぶ。
const DRAWING = {
  heat: `<path class="paint" d="M9 41h46l-5 11H14z"/>
    <path d="M9 41h46l-5 11H14zM16 46h32M18 52l-2 5m30-5 2 5M8 41h48"/>
    <path class="paint" d="M19 34q-6-7 1-17 0 6 5 6Q24 13 35 5q-2 11 7 16l3-7q10 14 0 21z"/>
    <path class="light" d="M27 35q-3-6 5-14 1 5 5 7l2 7"/>
    <path d="m12 40 3-7 12-1 3 8m2 0 4-7 12 1 3 6M11 20l-2-4m44 8 3-4"/>`,
  water: `<path class="light" d="m13 14 6 39c0 6 26 6 26 0l6-39"/>
    <path class="paint" d="M16 29q6-5 16 0t16 0l-3 22q-12 6-26 0Z"/>
    <ellipse cx="32" cy="14" rx="19" ry="5"/>
    <path class="light" d="m19 23 11-3 3 10-10 3Zm14 9 8-6 5 8-7 5Z"/>
    <path d="m22 38 1 8m8-4v1m6 3v1M52 4v9m-4-4h8M8 23v6m-3-3h6"/>`,
  teach: `<path class="paint" d="M5 16q14-3 27 4 13-7 27-4v36q-13-3-27 4-14-7-27-4Z"/>
    <path class="light" d="M10 10q14 0 22 7 8-7 22-7v36q-12 0-22 7-10-7-22-7Z"/>
    <path d="M32 18v34M15 19l11 3m-11 4 11 3m-11 4 8 2m17 4c-7-7 11-8 4-16m-4-8 3 3 6-6"/>
    <path d="m40 36 1 4 4-2M4 6l2 4m53-2 2-4"/>`,
  chat: `<path class="paint" d="M38 23c12 0 21 7 21 16q0 7-7 12l1 7-10-5c-12 2-25-4-25-14s7-16 20-16Z"/>
    <path class="light" d="M26 7C14 7 5 14 5 24q0 8 8 12l-2 9 11-6c14 2 26-6 26-16S38 7 26 7Z"/>
    <path d="M16 21h20m-20 6h13M38 44h9M50 12l3-5m0 10 6-2"/>`,
};

export const careIllustration = (id) => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DRAWING[id]}</svg>`;

// tonari の吊りランプ、mukai の夜の窓、ドバイの八芒星。看板、開閉店、精算の共通の印。
const MARK = {
  tonari: '<path d="M24 1v7m-11 6 11-7 11 7M13 14h22l5 11-6 10H14L8 25zM8 25h32m-16-11-6 11 6 10 6-10-6-11m-9 21 9 6 9-6m-9 6v6"/>',
  mukai: '<path d="M5 42V22a19 19 0 0 1 38 0v20H5Zm5 0V22a14 14 0 0 1 9-13m-4 26h21M16 39h17M32 13a9 9 0 1 0 5 13 10 10 0 0 1-5-13Z"/><path d="M22 15v8m-4-4h8"/>',
  dubai: '<path d="M24 1 31 8H40V17L47 24 40 31V40H31L24 47 17 40H8V31L1 24 8 17V8H17Z M24 9 39 24 24 39 9 24Z M24 16 27 21 32 24 27 27 24 32 21 27 16 24 21 21Z"/>',
};
export const venueMark = (id) => `<svg class="fl-mark" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${MARK[id]}</svg>`;

// フィーバー突入の二段組みのロゴ。文字は端末の書体によらず同じ輪郭を使う。
export const feverTitle = `<svg class="fl-fever-logo" viewBox="0 0 380 170" role="img" aria-label="FEVER TIME!">
  <title>FEVER TIME!</title>
  <defs>
    <linearGradient id="fl-gilt" x2="0" y2="1">
      <stop stop-color="#fffeef"/><stop offset=".42" stop-color="#fff077"/>
      <stop offset=".46" stop-color="#ffb524"/><stop offset=".83" stop-color="#ffda32"/><stop offset="1" stop-color="#fffeab"/>
    </linearGradient>
    <path id="fl-letter-e" d="M0 0H51V15H19V24H47V38H19V49H51V64H0Z"/>
    <g id="fl-fever-word" transform="translate(43 10) skewX(-9) scale(1.06 1)">
      <path d="M0 0H51V16H19V26H47V41H19V64H0Z"/>
      <use href="#fl-letter-e" x="57"/>
      <path d="M111 0H131L142 43L154 0H174L153 64H132Z"/>
      <use href="#fl-letter-e" x="178"/>
      <path fill-rule="evenodd" d="M235 0H283L292 9V34L281 42L294 64H272L261 44H254V64H235Z M254 15V29H271L274 26V18L271 15Z"/>
    </g>
    <g id="fl-time-word" transform="translate(97 85) skewX(-9) scale(.88)">
      <path d="M0 0H55V16H37V64H18V16H0Z M61 0H80V64H61Z M87 0H109L122 29L135 0H157V64H139V27L126 54H117L105 27V64H87Z"/>
      <use href="#fl-letter-e" x="164"/>
      <path d="M222 0H245L241 41H226Z M224 48H243V64H224Z"/>
    </g>
  </defs>
  ${["fl-fever-word", "fl-time-word"].map(id => `<g stroke-linejoin="round">
    <use href="#${id}" y="8" stroke="#52120c" stroke-width="14"/>
    <use href="#${id}" y="6" stroke="#ef560a" stroke-width="9"/>
    <use href="#${id}" stroke="#ffb122" stroke-width="12"/>
    <use href="#${id}" stroke="#7a1b06" stroke-width="8"/>
    <use href="#${id}" fill="url(#fl-gilt)" stroke="#ffffd7" stroke-width="1.25"/>
  </g>`).join("")}
  <path fill="#ffed72" stroke="#fffbd4" stroke-width="2" d="M4 96L72 103L70 116Z M20 120L67 124L65 133Z M376 96L315 103L312 116Z M360 120L311 124L309 133Z"/>
</svg>`;
