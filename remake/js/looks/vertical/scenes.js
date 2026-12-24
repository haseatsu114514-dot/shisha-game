// タイトルの後に使う縦の場面をまとめた入口（会話・地図・MENU・シート・心得の盤・シーシャ作り・家シーシャ・大会の結果・縦に組む舞台）。
// 本編のほとんどの部品を引き込むので、起動時には読まない。vertical.js の loadScenes がまとめて読む（#6012）。
import { createTalkScene } from "./talk.js";
import { createMapScene } from "./map.js";
import { createMenuScene } from "./menu.js";
import { createSheetScene } from "./sheet.js";
import { createBoardScene } from "./board.js";
import { createCraftScene } from "./craft.js";
import { createHomeScene } from "./home.js";
import { createTournamentResultScene } from "./tournament-result.js";

export { boardOpen } from "./board.js";
export { craftOpen, benchDemoOpen } from "./craft.js";
export { homeShishaOpen } from "./home.js";
export { livePortraitScene, setLivePortraitScene } from "./live-stage.js";
export { awardTutorial } from "./award-tutorial.js";
export { limeCoachView } from "../../daily/phone.js";

/** refresh: 会話が、本編の変化を待たずに写し直したい時に呼ぶ。 */
export const createScenes = (frame, refresh) => ({
  vn: createTalkScene(frame, refresh), map: createMapScene(frame), menu: createMenuScene(frame), sheet: createSheetScene(frame),
  board: createBoardScene(frame), craft: createCraftScene(frame), home: createHomeScene(frame), tournamentResult: createTournamentResultScene(),
});
