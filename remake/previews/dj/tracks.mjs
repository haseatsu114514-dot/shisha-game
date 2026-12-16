import { NEW_TRACKS, NEW_OVERVIEWS } from './records.mjs';

export const artUrl = key => `./sleeves/${key}.svg`;

// CC0 recordings and SEAM originals edited into 32-bar loops. The 50 ms of
// preroll and 100 ms tail are handles outside the loop.
export const TRACKS = {
 funkyHouse: {file:'funkyHouse.mp3',title:'Funky House',genre:'House',bpm:120,firstBeat:.05,key:'A minor',camelot:'8A',energy:3,trimDb:0},
 sewerNightclub: {file:'sewerNightclub.mp3',title:'Sewer Nightclub',genre:'House',bpm:120,firstBeat:.05,key:'C major',camelot:'8B',energy:2,trimDb:0},
 magpie: {file:'magpie.mp3',title:'Magpie',genre:'Techno',bpm:122,firstBeat:.05,key:'F major',camelot:'7B',energy:5,trimDb:.1},
 tranceCity: {file:'tranceCity.mp3',title:'Trance City',genre:'Trance',bpm:122,firstBeat:.05,key:'D minor',camelot:'7A',energy:3,trimDb:0},
 chronos: {file:'chronos.mp3',title:'Chronos',genre:'Techno',bpm:122,firstBeat:.05,key:'A minor',camelot:'8A',energy:4,trimDb:0},
 goodnightmare: {file:'goodnightmare.mp3',title:'Goodnightmare',genre:'Breaks',bpm:122,firstBeat:.05,key:'D minor',camelot:'7A',energy:4,trimDb:0},
 shenzhen: {file:'shenzhen.mp3',title:'Shenzhen Nightlife',genre:'Synthwave',bpm:122,firstBeat:.05,key:'D minor',camelot:'7A',energy:4,trimDb:0},
 espelhar: {file:'espelhar.mp3',title:'Espelhar',genre:'Trance',bpm:122,firstBeat:.05,key:'F major',camelot:'7B',energy:5,trimDb:0},
 synthwaveHouse: {file:'synthwaveHouse.mp3',title:'Synthwave House',genre:'Synthwave',bpm:120,firstBeat:.05,key:'C major',camelot:'8B',energy:2,trimDb:0},
 housecopter: {file:'housecopter.mp3',title:'Housecopter',genre:'House',bpm:120,firstBeat:.05,key:'A minor',camelot:'8A',energy:3,trimDb:0},
 straightRuff: {file:'straightRuff.mp3',title:'Straight & Ruff',genre:'Breaks',bpm:120,firstBeat:.05,key:'A minor',camelot:'8A',energy:3,trimDb:0},
 technomania: {file:'technomania.mp3',title:'Technomania 101',genre:'Techno',bpm:122,firstBeat:.05,key:'A minor',camelot:'8A',energy:4,trimDb:0},
 boogie: {file:'boogie.mp3',title:'Disco Boogie',genre:'Disco',bpm:120,firstBeat:.05,key:'A minor',camelot:'8A',energy:2,trimDb:0},
 electroSwing: {file:'electroSwing.mp3',title:'Electro Swing',genre:'Disco',bpm:122,firstBeat:.05,key:'F major',camelot:'7B',energy:3,trimDb:0},
 dawnOfHope: {file:'dawnOfHope.mp3',title:'Dawn of Hope',genre:'Techno',bpm:120,firstBeat:.05,key:'D minor',camelot:'7A',energy:3,trimDb:0},
 skyTrance: {file:'skyTrance.mp3',title:'Sky Trance',genre:'Trance',bpm:122,firstBeat:.05,key:'A minor',camelot:'8A',energy:5,trimDb:0},
 keepMovin: {file:'keepMovin.mp3',title:"Keep On Movin'",genre:'Disco',bpm:120,firstBeat:.05,key:'D minor',camelot:'7A',energy:3,trimDb:0},
 ...NEW_TRACKS
};

