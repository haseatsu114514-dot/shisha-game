// 廃止前の盤での支払い・旧保存の状態を検証するテスト用。実際の本編起動には適用しない。
import { growthRules } from "../js/core/growth-mode.js";
growthRules.mode = "board";
