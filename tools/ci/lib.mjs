// Shared helpers for the single CI workflow (.github/workflows/ci.yml).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const MANIFEST = join(ROOT, "tools", "ci", "suites.json");

// Folders every browser group checks out. Suites add their own extras with "sparse".
// asset_sources/ (about 3GB) and docs/ (about 0.7GB) are left out except for
// their top-level files and the folders a suite asks for.
export const BASE_SPARSE = [
  "/*",
  "!/*/",
  "/remake/",
  "/data/",
  "/assets/",
  "/tools/",
  "/brand/",
  "/experiments/proto/street/",
  "/docs/",
  "!/docs/*/",
  "/docs/qa/",
  "!/docs/qa/*/",
  "/asset_sources/",
  "!/asset_sources/*/",
  // Read by the appearance setup helper with lazy fetch disabled (most craft tests).
  "/asset_sources/shisha-hardware-reference/skin-candidates-issue374/candidates.json",
];

export function loadManifest(path = MANIFEST) {
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  // Schedule independent parts separately, with the parent's PR paths and weight.
  manifest.suites = manifest.suites.flatMap(({ parts, ...suite }) => {
    if (!parts) return [suite];
    if (!parts.length || suite.run) throw new Error(`${suite.id}: expected non-empty parts instead of run`);
    return parts.map((part) => ({ ...suite, ...part, parentId: suite.id }));
  });
  return manifest;
}

// Manual runs can still request the original suite id. Keep the matrix order
// when run.mjs receives individual ids and never repeat a part via its parent.
export function suitesById(suites, ids) {
  const selected = new Set();
  for (const id of ids) {
    const matches = suites.filter((s) => s.id === id || s.parentId === id);
    if (!matches.length) throw new Error(`Unknown suite id: ${id}`);
    for (const suite of matches) selected.add(suite);
  }
  return [...selected];
}

// Same glob rules as GitHub's `paths` filter: `*` stays inside one folder,
// `**` crosses folders, `?` is one character.
const globCache = new Map();
export function globToRegExp(glob) {
  if (!globCache.has(glob)) globCache.set(glob, compileGlob(glob));
  return globCache.get(glob);
}

function compileGlob(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        const slash = glob[i + 2] === "/";
        re += slash ? "(?:.*/)?" : ".*";
        i += slash ? 2 : 1;
      } else {
        re += "[^/]*";
      }
    } else if (c === "?") {
      re += "[^/]";
    } else {
      re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(`^${re}$`);
}

export function matchesAny(file, globs) {
  return globs.some((g) => globToRegExp(g).test(file));
}

export function browserSuites(manifest) {
  return manifest.suites.filter((s) => s.kind === "browser");
}

export function quickSuites(manifest) {
  return manifest.suites.filter((s) => s.kind === "quick");
}

// The game files a test names (imports, fetches, module URLs), read from the
// test itself. Hand-written "paths" kept missing them, so a change that broke a
// test ran without it and only the nightly run noticed (#1787, #5195).
// Test helpers are followed; the ones every test loads (always_all) are not,
// because following them would tie every suite to the files they mention.
const NAMED_FILE = /["'`(\s]([./\w@-][\w@./-]*\.(?:m?js|css|json|html|py|webp|png|svg|mp3))(?![\w-])/g;
const BASES = ["", "remake/", "remake/js/"];
// Every test opens the page and its asset list, so naming them says nothing.
const SHARED_PAGE = new Set(["remake/index.html", "remake/data/manifest.json"]);
const isTest = (file) => file.startsWith("remake/test/") && /\.m?js$/.test(file);
const namedCache = new Map();
function namedIn(file) {
  if (!namedCache.has(file)) {
    const names = new Set();
    const text = readFileSync(join(ROOT, file), "utf8").replace(/^\s*\/\/.*$/gm, "");
    for (const [, name] of text.matchAll(NAMED_FILE)) {
      const relative = posix.normalize(posix.join(posix.dirname(file), name));
      for (const path of [relative, ...BASES.map((base) => posix.normalize(base + name.replace(/^\/+/, "")))]) {
        if (!path.startsWith("..") && !SHARED_PAGE.has(path)) names.add(path);
      }
    }
    namedCache.set(file, names);
  }
  return namedCache.get(file);
}

export function namedFiles(suite, always = []) {
  return follow(suite.run.flatMap((cmd) => [...cmd.matchAll(/[\w./-]+\.m?js\b/g)].map((m) => m[0])).filter(isTest), always);
}

// always_all plus the helpers its test files load (support.mjs loads four).
function sharedFiles(manifest) {
  const listed = manifest.always_all || [];
  return [...new Set([...listed, ...[...follow(listed.filter(isTest))].filter((f) => isTest(f) && existsSync(join(ROOT, f)))])];
}

function follow(tests, always = []) {
  const found = new Set();
  const queue = [...tests];
  const seen = new Set(queue);
  while (queue.length) {
    const file = queue.pop();
    found.add(file);
    for (const name of namedIn(file)) {
      found.add(name);
      if (isTest(name) && !seen.has(name) && !matchesAny(name, always) && existsSync(join(ROOT, name))) {
        seen.add(name);
        queue.push(name);
      }
    }
  }
  return found;
}

// PRs run the browser suites related to the changed files: the ones whose
// "paths" match and the ones whose tests name a changed file. A changed browser
// test always runs its own suite, even when that suite is long. Nightly uses
// browserSuites().
export const PR_BROWSER_MAX_WEIGHT = 5;
export function selectSuites(manifest, changedFiles) {
  const all = browserSuites(manifest);
  const always = sharedFiles(manifest);
  const selected = changedFiles.some((f) => matchesAny(f, always))
    ? all
    : all.filter((s) => {
      if (changedFiles.some((f) => matchesAny(f, s.paths))) return true;
      const named = namedFiles(s, always);
      return changedFiles.some((f) => named.has(f));
    });
  return selected.filter((s) => s.weight <= PR_BROWSER_MAX_WEIGHT ||
    changedFiles.some((f) => f.startsWith("remake/test/browser/") && matchesAny(f, s.paths)));
}

// A measured runtime can guide sharding independently of PR selection.
export function estimatedMinutes(suite) {
  return suite.estimatedMinutes ?? suite.weight;
}

// Spread suites over groups so each group takes about `target` minutes,
// longest suites first (LPT). The nightly browser job has a 90-minute limit;
// 16 groups leave room for setup and one retry of a failing suite.
// Returns [] when nothing is selected.
export function shard(suites, { maxShards = 16, target = 12 } = {}) {
  if (!suites.length) return [];
  const total = suites.reduce((n, s) => n + estimatedMinutes(s), 0);
  const count = Math.max(1, Math.min(maxShards, suites.length, Math.ceil(total / target)));
  const groups = Array.from({ length: count }, () => ({ suites: [], weight: 0 }));
  const sorted = [...suites].sort((a, b) => estimatedMinutes(b) - estimatedMinutes(a) || a.id.localeCompare(b.id));
  for (const s of sorted) {
    const g = groups.reduce((best, x) => (x.weight < best.weight ? x : best), groups[0]);
    g.suites.push(s);
    g.weight += estimatedMinutes(s);
  }
  return groups.map((g, i) => ({
    shard: i + 1,
    suites: g.suites.map((s) => s.id).join(","),
    weight: Math.round(g.weight * 10) / 10,
    sparse: [...new Set([...BASE_SPARSE, ...g.suites.flatMap((s) => s.sparse || [])])].join("\n"),
    pillow: g.suites.some((s) => s.pillow),
  }));
}
