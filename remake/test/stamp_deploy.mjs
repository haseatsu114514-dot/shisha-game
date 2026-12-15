// 公開時の版の名札（remake/tools/stamp_deploy.py）が、本物の index.html と CSS に効くかを確かめる。
// index.html の書き方を変えて名札が付かなくなったら、公開の前にここで落とす。
// node remake/test/stamp_deploy.mjs
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const remake = fileURLToPath(new URL("../", import.meta.url));
const script = path.join(remake, "tools/stamp_deploy.py");
// Keep the retention regression in the existing quick CI suite.
execFileSync("python3", [path.join(remake, "test/deploy_history.py")], { stdio: "inherit" });
const site = fs.mkdtempSync(path.join(os.tmpdir(), "stamp-deploy-"));
// ミニゲームなどの試遊ページ（2026-11-11 オーナー「試遊リンクだと過去の仕様になってしまう」）。本編と同じ名札を付ける
const TRIAL_PAGES = ["desert-ride.html", "camel-race.html", "axe-throw.html", "ichidai.html", "trpg-preview.html", "trpg-campaign-preview.html"];
const out = path.join(site, "remake");
// フォントの ?v= は版ではなく中身のハッシュ（16桁の16進）。remake/sw.js はこの形の woff2 を素通しにする（#4610）
const fontVersion = file => createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16);
const swSource = fs.readFileSync(path.join(remake, "sw.js"), "utf8");
assert(swSource.includes("/^[0-9a-f]{16}$/.test(url.searchParams.get(\"v\")"), "sw.js が素通しにするフォントの形と合わせる");
try {
  fs.mkdirSync(path.join(out, "js/core"), { recursive: true });
  fs.mkdirSync(path.join(out, "js/bundle"), { recursive: true });
  fs.copyFileSync(path.join(remake, "index.html"), path.join(out, "index.html"));
  for (const page of TRIAL_PAGES) fs.copyFileSync(path.join(remake, page), path.join(out, page));
  fs.copyFileSync(path.join(remake, "conversation-preview.html"), path.join(out, "conversation-preview.html"));
  fs.cpSync(path.join(remake, "css"), path.join(out, "css"), { recursive: true });
  fs.cpSync(path.join(remake, "fonts"), path.join(out, "fonts"), { recursive: true });
  const sharedFonts = path.join(site, "assets/fonts");
  fs.mkdirSync(sharedFonts, { recursive: true });
  fs.writeFileSync(path.join(sharedFonts, "DotGothic16-Regular.woff2"), "");
  fs.writeFileSync(path.join(out, "js/main.js"), 'import "./core/a.js";\nexport function boot() {}\n');
  fs.writeFileSync(path.join(out, "js/bundle/main.js"), 'export function boot() { return import("./chapter.js"); }\n');
  fs.writeFileSync(path.join(out, "js/bundle/chapter.js"), 'export const chapter = 1;\n');
  fs.writeFileSync(path.join(out, "js/core/a.js"), "export {};\n");

  const source = fs.readFileSync(path.join(remake, "index.html"), "utf8");
  assert.match(source, /<meta name="suien-build" content="dev" data-built="">/, "手元の index.html は dev のまま");

  // 起動バンドル（公開時に生成・コミットしない）が無ければ公開しない（#3552）
  fs.renameSync(path.join(out, "js/bundle"), path.join(out, "js/bundle-off"));
  const noBundle = spawnSync("python3", [script, site, "--build", "abc1234"], { encoding: "utf8" });
  assert.notEqual(noBundle.status, 0, "missing js/bundle/main.js must stop the deploy");
  assert.match(noBundle.stderr, /bundle\/main\.js が無い/);
  assert(!fs.existsSync(path.join(out, "js-abc1234")), "nothing is stamped when the bundle is missing");
  fs.renameSync(path.join(out, "js/bundle-off"), path.join(out, "js/bundle"));

  execFileSync("python3", [script, site, "--build", "abc1234", "--built-at", "2026-11-06 21:00"]);
  const html = fs.readFileSync(path.join(out, "index.html"), "utf8");

  // 本体はフォルダごと新しい名前で読む。プレビュー用・古い index.html のために js/ も残す
  assert.match(html, /import\("\.\/js-abc1234\/bundle\/main\.js"\)/);
  assert(source.includes('import("./js/core/loading-flavor-view.js")'));
  assert(html.includes('import("./js-abc1234/core/loading-flavor-view.js")'));
  assert(!html.includes('import("./js/core/loading-flavor-view.js")'));
  assert.doesNotMatch(html, /import\("\.\/js\/main\.js"\)/);
  assert.doesNotMatch(html, /import\("\.\/js\/bundle\/main\.js"\)/);
  assert.match(html, /href="js-abc1234\/bundle\/main\.js"/);
  assert(fs.existsSync(path.join(out, "js-abc1234/bundle/main.js")));
  assert(fs.existsSync(path.join(out, "js-abc1234/bundle/chapter.js")), "遅延チャンクも同じ版から読む");
  assert(fs.existsSync(path.join(out, "js-abc1234/core/a.js")));
  assert(fs.existsSync(path.join(out, "js/main.js")));
  assert(fs.existsSync(path.join(out, "js/bundle/main.js")));

  // 版と公開日時（タイトル右下の ver.）
  assert.match(html, /<meta name="suien-build" content="abc1234" data-built="2026-11-06 21:00">/);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, "build.json"), "utf8")), { build: "abc1234", builtAt: "2026-11-06 21:00" });

  // index.html の CSS は版付き、フォント先読みは中身のハッシュ付き。画像の URL はそのまま
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  // CSS はバンドル化されているので、本数は bundles.json の区間の数と一致する
  const bundleCount = JSON.parse(fs.readFileSync(path.join(remake, "css/bundles.json"), "utf8")).segments.length;
  assert.equal(links.length, bundleCount);
  for (const href of links) assert.match(href, /^css\/[\w./-]+\.css\?v=abc1234$/, href);
  for (const group of ["axe", "camel-race", "desert-ride", "tetsuko", "extra", "look-vertical", "look-vertical-live", "craft-vertical"]) {
    const template = html.match(new RegExp('<template id="styles-' + group + '">([\\s\\S]*?)<\\/template>'));
    assert.ok(template, group);
    const files = [...template[1].matchAll(/href="([^"]+)"/g)].map(m => m[1]);
    assert.ok(files.length, group);
    for (const href of files) assert.match(href, /^css\/[\w-]+\.css\?v=abc1234$/, href);
  }
  for (const weight of ["Medium", "Bold"]) {
    const version = fontVersion(path.join(out, `fonts/Title-${weight}.woff2`));
    assert(html.includes(`href="fonts/Title-${weight}.woff2?v=${version}"`), weight);
  }
  assert.match(html, /<link rel="preload" as="image" href="img\/ui\/ui_title_logo_rich\.webp">/);
  assert(html.includes('rel="preload" as="image" href="img/purikura/backgrounds/sakae-oasis.webp"'));
  // 起動画面の背景は共通ロード画面の CSS（css/loading.css → bundle-2.css）にある。画像の url() は版を付けない
  const lastBundle = JSON.parse(fs.readFileSync(path.join(remake, "css/bundles.json"), "utf8")).segments.at(-1).out;
  const loadingCss = fs.readFileSync(path.join(out, "css", lastBundle), "utf8");
  assert(loadingCss.includes('url("../img/purikura/backgrounds/sakae-oasis.webp")'));
  assert(loadingCss.includes('url("../img/backgrounds/bg_kannon_night.webp")'));
  const hajime = "img/sprites/character_variants/new/hajime/chr_hajime_smile.webp";
  assert(html.includes(`rel="preload" as="image" href="${hajime}"`));
  assert(loadingCss.includes(`url("../${hajime}")`));
  assert.match(loadingCss, /url\("\.\.\/img\/ui\/loading\/loading_bg\.webp"\)/);

  // CSS の @import は版付き。フォントの url() は中身のハッシュ付きで、先読みと同じ URL になる
  const trpg = fs.readFileSync(path.join(out, "css/trpg.css"), "utf8");
  assert.match(trpg, /@import url\("trpg-stage\.css\?v=abc1234"\)/);
  for (const [filename, count] of Object.entries({ "base.css": 8, "bundle-base.css": 8, "bundle-1.css": 2, "bundle-craft-base.css": 1, "bundle-ui.css": 2 })) {
    const css = fs.readFileSync(path.join(out, "css", filename), "utf8");
    const fontUrls = [...css.matchAll(/url\("([^"\n]+\.woff2[^"\n]*)"\)/g)].map(match => match[1]);
    assert.equal(fontUrls.length, count, filename);
    for (const url of fontUrls) {
      const [file, version] = url.split("?v=");
      assert.match(version, /^[0-9a-f]{16}$/, `${filename}: ${url}`);
      assert.equal(version, fontVersion(path.join(out, "css", file)), `${filename}: ${url}`);
    }
  }
  const baseCss = fs.readFileSync(path.join(out, "css/base.css"), "utf8");
  for (const weight of ["Medium", "Bold"]) {
    const preload = html.match(new RegExp(`href="fonts/Title-${weight}\\.woff2\\?v=([0-9a-f]+)"`))[1];
    assert(baseCss.includes(`url("../fonts/Title-${weight}.woff2?v=${preload}")`), `先読みと CSS の ${weight} は同じ URL（二重に読まない）`);
  }

  // 試遊ページ: 版の meta・CSS と起動スクリプトの ?v=。本体は page-boot.js が js-<版>/ から読む
  for (const page of TRIAL_PAGES) {
    const source = fs.readFileSync(path.join(remake, page), "utf8");
    assert.match(source, /<meta name="suien-build" content="dev" data-built="">/, `${page}: 手元は dev のまま`);
    assert.match(source, /<script src="js\/page-boot\.js" data-page="js\/[\w./-]+\.js"><\/script>/, `${page}: page-boot.js から起動する`);
    assert.doesNotMatch(source, /<script type="module" src="js\//, `${page}: 本体を直接読まない（古い版がキャッシュから混ざる）`);
    const stamped = fs.readFileSync(path.join(out, page), "utf8");
    assert.match(stamped, /<meta name="suien-build" content="abc1234" data-built="2026-11-06 21:00">/, page);
    assert.match(stamped, /<script src="js\/page-boot\.js\?v=abc1234" data-page="js\/[\w./-]+\.js"><\/script>/, page);
    const css = [...stamped.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
    assert(css.length >= 3, page);
    for (const href of css) assert.match(href, /^css\/[\w./-]+\.css\?v=abc1234$/, `${page}: ${href}`);
  }
  // 版の meta を持たない開発用のページは触らない
  assert.equal(fs.readFileSync(path.join(out, "conversation-preview.html"), "utf8"), fs.readFileSync(path.join(remake, "conversation-preview.html"), "utf8"));

  // 次の版を公開しても、中身が同じフォントの URL は変わらない（取り直さない）。CSS の版だけ変わる
  fs.cpSync(path.join(remake, "css"), path.join(out, "css"), { recursive: true });
  fs.copyFileSync(path.join(remake, "index.html"), path.join(out, "index.html"));
  execFileSync("python3", [script, site, "--build", "fed9876", "--built-at", "2026-11-07 21:00"]);
  const nextHtml = fs.readFileSync(path.join(out, "index.html"), "utf8");
  const fontRefs = text => [...text.matchAll(/[\w./-]+\.woff2\?v=[\w-]+/g)].map(m => m[0]);
  assert.deepEqual(fontRefs(nextHtml), fontRefs(html));
  assert.deepEqual(fontRefs(fs.readFileSync(path.join(out, "css/base.css"), "utf8")), fontRefs(baseCss));
  assert.match(nextHtml, /href="css\/[\w./-]+\.css\?v=fed9876"/);

  // 書き方が変わって名札を付けられないときは、黙って公開せず失敗する
  fs.writeFileSync(path.join(out, "index.html"), html.replace('import("./js-abc1234/bundle/main.js")', 'import("./app.js")'));
  const broken = spawnSync("python3", [script, site, "--build", "def5678"], { encoding: "utf8" });
  assert.notEqual(broken.status, 0);
  assert.match(broken.stderr, /本体の import/);
  fs.copyFileSync(path.join(remake, "index.html"), path.join(out, "index.html"));
  fs.writeFileSync(path.join(out, "camel-race.html"), fs.readFileSync(path.join(remake, "camel-race.html"), "utf8").replace(/<script src="js\/page-boot\.js"[^>]*><\/script>/, '<script type="module" src="js/camel-race-page.js"></script>'));
  const brokenPage = spawnSync("python3", [script, site, "--build", "def5678"], { encoding: "utf8" });
  assert.notEqual(brokenPage.status, 0, "a trial page that lost page-boot.js is not published silently");
  assert.match(brokenPage.stderr, /camel-race\.html/);
  console.log("stamp_deploy: PASS");
} finally {
  fs.rmSync(site, { recursive: true, force: true });
}

