// 旧対戦APIは相手のビルドを確認できない。両席が同じ版の部屋だけ新しい工程点を使う。
// 吸い感・かすり・暴走の対戦専用ルールはこの切替の対象外。
export const legacyRoom = cs => !!cs.roomMatch && !cs.sameBuild;
export const usesVersusBalance = cs => cs.practiceKind === "versus" && !legacyRoom(cs);
