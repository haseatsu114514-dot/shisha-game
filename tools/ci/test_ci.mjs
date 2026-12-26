// node --test tools/ci/test_ci.mjs
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import {
  BASE_SPARSE, PR_BROWSER_MAX_WEIGHT, ROOT, browserSuites, estimatedMinutes, globToRegExp,
  loadManifest, matchesAny, selectSuites, shard, suitesById,
} from "./lib.mjs";

const manifest = loadManifest();

test("globs follow GitHub paths filter rules", () => {
  assert.ok(globToRegExp("remake/**").test("remake/js/core/state.js"));
  assert.ok(globToRegExp("assets/**/*.png").test("assets/a.png"));
  assert.ok(globToRegExp("assets/**/*.png").test("assets/x/y/a.png"));
  assert.ok(!globToRegExp("assets/**/*.png").test("assets/a.webp"));
  assert.ok(globToRegExp("remake/js/craft/water*.js").test("remake/js/craft/water-pour.js"));
  assert.ok(!globToRegExp("remake/js/craft/water*.js").test("remake/js/craft/sub/water.js"));
  assert.ok(globToRegExp("assets/proto_*/**").test("assets/proto_walk/a/b.png"));
  assert.ok(globToRegExp("remake/test/natural_wrap*").test("remake/test/natural_wrap_cases.json"));
  assert.ok(!globToRegExp("data/flavors.json").test("data/flavors.jsonx"));
  assert.ok(globToRegExp("remake/js/chapters/ch2*.js").test("remake/js/chapters/ch2-tournament.js"));
});

test("suite manifest is complete and consistent", () => {
  const ids = new Set();
  const parents = new Set(manifest.suites.map((s) => s.parentId).filter(Boolean));
  for (const s of manifest.suites) {
    assert.ok(/^[a-z0-9-]+$/.test(s.id), `bad id ${s.id}`);
    assert.ok(!ids.has(s.id), `duplicate id ${s.id}`);
    assert.ok(!parents.has(s.id), `id already used by parent: ${s.id}`);
    ids.add(s.id);
    assert.ok(["quick", "browser"].includes(s.kind), `${s.id}: kind`);
    assert.ok(Array.isArray(s.run) && s.run.length, `${s.id}: run`);
    if (s.independentCommands !== undefined) {
      assert.equal(s.independentCommands, true);
      assert.ok(s.kind === "browser" && s.run.length > 1, `${s.id}: independent commands`);
    }
    if (s.kind === "browser") {
      assert.ok(s.paths?.length, `${s.id}: browser suites need paths`);
      assert.ok(typeof s.weight === "number" && s.weight > 0, `${s.id}: weight`);
      assert.ok(Number.isFinite(estimatedMinutes(s)) && estimatedMinutes(s) > 0, `${s.id}: estimated minutes`);
      assert.ok(typeof s.timeout === "number" && s.timeout > 0, `${s.id}: timeout`);
      assert.ok(!s.chrome || ["playwright", "system"].includes(s.chrome), `${s.id}: chrome`);
    }
    for (const cmd of s.run) {
      for (const m of cmd.matchAll(/(?:^|\s)((?:remake|tools|asset_sources)\/[\w./-]+\.(?:mjs|py|js))/g)) {
        assert.ok(existsSync(join(ROOT, m[1])), `${s.id}: missing ${m[1]}`);
      }
    }
  }
});

// 消えたファイルを指す条件は何にも当たらず、変更したPRで検査が動かない（#1787）。
test("suite paths point at files that exist", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }).split("\0");
  const known = new Set(files);
  const dead = [...new Set(browserSuites(manifest).flatMap((s) => s.paths))]
    .filter((g) => !(/[*?]/.test(g) ? files.some((f) => globToRegExp(g).test(f)) : known.has(g)));
  assert.deepEqual(dead, [], "rename or remove these paths in suites.json");
});

