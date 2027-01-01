// 挑戦状の編集と受取。表示用の設定は実際に作った一台の記録とは別に持つ。
import { el } from "../core/util.js";
import { duelFaceUrl } from "./duel-face.js";
import { buildXIntentUrl, exportFilename, IMAGE_DOWNLOAD_STARTED, saveCanvasImage, shareCanvasImage } from "../core/share-image.js";
import { FIGHTER_NAMES, shortFlavor, FLAVORS } from "./rules.js";
import { GHOST_ICONS, validName, ghostUrl } from "./ghost-link.js";
import { paintCard } from "./ghost-art.js";
import { designs, voices } from "./ghost-designs.js";

const button = (text, onclick, cls="") => el("button"+cls, { type:"button", text, onclick });
const lineFor = g => designs[g.icon][g.card.head]?.line ?? voices[g.icon].lines[g.line];
const colors = ["#ff7295","#75e5d1","#ffca61","#b79bff","#ef9c5e","#7cc3ff"];
export const revealNow = g => g.reveal && !!g.card && g.card.mode !== "after";
export const mixTitle = g => g.card.title || g.name + "のミックス";
export function recipeList(g) {
  const rows = Object.entries(g.entry.mix);
  const strip = el("div.g14strip", rows.map(([,weight],i) => el("i",{style:{flex:String(weight),background:colors[i]}})));
  return el("div.g14recipe",[
    el("div.g14tot",[el("b","ミックスの内訳"),el("span",rows.length+"種　／　12g")]),strip,
    el("div.g14leaves",rows.map(([id,w],i)=>el("div",{style:{borderColor:colors[i]},title:FLAVORS[id]},[shortFlavor(id), el("b",w+"g")]))),
  ]);
}
function recipeText(g) {
  const rows = Object.entries(g.entry.mix);
  const [key,w] = rows.reduce((a,b)=>a[1]>=b[1]?a:b);
  const main = shortFlavor(key)+" "+w+"g"+(rows.length>1?" ほか"+(rows.length-1)+"種":"");
  const all = rows.map(([id,v])=>shortFlavor(id)+" "+v+"g").join("\n");
  return { main, all };
}
function render(canvas,g,hero=false) {
  const {main,all}=recipeText(g);
  const {mode}=g.card;
  return paintCard(canvas,{...g.card, name:g.name, icon:g.icon, hero, line:lineFor(g),
    recipe:mode==="lead"?main:mode==="file"?all:""});
}
export function banner(g) {
  const card = el("canvas", { width:1200,height:900,role:"img","aria-label":FIGHTER_NAMES[g.icon]+"「"+lineFor(g)+"」" });
  const wrap = el("div.g14banner", [card]);
  render(card,g,true).then(()=>card.dataset.ready="true").catch(()=>{
    wrap.replaceChildren(el("img",{src:duelFaceUrl(g.icon),alt:FIGHTER_NAMES[g.icon]}),el("strong",lineFor(g)));
  });
  return wrap;
}

const scopes = {off:"非公開", after:"決着後", name:"名前だけ", lead:"主役", file:"全配合", text:"本文"};
const explanation = {
  off:"画像・本文・ゲーム画面で配合を伏せます。",
  after:"3本勝負の決着後だけ、相手に配合を見せます。",
  name:"画像には名前だけ。挑戦状を開くと全配合が見えます。",
  lead:"画像には主役と残りの種類数。リンク先は全配合です。",
  file:"画像とリンク先に全配合を載せます。",
  text:"本文とリンク先に全配合を載せます。",
};
function options(node,labels) {
  node.replaceChildren(...labels.map((text,i)=>el("option",{value:String(i),text})));
}
const row = (title, field, cls="")=>el("label"+cls,[el("span",title), field]);
const input = (name,value,placeholder="")=>el("input",{"aria-label":name, type:"text",value,placeholder,autocomplete:"off",maxlength:"20"});
const select = name => el("select",{"aria-label":name});

