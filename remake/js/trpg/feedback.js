// Public roll information only: never inspect the hidden traveler profile.
const grades = ["success", "mixed", "trouble"];
import { DICE, outcomeOf, approachBase } from "./session.js";

/** Every pair of faces is graded by the table's own rule, so a 20 counts as the success it always is. */
function percentages(rolls, bonus) {
  const counts = { success: 0, mixed: 0, trouble: 0 };
  for (const dice of rolls) counts[outcomeOf(dice, bonus).grade]++;
  // Each percentage is approximate; independent rounding may not sum to 100.
  return Object.fromEntries(grades.map(grade => [grade, Math.round(counts[grade] * 100 / rolls.length)]));
}

function requireBonus(bonus) {
  if (!Number.isFinite(bonus)) throw new TypeError("A finite roll bonus is required");
}

export function rollOdds(bonus) {
  requireBonus(bonus);
  const rolls = [];
  for (let first = 1; first <= DICE.sides; first++) {
    for (let second = 1; second <= DICE.sides; second++) rolls.push([first, second]);
  }
  return percentages(rolls, bonus);
}

export function checkForecast(scenario, state, kind, { support = false, approach = null, sheets = null } = {}) {
  // Momentum from table excitement is public and spent on this roll.
  const momentum = Number.isInteger(state.momentum) ? state.momentum : 0;
  // The declared PC's stat is printed on the sheet; it is public like the flat base it replaces.
  const { base } = approachBase(scenario, kind, approach, sheets);
  const experienceBonus = state.experienceBonus ?? 0;
  const baseBonus = base + experienceBonus + (support ? DICE.support : 0) + momentum * DICE.momentum;
  // The potential is deliberately identical for correct and incorrect guesses.
  const potentialBonus = kind === "prepare" && state.hypothesis ? (scenario.rules?.hypothesisBonus || 0) * DICE.hypothesis : 0;
  return {
    baseBonus,
    experienceBonus,
    base,
    momentum,
    potentialBonus,
    odds: rollOdds(baseBonus),
    bestOdds: rollOdds(baseBonus + potentialBonus),
  };
}

/** 宣言する時点の成功率。見立てで変わる卓だけ、的中した場合の数字も並べる。 */
export function declarationChanceLabels({ odds, bestOdds, potentialBonus }) {
  return {
    success: "成功 約" + odds.success + "%",
    insight: potentialBonus ? "的中時 約" + bestOdds.success + "%" : null,
  };
}

export function rerollOdds(dice, bonus, index) {
  requireBonus(bonus);
  if (![0, 1].includes(index) || !Array.isArray(dice) || dice.length !== 2
    || dice.some(die => !Number.isInteger(die) || die < 1 || die > DICE.sides)) {
    throw new RangeError("Choose one of two twenty-sided dice to reroll");
  }
  const kept = dice[1 - index];
  return percentages(Array.from({ length: DICE.sides }, (_, face) => [kept, face + 1]), bonus);
}