// Starting pair and later picks use the same crate. Keep the catalogue order
// so that switching courses never reshuffles records within a genre.
export const courseTracks = party => Object.keys(TRACKS).filter(key => party.genres.includes(TRACKS[key].genre));

// Both the club and the booth validate a saved pair against this party's crate.
export function validOpening(party, pair) {
  if (!party || !Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1]) return false;
  const crate = courseTracks(party);
  return crate.includes(pair[0]) && crate.includes(pair[1]);
}

// Slots 1 and 2 are the suggested opening pair. Energy targets use the same 1–5 scale as TRACKS.
export const PARTIES = [
 {id:'mirror',name:'MIRROR BALL', genres:['House','Disco'], tracks:['funkyHouse','sewerNightclub'],
  wish:'一度ゆるめて、最後は踊れる曲で', arc:{3:[3,2,4],4:[3,2,3,4],5:[3,2,3,3,4]}},
 {id:'rush',name:'RUSH', genres:['Techno','Trance'], tracks:['magpie','tranceCity'],
  wish:'最初から飛ばして、最後にもう一度ピークを', arc:{3:[5,3,5],4:[5,3,4,5],5:[5,3,4,4,5]}},
 {id:'after',name:'AFTERGLOW', genres:['Synthwave','Breaks'], tracks:['shenzhen','sideStreet'],
  wish:'夜の熱を残して、静かに朝を迎えたい', arc:{3:[4,3,2],4:[4,3,3,2],5:[4,3,4,3,2]}},
 {id:'festival',name:'HEAT WAVE', genres:['EDM','House'], tracks:['coastLight','highWire'],
  wish:'メロディから入って、最後のドロップで跳ねたい', arc:{3:[3,4,5],4:[3,4,3,5],5:[3,4,2,3,5]}},
];
// A SET opens with a default or hand-picked pair (tracks[0] on A, tracks[1] on B) and plays `count` tracks in all. After the first
// transition the player picks each next track from two candidates (選曲, DJS17). Every track arrives at the playing track's tempo
// (no tempo faders, 2026-11-13 DJG).
// syncBand is the tolerated beat offset on ▶. It never moves either deck. Only SET 1 suggests a pad before the count-in.
export const SETS = [
 {name:'SET 1',label:'初級・判定は広め',party:PARTIES[0],tracks:PARTIES[0].tracks,count:3,techMax:65,perfect:.5,good:2,band:.14,syncBand:.14,guideFx:true},
 {name:'SET 2',label:'中級・判定は標準',party:PARTIES[1],tracks:PARTIES[1].tracks,count:4,techMax:60,perfect:.3,good:1,band:.1,syncBand:.1},
 {name:'SET 3',label:'上級・判定は狭め',party:PARTIES[2],tracks:PARTIES[2].tracks,count:5,techMax:55,perfect:.2,good:.65,band:.075,syncBand:.075}
];
// Flyer order and eligible parties are identical in the club, EXTRA and the standalone booth.
// A second flyer on SET 1 shares its difficulty and score, but has its own crate.
export const SET_PARTIES = [[SETS[0].party, PARTIES[3]], ...SETS.slice(1).map(set => [set.party])];
export function partyForSet(set, party) {
  const choices = SET_PARTIES[set - 1];
  return choices?.find(item => item.id === (party?.id ?? party)) ?? choices?.[0];
}
export const STAGES = SETS; // old name kept for the host (?stage=)
function emptyTrackData(length, sampleRate, cfg) {
 const duration=length/sampleRate;
 return {nativeBpm:cfg.bpm,duration,firstBeat:cfg.firstBeat,beats:Math.floor(((duration-cfg.firstBeat)*cfg.bpm/60)/4)*4,peaks:new Float32Array(8192)};
}
function collectPeaks(peaks, samples, offset, length) {
 const count = Math.min(samples.length, length - offset);
 let i = 0;
 for (let bucket = Math.floor(offset * peaks.length / length); i < count; bucket++) {
  const end = Math.min(count, Math.ceil((bucket + 1) * length / peaks.length) - offset);
  let peak = peaks[bucket];
  while (i < end) peak = Math.max(peak, Math.abs(samples[i++]));
  peaks[bucket] = peak;
 }
}
export function buildTrackData(channelData, sampleRate, cfg) {
 const track = emptyTrackData(channelData.length, sampleRate, cfg);
 collectPeaks(track.peaks, channelData, 0, channelData.length);
 return track;
}
/** Read the real peaks without exposing the entire PCM channel to JS, and yield during longer scans on slower devices. */
export async function buildBufferTrackData(buffer, cfg, signal) {
 const track = emptyTrackData(buffer.length, buffer.sampleRate, cfg);
 const samples = new Float32Array(Math.min(buffer.length, 65536));
 let yieldAt = performance.now() + 6;
 for (let offset = 0; offset < buffer.length; offset += samples.length) {
  signal.throwIfAborted();
  buffer.copyFromChannel(samples, 0, offset);
  collectPeaks(track.peaks, samples, offset, buffer.length);
  if (performance.now() >= yieldAt && offset + samples.length < buffer.length) {
   await new Promise(resolve => setTimeout(resolve, 0));
   yieldAt = performance.now() + 6;
  }
 }
 return track;
}
/** 試聴（DJK06・#2456 §3）: where a track shows what it is — the loudest `bars` bars of its loop (bar-aligned, from the waveform peaks),
 *  so a card's preview plays the drop instead of a quiet intro. Beats from the first beat; worked out once per track. */
