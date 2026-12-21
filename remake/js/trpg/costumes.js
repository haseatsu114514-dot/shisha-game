import { characterArtStem } from "../core/portrait-resolver.js";
// TRPG role costumes: full-body art for the seat's chosen origin, keyed by scenario/character/role.
// Use the actual participant, including substitutes, when looking up a role.
export const COSTUME_KEYS = new Set(["apple-thief/hajime/bellboy", "apple-thief/hajime/doorman", "apple-thief/hajime/steward", "apple-thief/hiyori/rosa", "apple-thief/hiyori/marta", "apple-thief/regulara/marta", "apple-thief/regulara/rosa", "apple-thief/tsumugi/shion", "apple-thief/tsumugi/nocto", "apple-thief/regularb/nocto", "apple-thief/regularb/shion", "doll-requiem/hajime/nightwatch", "doll-requiem/hajime/restorer", "doll-requiem/hajime/courier", "doll-requiem/ageha/kirara", "doll-requiem/ageha/marie", "doll-requiem/hiyori/cecilia", "doll-requiem/hiyori/chloe", "fading-familiar/hajime/patrol", "fading-familiar/hajime/runner", "fading-familiar/hajime/bookish", "fading-familiar/samechan/hirena", "fading-familiar/samechan/fukami", "fading-familiar/adam/mars", "fading-familiar/adam/nox", "fox-market/hajime/apprentice", "fox-market/hajime/firewatch", "fox-market/hajime/scholar", "fox-market/hiyori/kasumi", "fox-market/hiyori/shizuku", "fox-market/samechan/namimaru", "fox-market/samechan/fukajiro", "leaf-mail/hajime/watch", "leaf-mail/hajime/sweep", "leaf-mail/hajime/books", "leaf-mail/hiyori/yura", "leaf-mail/hiyori/neri", "leaf-mail/regulara/neri", "leaf-mail/regulara/yura", "leaf-mail/adam/leon", "leaf-mail/adam/gran", "leaf-mail/regularb/gran", "leaf-mail/regularb/leon", "mist-kingdom/hajime/rookie", "mist-kingdom/hajime/wanderer", "mist-kingdom/hajime/shepherd", "mist-kingdom/adam/orchard", "mist-kingdom/adam/grants", "mist-kingdom/regulara/grants", "mist-kingdom/regulara/orchard", "mist-kingdom/samechan/koban", "mist-kingdom/samechan/sharuku", "mist-kingdom/regularb/koban", "mist-kingdom/regularb/sharuku", "moonflower-encore/hajime/stagehand", "moonflower-encore/hajime/usher", "moonflower-encore/hajime/pageturner", "moonflower-encore/ageha/kirara", "moonflower-encore/ageha/moka", "moonflower-encore/regulara/kirara", "moonflower-encore/regulara/moka", "moonflower-encore/adam/leon", "moonflower-encore/adam/ziek", "moonflower-encore/regularb/leon", "moonflower-encore/regularb/ziek", "ordinary-cup/hajime/apprentice", "ordinary-cup/hajime/sailor", "ordinary-cup/hajime/regular", "ordinary-cup/adam/nico", "ordinary-cup/adam/pippin", "ordinary-cup/regulara/nico", "ordinary-cup/regulara/pippin", "ordinary-cup/tsumugi/luca", "ordinary-cup/tsumugi/nel", "ordinary-cup/regularb/leaf", "ordinary-cup/regularb/luca", "purikura-hero/hajime/squire", "purikura-hero/hajime/photographer", "purikura-hero/hajime/shield", "purikura-hero/ageha/lovely", "purikura-hero/ageha/beatrice", "purikura-hero/kuraudo/nocturne", "purikura-hero/kuraudo/shion", "purikura-hero/regularb/nocturne", "purikura-hero/regularb/shion", "shark-last-order/hajime/rookie", "shark-last-order/hajime/lifeguard", "shark-last-order/hajime/radio", "shark-last-order/hiyori/otto", "shark-last-order/hiyori/midori", "shark-last-order/regulara/midori", "shark-last-order/regulara/otto", "shark-last-order/adam/otto", "shark-last-order/adam/mackin", "shark-last-order/tsumugi/sera", "shark-last-order/tsumugi/noa", "shark-last-order/regularb/noa", "shark-last-order/regularb/sera", "shark-island/hajime/deckhand", "shark-island/hajime/navigator", "shark-island/hajime/cook", "shark-island/hiyori/ruri", "shark-island/hiyori/nerine", "shark-island/adam/doran", "shark-island/adam/jiruba", "smoke-robot/hajime/rookie", "smoke-robot/hajime/pilot", "smoke-robot/hajime/mechanic", "smoke-robot/adam/nova", "smoke-robot/adam/cosmo", "smoke-robot/tsumugi/luna", "smoke-robot/tsumugi/ivy", "stage-ghost/hajime/stagehand", "stage-ghost/hajime/childstar", "stage-ghost/hajime/lightboy", "stage-ghost/hiyori/mirei", "stage-ghost/hiyori/serena", "stage-ghost/samechan/minamo", "stage-ghost/samechan/hiremaru", "regular-mail/sumi/yura", "regular-mail/sumi/neri", "purikura-hero/sai/shopkeep", "regular-harbor/sai/oru", "regular-mail/sai/mitten", "mist-kingdom/sai/herald",
  "ordinary-cup/hiyori/oru",
  "shark-last-order/samechan/mira",
  "leaf-mail/tsumugi/mitten",
  "apple-thief/adam/bernard",
  "moonflower-encore/kuraudo/gilbert",
  // GMの兼役も同じ演者のまま、役に合わせて衣装を替える。
  "regular-harbor/sai/fisher",
  "regular-mail/sai/keeper",
  "regular-mail/sai/child",
  "regular-mail/sai/painter",
  "ordinary-cup/hiyori/fisher",
  "leaf-mail/tsumugi/keeper",
  "leaf-mail/tsumugi/child",
  "leaf-mail/tsumugi/painter",
  "apple-thief/adam/thief",
  "apple-thief/adam/armand",
  "moonflower-encore/kuraudo/valerio",
  "moonflower-encore/kuraudo/ghost",
  "purikura-hero/sai/prisma",
  "purikura-hero/sai/golem",
  "mist-kingdom/sai/mirute",
  "mist-kingdom/sai/mina",
  "mist-kingdom/sai/messenger",
  "thorn-princess/tsumugi/maid",
  "thorn-princess/tsumugi/princess",
  "thorn-princess/tsumugi/gardener",
  "thorn-princess/tsumugi/cook",
  "thorn-princess/hajime/smoke",
  "thorn-princess/hajime/gardener",
  "thorn-princess/hajime/books",
  "thorn-princess/hiyori/mira",
  "thorn-princess/hiyori/dahlia",
  "thorn-princess/adam/lucien",
  "thorn-princess/adam/galahad",
  "thorn-princess/regulara/mira",
  "thorn-princess/regulara/dahlia",
  "thorn-princess/regularb/lucien",
  "thorn-princess/regularb/galahad",
  "regular-mail/sai/attendant",
  "regular-mail/sai/gardener",
  "regular-mail/sai/cook",
]);

