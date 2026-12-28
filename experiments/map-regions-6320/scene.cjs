// Isolated, unsaved state. Same visit history and map entry points as #6304.
module.exports = async function scene(page, city, time, chapter = 5, rain = false, all = false) {
  if (!(city === 'dubai' && ['day', 'dusk'].includes(time) || city === 'tokyo' && chapter === 5 && ['day', 'night'].includes(time)) || ![4,5].includes(chapter) || city === 'dubai' && rain) throw Error('Unsupported chapter/city/time/weather');
  await page.goto(process.env.MAP_BASE || 'http://127.0.0.1:8320/remake/?look=vertical');
  await page.locator('[data-test="vt-title-new"]').waitFor();
  await page.locator('#boot').waitFor({state:'detached'});
  await page.evaluate(async ({city,time,chapter,rain,all}) => {
    const core = await import('./js/core/state.js');
    const map = await import('./js/daily/map.js');
    const {weatherFor} = await import('./js/daily/weather.js');
    const {DESERT_INVITE_STAGE} = await import('./js/chapters/ch4-desert-progress.js');
    const s = core.newGame();
    Object.assign(core.config, {bgmVolume:0,seVolume:0,voiceBlip:false});
    Object.assign(s, {chapter:4, day:50, slot:1, phase:'cleared', money:150000, stamina:100, weatherSeed:0, lovers:[], contacts:['sumi']});
    Object.assign(s.flags, {
      _vertical_map_tutorial_done:true, _award_tutorial:4, _elapsed_calendar:true, _lime_opened:true, _lime_tut:1,
      _ch1_cleared:true, _ch2_cleared:true, _ch3_cleared:true, _ch2_preparation_started:true, _ch2_region:city,
      _gym_member:true, _ch4_desert:{v:2,talks:DESERT_INVITE_STAGE,outings:1}
    });
    Object.assign(s.met,{steve:true,volk:true,naru:true,da_silva:true,noor:true,sheikh:true,mukai_master:true,mashiro:true,yoru:true,ayatori:all});
    let route;
    if(chapter===5){
      const p=await import('./js/chapters/ch5-progress.js');
      const {chapterFiveDailyDefinition} = await import('./js/chapters/ch5-daily.js');
      Object.assign(s.flags,{_ch4_cleared:true,_ch4_sheikh_revealed:true,_ch5_dubai_guest:true,_ch5_dubai_letter:true,_ch5_dubai_ticket:false,_ch5_dubai_flights:1,_ch5_dubai_letters:1});
      if(!p.advanceToChapterFive(s)) throw Error('ch5 transition');
      s.flags._ch5.titleSeen=true;
      for(const {id} of p.CH5_PROLOGUE) p.completeChapterFiveScene(s,id);
      if(p.chapterFiveProgress(s).part!=='free') throw Error('ch5 progress');
      s.day+=6;
      if(all) {
        s.flags._rokuro_pending={shape:'wan',grade:'A',readyDay:40};
        if(city==='dubai') (s.finales ||= {}).noor=true;
      }
      route=chapterFiveDailyDefinition({});
    } else {
      const {chapterFourDubaiDefinition}=await import('./js/chapters/ch4-dubai-daily.js');
      const {CH4_PROLOGUE}=await import('./js/chapters/ch4-progress.js');
      const {DB}=await import('./js/core/data.js');
      const {readDialogues}=await import('./js/core/chapter-data.js');
      Object.assign(DB.dialogues,await readDialogues('ch4_dubai_daily',['ch4_naru_dubai_1']));
      s.day=52;
      s.flags._ch4={part:'free',stage:CH4_PROLOGUE.length,titleSeen:true,firstDay:1,day:7,startDay:46,read:{ch4_stranger_first:true,ch4_stranger_second:true},resolution:0,attempts:0,routeVersion:2};
      route=chapterFourDubaiDefinition({});
    }
    Object.assign(s,{phase:'daily',slot:time==='day'?0:1});
    while(s.weatherSeed<100 && weatherFor(s)!==(rain?'rain':'sun'))s.weatherSeed++;
    const hud=await import('./js/daily/hud.js');
    hud.initHud({}); hud.showHud(true);
    window.qaOpenMap=()=>{window.qaMapRun=map.chooseSpot(route.mapOptions());};
    window.qaCloseMap=async()=>{map.interruptMap(null);await window.qaMapRun;};
    window.qaOpenMap();
  },{city,time,chapter,rain,all});
  await page.locator('.vt-map:not(.map-loading) .vt-pin').first().waitFor({state:'attached'});
  await page.evaluate(async()=>{await document.fonts.ready; await document.querySelector('.vt-map-img').decode();});
  await page.waitForTimeout(470);
  if(!await page.locator('.vt-map.overview').count()) await page.locator('[data-test="vt-chip-wide"]').tap();
  await page.locator('.vt-map.overview').waitFor();
  await page.waitForTimeout(470);
  return page.evaluate(()=>({src:document.querySelector('.vt-map-img').src,width:document.querySelector('.vt-map-img').naturalWidth,rain:document.querySelector('.vt-map').classList.contains('rain'),pins:[...document.querySelectorAll('.vt-pin')].map(n=>n.dataset.spot)}));
};
