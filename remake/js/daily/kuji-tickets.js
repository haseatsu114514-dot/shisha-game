// くじ券（GCH25・2026-12-04 オーナー「無料券とくじ券は同じです　くじ券で3連(6枚消費)とかにしたい」）。
// どのくじにも、1枚500円分として使える（1回500円のくじは1枚・1,000円なら2枚・10,000円の限定台くじなら20枚で1回。core/rules.js の kujiTicketsPerDraw）。
// もらえる所: アワードの報酬（core/award-rewards.js）・Dr.fookah での買い物（1回の会計の5,000円ごとに1枚。daily/shop.js）・
// 持っている限定の台が当たった時（daily/kuji.js）・第5章の寄り道（出張シーシャの依頼・各地の店めぐり帳）。周回（NG+）へ持ち越す（core/carry.js）。
// 心得の盤・大会・エンディングの条件には使わない（#2455）。保存は呼び出し側が行う。
import { state } from "../core/state.js";
import { KUJI_TICKET_MAX } from "../core/rules.js";

/** 持っているくじ券の枚数（無い・壊れた値は0。上限より多くは数えない） */
export function kujiTickets(s = state) {
  const n = s?.kujiTickets;
  return Number.isInteger(n) && n > 0 ? Math.min(KUJI_TICKET_MAX, n) : 0;
}

/**
 * くじ券を n 枚渡す。reason は渡した理由の短い名前（"kuji_dupe"・"delivery"・"award"・"shop_service" など。空は受け付けない）。
 * 上限（KUJI_TICKET_MAX）を超える分は渡さない。戻り値＝実際に増えた枚数（0 なら何も変えていない）。
 */
export function grantKujiTickets(n, reason, s = state) {
  if (!s || !Number.isInteger(n) || n <= 0 || typeof reason !== "string" || !reason) return 0;
  const before = kujiTickets(s);
  s.kujiTickets = Math.min(KUJI_TICKET_MAX, before + n);
  return s.kujiTickets - before;
}

/** くじ券を n 枚使う。足りなければ何もせず false（0枚より下にしない） */
export function spendKujiTickets(n, s = state) {
  const before = kujiTickets(s);
  if (!s || !Number.isInteger(n) || n <= 0 || before < n) return false;
  s.kujiTickets = before - n;
  return true;
}
