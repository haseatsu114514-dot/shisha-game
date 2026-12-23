// 長いテストを組に分けて動かす。--part=1/3 なら、登録順で1・4・7番目…のケースだけ。付けなければ全件。
export function onlyPart(check) {
  const arg = process.argv.find(value => value.startsWith("--part="));
  if (!arg) return check;
  const [, part, parts] = arg.match(/^--part=(\d+)\/(\d+)$/)?.map(Number) || [];
  if (!(part >= 1 && part <= parts)) throw new Error(`Use --part=1/2: ${arg}`);
  let index = 0;
  return (...args) => index++ % parts === part - 1 ? check(...args) : Promise.resolve();
}