export function costumeKey(scenarioId, characterId, roleId) {
  return scenarioId && characterId && roleId ? `${scenarioId}/${characterId}/${roleId}` : "";
}

// Regular tables restage an existing short: reuse that book's costumes, plus any keys unique to the restage.
// regular-mail は 2026-12-19 からいばら姫の本の汎用版（TSG38）。煙屋と常連の衣装はいばら姫と共通。旧郵便猫の regular-mail のキーは絵の保管のため残す。
const SCENARIO_ALIASES = { "regular-mail": "thorn-princess", "regular-harbor": "ordinary-cup" };

function costumeSourceId(scenarioId, characterId, roleId) {
  if (COSTUME_KEYS.has(costumeKey(scenarioId, characterId, roleId))) return scenarioId;
  const aliased = SCENARIO_ALIASES[scenarioId];
  return aliased && COSTUME_KEYS.has(costumeKey(aliased, characterId, roleId)) ? aliased : null;
}

/** Canonical frames.json key for a costume, following regular-table aliases. */
export function resolvedCostumeKey(scenarioId, characterId, roleId) {
  const source = costumeSourceId(scenarioId, characterId, roleId);
  return source ? costumeKey(source, characterId, roleId) : "";
}

export function hasCostume(scenarioId, characterId, roleId) {
  return costumeSourceId(scenarioId, characterId, roleId) !== null;
}

export function costumeUrl(scenarioId, characterId, roleId) {
  const source = costumeSourceId(scenarioId, characterId, roleId);
  if (!source) return null;
  return new URL(`../../img/ui/trpg/costumes/${source}/${characterArtStem(characterId)}_${roleId}.webp`, import.meta.url).href;
}

/** Preload every costume for the scenarios in play. */
export function costumeUrlsFor(scenarios) {
  const wanted = new Set();
  for (const s of scenarios) {
    wanted.add(s.id);
    if (SCENARIO_ALIASES[s.id]) wanted.add(SCENARIO_ALIASES[s.id]);
  }
  const urls = [];
  for (const key of COSTUME_KEYS) {
    const [scenarioId, characterId, roleId] = key.split("/");
    if (!wanted.has(scenarioId)) continue;
    urls.push(costumeUrl(scenarioId, characterId, roleId));
  }
  return urls;
}