test("only removed workflows' tests changed owner, nothing selects nothing", () => {
  assert.equal(selectSuites(manifest, ["README.md"]).length, 0);
  assert.equal(selectSuites(manifest, ["tools/ci/suites.json"]).length, 0);
  const craft = selectSuites(manifest, ["remake/js/craft/water-pour.js"]).map((s) => s.id);
  assert.ok(craft.includes("water-pour"));
  assert.ok(matchesAny("data/dialogue/ch1_main.json", manifest.suites.find((s) => s.parentId === "ch1-presentation").paths));
});

test("chapter 3 changes do not start unrelated chapter and feature suites", () => {
  const changed = [
    "data/dialogue/ch3_prologue.json",
    "remake/js/chapters/ch3.js",
    "remake/css/ch3-saku-video.css",
    "assets/backgrounds/bg_ch3_saku_video.png",
    "remake/img/backgrounds/bg_ch3_saku_video.webp",
    "remake/data/manifest.json",
    "remake/index.html",
    "remake/test/browser/ch2_tournament.mjs",
  ];
  // Count path matches once per feature, before independent parts are scheduled.
  const selected = new Set(selectSuites(manifest, changed).map((s) => s.parentId ?? s.id));
  for (const id of ["ch2-tournament", "ch3-tournament", "game-layout", "trpg"])
    assert.ok(selected.has(id), `${id} must run`);
  for (const id of ["relationships", "minto-progression", "ch1-practice", "playthrough-direct"])
    assert.ok(!selected.has(id), `${id} is unrelated`);
  // The phone layout regression suite also follows the shared index page.
  assert.ok(selected.size <= 25 + Number(selected.has("vertical-pc")), `chapter 3 selected ${selected.size} browser suites`);
});

test("TRPG keeps all five checks for both PR paths and the original manual id", () => {
  const all = browserSuites(manifest);
  const parts = suitesById(all, ["trpg"]);
  const ids = ["trpg-preview", "trpg-main"];
  assert.deepEqual(parts.map((s) => s.id), ids);
  assert.deepEqual(suitesById(all, ["trpg", "trpg-main"]), parts);
  assert.deepEqual(suitesById(all, ["trpg-main"]), [parts[1]]);
  assert.throws(() => suitesById(all, ["trpg", "missing-suite"]), /Unknown suite id/);
  assert.deepEqual(parts.flatMap((s) => s.run.map((cmd) => cmd.split("/").at(-1))).sort(),
    ["trpg.mjs", "trpg_experience.mjs", "trpg_main.mjs", "trpg_resize.mjs", "trpg_tabletop.mjs"]);
  assert.ok(parts.every((s) => s.env.BROWSER_TIMEOUT_MS === "30000" && s.weight === 5));
  assert.equal(parts.reduce((sum, s) => sum + s.timeout, 0), 35);
  assert.deepEqual(shard(parts).map((g) => g.suites), ids);
  for (const file of ["remake/index.html", "remake/js/core/state.js", "remake/test/browser/trpg_main.mjs"]) {
    const selected = selectSuites(manifest, [file]);
    assert.deepEqual(selected.filter((s) => s.parentId === "trpg"), parts);
    assert.equal(shard(selected).filter((g) => g.suites.split(",").some((id) => ids.includes(id))).length, 2);
  }
});

// 12月17〜22日の夜間で落ちた検査。壊した変更のPRでは動いていなかった（#1787）。
test("changes that broke past nightly runs now start the broken suite on the PR", () => {
  for (const [file, id] of [
    ["remake/js/main.js", "resume-loading-a01"],
    ["remake/js/main.js", "ch3-departure-prep"],
    ["remake/js/core/module-loading.js", "title-extra"],
    ["remake/js/core/recipe-book.js", "kuji-purchase"],
    ["remake/js/daily/shop.js", "kuji-gacha"],
    ["data/flavors.json", "progression-recovery"],
    ["remake/css/tetsuko-portrait.css", "tetsuko-theme"],
    ["remake/js/looks/vertical/live-stage.js", "continue-closeup"],
    ["remake/js/looks/vertical/map.js", "ch3-tokyo-daily"], // 札の部品名からたどる（#6029）
  ]) {
    assert.ok(selectSuites(manifest, [file]).some((s) => (s.parentId ?? s.id) === id), `${file} must run ${id}`);
  }
});

