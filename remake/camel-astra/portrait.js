// ふれあい画面のハビーバ。耳と目は表情を変えられるよう独立させる。
const eye = `
  <path fill="#fff6db" d="M-12 2Q-10-10 0-10Q12-10 13 3Q10 13-1 13Q-10 12-12 2"/>
  <ellipse fill="#421c25" rx="11" ry="12"/>
  <path fill="#a64622" d="M-10 1Q-8 11 0 11Q9 10 10 1Q4 7-10 1"/>
  <path fill="#ffa23a" d="M-8 6Q-4 12 5 9L7 7Q2 9-8 6"/>
  <ellipse fill="#271323" cy="-1" rx="7" ry="8.5"/>
  <circle fill="#fff" cx="-4" cy="-4" r="3.9"/><circle fill="#fffcde" cx="5" cy="3" r="1.9"/>
  <path fill="#311321" d="M-13 5C-18-11 7-23 14 2Q2-17-13 5M-8-5Q-15-3-20-10Q-15-8-10-9Q-14-10-16-15Q-14-12-5-12ZM-6 11Q3 15 10 7Q5 15-6 11"/>
`;

export const portrait = `<svg xmlns="http://www.w3.org/2000/svg" class="habiba-art" viewBox="0 0 200 180" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
  <g stroke="#51212a" stroke-width="2.8" fill="#ef9f49">
    <path d="M73 54Q49 68 42 99L36 93Q35 109 31 114L30 108Q28 125 20 143L14 139L16 154L-4 181V190H85L107 76Z" fill="#a74a26"/>
    <path d="M56 81L37 129Q41 128 48 120L23 164L29 160L16 184H5L23 148L26 149L47 89Z" fill="#ffbe4e" stroke="none"/>
    <path d="M69 58C55 107 44 154 11 187H119Q108 144 139 100Z"/>
    <path d="M63 97Q44 164 23 183H72Q109 153 101 131Z" fill="#ffc963" stroke="none"/>
    <path d="M60 100L58 118L64 111L58 137L69 125L66 145L74 139Q87 160 62 184L116 186L115 151L130 112Z" fill="#c3612a" stroke="none"/>
    <path d="M68 111Q75 147 109 153L123 124Z" fill="#8c3928" stroke="none"/>
    <path d="M109 164L101 175Q108 156 117 150L113 179H91Z" fill="#ffd475" stroke="none"/>
    <g class="portrait-ear">
      <path d="M121 37C127 18 152 7 159 14C165 22 156 43 139 49Z"/>
      <path d="M129 38Q141 19 154 19Q152 35 137 42Z" fill="#a34029" stroke="none"/>
      <path d="M131 27Q146 11 157 15Q143 17 131 27" fill="#ffe088" stroke="none"/>
    </g>
    <path d="M49 79C48 43 72 20 108 21C146 21 153 44 158 70Q160 80 169 95C182 120 161 144 131 142L104 134C72 138 57 124 51 106L45 109L48 97L43 98Z"/>
    <path d="M57 96L89 83L72 104L94 95L119 111L113 132Q67 138 57 96" fill="#cc682b" stroke="none"/>
    <path d="M65 110L105 108L96 128Q78 128 65 110" fill="#ffbe5e" stroke="none"/>
    <path d="M66 56C73 20 133 8 148 49C136 39 124 48 123 59L118 52Q111 59 101 56Q81 45 66 56" fill="#ffd77d" stroke="none"/>
    <path d="M119 24Q139 31 147 47Q137 35 127 36L130 33Z" fill="#fff0a8" stroke="none"/>
    <g class="portrait-ear portrait-near">
      <path d="M58 73C37 66 16 34 27 24C36 16 65 32 69 53" fill="#f5a64c"/>
      <path d="M57 68Q29 50 33 30Q54 31 63 59L57 55Z" stroke="none" fill="#8b392b"/>
      <path d="M50 60Q31 43 35 33L46 42L42 42Q51 50 54 57L45 51Z" stroke="none" fill="#f08a66"/>
      <path d="M30 43C17 19 40 15 60 40C39 25 27 26 30 43" stroke="none" fill="#ffe487"/>
      <path d="M57 68L52 53L57 57L58 48L62 57L65 49L69 51L58 75" fill="#ef9f49" stroke="none"/>
    </g>
    <path d="M65 42Q63 31 76 21L71 21Q79 13 92 15Q86 10 81 11Q97 4 107 15Q112 8 121 9L115 16Q126 17 133 30Q116 21 106 35L108 29Q99 42 82 44L87 37Q78 37 73 44" fill="#f3a038" stroke-width="2.2"/>
    <path d="M73 32Q81 15 98 20L92 12Q100 12 106 19Q112 16 123 21Q111 19 97 29L101 23Q92 28 84 30L88 25Z" fill="#ffe079" stroke="none"/>
  </g>
  <path d="M72 53Q81 40 95 49Q81 46 72 53M130 43Q138 33 148 45Q136 39 130 43" fill="#833524"/>
  <path d="M67 64Q84 38 105 60Q86 48 67 64M129 54Q142 33 152 53Q141 43 129 54" fill="#b7542d"/>
  <g class="portrait-eyes">
    <g transform="translate(89 66) rotate(-6)">${eye}</g>
    <g transform="translate(141 57) scale(-.77 .82)">${eye}</g>
  </g>
  <path d="M73 79Q78 87 92 83Q79 90 73 79" fill="#d37839"/>
  <ellipse cx="79" cy="87" rx="11" ry="4.5" fill="#ff7e61" transform="rotate(-10 79 87)"/>
  <path d="M73 88L75 86M79 88L81 86M85 87L87 85" stroke="#ffdf94" stroke-width="1.7"/>

  <g stroke="#561e27" stroke-width="2.6">
    <path d="M51 78Q58 99 94 92Q111 64 125 66Q149 62 162 83L156 89Q134 70 121 82L104 103L96 122L103 134L94 135Q86 124 89 104Q49 110 45 86Z" fill="#c81c34"/>
    <path d="M49 87Q59 103 91 96M103 89Q126 54 155 80M94 107V120" stroke="#ff7750" stroke-width="3.4" fill="none"/>
    <path d="M50 87Q60 104 88 96M105 87Q125 58 149 76" fill="none" stroke="#ffda6b" stroke-width="2.3" stroke-dasharray="3 4"/>
    <circle cx="96" cy="98" r="9" fill="#ffc34b"/>
    <circle cx="96" cy="98" r="5" fill="#da2e35"/>
    <circle cx="94.5" cy="96.5" r="2" fill="#fff4b8" stroke="none"/>
    <path d="M92 125Q52 152 14 184L28 184Q57 161 99 132Z" fill="#c91e34"/>
    <path d="M89 130Q57 153 23 181" fill="none" stroke="#ff8252" stroke-width="3.2" stroke-dasharray="4 4"/>
  </g>

  <g stroke="#562128" stroke-width="2.8">
    <path d="M108 103Q98 127 121 142Q144 154 162 135L168 113Z" fill="#e5954d"/>
    <path d="M113 130Q131 144 155 135Q138 154 113 130" fill="#ffe09c" stroke="none"/>
    <path d="M106 98Q121 72 141 76C162 77 181 103 175 121Q169 133 151 122Q131 140 108 119Q101 113 106 98" fill="#ffda8e"/>
    <path d="M107 101Q116 82 136 78Q156 75 168 97Q155 82 140 85L143 89Q124 86 107 101" fill="#fff2ac" stroke="none"/>
    <path d="M108 113Q121 125 143 116L150 103L153 116Q164 128 175 113Q173 136 151 122Q132 137 108 117" fill="#f2b568" stroke="none"/>
    <path d="M111 111Q104 114 106 120M107 115C112 124 136 135 151 122Q170 136 175 118M151 122L150 105" fill="none"/>
    <path d="M119 100C116 89 132 92 142 103Q129 96 119 100M155 101Q159 89 166 96Q169 99 166 103Q164 98 155 101" fill="#63262a" stroke-width="1.9"/>
    <path d="M117 96Q118 87 134 94M157 93Q163 87 168 96" stroke="#e69b57" stroke-width="2" fill="none"/>
  </g>
  <path d="M121 108h1M128 111h1M134 108h1M163 109h1M168 112h1" stroke="#c68148" stroke-width="2"/>
</svg>`;
