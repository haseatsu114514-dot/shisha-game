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
