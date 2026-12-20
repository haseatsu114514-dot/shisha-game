// 中心のシーシャ台は盤ごとにガラスの色を替える。1画面の中心は1台。
// ロートスとシリコンハガル、受け皿、ステム、ポートから1本のホース。水中管は瓶の高さの44%まで。
export const emberHub = `<span class="hub" aria-hidden="true">
  <svg viewBox="0 0 200 200">
    <defs>
      <linearGradient id="eb-brass">
        <stop stop-color="#844322"/><stop offset=".16" stop-color="#ffd684"/><stop offset=".35" stop-color="#fffbe1"/>
        <stop offset=".53" stop-color="#d79652"/><stop offset=".74" stop-color="#945331"/><stop offset="1" stop-color="#ffeaac"/>
      </linearGradient>
      <linearGradient id="eb-glass">
        <stop stop-color="var(--light)"/><stop offset=".11" stop-color="var(--tint)"/>
        <stop offset=".37" stop-color="var(--tone)"/><stop offset=".68" stop-color="#191831"/><stop offset="1" stop-color="var(--tint)"/>
      </linearGradient>
      <radialGradient id="eb-water" cy=".05" r=".88">
        <stop stop-color="var(--light)"/><stop offset=".26" stop-color="var(--tint)"/>
        <stop offset=".78" stop-color="var(--tone)"/><stop offset="1" stop-color="#171127"/>
      </radialGradient>
      <linearGradient id="eb-vapor" x1="1" y1="1" x2=".1" y2=".1">
        <stop stop-color="var(--light)" stop-opacity=".12"/><stop offset=".56" stop-color="var(--light)" stop-opacity=".72"/>
        <stop offset="1" stop-color="var(--tint)" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <g fill="none" stroke="var(--tint)">
      <circle cx="100" cy="100" r="94" stroke-dasharray="1 6.38" stroke-width="3" opacity=".67"/>
      <path d="M78 12A91 91 0 0 0 24 150M122 12A91 91 0 0 1 176 150" stroke="#ffe8ab" opacity=".85"/>
      <path d="M63 27A82 82 0 0 0 44 160M137 27A82 82 0 0 1 156 160" opacity=".44"/>
      <ellipse cx="100" cy="185" rx="58" ry="10" stroke-width="2" opacity=".77"/>
    </g>
    <g fill="url(#eb-vapor)">
      <path d="M40 107C59 77 11 75 18 50S68 33 70 7C78 31 32 32 30 53S60 76 40 107"/>
      <path d="M39 88C33 76 7 65 10 49S68 25 48 6C75 25 18 38 16 50S38 71 39 88"/>
      <path d="M143 61C119 53 112 34 142 23S175 12 158 3C194 19 142 23 137 36S136 53 143 61"/>
    </g>
    <g fill="url(#eb-brass)" stroke="#fff0c3" stroke-width="1.25">
      <path d="M95 39h10v67H95zM89 102h22v14H89zM87 113h26v5H87z"/>
      <path d="M96 99l-13-5-2 6 12 9m15-6 10-7 4 6-11 7"/>
      <path d="M93 53h14v5H93zM93 91h14v5H93zM69 43Q100 39 131 43L124 49Q100 54 76 49Z"/>
      <path d="M88 16h24q1 9-8 13v8h2v4H94v-4h2v-8q-9-4-8-13Z" fill="#311c2d" stroke-width="2.5"/>
      <path d="M88 11q12-4 24 0v6H88Z"/>
    </g>
    <g class="hub-coal" fill="#ff7041" stroke="#ffd27c" stroke-width="1.4">
      <rect x="90" y="6" width="8" height="7" rx="1"/><rect x="101" y="6" width="8" height="7" rx="1"/>
    </g>
    <path d="M89 119H111C111 146 144 151 144 174Q144 187 100 187T56 174C56 151 89 146 89 119Z"
      fill="url(#eb-glass)" stroke="var(--light)" stroke-width="3"/>
    <path d="M96 119h8v38h-8z" fill="url(#eb-brass)"/>
    <path d="M73 148Q100 143 127 148Q159 182 100 183T73 148" fill="url(#eb-water)" fill-opacity=".88"/>
    <path d="M73 148Q99 154 127 148M89 132Q85 144 70 158M66 165l-1 5M133 160l3 7"
      fill="none" stroke="#fffbe6" stroke-width="3" opacity=".95"/>
    <path d="M59 177Q100 191 141 177" stroke="#ffecac" stroke-width="3" fill="none"/>
    <g class="hub-bubbles" stroke="#fff" fill="var(--tint)" stroke-width="2">
      <circle cx="92" cy="157" r="4"/><circle cx="108" cy="164" r="6"/><circle cx="98" cy="172" r="3"/>
    </g>
    <path d="M82 97C18 53 5 171 45 174C75 176 38 107 140 133Q174 142 171 108"
      stroke="#ffd895" stroke-width="8" fill="none"/>
    <path d="M82 97C18 53 5 171 45 174C75 176 38 107 140 133Q174 142 171 108"
      stroke="#20142b" stroke-width="4" fill="none"/>
    <g transform="rotate(-24 171 108)" stroke-linecap="butt">
      <path d="M171 110V53" stroke="#ffe8b3" stroke-width="7"/>
      <path d="M171 105V82M171 61V53" stroke="#291f32" stroke-width="4"/>
    </g>
    <path d="M61 65l3 9 8 3-8 2-3 9-2-9-8-2 8-3ZM128 85l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#fff2bb"/>
  </svg>
</span>`;
