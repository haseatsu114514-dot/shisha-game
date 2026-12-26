import { act, choose, createMatch, LEADERS, moves, nextRound } from "../../../remake/js/minigames/ichidai-blend.js";
import { panelFor, recommend, mixes, supports } from "../../../remake/js/minigames/ichidai-panel.js";

const n = Number(process.argv[2] || 36000);
let state = 123456789;
const random = () => (state = (Math.imul(state,1664525)+1013904223)>>>0)/2**32;
const ids = Object.keys(LEADERS);
const pick = list => list[Math.floor(random()*list.length)];
const counts = keys => Object.fromEntries(keys.map(k => [k,0]));
const leaves = counts([...new Set(mixes.flat())]), staff = counts(Object.keys(supports));
const pairs = counts(mixes), combos = {}, wins = [0,0,0], plays = {};
let turns=0, stuck=0, flips=0, rescues=0, echo=0, skills=0, taste=0, draw=0;
for (let i=0;i<n;i++) {
  const panel = panelFor(random), hero = pick(ids), foe = pick(ids.filter(k=>k!==hero));
  const own = recommend(panel,random);
  const recipes = [own,recommend(panel,random,own.stock)];
  const g = createMatch({ hero, foe, recipes, panel, seed:random()*2**32, level:2 });
  let mid;
  while(g.winner===null) {
    if(g.review) {
      if(g.round===2) mid=g.players[0].total-g.players[1].total;
      nextRound(g);
    }
    const actions=moves(g);
    if(!actions.length) {stuck++;break;}
    if(actions.every(m=>Math.abs(m.heat-g.players[g.turn].heat)>1)) rescues++;
    const r=act(g,choose(g));
    plays[r.id]=(plays[r.id]||0)+1;
    echo+=r.echo; skills+=r.support; taste+=r.taste; draw+=r.draw;
    turns++;
  }
  if(g.winner===null) continue;
  wins[g.winner]++;
  if(mid*(g.players[0].total-g.players[1].total)<0) flips++;
  recipes.forEach(({mix,support},side)=>{
    mix.forEach(k=>leaves[k]++);
    staff[support]++;
    pairs[mix]++;
    const row=combos[[...mix,support]]??={seats:0,wins:0};
    row.seats++;
    row.wins+=g.winner===2?.5:Number(g.winner===side);
  });
}
for(const row of Object.values(combos)) row.rate=100*row.wins/row.seats;
const ranked=Object.entries(combos).filter(([,r])=>r.seats>=500).sort((a,b)=>b[1].rate-a[1].rate);
console.log(JSON.stringify({n,wins,turns:turns/n,stuck,rescues,flips,echo,skills,taste,draw,leaves,staff,pairs,plays,top:ranked[0],bottom:ranked.at(-1),combos}));
