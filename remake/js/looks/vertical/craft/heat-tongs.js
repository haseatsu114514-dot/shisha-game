// はじめが持つステンレストングの先端。内側の歯、抜き穴、炭の照り返し。
const JAW = `
  <path fill="#aba8af" stroke="#221b29" stroke-width="1.8" stroke-linejoin="round"
    d="M-12-310H10L9-64Q9-43 6-35L5 5Q4 14-7 13L-10 10l3-3-3-3 3-3-3-3 3-3-3-3 3-3-3-3 3-3-3-3 3-3-3-3 3-3-3-3Z"/>
  <path fill="#554e60" d="M-10-310H-4L4-92 8-106 7-59 4-36 3 4-5 10-7-30Z"/>
  <path fill="#fff5de" d="M7-310H9L8-61 5-35 4 6 2-9 3-44 6-64Z"/>
  <path fill="#ff904a" d="M-8-54L2-11 3 7-6 12-8 10-5 7-8 4-5 1-8-2-5-5-8-8-5-11-8-14-5-17-8-20-5-23-8-26-5-29-8-32Z"/>
  <path fill="#ffdfab" d="M-7-37L1-5-3 9Z"/>
  <path fill="#ffe2cc" d="M-9-146L8-193 8-157-8-122ZM-8-68L8-104 8-85-8-56Z"/>
  <path fill="#fff" d="M-9-140L8-175 8-158-8-123ZM-8-68L8-104 8-94-8-63ZM-7-50L8-76 7-69-5-46Z"/>
  <rect x="-4" y="-123" width="8" height="57" rx="4" fill="#423747" stroke="#fff5e9" stroke-width="1.3"/>
  <path fill="#221b29" d="M-3-69V-118Q-2-125 3-120Q-2-121-1-114Z"/>`;

/** 奥の刃を炭の裏に通す。左側の炭は左上から挟んで、隣の炭を隠さない。 */
export function grabCoal(button, { just, final }) {
  const side = parseFloat(button.style.left) < 50 ? -1 : 1;
  const mirror = side === 1 ? "" : "translate(100 0) scale(-1 1)";
  for (const front of [false, true]) {
    const jaw = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    jaw.classList.add("vtc-coal-tong");
    jaw.setAttribute("aria-hidden", "true");
    jaw.setAttribute("viewBox", "0 0 100 80.5");
    jaw.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none";
    jaw.style.zIndex = front ? "2" : "-1";
    const pose = front ? "translate(80 55) rotate(33)" : "translate(23 17) rotate(44) scale(-1 1)";
    jaw.innerHTML = `<g transform="${mirror} ${pose}">${JAW}</g>`;
    button.append(jaw);
    const spread = front ? 12 : -12;
    jaw.animate([
      { transform: `translate(${side * (54 + spread)}%, ${-86 + spread}%)`, opacity: 0 },
      { transform: `translate(${side * spread}%, ${spread}%)`, opacity: 1, offset: .56 },
      { transform: "translate(0, 0)" },
    ], { duration: final ? 100 : just ? 85 : 75, easing: "ease-out" });
  }
}
