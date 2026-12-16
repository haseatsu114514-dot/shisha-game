import test from 'node:test';
import assert from 'node:assert/strict';
import { AXE_EQUIPMENT, PERSONAL_AXES, HOUSE_AXE, ownsAxe, bestOwnedAxe, axePurchaseStatus, buyAxe } from '../js/minigames/axe-equipment.js';
import { HOBBY_GEAR, AXE_STEADY, buyGear } from '../js/core/hobby-gear.js';
import { resolveThrow } from '../js/minigames/axe-model.js';
import { AxePullSession } from '../js/minigames/axe-pull-model.js';
const wallet = (money=100000) => ({chapter:1,money,owned:[],flags:{_axe_bar_records:{league:{plays:1,best:{total:40}}}}});
test('legacy hatchet stays tier one, with revised chapter-one price and the existing sway multiplier',()=>{
 assert.equal(PERSONAL_AXES.length,3);assert.equal(PERSONAL_AXES[0].id,'gear_hatchet');assert.equal(PERSONAL_AXES[0].price,HOBBY_GEAR.gear_hatchet.price);assert.equal(PERSONAL_AXES[0].price,5000);assert.equal(PERSONAL_AXES[0].steady,AXE_STEADY);assert.equal(PERSONAL_AXES[0].steady,.9);
 assert.deepEqual(PERSONAL_AXES.map(g=>g.price),[5000,9000,15000]);
 assert.deepEqual(Object.keys(HOBBY_GEAR),['gear_hatchet','gear_hatchet_balanced','gear_hatchet_precision','gear_dice','gear_dice_2','gear_dice_3','gear_headphones']);
 const old=wallet();old.owned.push('gear_hatchet');assert.equal(bestOwnedAxe(old).id,'gear_hatchet');assert.equal(buyAxe(old,'gear_hatchet'),false);assert.equal(old.money,100000);
});
test('purchase is atomic, charged once, and does not require buying lower tiers',()=>{for(const gear of PERSONAL_AXES){const s=wallet(gear.price);const records=structuredClone(s.flags);assert(buyAxe(s,gear.id));assert.equal(s.money,0);assert.deepEqual(s.owned,[gear.id]);assert.equal(buyAxe(s,gear.id),false);assert.equal(s.money,0);assert.deepEqual(s.flags,records);assert.equal(bestOwnedAxe(s),gear);}});
test('insufficient money, invalid records and unknown IDs never mutate state',()=>{for(const s of [wallet(4999),{...wallet(),money:NaN},{...wallet(),money:Infinity},{...wallet(),money:1.2},{...wallet(),owned:null},{...wallet(),chapter:0}]){const before=structuredClone(s);assert.equal(buyAxe(s,'gear_hatchet'),false);assert.deepEqual(s,before);}const s=wallet();for(const id of ['house','nope','__proto__'])assert.equal(buyAxe(s,id),false);assert.equal(ownsAxe(s,'nope'),false);});
test('all tiers preserve the real 200 yen return-train reserve',()=>{for(const gear of PERSONAL_AXES){const s=wallet(gear.price+199);s.chapter=2;s.flags._ch2_region='widehanga';s.flags._ch2_preparation_started=true;assert.equal(axePurchaseStatus(s,gear.id).reason,'money');assert.equal(buyAxe(s,gear.id),false);s.money++;assert(buyAxe(s,gear.id));assert.equal(s.money,200);}});
test('save/load retains ownership without flags or multiplier stacking; carry-owned contract picks strongest',()=>{const s=wallet();for(const gear of PERSONAL_AXES)buyAxe(s,gear.id);const load=JSON.parse(JSON.stringify(s));assert.equal(bestOwnedAxe(load).id,'gear_hatchet_precision');assert.deepEqual(load.flags,s.flags);const carried={chapter:1,money:0,owned:structuredClone(load.owned),flags:{}};assert.equal(bestOwnedAxe(carried).id,'gear_hatchet_precision');assert.equal(bestOwnedAxe({owned:['unknown']}).id,'house');assert.equal(bestOwnedAxe(null).id,'house');assert.deepEqual(bestOwnedAxe(load),bestOwnedAxe(load));});
test('raw tap/cancel is not turned into a throw by gear assistance',()=>{for(const g of PERSONAL_AXES){const s=new AxePullSession({equipmentId:g.id});s.aimAt({x:0,y:0});s.beginPull(1,{x:0,y:0});assert.equal(s.release(1,{x:0,y:0}),null);assert.equal(s.shots.length,0);assert.equal(s.phase,'aim');}});
test('each axe scores with the same rules and keeps its equipment metadata', () => {
  for (const gear of Object.values(AXE_EQUIPMENT)) {
    for (const aim of [{ x: 0, y: 0 }, { x: .18, y: .23 }, { x: 1.2, y: 1.2 }]) {
      const session = new AxePullSession({ equipmentId: gear.id });
      session.aimAt(aim);
      session.beginPull(1, { x: 0, y: 0 });
      const shot = session.release(1, { x: 0, y: 140 });
      const expected = resolveThrow(aim);
      assert.deepEqual(shot.landing, expected.landing);
      assert.equal(shot.score, expected.score);
      assert.equal(shot.stuck, expected.stuck);
      session.impact();
      const result = session.result();
      assert.equal(result.equipment.id, gear.id);
      assert.equal(result.total, expected.score);
      assert.equal(result.ruleset, 'watl-2026-lounge');
    }
  }
});

test('venue catalog purchases and preview adapter have identical results for every tier',()=>{for(const gear of PERSONAL_AXES){for(const money of [gear.price-1,gear.price,30000]){const venue=wallet(money),preview=structuredClone(venue);assert.equal(buyGear(venue,gear.id),buyAxe(preview,gear.id));assert.deepEqual(venue,preview);}}});
test('previously purchased legacy axe remains owned at the new price without refund or upgrade',()=>{const s=wallet(1234);s.owned=['gear_hatchet'];const before=structuredClone(s);assert.equal(bestOwnedAxe(s).id,'gear_hatchet');assert.equal(buyAxe(s,'gear_hatchet'),false);assert.deepEqual(s,before);assert.equal(ownsAxe(s,'gear_hatchet_balanced'),false);assert.equal(ownsAxe(s,'gear_hatchet_precision'),false);});
