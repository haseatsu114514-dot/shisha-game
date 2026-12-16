// Original 32-bar instrumentals. See assets/audio/dj/originals.md for sources and edits.
export const NEW_TRACKS = {
 glassCanal: {file:'glassCanal.mp3',title:'Glass Canal',genre:'House',bpm:117.27,firstBeat:.05,key:'A minor',camelot:'8A',energy:2,trimDb:0},
 ironPulse: {file:'ironPulse.mp3',title:'Iron Pulse',genre:'Techno',bpm:130.54,firstBeat:.05,key:'D minor',camelot:'7A',energy:5,trimDb:0},
 rollerRink: {file:'rollerRink.mp3',title:'Roller Rink',genre:'Disco',bpm:122.56,firstBeat:.05,key:'F minor',camelot:'4A',energy:4,trimDb:0},
 solarTide: {file:'solarTide.mp3',title:'Solar Tide',genre:'Trance',bpm:131.76,firstBeat:.05,key:'Eb major',camelot:'5B',energy:5,trimDb:0},
 sideStreet: {file:'sideStreet.mp3',title:'Side Street',genre:'Breaks',bpm:123,firstBeat:.05,key:'G minor',camelot:'6A',energy:3,trimDb:0},
 afterHours: {file:'afterHours.mp3',title:'After Hours',genre:'Synthwave',bpm:116.19,firstBeat:.05,key:'G minor',camelot:'6A',energy:1,trimDb:0},
 coastLight: {file:'coastLight.mp3',title:'Coast Light',genre:'EDM',bpm:125.58,firstBeat:.05,key:'C minor',camelot:'5A',energy:3,trimDb:0},
 highWire: {file:'highWire.mp3',title:'High Wire',genre:'EDM',bpm:130.73,firstBeat:.05,key:'A minor',camelot:'8A',energy:4,trimDb:0},
 prismRush: {"file":"prismRush.mp3","synth":"prismRush","title":"Prism Rush","genre":"EDM","bpm":128,"firstBeat":0.05,"key":"A minor","camelot":"8A","energy":5,"trimDb":0}
};

// 160 mono RMS bins per track at 8 kHz, matching OVERVIEWS in tracks.mjs.
export const NEW_OVERVIEWS = {
 glassCanal: 'ccd89bbc8accd78ccb99ccd98ccca8cdd98cbdc8ddea6ccbaadceb5cabc7dedb5bcbb9dedb5bcdf9deedccdcebdfeecddcd9dfeebddcfddfeecddeebcedb98cbbbbddc97abdacddca6cbccbedca6cee7',
 ironPulse: 'bcbacbcbabccbacccbacccbbcccbbb5566656766feeceeeedeeeeceeedcdeedddeeddd7688677878deeddeeeddefeddfeeedffeedffffdfffedffffdeffedefffdefffdefffc37777378773787838873',
 rollerRink: '7eb837888587784887868989389796998979bcaccddc6dcdc7cbcc7cddd8dccd7cddd8dddd9dddd9dded8ddde9dece8dedeadfee9deeeadeddadeeebeefdbdefdcddefbdeffdbfeebbeeecaedddbeee8',
 solarTide: 'cbaaaaaaaaabaabbbaaaaaaa999998888776656deeeddeeedddeecceedccddeccdddccdeeccededcdeedceefdceffeceefdceeedbeeedcdeedcdeebcdefedeefecdefedeeffddeeeddeefddeeeddeff9',
 sideStreet: 'e9afaeaaf9d99f9d9bfaf9afae9af9d9aead8ae8d89e9d89d9d88d9d98d9d89dad99d96549776587d99dbd99ebd99dbd89dac99dbc89dbc89dbb9adbc99dcc8adcb99ccc9accb8accb9acc3797b78997',
 afterHours: '497976969769695584837a7a8796a77959558587ddedcedddbeddebededbddddbddddbedeeaddddbddddbddddbdddebcdddcdddecdeeeddeefdeedfddddeddeeeda87776667adeffedeefeeeeffdeefc',
 coastLight: 'dcc9bccdabdbd9acccabdcc9acccaadcdaa77787fcdaadcdaadcdaadcda9ccdaadcdb97788789887ccdb9ccdbacddbaccdbabcdc9bcdc96777767789b87877887fb87778787ab88888898899989aaa76',
 highWire: 'cddbcedcbcddcbcdedbceddcceddbcdddbceeecbc98888787787788788888888887877777777778bededceeddbededcdeedceeeecdeedcddeecdefedeefeddeeeddefecdeeeddefeddefeddeeea99997',
 prismRush: 'cdfecddeedddedcddddbdeeeddeeedddeedddddb88888888888888888888eeeeddedfdddded789bfefefedfefedeeeedededdeefedeeffdedefdedeedeefedeeefdedefdddeedddeeddededdddecddd9'
};
