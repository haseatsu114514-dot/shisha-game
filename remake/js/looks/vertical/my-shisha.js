// 着せ替え済みの一台を撮影する。背景とカードの編集はこの画面だけの設定。
import { el } from "../../core/util.js";
import { imgFileUrl } from "../../core/img-file.js";
import { cleanOwnName } from "../../core/recipe-book.js";
import { RIG_SKINS, TOOL_SERIES, ownsSkin } from "../../core/tool-skins.js";
import {
  IMAGE_DOWNLOAD_STARTED, X_IMAGE_HINT, buildShareText, canShareImageFile, canvasToBlob,
  exportFilename, loadImage, saveImageBlob, shareImageBlob, shareImageOnX,
} from "../../core/share-image.js";
import { LOCATIONS, SWATCH_COLS, photoKit, photoProps, paintPhoto } from "./shisha-photo.js";
import { cardFonts, TIP_WINDOW } from "./shisha-card.js";

const test = id => ({ test: "my-shisha-" + id });
const glyph = path => el("span", { "aria-hidden": "true", html:
  `<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">${path}</svg>` });

// 一覧では22枚の原寸画像を一度に開かず、見本を1枚にまとめた画像を使う。
function thumbnail({ index }) {
  const cols = SWATCH_COLS, rows = Math.ceil(LOCATIONS.length / cols);
  return {
    backgroundImage: `url("${imgFileUrl("ui/my-shisha/swatches.webp")}")`,
    backgroundSize: `${cols * 100}% ${rows * 100}%`,
    backgroundPosition: `${100 * (index % cols) / (cols - 1)}% ${100 * Math.floor(index / cols) / (rows - 1)}%`,
  };
}

