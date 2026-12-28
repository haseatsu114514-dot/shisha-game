// XなどはJavaScriptを実行せずにリンクを読む。各タイプの紹介ページと画像を一緒に生成する。
// 手元で python3 remake/tools/serve_preview.py --port 8123 を起動後、
// node remake/tools/build_flavor_quiz.mjs を実行し、HTMLとJPEGもコミットする。
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const out = new URL("../flavor-quiz/", import.meta.url);
const images = new URL("../img/ui/flavor-quiz/og/", import.meta.url);
await Promise.all([out, images].map(dir => mkdir(dir, { recursive: true })));

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  // 通販写真は各リンク先で表示するだけ。生成時には読み込まない。
  await page.route("https://**", route => route.abort());
  await page.goto("http://127.0.0.1:8123/remake/flavor-quiz.html");
  const entries = await page.evaluate(async () => {
    const { flavors, flavorSlug, titleHtml } = await import("./js/flavor-quiz/flavors.js");
    const { SHARE_GAME_URL } = await import("./js/core/share-image.js");
    return Object.values(flavors).map(flavor => ({ flavor, slug: flavorSlug(flavor), heading: titleHtml(flavor), root: SHARE_GAME_URL }));
  });

  for (const { flavor, slug, heading, root } of entries) {
    const jpeg = await page.evaluate(async flavor => {
      const { drawIngredient } = await import("./js/flavor-quiz/cards.js");
      const logo = document.querySelector(".game-logo img");
      await logo.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 630;
      const ctx = canvas.getContext("2d");
      ctx.scale(3, 3);
      ctx.fillStyle = "#091220";
      ctx.fillRect(0, 0, 400, 210);
      ctx.save();
      ctx.translate(96, 105);
      ctx.scale(.76, .76);
      ctx.translate(-180, -162);
      await drawIngredient(ctx, flavor);
      ctx.restore();
      ctx.strokeStyle = "#e8c27a";
      ctx.strokeRect(7, 7, 386, 196);
      ctx.textAlign = "center";
      const line = (text, y, font, color) => {
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.fillText(text, 280, y, 208);
      };
      await document.fonts.load('700 14px "Suien Gothic"', flavor.title);
      line("シーシャフレーバー診断", 46, '700 14px "Suien Gothic"', "#ffe2a6");
      line(flavor.name, 89, '700 30px "Oracle Mincho", serif', "#fff3dc");
      line(flavor.title, 120, '700 15px "Suien Gothic"', flavor.color);
      ctx.drawImage(logo, 235, 145, 90, 30);
      return canvas.toDataURL("image/jpeg", .9).split(",")[1];
    }, flavor);
    await writeFile(new URL(slug + ".jpg", images), Buffer.from(jpeg, "base64"));

    const escape = s => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
    const { name, title, story, quip, color, product } = flavor;
    const url = root + "flavor-quiz/" + slug + ".html";
    const headline = escape(name + "｜シーシャフレーバー診断｜水煙前線");
    const html = `<!doctype html>
<!-- remake/tools/build_flavor_quiz.mjs で生成 -->
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${headline}</title>
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${headline}">
  <meta property="og:description" content="${escape(quip)} あなたは何味？ 全20問で診断">
  <meta property="og:image" content="${root}img/ui/flavor-quiz/og/${slug}.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escape(name)}のイラストと「${escape(title)}」の紹介">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="../favicon-32.png">
  <link rel="stylesheet" href="../css/base.css">
  <link rel="stylesheet" href="../css/flavor-quiz.css">
</head>
<body>
  <main class="shared">
    <section id="result" style="--accent: ${color}">
      <h1 class="kicker">シーシャフレーバー診断</h1>
      <h2 id="name">${escape(name)}</h2>
      <div class="reading">
        <a id="product" href="${escape(product.url)}" target="_blank" rel="noopener noreferrer">
          <span id="package"><img referrerpolicy="no-referrer" alt="${escape(name)}" src="${escape(product.photo)}"></span>
          <span id="brand">${escape(product.brand)}</span>
          <small id="source">出典 ${escape(product.source)} ↗</small>
        </a>
        <div><h3>${heading}</h3><p id="story">${escape(story)}</p></div>
      </div>
      <p id="quip">${escape(quip)}</p>
      <p class="meta">全20問　◆　約2分　◆　全30種</p>
      <a class="primary" href="../flavor-quiz.html">自分も診断する</a>
      <a class="game-link" href="../../promo/#story">
        <img src="../../promo/img/logo-s.webp" alt="水煙前線 -EN:CODE-" width="640" height="213">
        <span>シーシャ屋「tonari」の物語へ ›</span>
      </a>
    </section>
    <p class="notice">商品リンクは20歳以上の方が対象です</p>
  </main>
</body>
</html>
`;
    await writeFile(new URL(slug + ".html", out), html);
  }
  console.log(`シェア用の紹介ページと画像を${entries.length}組書き出しました`);
} finally {
  await browser.close();
}
