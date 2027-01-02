// 採点・通信の互換性が変わるときは、ゲームと対戦APIで一緒に更新する。
export const ROOM_RULES = "vs-20270102-2";
export const LEGACY_ROOM_RULES = "vs-20270101-1";
// 配信時にHTMLへ刻まれた版。ページを開いたまま更新されても試合中は変えない。
export const ROOM_BUILD = globalThis.SUIEN_BUILD ?? "dev";
export const validBuild = value => typeof value === "string" && /^(?:dev|[a-f0-9]{7,40})$/.test(value);
export const roomInvite = () => /^#room=([a-z0-9]{6})(?:&build=([a-z0-9]+))?$/i.exec(globalThis.location?.hash ?? "");
