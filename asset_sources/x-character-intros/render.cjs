// node render.cjs [07 | 07F | 07 08 | --selected]    引数なしなら全案。
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const characters = require('./characters.json')

const args = new Set(process.argv.slice(2).map((arg) => arg.toUpperCase()))
const queue = []
const matches = new Set()
for (const { variants, ...c } of characters) {
  if (!/^\d{2}$/.test(c.num) || !/^[a-z0-9_]+$/.test(c.id)) throw Error('番号または id を確認してください')
  if (args.has('--SELECTED') && c.selected && !variants.some((v) => v.pose === c.selected)) {
    throw Error(c.num + ' の selected が候補にありません')
  }
  for (const variant of variants) {
    const { pose } = variant
    if (!/^[A-Z]$/.test(pose)) throw Error(c.num + ' の pose を確認してください')
    const selectors = [c.num, c.num + pose]
    if (c.selected === pose) selectors.push('--SELECTED')
    const matching = selectors.filter((s) => args.has(s))
    if (args.size && !matching.length) continue
    matching.forEach((s) => matches.add(s))
    queue.push({ ...c, ...variant, ni: Number(c.num), file: [c.num, c.id, pose].join('_') })
  }
}
if (!queue.length && args.has('--SELECTED'))
  throw Error('characters.json の selected に候補の英字を記入してください')
for (const arg of args) if (!matches.has(arg)) throw Error('候補が見つかりません ' + arg)
const out = path.join(__dirname, 'cards')
fs.mkdirSync(out, { recursive: true })

// ルビと縦組み用タグのみを許可し、他の文字列はそのまま表示。
function escapeFields(row) {
  const result = { ...row }
  for (const [key, field] of Object.entries(row)) {
    if (typeof field !== 'string') continue
    const text = field
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
    result[key] = key === 'nameHtml' ? text.replace(/&lt;(\/?(?:ruby|rt|i|b|div))&gt;/g, '<$1>') : text
  }
  return result
}

const css = fs.readFileSync(path.join(__dirname, 'card.css'), 'utf8')
const dx = 1120,
  dy = 1280
