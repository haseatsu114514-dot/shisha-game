import assert from "node:assert/strict";

/** 役衣装の全員の頭（てっぺん・あご・左右の中心）が、札の同じ位置に同じ大きさで写る。ratio = 札の高さ÷幅。 */
export function assertOneHead(frames, styleOf, ratio) {
  const drawn = frames.map(({ face, file }) => {
    const [x, crown, chin] = face.head;
    const style = styleOf(face), zoom = parseFloat(style.width) / 100 / 896;
    const [tx, ty] = style.transform.match(/-?[\d.]+/g).map(Number);
    const at = y => parseFloat(style.top) / 100 * ratio + (y + ty * 1200 / 100) * zoom;
    return { file, centre: 0.5 + (x + tx * 896 / 100) * zoom, crown: at(crown), chin: at(chin) };
  });
  for (const { file, centre, crown, chin } of drawn) {
    assert.ok(Math.abs(centre - 0.5) < 1e-6, `${file} is centred: ${centre}`);
    assert.ok(Math.abs(crown - drawn[0].crown) < 1e-6 && Math.abs(chin - drawn[0].chin) < 1e-6, `${file} crown ${crown} chin ${chin}`);
    assert.ok(crown > 0.1 && chin < ratio * 0.65, `${file} leaves room for the hair and the shoulders`);
  }
}
