// 既存の6名は水煙VS本体の表情ファイルをそのまま参照。
// ほかの選手は本編の立ち絵を同じ560×750の描画面で扱う。ゲスト会話用の粗いドットは拡大しない。
import { hasDotPortrait, selectionPortrait } from "./guests.js";
import { characterArtStem } from "../core/portrait-resolver.js";

// 挑戦状とゴースト戦でだけ使う専用差分。スミさんの真剣は手描き版が元絵。
const ghostDots = new Set(["rio_serious", "ayatori_smug", "sumi_serious"]);
export function cardPortrait(id, face) {
  const key = id + "_" + face;
  return ghostDots.has(key) ? `img/ui/versus/ghost-dots/${key}.webp` : originalPortrait(id, face);
}

export function originalPortrait(id, face) {
  if (hasDotPortrait(id) || id === "kuraudo") return selectionPortrait(id, face);
  const stem = characterArtStem(id);
  const dir = id === "rio" || (id === "sumi" && face !== "serious") ? stem : "handdrawn/" + stem;
  return "img/sprites/character_variants/new/" + dir + "/chr_" + stem + "_" + face + ".webp";
}

const cache = new Map();
export function renderActor(pic) {
  if (!pic.src.includes("/sprites/character_variants/new/")) return pic;
  if (cache.has(pic.src)) return cache.get(pic.src);
  const canvas = document.createElement("canvas");
  const w=canvas.width=560, h=canvas.height=750;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  ctx.imageSmoothingQuality="high";
  ctx.drawImage(pic,0,0,w,h);
  // 元の髪・服の色と半透明の縁を残しつつ、縮小で薄れた輪郭を一画素の範囲で補う。
  const pixels=ctx.getImageData(0,0,w,h), dst=pixels.data, src=dst.slice();
  for(let i=w*4;i<src.length-w*4;i+=4){
    const alpha=src[i+3];
    if(!alpha) continue;
    const rim=Math.min(src[i-1],src[i+7],src[i-w*4+3],src[i+w*4+3]);
    const shade=rim<120 ? 0.78 : 1;
    const mid=src[i]*.30+src[i+1]*.59+src[i+2]*.11;
    for(let k=i;k<i+3;k++){
      const avg=(src[k-4]+src[k+4]+src[k-w*4]+src[k+w*4])*.25;
      const v=src[k]+(src[k]-mid)*.09+(rim>180?(src[k]-avg)*.46:0);
      dst[k]=Math.round(v*shade/4)*4;
    }
    if(alpha<255) dst[i+3]=Math.max(0,(alpha-31)*1.26);
  }
  ctx.putImageData(pixels,0,0);
  if(cache.size>=4) cache.delete(cache.keys().next().value);
  cache.set(pic.src,canvas);
  return canvas;
}

// 立ち絵の位置指定・読込失敗時の既存処理は画像要素に任せる。
export function displayActor(img) {
  if(!img?.src?.includes("/sprites/character_variants/new/")) return img;
  const original=img.src;
  img.addEventListener("load",()=>{
    if(!img.isConnected || img.src!==original) return;
    const plate=renderActor(img);
    plate.toBlob(blob=>{
      if(!blob || !img.isConnected || img.src!==original) return;
      const src=URL.createObjectURL(blob);
      img.dataset.original=img.getAttribute("src");
      img.src=src;
      img.decode().catch(()=>{}).finally(()=>URL.revokeObjectURL(src));
    });
  },{once:true});
  return img;
}