const paperPath = (z = 1) => {
  // キャラ番号を種にした紙の切り口。差分でも同じ線を保つ。
  let p = []
  let rand = () => {
    z = (Math.imul(1664525, z) + 1013904223) >>> 0
    return (z / 4294967296 - 0.5) * 2
  }
  const y = (x) => x * 0.098 + 5 * Math.cos(x * 0.0185) + 2 * Math.sin(x * 0.059) + w * 0.5 + g * 0.42
  let w = 0,
    g = 0
  for (let x = 0; x <= 1120.1; x += 1) {
    w = w * 0.991 + rand() * 2.4
    g = g * 0.88 + rand() * 3.8
    p.push(x + 'px ' + Math.round((y(x) + rand() * 1.5 + 15) * 10) / 10 + 'px')
  }
  return 'polygon(' + p.join(',') + ',100% 100%,0 100%)'
}
const markup = (data) => {
  const r = escapeFields(data)
  const cut = paperPath(r.ni + 220)
  const { nameHtml: name, line } = r

  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><base href="https://art.local/"><style>${css}
 article {--ink:${r.ink};--bg-height:${r.ni === 7 ? 795 : 903}px;--bg-position:${r.pos}% ${r.ni === 4 ? 18 : 50}%;--cut:${cut};--crest:url(source/crests/${r.id}.svg)}
</style></head><body><article class="${r.flavor ? 'tasted' : ''}"><img class="wall" src="${r.bgSrc}"><div class="bn"></div><img class="hero" src="${r.fgSrc}"><div class="fog"></div><h1 class="name">${name}</h1><img class="logo" src="source/logo.webp">
 <div class="halo"></div><div class="paper"><div class="sketch"><img src="${r.sketch}"></div></div>
 <div class="caption">
 <div class="word">${line
   .split('／')
   .map((s) => '<div>' + s + '</div>')
   .join('')}</div>

 <div class="role"><div class="crest"></div><span>${r.title}</span></div><div class="bio">${r.bio
   .split('\n')
   .map((s) => '<div>' + s + '</div>')
   .join('')}</div>
 ${r.flavor ? '<div class="taste"><label>好きなフレーバー</label><strong>' + r.flavor.replace('ハバネロ', '<small>ハバネロ</small>') + '</strong></div>' : ''}</div>
 <div class="fact"><label><svg viewBox="0 0 32 32"><path d="M4 27.8 5.7 20 21.7 3.8 Q24 1.7 26.3 4.2 L28 6 Q29.6 7.8 27.5 10.2 L11.7 26.1Z"/><path d="M6 20.1 11.8 25.9 M19.2 6.7 25 12.7 M22 4.1 28.1 10 M8.9 22.8 21.9 9.7 M5.2 24.8 7.1 26.9 M14.5 27.9 Q21.2 27.1 28 28.1"/></svg>こぼれ話</label><span>${r.fact}</span></div></article></body></html>`
}
async function layout(r) {
  const $ = (s) => document.querySelector(s),
    size = (el, n) => (el.style.fontSize = n + 'px')
  await Promise.all([...document.images].map((im) => im.decode()))
  await document.fonts.ready
  // 立ち絵の余白を除き、実際に見える輪郭を基準に配置。
  const im = $('.hero'),
    canvas = document.createElement('canvas'),
    c = canvas.getContext('2d', { willReadFrequently: true })
  let w = (canvas.width = im.naturalWidth),
    h = (canvas.height = im.naturalHeight)
  c.drawImage(im, 0, 0)
  let p = c.getImageData(0, 0, w, h).data,
    x1 = w,
    y1 = h,
    x2 = 0,
    y2 = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (p[(w * y + x) * 4 + 3] > 26) {
        x1 = Math.min(x1, x)
        y1 = Math.min(y1, y)
        x2 = Math.max(x2, x)
        y2 = Math.max(y2, y)
      }
  const factor = r.scale,
    top = r.top * 0.527,
    cx = r.cx
  let scale = Math.min(r.h / (y2 - y1 + 1), r.cap / (x2 - x1 + 1)) * factor
  im.style.cssText =
    'width:' + w * scale + 'px;left:' + (cx - ((x1 + x2) / 2) * scale) + 'px;top:' + (top - y1 * scale) + 'px'
  let t = $('.name'),
    nf = t.querySelector('div') ? 91 : 138
  size(t, nf)
  while (t.getBoundingClientRect().height > 482 && nf > 34) size(t, --nf)
  t.style.left =
    Math.round(t.querySelector('div') ? (r.ni === 28 ? 127 : 144) - t.offsetWidth / 2 : 145 - nf / 2) + 'px'
  let s = $('.sketch img')
  w = canvas.width = s.naturalWidth
  h = canvas.height = s.naturalHeight
  c.drawImage(s, 0, 0)
  // ラフ右上の紙色をサンプリングし、カード下部に合わせる。
  let edge = c.getImageData(w - 64, 0, 64, 64).data,
    clr = [0, 0, 0]
  for (let i = 0; i < edge.length; i += 4) for (let k = 0; k < 3; k++) clr[k] += edge[i + k] / 4096
  $('.paper').style.backgroundColor = 'rgb(' + clr.map((a) => Math.round(a)).join(',') + ')'
  // 手直し後に文字がはみ出す場合は縮小し、それでも収まらなければ保存前に検出。
  let word = $('.word'),
    qf = r.flavor ? 56 : 60
  while (word.scrollWidth > word.clientWidth && qf > 33) size(word, --qf)
  let role = $('.role'),
    rf = 38
  while (role.scrollWidth > role.clientWidth + 1 && rf > 25) size(role, --rf)
  let b = $('.bio'),
    bf = r.flavor ? 38 : 39
  while (b.scrollWidth > b.clientWidth + 1 && bf > 24) size(b, --bf)
  let taste = $('.taste'),
    ff = r.flavor ? 42 : 0
  if (taste) {
    const text = taste.querySelector('strong')
    while (taste.scrollWidth > 620 && ff > 27) size(text, --ff)
    if (taste.scrollWidth > 621 || ff < 30) {
      size(taste.querySelector('label'), 26)
      taste.style.gap = '12px'
      size(text, (ff = 35))
      while (taste.scrollWidth > 620 && ff > 26) size(text, --ff)
    }
    if (taste.scrollWidth > 621 || taste.getBoundingClientRect().bottom > 1254)
      throw new Error('flavor ' + r.file + ' ' + taste.scrollWidth)
  }

  const memo = $('.fact'),
    phrase = $('.fact span')
  let mf = 38
  while (memo.scrollWidth > memo.clientWidth && mf > 29) size(phrase, --mf)
  let floor = (taste || b).getBoundingClientRect().bottom
  if (
    memo.scrollWidth > memo.clientWidth ||
    floor > 1178 ||
    !document.fonts.check('600 35px memo') ||
    phrase.innerText !== r.fact
  )
    throw Error('fact or overlap ' + r.file + ' ' + memo.scrollWidth + ' ' + floor)
  if (
    word.scrollWidth > 621 ||
    t.getBoundingClientRect().bottom > 530 ||
    t.getBoundingClientRect().right > 335 ||
    t.getBoundingClientRect().left < 6 ||
    role.scrollWidth > 620 ||
    b.scrollWidth > 620 ||
    b.getBoundingClientRect().bottom > 1241 ||
    word.getBoundingClientRect().top < 777
  )
    throw Error(
      'layout overflow ' +
        r.id +
        ' ' +
        word.scrollWidth +
        '/' +
        t.offsetHeight +
        '/' +
        role.scrollWidth +
        '/' +
        b.scrollWidth,
    )
  return {
    nf,
    qf,
    bf,
    rf,
    ff,
    mf,
    end: Math.floor(t.getBoundingClientRect().bottom),
    top: Math.round(word.getBoundingClientRect().top),
    bot: Math.round((taste || b).getBoundingClientRect().bottom),
    name: t.innerText.replaceAll('\n', ''),
    flavor: taste?.querySelector('strong').textContent || '-',
  }
}

// 外部サイトには接続せず、同梱の素材だけをブラウザへ渡す。
async function localAsset(route) {
  const url = new URL(route.request().url())
  if (url.origin !== 'https://art.local') return route.abort()
  if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
  const name = decodeURIComponent(url.pathname)
  if (!/^\/source\/[a-z0-9_/-]+\.(webp|png|svg|ttf|woff2)$/i.test(name)) return route.abort()
  const file = path.join(__dirname, name)
  if (!fs.existsSync(file)) {
    console.error('素材がありません', name)
    return route.abort()
  }
  if (fs.statSync(file).size < 200 && fs.readFileSync(file, 'utf8').includes('git-lfs.github.com')) {
    console.error('Git LFS で元画像を取得してください', name)
    return route.abort()
  }
  return route.fulfill({ path: file })
}

async function run() {
  const executablePath =
    process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  const browser = await chromium.launch({
    executablePath,
    args: ['--disable-dev-shm-usage', '--font-render-hinting=none', '--force-color-profile=srgb'],
  })
  try {
    async function worker() {
      const page = await browser.newPage({ viewport: { width: dx, height: dy }, deviceScaleFactor: 1.25 })
      await page.route('**/*', localAsset)
      await page.goto('https://art.local/')
      while (queue.length) {
        const row = queue.shift()
        await page.setContent(markup(row))
        const stats = await page.evaluate(layout, row)
        await page.screenshot({ path: path.join(out, row.file + '.png') })
        console.log(row.file + '.png', stats.name)
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, queue.length) }, worker))
  } finally {
    await browser.close()
  }
}
// file:// でも選別画面を開けるよう、描画後に表示用データを更新する。
function refreshGallery() {
  const rows = characters.map(({ num, id, name, title, fact, variants }) => ({
    num, name, title, fact,
    updated: variants.some(v => v.pose === 'F' || v.pose === 'G'),
    art: variants.map(({pose, label, sketch}) => ({
      pose, label, card: 'cards/' + [num, id, pose].join('_') + '.png', paper: sketch
    }))
  }))
  fs.writeFileSync(path.join(__dirname, 'gallery.js'), '// characters.json から render.cjs で生成。\nconst data = ' + JSON.stringify(rows, null, 2) + '\n')
}
run().then(refreshGallery).catch((e) => {
  console.error(e)
  process.exitCode = 1
})
