import test from 'node:test';
import assert from 'node:assert/strict';
import { AxePullSession, SCENE, scenePoint, boardPoint, pullProgress } from '../js/minigames/axe-pull-model.js';
import { resolveThrow, KILLS, totalOf } from '../js/minigames/axe-model.js';
import { createMatch, takeTurn, turnOf, planOpponent } from '../js/minigames/axe-match.js';
const pull=(s,p=.62)=>{assert(s.beginPull(1,{x:1300,y:400}));return s.release(1,{x:1300,y:400+230*p});};
test('landscape and portrait letterboxing resolve the same real board point',()=>{
 for(const [width,height] of [[844,390],[932,430],[390,844],[1600,900],[667,375]]) { const rect={left:11,top:7,width,height},k=Math.min(width/1600,height/900);const p={x:SCENE.cx+.4*SCENE.radius,y:SCENE.cy-.5*SCENE.radius}; const got=scenePoint(rect,11+(width-1600*k)/2+p.x*k,7+(height-900*k)/2+p.y*k);assert(Math.abs(boardPoint(got).x-.4)<1e-12);assert(Math.abs(boardPoint(got).y+.5)<1e-12); }
 assert.equal(scenePoint({left:0,top:0,width:390,height:844},5,5),null);assert.equal(boardPoint({x:0,y:0}),null);assert.equal(scenePoint({left:0,top:0,width:0,height:2},1,1),null);
});
test('pull is distance-based, direction and bounds safe',()=>{assert.equal(pullProgress({x:0,y:0},{x:0,y:142.6}),.62);assert.equal(pullProgress({x:0,y:10},{x:0,y:0}),0);assert.equal(pullProgress({x:0,y:0},{x:400,y:160}),null);assert.equal(pullProgress(null,null),null);});
test('tap alone, unselected pull, wrong pointer, cancellation and duplicate release never spend throws',()=>{const s=new AxePullSession();assert.equal(s.beginPull(1,{x:0,y:0}),false);assert(s.aimAt({x:0,y:0}));assert(s.beginPull(1,{x:0,y:0}));assert.equal(s.release(2,{x:0,y:140}),null);assert.equal(s.release(1,{x:0,y:0}),null);assert.equal(s.shots.length,0);assert.equal(s.phase,'aim');assert(s.beginPull(1,{x:0,y:0}));s.movePull(1,{x:1,y:140});assert(s.cancelPull());assert.equal(s.release(1,{x:1,y:140}),null);assert.equal(s.shots.length,0);});
test('every aim and division uses canonical scoring independently of gesture progress', () => {
  for (const division of ['rec', 'am', 'pro']) for (const x of [-1.2, -.4, 0, .4, 1.2]) {
    const aim = { x, y: .1 };
    for (const progress of [.1, .42, .62, .82, .99]) {
      const session = new AxePullSession({ division });
      session.aimAt(aim);
      const shot = pull(session, progress);
      const expected = resolveThrow(aim, [], { division, throws: 3 });
      for (const key of Object.keys(expected)) assert.deepEqual(shot[key], expected[key]);
      assert(session.impact());
      assert.equal(session.impact(), false);
      assert.equal(session.shots.length, 1);
    }
  }
});
test('keyboard release can throw immediately, and cancelled gestures consume nothing', () => {
  const session = new AxePullSession();
  session.aimAt({ x: 0, y: 0 });
  assert(session.beginPull('keyboard', { x: 0, y: 0 }, true));
  assert.equal(session.release('keyboard').score, 6);
  session.impact();
  session.next();
  session.aimAt({ x: 0, y: 0 });
  assert(session.beginPull('keyboard', { x: 0, y: 0 }, true));
  assert(session.cancelPull());
  assert.equal(session.progress, 0);
  assert.equal(session.release('keyboard'), null);
  assert.equal(session.shots.length, 1);
});
test('practice and all ten throws finish with canonical rank/result and independent snapshots',()=>{for(const mode of ['practice','league'])for(const division of ['rec','am','pro']){const s=new AxePullSession({mode,division});while(s.phase!=='summary'){s.aimAt({x:0,y:0});pull(s);s.impact();s.next();}const r=s.result(true);assert(r.completed);assert.equal(r.cancelled,false);assert.equal(r.throws.length,mode==='practice'?3:10);assert.equal(r.total,totalOf(s.shots));assert.equal(r.ruleset,'watl-2026-lounge');assert(r.rank);assert.equal(s.beginPull(1,{x:0,y:0}),false);r.throws[0].score=999;assert.notEqual(s.shots[0].score,999);}});
test('declared kills stay explicit and limited, no inferred declaration from tapping blue',()=>{const s=new AxePullSession();const k=KILLS[0];s.aimAt(k);assert.equal(s.called,null);assert(s.declare(k.id));assert.equal(s.declare('unknown'),false);pull(s);s.impact();s.next();assert.equal(s.called,null);});
test('versus decisions and histories match the canonical deterministic match',()=>{for(const difficulty of ['easy','normal','hard']){const s=new AxePullSession({mode:'versus',difficulty});let match=createMatch(difficulty,11,'rec');let guard=0;while(s.phase!=='summary'&&guard++<100){if(s.actor==='player'&&s.phase==='aim'){s.aimAt({x:0,y:0});pull(s);} const pending=s.pending;assert(pending);match=takeTurn(match,s.actor,{...pending.aim,called:pending.called,drift:pending.drift,baseAim:pending.baseAim});s.impact();s.next();assert.deepEqual(s.match,match);}assert.equal(s.phase,'summary');assert.equal(turnOf(match),null);assert(s.result(true).match.winner);}});
test('sudden death follows canonical calls without adding normal throws',()=>{const s=new AxePullSession({mode:'versus'});let m=createMatch('normal',11,'rec');for(let i=0;i<10;i++){m=takeTurn(m,'player',{x:0,y:0});m=takeTurn(m,'opponent',{x:0,y:0});}s.match=m;s.shots=m.player;s.phase='result';s.next();assert(s.suddenDeath);assert.equal(s.called,'upper-left');s.aimAt(KILLS[0]);pull(s);s.impact();assert.equal(s.shots.length,10);assert.equal(s.match.suddenDeath.length,1);assert.equal(s.match.suddenDeath[0].player.called,'upper-left');s.next();assert.equal(s.actor,'opponent');const ai=planOpponent(s.match);assert.deepEqual(s.pending.aim,{x:ai.x,y:ai.y});s.impact();s.next();assert(['aim','summary'].includes(s.phase));});
test('invalid options do not unlock secret opponent',()=>{for(const option of [{mode:'x'},{division:'x'},{mode:'versus',difficulty:'secret'},{seed:-1}])assert.throws(()=>new AxePullSession(option),RangeError);});