test("PR browser selection keeps related short suites and changed tests", () => {
  const all = browserSuites(manifest);
  assert.equal(selectSuites(manifest, ["remake/test/browser/growth_ack.mjs"]).length, all.length, "support.mjs loads this helper for every test");
  for (const file of ["remake/js/core/state.js", "remake/js/vn/engine.js", "data/characters.json"]) {
    const selected = selectSuites(manifest, [file]);
    assert.ok(selected.length > 0 && selected.length < all.length, `${file} should select a focused set`);
  }
  assert.deepEqual(selectSuites(manifest, ["remake/js/core/train-icon.js"]).map((s) => s.id),
    ["home-rig-backgrounds", "maps-and-shop"]);
  assert.ok(selectSuites(manifest, ["remake/test/browser/play_spots.mjs"])
    .some((s) => s.parentId === "play-spots"), "a changed browser test runs its suite");
  // 5分を超えるスイートは変更したPRで動かず、夜まで壊れたことに気づけない（#5195）。超えたら parts と --part=1/2 で分ける。
  assert.deepEqual(all.filter((s) => s.weight > PR_BROWSER_MAX_WEIGHT).map((s) => s.id), [], "split suites so that PRs run them");
  assert.equal(browserSuites(manifest).length, all.length, "nightly still has every suite");
});

test("sharding keeps every suite once and stays within the group limit", () => {
  const suites = manifest.suites.filter((s) => s.kind === "browser");
  const groups = shard(suites);
  assert.ok(groups.length >= 1 && groups.length <= 16);
  assert.ok(groups.every((g) => g.weight < 50), "nightly groups need retry and setup time below the 90-minute job limit");
  const seen = groups.flatMap((g) => g.suites.split(","));
  assert.deepEqual([...seen].sort(), suites.map((s) => s.id).sort());
  assert.deepEqual(shard([]), []);
  const one = shard([suites[0]]);
  assert.equal(one.length, 1);
  assert.ok(one[0].sparse.startsWith(BASE_SPARSE.join("\n")));
  const extra = shard(suites.filter((s) => s.id === "facility-icons"));
  assert.ok(extra[0].sparse.includes("/asset_sources/map-facilities-579/"));
  assert.equal(extra[0].pillow, true);
});

test("measured runtimes guide the shards and preserve path-related PR coverage", () => {
  const suite = (id, weight, minutes) => ({
    id, kind: "browser", paths: ["game.js"], weight, estimatedMinutes: minutes,
  });
  const suites = [suite("long", 2, 28), suite("medium", 5, 10), suite("short", 3)];
  assert.deepEqual(selectSuites({ suites, always_all: [] }, ["game.js"]), suites);
  const groups = shard(suites, { maxShards: 2 });
  assert.deepEqual(groups.map(({ suites, weight }) => [suites, weight]), [
    ["long", 28], ["medium,short", 13],
  ]);
});

