const fs = require('node:fs')
const covers = require('./covers.json')
const posts = require('./copy.json')
const { imagePath, textFor } = require('./files.cjs')
process.chdir(__dirname)
const cover = covers.find(c => c.letter === process.argv[2]?.toUpperCase())
if (!cover) {
  console.error('表紙を A〜L から指定してください。例　node select.cjs F')
  process.exit(1)
}
const dir = 'export/' + cover.letter + '/'
const files = posts.flatMap((p, i) => p.images.map(id => ({
  source: imagePath(i === 0 ? cover.file : id), name: id + '.png'
})))
for (const { source } of files) {
  if (fs.statSync(source).size < 1024) throw Error(source + ' の画像を Git LFS で取得してください。')
}
fs.mkdirSync(dir, {recursive:true})
for (const { source, name } of files) fs.copyFileSync(source, dir + name)
const { text, alt } = textFor(cover)
fs.writeFileSync(dir + 'posts.txt', text)
fs.writeFileSync(dir + 'alt.txt', alt)
console.log(dir + ' に表紙「' + cover.title + '」と本編６枚、本文、代替テキストを書き出しました。')
