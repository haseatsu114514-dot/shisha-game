// node tools/browser/flavor-heat/firecrawl.mjs biscuit [公開記事のHTTPS URL]
// キーなしの無料枠に対応。FIRECRAWL_API_KEY があれば、そのアカウントのクレジットを使う。
// 調査用の本文を標準出力に返すだけ。記事の解釈・採否は人が決める。
import { readFile } from "node:fs/promises";

async function readJSON(path) {
  return JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
}

async function scrape(id, article) {
  const { flavors } = await readJSON("../../../data/flavors.json");
  const flavor = flavors.find(f => f.id === id);
  if (!flavor) throw new Error("現行のフレーバーIDを指定してください。例: biscuit");
  const target = article ?? (await readJSON("./sources.json"))[id]?.url;
  if (!target) throw new Error("出典が未登録です。IDの後に公開記事のHTTPS URLを指定してください。");
  const url = new URL(target);
  if (url.protocol !== "https:" || url.username || url.password || !/\.[a-z]+$/i.test(url.hostname)
    || /\.(localhost|local|internal)$/i.test(url.hostname)) {
    throw new Error("出典には公開記事のHTTPS URLを指定してください。");
  }

  const headers = { "Content-Type": "application/json" };
  const key = process.env.FIRECRAWL_API_KEY;
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST", headers, redirect: "error", signal: AbortSignal.timeout(45000),
    body: JSON.stringify({ url: url.href, formats: ["markdown"], onlyMainContent: true }),
  });
  if (res.status === 429) throw new Error("Firecrawl の利用上限です。時間を置いてから試してください。");
  if (!res.ok) throw new Error(`Firecrawl HTTP ${res.status}`);
  const { success, data } = await res.json();
  const status = data?.metadata?.statusCode;
  if (!success || !data?.markdown?.trim() || status >= 400) {
    throw new Error(`記事の本文を取得できませんでした（HTTP ${status ?? "不明"}）。`);
  }
  console.log(JSON.stringify({
    id, flavor: flavor.short_name, url: url.href, title: data.metadata?.title,
    retrieved: new Date().toISOString(), markdown: data.markdown,
  }, null, 2));
}

scrape(...process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
