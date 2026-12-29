// 単体ページが登録した差し替えだけを、先読みと実表示の両方に反映する。
let paths;
export function setImagePaths(next) { paths = next; }
export function imagePath(file) { return paths?.get(file) ?? file; }

// remake/img/ に配置済みの画像を、manifest 読込前でも同じ URL で参照する。
export function imgFileUrl(rel) {
  return new URL("../../" + imagePath("img/" + rel), import.meta.url).href;
}
