// Original 32-bar instrumentals for the DJ booth. The instruments and drums
// are synthesized, without borrowed samples. Tuning is concert pitch at 122 BPM.
export const NEW_TRACKS = {
 glassCanal: {file:'glassCanal.mp3',title:'Glass Canal',genre:'House',bpm:118,firstBeat:.05,key:'A minor',camelot:'8A',energy:2,trimDb:0},
 ironPulse: {file:'ironPulse.mp3',title:'Iron Pulse',genre:'Techno',bpm:126,firstBeat:.05,key:'D minor',camelot:'7A',energy:5,trimDb:0},
 rollerRink: {file:'rollerRink.mp3',title:'Roller Rink',genre:'Disco',bpm:120,firstBeat:.05,key:'F major',camelot:'7B',energy:4,trimDb:0},
 solarTide: {file:'solarTide.mp3',title:'Solar Tide',genre:'Trance',bpm:126,firstBeat:.05,key:'A minor',camelot:'8A',energy:5,trimDb:0},
 sideStreet: {file:'sideStreet.mp3',title:'Side Street',genre:'Breaks',bpm:124,firstBeat:.05,key:'D minor',camelot:'7A',energy:3,trimDb:0},
 afterHours: {file:'afterHours.mp3',title:'After Hours',genre:'Synthwave',bpm:116,firstBeat:.05,key:'C major',camelot:'8B',energy:1,trimDb:0},
 coastLight: {"file":"coastLight.mp3","synth":"coastLight","title":"Coast Light","genre":"EDM","bpm":124,"firstBeat":0.05,"key":"C major","camelot":"8B","energy":3,"trimDb":0},
 highWire: {"file":"highWire.mp3","synth":"highWire","title":"High Wire","genre":"EDM","bpm":126,"firstBeat":0.05,"key":"A minor","camelot":"8A","energy":4,"trimDb":0},
 prismRush: {"file":"prismRush.mp3","synth":"prismRush","title":"Prism Rush","genre":"EDM","bpm":128,"firstBeat":0.05,"key":"A minor","camelot":"8A","energy":5,"trimDb":0}
};

// 160 mono RMS bins per track at 8 kHz, matching OVERVIEWS in tracks.mjs.
export const NEW_OVERVIEWS = {
 glassCanal: 'ccbc8bbab7bbba7cbbc8dcdd9cccd7ddcb8dfed9dcde8cccd7dddc8ddcd8dcde9bccd8dddc8dfd58dbbc8bbbc8cbbb8ccbd9ccddabbcd9ccdcadedebcbddabbcd9ccdcacccdabacc9aabc9baccaba939',
 ironPulse: 'ecccbdccccdcccbdccccdccdcddcdddccdbddddefdddbeeedcedddbedddcfddebeeddceddebed82afddeceedddddceceddddeececeedddddcecddddfeececdedddcececdeddddedecdeddecedecde53c',
 rollerRink: 'ddddadeecbdddebedddaddcd9dddd8ddce8ddcd9dede9eeedadedeafdddadedeadeedbdedebed957cdcd9cdcd9bdceacdcdacdcdacdcdabdceacdcebdececceddccececdddeccececceddcceceddd75a',
 solarTide: 'dcdcbdcccbdddccdcccbdcdcbdcdcbeddccdccccddddbedddcfedeceecdbddcdbddddcfedecdd948cccdbddcdbddcdccdcdbcdcecddcddeededdddddcdceccdcddeededddcdcbdcdcbdcdccedddbd65b',
 sideStreet: 'cbbcabcbbcc9bdabc8bbeececdddcdebbfbdeadcddacaccbccdb9eacc9cbfebecddcceecafcde948ddacaccabecb9ebcb8cceebecddbdfdcafcdd9decdadbccabebb9ebcb9bdddbdcdcacfbbaebdc73b',
 afterHours: 'cbddadbdc9dbec9cceb9edeecfefdbfefebddecceeeecfeedafefdbddebbedeecfeedbfefecddd68cccdbdbdcaccdcaccebbdeeedededcefeedddebddeeedededcefedcddeacbdcdcdbdcccdcccbdc6a',
 coastLight: 'cddddffeeeeeeedeededdddddffeeeeeeedeeeec77777777777777777777dddddffeeeeeeed778adeddddfffeeeeeeddeedddddddfffeeeeeeddeedddddddfffeeeeeeedeeeddddddfffeedeeeddedea',
 highWire: 'deeedeededeeeddeeeedeeeedeededeeeedeeeed88788787887878888788eeeedeededeeeed788aefeeeeeeeeeeeeeeefffeeeeeeeeeeeeeeefefffeeeeeeeeeefeeeefeffeedeeedddeeedeeeedeeea',
 prismRush: 'cdfecddeedddedcddddbdeeeddeeedddeedddddb88888888888888888888eeeeddedfdddded789bfefefedfefedeeeedededdeefedeeffdedefdedeedeefedeeefdedefdddeedddeeddededdddecddd9'
};