export function myShisha(owner, back) {
  const kit = photoKit(owner);
  const tip = kit.mouthpiece;
  let design = kit.design;
  const card = el("canvas", {
    width: 1080, height: 1350, role: "button", tabindex: 0, "aria-pressed": "false", dataset: test("card"),
    onclick: zoom, onkeydown: event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      if (!event.repeat) zoom();
    },
  });
  const viewport = el("div.vt-ms-viewport", [card]);
  const status = el("div.vt-ms-status", { role: "status", dataset: test("status") });
  const retry = el("button", { type: "button", text: "もう一度撮る", hidden: true, onclick: render });
  const loading = el("span", { text: "撮影中…" });
  const save = el("button.vt-ms-save", { type: "button", dataset: test("save"), onclick: () => send("save") }, [
    glyph('<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>'), "画像を保存",
  ]);
  const share = el("button.vt-ms-share", { type: "button", dataset: test("share"), hidden: true, text: "シェア", onclick: () => send("share") });
  const post = el("button.vt-ms-x", { type: "button", dataset: test("x"), text: "Xで共有", onclick: () => send("x") });
  const available = LOCATIONS.filter(theme => !theme.skin || ownsSkin(owner, theme.skin));
  // 見本で別の台の背景を使った場合も、所持しているものから選ぶ。
  let theme = available.find(scene => scene.material === design.backdrop)
    ?? available.find(scene => scene.skin === kit.skin) ?? available[0];
  let labels = true, busy = false, version = 0;
  let props, blob, text;
  let sampleUrl = tip || !kit.tint ? kit.sampleUrl : null;
  const count = `${available.length}/${LOCATIONS.length}`;
  const sceneName = el("b", { "aria-live": "polite" });
  const preview = el("i");
  const gallery = el("button.vt-ms-gallery", { type: "button", dataset: test("gallery"), onclick: openGallery }, [
    preview, el("span", [el("small", "背景　" + count), sceneName]),
    glyph('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>'),
    "一覧",
  ]);
  function arrow(id, label, step) {
    return el("button", { type: "button", dataset: test(id), "aria-label": label, onclick: () => {
      const index = (available.indexOf(theme) + step + available.length) % available.length;
      choose(available[index]);
    } }, [glyph(step < 0 ? '<path d="m15 5-7 7 7 7"/>' : '<path d="m9 5 7 7-7 7"/>')]);
  }
  const scenes = [arrow("prev", "前の背景", -1), gallery, arrow("next", "次の背景", 1)];
  const toggle = el("button.vt-ms-labels", { type: "button", dataset: test("labels"), onclick: () => {
    if (!busy) { labels = !labels; render(); }
  } }, [el("i", { "aria-hidden": "true" }), "カード"]);
  const edit = el("button", {
    type: "button", dataset: test("edit"), "aria-haspopup": "dialog", onclick: openEditor,
  }, [
    glyph('<path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1ZM14 6l4 4"/>'), "カード編集",
  ]);
  const part = tip ? "マウスピース" : "トング";
  const inspect = el("button", {
    type: "button", dataset: test(tip ? "mouthpiece" : "tongs"), "aria-haspopup": "dialog",
    "aria-label": part + "「" + kit.sampleName + "」を拡大", onclick: openDetail,
  }, [
    glyph('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>'),
    part,
  ]);
  const root = el("section.vt-my-shisha", { dataset: { test: "my-shisha" }, "aria-label": "マイシーシャ" }, [
    el("div.vt-ms-head", [
      el("button", { type: "button", dataset: test("close"), onclick: exit }, ["‹ 持ち物"]),
      el("b", "マイシーシャ"), toggle,
    ]),
    el("div.vt-ms-frame", [
      el("div.vt-ms-view", [viewport, loading, retry]),
      el("div.vt-ms-tools", [edit, inspect]),
    ]),
    el("div.vt-ms-scenes", { role: "group", "aria-label": "撮影背景" }, scenes),
    status,
    el("div.vt-ms-actions", [save, share, post]),
  ]);

  let detail, opener;
  function exit() {
    if (detail) closeDetail();
    else if (picker.isConnected) closeGallery();
    else back();
  }

  function closeDetail() {
    detail.remove();
    detail = null;
    for (const child of root.children) child.inert = false;
    opener.focus({ preventScroll: true });
  }

  function showPanel(button, id, label, content, focus) {
    if (busy || detail) return;
    opener = button;
    detail = el("div.vt-ms-detail", {
      role: "dialog", "aria-modal": "true", "aria-label": label, dataset: test(id),
      onclick: event => { if (event.target === detail) closeDetail(); },
      onkeydown: event => {
        if (event.isComposing || event.keyCode === 229) return;
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeDetail(); }
        if (event.key !== "Tab") return;
        const fields = [...content.querySelectorAll("button,input")];
        const first = fields[0], last = fields.at(-1);
        if (event.target === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      },
    }, [content]);
    for (const child of root.children) child.inert = true;
    root.append(detail);
    focus.focus({ preventScroll: true });
  }

  function openDetail() {
    const series = TOOL_SERIES.find(set => tip ? set.mouthpiece === tip.id : set.tongs === kit.tongs);
    const source = tip?.from ? "交流の贈り物" : series ? series.name + "シリーズ"
      : kit.tongs === "silver" && !tip ? "標準" : "シーシャくじ";
    const close = el("button", { type: "button", dataset: test("detail-close"), onclick: closeDetail }, ["閉じる"]);
    showPanel(inspect, "detail", "装備中の" + part, el("div", [
      el("small", part + "　／　装備中"),
      el("img", { src: sampleUrl, alt: kit.sampleName, draggable: "false" }),
      el("b", kit.sampleName), el("span", source), close,
    ]), close);
  }

  function openEditor() {
    const field = (id, value, maxlength) => el("input", {
      type: "text", dataset: test(id), value, maxlength, autocomplete: "off", enterkeyhint: "done",
      onkeydown: e => {
        if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) {
          e.preventDefault();
          e.target.blur();
        }
      },
    });
    const title = field("title", design.title, 10);
    title.placeholder = kit.design.title;
    const number = field("number", design.number, 2);
    number.inputMode = "numeric";
    number.placeholder = kit.design.number;
    const list = el("input", { type: "checkbox", checked: design.list, dataset: test("list") });
    const apply = el("button", { type: "button", dataset: test("apply"), onclick: () => {
      const digits = number.value.normalize("NFKC").replace(/\D/g, "").slice(0, 2);
      design = {
        ...kit.design, title: cleanOwnName(title.value) || kit.design.title,
        number: digits ? digits.padStart(2, "0") : kit.design.number, list: list.checked,
      };
      labels = true;
      closeDetail();
      render();
    } }, ["反映する"]);
    const cancel = el("button", { type: "button", dataset: test("cancel"), onclick: closeDetail }, ["キャンセル"]);
    showPanel(edit, "editor", "カード編集", el("section.vt-ms-editor", [
      el("b", "カード編集"),
      el("label", ["番号", number]),
      el("label", ["コーデ名（10文字まで）", title]),
      el("label", [list, "下に装備一覧を入れる"]),
      el("small", "この撮影中だけ有効です。空欄で初期値に戻ります。"),
      el("div", [cancel, apply]),
    ]), cancel);
  }

  const picker = el("section.vt-ms-picker", { "aria-label": "撮影背景", onkeydown: event => {
    if (event.key === "Escape") { event.stopPropagation(); closeGallery(); }
  } });
  function closeGallery() {
    picker.remove();
    root.removeAttribute("data-picking");
    gallery.focus({ preventScroll: true });
  }

  function choose(scene) {
    if (busy || !available.includes(scene)) return;
    if (picker.isConnected) closeGallery();
    if (theme === scene) return;
    theme = scene;
    render();
  }

  function openGallery() {
    const close = el("button", { type: "button", dataset: test("gallery-close"), onclick: closeGallery }, ["‹ 撮影へ"]);
    const cards = LOCATIONS.map((scene, i) => {
      const skin = RIG_SKINS[scene.skin];
      const locked = !available.includes(scene);
      return el("button", {
        type: "button", dataset: test("theme-" + i), disabled: locked,
        "aria-pressed": String(scene === theme), onclick: () => choose(scene),
      }, [
        el("i", { style: thumbnail(scene) }), el("b", scene.name),
        locked ? el("small", [glyph('<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'), skin.shortName ?? skin.name]) : null,
      ]);
    });
    const locked = cards.filter(card => card.disabled);
    picker.replaceChildren(
      el("div.vt-ms-head", [close, el("b", "撮影背景"), el("strong", count)]),
      el("div.vt-ms-catalog", [
        el("div.vt-ms-grid", cards.filter(card => !card.disabled)),
        locked.length ? el("h3", "台のスキンを入手すると解放") : null,
        locked.length ? el("div.vt-ms-grid", locked) : null,
      ]),
    );
    root.setAttribute("data-picking", "");
    root.append(picker);
    close.focus({ preventScroll: true });
  }

  function updateButtons() {
    save.disabled = post.disabled = share.disabled = busy || !blob;
    inspect.disabled = busy || !sampleUrl;
    for (const control of [toggle, edit, ...scenes]) control.disabled = busy;
  }

  function hint() {
    const action = viewport.classList.contains("zoom") ? "タップで全体に戻す" : "写真をタップで拡大";
    return action + "　／　Xには保存した画像を添付";
  }

  // ピンポイントで見たい装飾をタップしたら、そこを中心にスクロールできる。原画は変えない。
  function zoom(event) {
    if (busy || !blob) return;
    const box = viewport.getBoundingClientRect();
    const scale = Math.min(box.width / card.width, box.height / card.height);
    const x = event?.detail ? (event.clientX - box.left - box.width / 2) / (scale * card.width) : 0;
    const y = event?.detail ? (event.clientY - box.top - box.height / 2) / (scale * card.height) : 0;
    if (labels && !viewport.classList.contains("zoom")) {
      const dx = (x + .5) * card.width - TIP_WINDOW.x;
      const dy = (y + .5) * card.height - TIP_WINDOW.y;
      if (Math.hypot(dx, dy) <= TIP_WINDOW.radius) return openDetail();
    }
    const on = viewport.classList.toggle("zoom");
    card.setAttribute("aria-pressed", String(on));
    if (on) {
      viewport.scrollLeft = (x + .5) * card.clientWidth - viewport.clientWidth / 2;
      viewport.scrollTop = (y + .5) * card.clientHeight - viewport.clientHeight / 2;
    }
    status.textContent = hint();
  }

  // 連打で古い背景の読み込みやPNGの変換が後から終わっても、最後の選択だけを渡す。
  async function render() {
    const ticket = ++version;
    viewport.classList.remove("zoom");
    card.setAttribute("aria-pressed", "false");
    toggle.setAttribute("aria-pressed", String(labels));
    sceneName.textContent = theme.name;
    Object.assign(preview.style, thumbnail(theme));
    retry.hidden = true;
    loading.hidden = false;
    status.textContent = "";
    blob = null;
    updateButtons();
    try {
      props ??= photoProps(owner, kit);
      const [images, background] = await Promise.all([
        props, loadImage(imgFileUrl(theme.image)), labels && cardFonts(design.title, kit.sampleName),
      ]);
      if (ticket !== version) return;
      sampleUrl = images.sample.src;
      paintPhoto(card, kit, images, theme, background, labels, design);
      const heading = labels ? design.number + " " + design.title : "";
      card.setAttribute("aria-label", ["写真の拡大", heading, theme.name, kit.name, ...kit.parts.map(part => part.join("・"))].filter(Boolean).join("、"));
      // タップ時に画像変換を挟まず、端末の共有シートをその場で開けるよう先に書き出す。
      const png = await canvasToBlob(card);
      if (ticket !== version) return;
      blob = png;
      text = buildShareText({ lead: labels ? `マイシーシャ ${design.number}「${design.title}」` : "マイシーシャ" });
      share.hidden = typeof File !== "function" || !canShareImageFile(new File([png], "shisha.png", { type: png.type }), { text }).supported;
      status.textContent = hint();
    } catch {
      if (ticket !== version) return;
      props = blob = null;
      retry.hidden = false;
      status.textContent = "撮影できませんでした。もう一度お試しください";
    } finally {
      if (ticket === version) {
        loading.hidden = true;
        updateButtons();
      }
    }
  }

  async function send(action) {
    if (busy || !blob || !root.isConnected) return;
    busy = true;
    updateButtons();
    const filename = exportFilename("suien-my-shisha");
    try {
      if (action === "x") {
        shareImageOnX(blob, { filename, text });
        status.textContent = X_IMAGE_HINT;
      } else if (action === "share") {
        const result = await shareImageBlob(blob, { filename, text });
        if (result.method === "cancelled") status.textContent = hint();
        if (result.method === "fallback") status.textContent = X_IMAGE_HINT;
        if (result.method === "web-share") status.textContent = "共有先に画像を渡しました";
      } else {
        saveImageBlob(blob, filename);
        status.textContent = IMAGE_DOWNLOAD_STARTED;
      }
    } catch {
      status.textContent = "画像を渡せませんでした。もう一度お試しください";
    } finally {
      busy = false;
      updateButtons();
    }
  }
  render();
  return root;
}