export function previewBeat(track, bars = 2) {
 if (Number.isFinite(track.previewBeat)) return track.previewBeat;
 const beatSec = 60 / track.nativeBpm, k = track.peaks.length / track.duration, last = Math.floor(track.beats / 4) - bars;
 let best = 0, top = -1;
 for (let bar = 0; bar <= last; bar++) {
  const a = Math.floor((track.firstBeat + bar * 4 * beatSec) * k), b = Math.floor((track.firstBeat + (bar + bars) * 4 * beatSec) * k);
  let sum = 0; for (let i = Math.max(0, a); i < b && i < track.peaks.length; i++) sum += track.peaks[i];
  const mean = sum / Math.max(1, b - a); if (mean > top + 1e-9) { top = mean; best = bar * 4; }
 }
 return (track.previewBeat = best);
}
export function peakAt(track, sec) {return track.peaks[Math.max(0,Math.min(track.peaks.length-1,Math.floor(sec/track.duration*track.peaks.length)))];}

// Standby strip, independent of the playback zoom. Each hex digit is the RMS of
// 1/160 of the mono track (FFmpeg, 8 kHz), scaled to the strongest bin of the track.
export const OVERVIEWS = {
  ...NEW_OVERVIEWS,
  funkyHouse: 'dffe9dffe9dffe9cefe9bcedbcefa9dcedbceea9dcedbceeb9dcedbceeaabcedbceeb9dcedbceea9dcedbceea9dcedbceea9acc99ccc9accc99ccc99ccc99cdc9accc99ccc9abcedbceeb9dcedbceeb9',
  sewerNightclub: 'a87878baa9a778767678b9999999999766555465dbcb8887aad876689989e97778babcd87777c9c9fb8989aacbe977667877c64445559ad88888dad9d7666676abfaaa878978e8777665aaf87778ece7',
  magpie: '9a9a688aa3ba9a888aa3caaa6bade8dcbfbbaef9cdbc9daba5bcadadacb5baab8b9bd8ccbeabadc8ccaca98ea5bcbb989ed5dcbe989bc5dbab969cc6caab989eb5daad899cb5bbbca98cb5dbbd978dc5',
  tranceCity: 'bbcbcbaaaa9999a74678acdceccdceccdceccebcbcdceccdceccdceccebcbcdceccddeccddecceccbcddeccddeccdceccebbbcdddcdeeeddeeecdecabcdddcdeeecdeeeddfccacccdcddedcdeddcddbb',
  chronos: 'cedbcdfebbcbb89bbc9bdcd9abbc9bbcc99ccc9accb89bcc9abddebdccccdddcbbcdcbcccc8ccccbcccc8dbcbacccb8cbbc9ceeddeedbbdbbd9ccbbadddb7aaba8baaa6cccb9defecdeccbdcccbccccb',
  goodnightmare: 'dcddcdcbaadcdecdcdaadcddcddcaadbdecccccaecddcddcbbdddeceecbadcddcecbbbecdecddecedcddcddccbdcdebcdcccddddcddccbdddebcabdcddddbcdcdbdddebdddddddcddddccceceededfde',
  shenzhen: 'bacaabac9cabb9bb99aa9abaacaa9accbabbcddecbdeabcefbcbdebdac9bbbcfacaaabdbdeccbedbdbbcacabddcbadcdbc8ababeacbbdccbbcceceee9a989ba989ba98abaa8abaa9abba9abaa8abba76',
  espelhar: 'ddebcdcdbcedebcddebcddeccccdccdddccdddccdceccccecccbcccdbdacdc943cdecbcadcccbeacddebcccebcddebddcebcdddbcdcebccccbdbbcaafdedeedecdddea1ede91fdecddccccccda4dcda4',
  synthwaveHouse: 'ccdcecccedcdeefcdeeeccdceccdedcdeefecd8abccccbccccccdddcddddbccbcbcccccddddcddddbbcbcbccccbddddcddddbbcbcbcccccddddecd7accdcecccedcceefddeeeccdceccdedcdeefecc7a',
  housecopter: 'dabb8dcda7dbeb8ddcb7ebdc8eedb9dcec8eedc8ebdc8edeb9dcec8eddc8ebdc8eeeb9dcfc8eeec8caaa8ccca7caea8cdbb7ebcc8eeeb9dcec8eedc8ebcb8edeb9dcfc8eedc8caba8ccca7cada7cdcb7',
  straightRuff: 'cbccdbceaebbccdcccbecbdcccefb9bcdcacddcadbedacdfbabcdcadddcabacb7cddc8cbcc8cccc8a9ba697896578755ba9cbacbcb9b8769988bbca8dbecacdfbabcdcadddcadbed9effdadddeaeddda',
  technomania: 'cabcbcabbacbccbcbbcbdbcdccbbcacbbcbcbbcbcbbca6afccddcdbdccdbddcdbcbcdbdccdcdccdcddcdbcbcdcdccdbdccdbdccdbdbcdcdcddbdccdcddc5324eebdcddcdcceddcddbcccdbdcbececccc',
  boogie: '68799c878aaba99bb89cb9b9d9c7af968acbc8af7678d96b9b7bbad599b95b99f6aa7b9ab6b9a3656bc8bbb9adb9b9c9c8af54433786c8a99ab77aa8a89aa89a878ab879c98a6696976aab4357699c77',
  electroSwing: 'a9aaacaaaab9babb9abbbabcbfecbbb9abbbabbaa9abbdbbbbbabbacabbba9abbdbabbbabbababbba98a8dcab9a9897caa9aa98a8db9baa9898b9a9adbcbbedccadbbbbecccbdbcbafcdcbdbcbbdbcbb',
  dawnOfHope: 'b89a9a899eb89a9a79ada8aaab8abeb9aaaa8abea79aaa8aada8aa9c9acea7999a89adc9abac9acfa79a9a8aada8aa9a89adb8aa9b8aaeb9baab8bbeb8abba8bbea99baa8abeb9bbbb9cbeb9bbcb9bbe',
  skyTrance: 'cdd9addda9ddcaaddda9dcdaaccdaabcc9acccaacdebadddaadcdbbdcdbfddecadcdbadcdbbdcdbedcdabccd9bdddbbddebfeddcadddbadcdbaccebfdcecadddbaecdbbdddbedddbbdddbbdddbbdddbf',
  keepMovin: 'dbadbcb9eacb8dccb9faeb9ebca9e9bb8dcdcaebfdaececaebdb8dcdb9fafdaeded9f9cb8eccc9ca9bcedcccecbcbdbcdddc99ddcbcbdaaceeccbbddfbaeddc9f9cb8daccafcebaeddcaf9cb8ebcb9ec',
};