export function mountEditor(root, {player,entry,shop,sound,canSelect,icon,close,square}) {
  let mode = "off", request=0, timer, link="", body="";
  const name = input("表示名",player.name), title = input("ミックス名","","任意・10文字まで");
  const head = select("セリフ"), variant = select("表情"), skin = select("背景");
  options(skin,["ゴールド","夜景","スピード"]);
  const who = el("b"), hints = el("p.g14hint"), post = el("p.g14body"), info=el("div.g14message",{role:"status"});
  const roster = el("div.g14faces",{role:"group","aria-label":"カードの顔"});
  const tabs = el("div.g14modes",{role:"group","aria-label":"配合の見せ方"});
  const manual = el("textarea",{hidden:true,readonly:true,"aria-label":"手動コピー",onclick:e=>e.target.select()});
  const figure = el("canvas",{role:"img",width:1200,height:1118});
  const enlarge = button("",()=>{
    const pic=el("img",{src:figure.toDataURL(),alt:figure.getAttribute("aria-label")});
    const zoom=el("dialog.g14zoom",[pic,button("閉じる",()=>zoom.close())]);
    zoom.addEventListener("close",()=>zoom.remove(),{once:true});
    zoom.addEventListener("click",()=>zoom.close());
    root.append(zoom); zoom.showModal();
  },".g14pic");
  enlarge.setAttribute("aria-label","画像を拡大"); enlarge.append(figure);
  const download = button("画像を保存",()=>exportCard(false));
  const share = button("画像付きで共有",()=>exportCard(true));
  const tweet = el("a",{target:"_blank",rel:"noopener noreferrer"},"Xで共有");
  let exporting = false;
  async function exportCard(postIt) {
    if (exporting || !figure.dataset.ready) return;
    const rev = request;
    sound("confirm");
    exporting = download.disabled = share.disabled = true;
    info.textContent = "";
    try {
      const options = { filename:exportFilename("suien-vs-ghost"), hashtag:"#水煙VS", text:body+"\n"+link };
      const result = postIt ? await shareCanvasImage(figure,options) : await saveCanvasImage(figure,options);
      if (rev !== request) return;
      if (result.method === "download") info.textContent = IMAGE_DOWNLOAD_STARTED;
      if (result.method === "web-share" && !result.withText) info.textContent = "画像のみ共有しました。本文は「本文コピー」からコピーできます。";
      if (result.method === "fallback") info.textContent = result.popupOpened
        ? "保存した画像を投稿画面で添付してください。"
        : "「Xで共有」を押し、保存した画像を添付してください。";
    } catch {
      if (rev === request) info.textContent = "画像を書き出せませんでした。もう一度お試しください。";
    } finally {
      exporting = false;
      download.disabled = share.disabled = !figure.dataset.ready;
    }
  }
  const tryLink = el("a.g14play", {target:"_blank",rel:"noopener noreferrer"},"挑戦状を開く　▶");
  const copy = async text=>{
    const rev=request;
    try {
      await navigator.clipboard.writeText(text);
      if (request===rev) info.textContent="コピーしました";
    } catch {
      if (request!==rev) return;
      manual.hidden=false; manual.value=text; manual.select();
      info.textContent="選択した内容をコピーしてください";
    }
  };
  const copyURL=button("URLコピー",()=>copy(link));
  const copyPost=button("本文コピー",()=>copy(body+"\n"+link));
  const recipe = el("div.g14ingredients");
  function choose(id) {
    icon=id;
    const rows=designs[id];
    options(head,[...rows.map(d=>d.line),...voices[id].lines]);
    options(variant,rows.map(d=>d.label));
    skin.value=String(rows[0].skin);
    for (const b of roster.children) b.setAttribute("aria-pressed", String(b.dataset.id===id));
    who.textContent=FIGHTER_NAMES[id];
    update();
  }
  function update() {
    const rev=++request;
    clearTimeout(timer);
    const nick=name.value.trim(), mix=title.value.trim();
    const invalid=!validName(nick)?"表示名は1〜10文字で入力してください":mix&&!validName(mix)?"ミックス名は10文字以内で入力してください":"";
    const lineIndex=Number(head.value)-designs[icon].length;
    const ghost={name:nick,entry,shop,icon,character:player.character,line:Math.max(0,lineIndex),
      reveal:mode!=="off",card:{title:mix, mode,variant:Number(variant.value),skin:Number(skin.value),head:Number(head.value)}};
    hints.textContent=explanation[mode];
    for (const b of tabs.children) b.setAttribute("aria-pressed",String(b.dataset.mode===mode));
    recipe.replaceChildren(recipeList(ghost));
    info.textContent=invalid; manual.hidden=true; manual.value="";
    delete figure.dataset.ready;
    download.disabled=share.disabled=enlarge.disabled=true;
    copyURL.disabled=copyPost.disabled=!!invalid;
    link=body=post.textContent="";
    tryLink.removeAttribute("href"); tweet.removeAttribute("href");
    if (invalid) { figure.hidden=true; return; }
    figure.hidden=false;
    link=ghostUrl(ghost); tryLink.href=link;
    body=(mode==="text"?recipeText(ghost).all+"\n":"")+nick+"のミックスに挑む ↓ #水煙VS";
    post.textContent=body;
    tweet.href=buildXIntentUrl(body+"\n"+link,"#水煙VS");
    figure.setAttribute("aria-label",FIGHTER_NAMES[icon]+"「"+lineFor(ghost)+"」 "+mixTitle(ghost));
    timer=setTimeout(async()=>{
      if (!root.isConnected || rev!==request) return;
      try {
        await render(figure,ghost);
        if (rev!==request) return;
        figure.dataset.ready="true"; download.disabled=share.disabled=exporting; enlarge.disabled=false;
      } catch (error) {
        if (rev===request) info.textContent="画像を読み込めませんでした。選手を選び直してください";
        console.error(error);
      }
    },70);
  }
  for(const id of GHOST_ICONS) {
    if (!canSelect(id)) {
      roster.append(el("button",{type:"button",disabled:true,"aria-label":"未解放の選手 ケムキングで解放"},"？"));
      continue;
    }
    const b=button("",()=>choose(id));
    b.dataset.id=id; b.title=FIGHTER_NAMES[id]; b.setAttribute("aria-label",b.title);
    b.append(el("img",{src:duelFaceUrl(id),alt:"",draggable:false}));
    roster.append(b);
  }
  for(const [key,label] of Object.entries(scopes)) {
    const b=button(label,()=>{mode=key; update();});
    b.dataset.mode=key; tabs.append(b);
  }
  variant.addEventListener("change",()=>{
    head.value=variant.value;
    skin.value=String(designs[icon][Number(variant.value)].skin);
    update();
  });
  for (const item of [head,skin]) item.addEventListener("change",update);
  for (const item of [name,title]) item.addEventListener("input",update);
  const heading = el("header.g14top",[
    el("img",{src:"img/ui/versus/logo.svg",alt:"水煙VS"}),
    el("div",[el("small","GHOST  /  VS"),el("h1","挑戦状を作る")]),
    button("戻る",close),
  ]);
  const fields=el("section.g14settings",[
    el("div.g14who",[el("span","カードの顔"),who,el("small","作り手　"+FIGHTER_NAMES[player.character])]),
    roster,
    el("div.g14fields",[row("セリフ",head,".wide"),row("表情セット",variant),row("背景",skin),
      row("表示名",name),row("ミックス名",title)]),
    el("h2","配合の見せ方"),tabs,hints,
    el("details.g14details",[el("summary","配合を確認"),recipe]),
    el("p.g14quiet","非公開でもURLには名前と配合が含まれます。"),
  ]);
  const actions=el("div.g14buttons",[download,copyPost,copyURL]);
  const preview=el("section.g14preview",[
    el("div.g14caption",[el("b","X 投稿プレビュー"),el("span","タップで拡大")]),
    enlarge, post, tryLink, actions, el("div.g14share",[share,tweet,button("正方形版",square)]), manual, info,
  ]);
  root.replaceChildren(heading,el("div.g14grid",[fields,preview]),
    el("footer","投稿は自動で送信されません。Xの投稿画面には保存した画像を添付してください。"));
  root.addEventListener("close", () => { clearTimeout(timer); request++; }, { once:true });
  choose(icon);
}