test("browser retries keep passes only for independent commands and require every remaining command", (t) => {
  // Run the CLI in an isolated, empty repo so its tracked-file cleanup cannot touch local work.
  const cwd = mkdtempSync(join(ROOT, ".ci-test-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const options = { cwd, encoding: "utf8", env: { PATH: process.env.PATH } };
  execFileSync("git", ["init", "--quiet"], options);
  const dir = join(cwd, "tools/ci");
  mkdirSync(dir, { recursive: true });
  for (const file of ["lib.mjs", "run.mjs"]) copyFileSync(join(ROOT, "tools/ci", file), join(dir, file));
  const suites = [
    { id: "partial", independentCommands: true, run: [
      "echo pass >> trace", "echo flaky >> trace; test -f first || { touch first; exit 1; }", "echo last >> trace",
    ] },
    { id: "ordered", run: ["echo setup >> trace", "echo dependent >> trace; test -f second || { touch second; exit 1; }"] },
    { id: "starved", independentCommands: true, timeout: 1 / 60, run: [
      "echo slow >> trace; if ! test -f slow; then touch slow; sleep 30; fi", "echo tail >> trace",
    ] },
    { id: "broken", independentCommands: true, run: [
      "echo before >> trace", "echo fail >> trace; exit 1", "echo after >> trace",
    ] },
  ].map((s) => ({ kind: "browser", ...s }));
  writeFileSync(join(dir, "suites.json"), JSON.stringify({ suites }));
  const result = spawnSync(process.execPath, ["tools/ci/run.mjs", "--kind", "browser"], options);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /FLAKY partial /);
  assert.match(result.stdout, /FLAKY ordered /);
  assert.match(result.stdout, /not run: timeout/);
  assert.match(result.stdout, /starved attempt 1 failed; retrying 2\/2 commands once/);
  assert.match(result.stdout, /FLAKY starved /);
  assert.match(result.stdout, /FAIL broken /);
  assert.deepEqual(readFileSync(join(cwd, "trace"), "utf8").trim().split("\n"), [
    "pass", "flaky", "last", "flaky",
    "setup", "dependent", "setup", "dependent",
    "slow", "tail", "slow",
    "before", "fail", "after", "fail",
  ]);
});

test("LFS checkout verifies cache hits, batch downloads and fallback before replacing pointers", (t) => {
  const cwd = mkdtempSync(join(ROOT, ".ci-lfs-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const options = { cwd, encoding: "utf8", env: {
    PATH: process.env.PATH, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_LFS_SKIP_SMUDGE: "1",
  } };
  execFileSync("git", ["init", "--quiet"], options);
  // Local file:// responses only. A failed batch cannot hit the network, and
  // a smudge returning the original pointer must never be considered a pass.
  const endpoint = join(cwd, "fixture");
  execFileSync("git", ["config", "lfs.url", pathToFileURL(endpoint).href], options);
  mkdirSync(join(endpoint, "objects"), { recursive: true });
  const batch = join(endpoint, "objects", "batch");
  const body = Buffer.from("asset contents");
  const oid = createHash("sha256").update(body).digest("hex");
  const pointer = `version https://git-lfs.github.com/spec/v1\noid sha256:${oid}\nsize ${body.length}\n`;
  for (const dir of ["assets", "remake/img", "tools/ci"]) mkdirSync(join(cwd, dir), { recursive: true });
  for (const f of ["lfs_images.sh", "lfs_batch_fetch.py"]) copyFileSync(join(ROOT, "tools/ci", f), join(cwd, "tools/ci", f));
  const image = "remake/img/画像 sample\ncontinued.webp";
  const pinned = "assets/pinned.png";
  const cache = join(cwd, ".git", "lfs", "objects", oid.slice(0, 2), oid.slice(2, 4), oid);
  const run = (mode = "fetch") => spawnSync("bash", ["tools/ci/lfs_images.sh", mode], options);
  writeFileSync(join(cwd, ".gitattributes"), "*.webp filter=lfs\n*.png -filter\n");
  for (const file of [image, pinned]) writeFileSync(join(cwd, file), pointer);
  const invalid = run();
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /pinned as a normal Git file/);
  assert.equal(readFileSync(join(cwd, image), "utf8"), pointer);

  writeFileSync(join(cwd, pinned), body);
  assert.equal(run("hash").stdout.trim(), createHash("sha256").update(pointer).digest("hex").slice(0, 32));
  writeFileSync(batch, "{}");
  const missing = run();
  assert.notEqual(missing.status, 0);
  assert.ok(missing.stdout.includes(`planned payload bytes=${body.length}\n`));
  assert.doesNotMatch(missing.stdout, /verified payload bytes=/);
  assert.match(missing.stderr, /falling back to per-file download/);
  assert.equal(readFileSync(join(cwd, image), "utf8"), pointer);
  const asset = join(endpoint, "body");
  writeFileSync(asset, Buffer.alloc(body.length));
  const item = { oid, size: body.length, actions: { download: { href: pathToFileURL(asset).href } } };
  // A repeated response must not schedule or count the same download twice.
  writeFileSync(batch, JSON.stringify({ objects: [
    { ...item, actions: ["invalid"] }, { ...item, actions: { download: {} } },
    { ...item, size: body.length + 1 }, item, item,
  ] }));
  // Two paths with the same OID need one payload.
  const duplicate = join(cwd, "assets/copy.webp");
  writeFileSync(duplicate, pointer);
  const rejected = run();
  assert.notEqual(rejected.status, 0);
  assert.match(rejected.stdout, /verified payload bytes=0\n/);
  assert.equal(readFileSync(join(cwd, image), "utf8"), pointer);
  writeFileSync(asset, body);
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /1 downloaded, 0 left/);
  assert.ok(first.stdout.includes(`planned payload bytes=${body.length}\n`));
  assert.ok(first.stdout.includes(`verified payload bytes=${body.length}\n`));
  assert.deepEqual(readFileSync(duplicate), body);
  assert.deepEqual(readFileSync(join(cwd, image)), body);
  // Check all declarations before filtering cache hits, in either path order.
  const wrongSize = pointer.replace(`size ${body.length}`, "size 1");
  for (const [a, b] of [[pointer, wrongSize], [wrongSize, pointer]]) {
    writeFileSync(join(cwd, image), a);
    writeFileSync(duplicate, b);
    const conflict = run();
    assert.notEqual(conflict.status, 0);
    assert.match(conflict.stderr, /Conflicting Git LFS sizes/);
    assert.doesNotMatch(conflict.stdout, /planned payload bytes=/);
    assert.equal(readFileSync(join(cwd, image), "utf8"), a);
    assert.equal(readFileSync(duplicate, "utf8"), b);
  }
  writeFileSync(duplicate, body);
  // Close the reader before Python starts. A failed log must not trigger smudge
  // or change Python's exit status during its final flush.
  writeFileSync(cache, Buffer.alloc(0));
  writeFileSync(join(cwd, image), pointer);
  const closed = spawnSync("python3", ["-c", `
import os, sys
r, w = os.pipe()
os.close(r)
os.dup2(w, 1)
os.close(w)
os.execv(sys.executable, [sys.executable, "tools/ci/lfs_batch_fetch.py", "--checkout", sys.argv[1]])
`, image], options);
  assert.equal(closed.status, 0, closed.stderr);
  assert.doesNotMatch(closed.stderr, /falling back|BrokenPipe/);
  assert.deepEqual(readFileSync(join(cwd, image)), body);
  writeFileSync(join(cwd, image), pointer);
  assert.deepEqual(readFileSync(cache), body, "checkout must not hard-link the cache");
  writeFileSync(batch, "{}");
  const hit = run();
  assert.equal(hit.status, 0, hit.stderr);
  assert.match(hit.stdout, /0 object\(s\) to download/);
  assert.match(hit.stdout, /planned payload bytes=0\n/);
  assert.deepEqual(readFileSync(join(cwd, image)), body);

  // Exercise a list larger than Linux's usual ARG_MAX without creating
  // thousands of assets. The repeated, newline-bearing path stays intact.
  writeFileSync(join(cwd, image), pointer);
  const fileList = join(cwd, "paths");
  writeFileSync(fileList, (image + "\0").repeat(Math.ceil(3 * 1024 * 1024 / Buffer.byteLength(image))));
  const fromList = () => spawnSync("python3", ["tools/ci/lfs_batch_fetch.py", "--checkout-from", fileList], options);
  const large = fromList();
  assert.equal(large.status, 0, large.stderr);
  assert.deepEqual(readFileSync(join(cwd, image)), body);
  writeFileSync(fileList, image);
  assert.match(fromList().stderr, /Truncated Git LFS path list/);

  writeFileSync(join(cwd, image), pointer);
  writeFileSync(cache, Buffer.alloc(body.length));
  const corrupt = run();
  assert.notEqual(corrupt.status, 0);
  assert.match(corrupt.stderr, /content does not match pointer/);
  assert.equal(readFileSync(join(cwd, image), "utf8"), pointer);

  writeFileSync(join(cwd, image), body);
  assert.equal(run("hash").stdout.trim(), "none");
  assert.equal(run().status, 0);
  execFileSync("git", ["add", pinned], options);
  rmSync(join(cwd, pinned));
  const absent = run();
  assert.notEqual(absent.status, 0);
  assert.match(absent.stderr, /Missing tracked assets/);
});
