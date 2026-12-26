// 水煙VSは独立したページ。共通の会話・作業台・大会と、簡単な確認の小窓だけを最初の1本にまとめる。
// 店や地図、LIME、家シーシャは本編の scenes.js から開く。VSの審査員表は独自の dialog。
import { createTalkScene } from "./talk.js";
import { createMenuScene } from "./menu.js";
import { createCraftScene } from "./craft.js";
import { createTournamentResultScene } from "./tournament-result.js";

export { craftOpen, benchDemoOpen } from "./craft.js";
export { livePortraitScene, setLivePortraitScene } from "./live-stage.js";

export const createScenes = (frame, refresh) => ({
  vn: createTalkScene(frame, refresh), menu: createMenuScene(frame),
  craft: createCraftScene(frame), tournamentResult: createTournamentResultScene(),
});
