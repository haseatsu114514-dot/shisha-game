// node render.cjs で全件、node render.cjs 01 11 cards で指定分を出力する。
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const out = path.resolve(process.env.OUT || path.join(__dirname, 'out'))
const requested = new Set(process.argv.slice(2))
for (const key of requested) {
  if (!/^(0[1-9]|1[0-2]|cards)$/.test(key)) throw new Error('01〜12 または cards を指定してください')
}

async function render(page, file, cards) {
  await page.goto('http://localhost/' + file)
  await page.evaluate(() => document.fonts.ready)
  // 旧4枚組での各カードの描画位置を維持する。
  if (cards) await page.addStyleTag({content:'body::before{content:"";display:block;height:1380px}body::after{content:"";display:block;height:1380px}'})
  const rows = await page.locator('section').evaluateAll(sections => sections.map(s => ({
    id: s.id,
    name: s.dataset.name,
    missing: [...s.querySelectorAll('img')].filter(i => !i.naturalWidth).map(i => i.src),
    clipped: [...s.querySelectorAll('.words,h2,h3,p')].filter(t => {
      const range = document.createRange()
      range.selectNodeContents(t)
      const b = range.getBoundingClientRect(), a = s.getBoundingClientRect()
      return b.top < a.top || b.bottom > a.bottom || b.left < a.left - 4 || b.right > a.right + 4
    }).map(t => t.innerText)
  })))
  if (rows.length !== (cards ? 4 : 12)) throw new Error(file + ' で読み込めた案の件数が違います')
  const dir = cards ? path.join(out, 'cards') : out
  fs.mkdirSync(dir, { recursive: true })
  for (const { id, name, missing, clipped } of rows) {
    if (requested.size && !requested.has(cards ? 'cards' : name.slice(0, 2))) continue
    if (missing.length) throw new Error('画像を読めません。git lfs pull を確認してください。' + missing.join(', '))
    if (clipped.length) throw new Error(name + ' の文字が枠外です。' + clipped.join(', '))
    await page.locator('#' + id).screenshot({ path: path.join(dir, name + '.png') })
    console.log(name)
  }
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1120, height: 1400 } })
    page.on('pageerror', console.error)
    // このフォルダの原稿と素材だけを読み込む。HTTP サーバーは起動しない。
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      const file = path.resolve(__dirname, '.' + url.pathname)
      if (url.origin !== 'http://localhost' || !file.startsWith(__dirname + path.sep) || !fs.existsSync(file)) {
        return route.abort()
      }
      return route.fulfill({ path: file })
    })
    if (!requested.size || !requested.has('cards') || requested.size > 1) await render(page, 'slides.html', false)
    if (!requested.size || requested.has('cards')) await render(page, 'cards.html', true)
  } finally {
    await browser.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
