const covers = require('./covers.json')
const posts = require('./copy.json')
// s1 と s11〜s21 は構図のID。表紙は A〜L の名前で１部ずつ保管する。
function imagePath(id) {
  const cover = covers.find(c => c.file === id)
  return cover ? 'covers/' + cover.letter + '.png' : 'out/' + id + '.png'
}
function textFor(cover) {
  const text = posts.map((post, i) => {
    const names = post.images.map(id => id + '.png').join(' ＋ ')
    return '【' + (i + 1) + ' / ' + posts.length + '】　' + names + '\n\n' + post.text
  }).join('\n\n\n') + '\n'
  const alt = posts.flatMap((post, i) => post.images.map((id, j) => {
    const description = i === 0 ? cover.alt : post.alt[j]
    return id + '.png\n' + description
  })).join('\n\n') + '\n'
  return { text, alt }
}
module.exports = { imagePath, textFor }
