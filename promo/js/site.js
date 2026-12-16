// 水煙前線 -EN:CODE- 公式サイトの動き。外部ライブラリは使わない。
// JSが動かなくても文章と絵は全部読める（人物は一人目だけが見える状態になる）。
(() => {
  "use strict";
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 820px)");
  document.documentElement.classList.add("js");

  // 左右のスワイプ（縦のスクロールとは区別する）。handler(+1) が「次へ」
  const onSwipe = (el, handler) => {
    if (!el) return;
    let startX = 0, startY = 0;
    el.addEventListener("touchstart", (event) => { startX = event.touches[0].clientX; startY = event.touches[0].clientY; }, { passive: true });
    el.addEventListener("touchend", (event) => {
      const dx = event.changedTouches[0].clientX - startX;
      const dy = event.changedTouches[0].clientY - startY;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      handler(dx < 0 ? 1 : -1);
    }, { passive: true });
  };
  // 横に送る列（顔・絵・店の札）の中で、選んだ物が見える所へ列だけを送る（ページは動かさない）
  const centerIn = (strip, item) => {
    if (!strip || !item || strip.scrollWidth <= strip.clientWidth + 1) return;
    const left = item.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft;
    strip.scrollTo({ left: left - strip.clientWidth / 2 + item.clientWidth / 2, behavior: motionPreference.matches ? "auto" : "smooth" });
  };

  // ── 「遊ぶ」ボタン。<body data-play="soon"> にすると、リンクを止めて「近日公開」に変える ──
  if (document.body.dataset.play === "soon") {
    for (const link of $$("[data-play-link]")) {
      link.removeAttribute("href");
      link.setAttribute("aria-disabled", "true");
      link.textContent = "近日公開";
    }
  }

  // ── 共有リンクに、いま開いているこのページのURLを入れる ──
  for (const link of $$("[data-share]")) {
    try {
      const url = new URL(link.href);
      url.searchParams.set("url", $('link[rel="canonical"]')?.href || location.origin + location.pathname);
      link.href = url.href;
    } catch { /* 元のリンクのまま */ }
  }

  // ── スクロール中の背景と狭い画面のメニュー ──
  const head = $("#head");
  const hero = $("#top");
  const menu = $(".head-menu");
  const nav = $("#nav");
  const shadeHead = () => head.classList.toggle("is-solid", scrollY > 36 || nav.classList.contains("is-open"));
  addEventListener("scroll", shadeHead, { passive: true });
  shadeHead();
  const setMenu = (open) => {
    nav.classList.toggle("is-open", open);
    menu.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
    shadeHead();
    if (open) $("a", nav).focus({ preventScroll: true });
  };
  if (menu && nav) {
    menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
    head.addEventListener("click", (event) => { if (event.target.closest("a") && nav.classList.contains("is-open")) setMenu(false); });
    head.addEventListener("focusout", (event) => {
      if (event.relatedTarget && nav.classList.contains("is-open") && !head.contains(event.relatedTarget)) setMenu(false);
    });
    document.addEventListener("click", (event) => {
      if (nav.classList.contains("is-open") && !head.contains(event.target)) setMenu(false);
    });
    addEventListener("keydown", (event) => {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        setMenu(false);
        menu.focus({ preventScroll: true });
      }
    });
    narrow.addEventListener("change", (event) => { if (!event.matches) setMenu(false); });
  }

  // ── ヒーロー: 横長のキービジュアル（サイトのために描いた絵）と、1キャラ1枚の絵（タイトル画面と同じ絵）を順に見せる ──
  const kvs = $$(".kv");
  const tabs = $$(".reel-tab");
  const now = $(".reel-now");
  const reelAuto = $(".reel-auto");
  let automatic = false;
  let kvIndex = 0;
  let kvTimer = 0;
  let kvMoved = false; // 最初の表示では、絵を選ぶ列を動かさない
  const loadKv = (img) => {
    if (!img) return Promise.resolve();
    const mobileSource = img.closest("picture")?.querySelector("source[data-srcset]");
    if (mobileSource) {
      mobileSource.srcset = mobileSource.dataset.srcset;
      delete mobileSource.dataset.srcset;
    }
    if (img.dataset.srcset) { // 横長の絵は、スマホでは小さい絵を読む
      img.srcset = img.dataset.srcset;
      delete img.dataset.srcset;
    }
    if (img.dataset.src) {
      img.src = img.dataset.src;
      delete img.dataset.src;
    }
    return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
  };
  const showKv = async (index) => {
    const next = (index + kvs.length) % kvs.length;
    kvIndex = next;
    await loadKv(kvs[next]);
    if (kvIndex !== next) return;
    kvs.forEach((img, i) => img.classList.toggle("is-on", i === next));
    hero?.classList.toggle("is-wide", kvs[next].classList.contains("kv-wide"));
    tabs.forEach((tab, i) => {
      tab.classList.toggle("is-on", i === next);
      tab.setAttribute("aria-pressed", String(i === next));
    });
    const tab = tabs[next];
    if (tab && kvMoved) centerIn(tab.closest("ul"), tab);
    if (now && tab) {
      now.firstElementChild.textContent = tab.dataset.name;
      now.lastElementChild.textContent = tab.dataset.place;
    }
    if (automatic) loadKv(kvs[(next + 1) % kvs.length]); // 自動送りのときだけ1枚先を読む
  };
  const playKv = () => {
    clearInterval(kvTimer);
    if (automatic && !motionPreference.matches && kvs.length > 1) {
      kvTimer = setInterval(() => {
        if (!document.hidden && hero.getBoundingClientRect().bottom > 0
          && (!$(".hero-reel")?.contains(document.activeElement) || document.activeElement === reelAuto)) {
          kvMoved = true;
          showKv(kvIndex + 1);
        }
      }, 6500);
    }
  };
  const refreshAuto = () => {
    if (!reelAuto) return;
    if (motionPreference.matches) automatic = false;
    reelAuto.hidden = motionPreference.matches || kvs.length < 2;
    reelAuto.setAttribute("aria-pressed", String(automatic));
    if (now) now.setAttribute("aria-live", automatic ? "off" : "polite");
    playKv();
  };
  reelAuto?.addEventListener("click", () => { automatic = !automatic; refreshAuto(); });
  motionPreference.addEventListener("change", refreshAuto);
  refreshAuto();
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => { kvMoved = true; showKv(i); playKv(); });
    tab.addEventListener("keydown", (event) => {
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      const next = (i + step + tabs.length) % tabs.length;
      kvMoved = true; showKv(next);
      tabs[next].focus({ preventScroll: true });
    });
  });
  // 絵を左右に払っても切り替わる
  onSwipe($(".hero-art"), (step) => { kvMoved = true; showKv(kvIndex + step); playKv(); });

  // ── 登場人物の切り替え ──
  const casts = $$(".cast");
  const castTabs = $$(".cast-tab");
  const showCast = (id, focus = false) => {
    const target = casts.find((cast) => cast.dataset.cast === id);
    if (!target) return;
    for (const cast of casts) {
      cast.hidden = cast !== target;
      cast.classList.remove("is-in");
    }
    void target.offsetWidth; // 出る動きをやり直す
    target.classList.add("is-in");
    for (const tab of castTabs) {
      const on = tab.dataset.cast === id;
      tab.classList.toggle("is-on", on);
      tab.setAttribute("aria-pressed", String(on));
      if (on) {
        if (focus) tab.focus({ preventScroll: true });
        centerIn(tab.closest(".cast-tabs"), tab);
      }
    }
  };
  castTabs.forEach((tab, i) => {
    tab.addEventListener("click", () => showCast(tab.dataset.cast));
    tab.addEventListener("keydown", (event) => {
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      showCast(castTabs[(i + step + castTabs.length) % castTabs.length].dataset.cast, true);
    });
  });
  // 人物の絵は、選ばれる少し前（その人の顔に触れたとき）に読み始める
  for (const tab of castTabs) {
    tab.addEventListener("pointerenter", () => {
      const cast = casts.find((c) => c.dataset.cast === tab.dataset.cast);
      for (const img of $$("img[loading='lazy']", cast || document.createElement("div"))) img.loading = "eager";
    }, { once: true });
  }
  // 左右のスワイプでも切り替える
  onSwipe($(".cast-deck"), (step) => {
    const current = castTabs.findIndex((tab) => tab.classList.contains("is-on"));
    showCast(castTabs[(current + step + castTabs.length) % castTabs.length].dataset.cast);
  });

  // ── 遊びかた。台本・セーブ・ゲーム本体には触れず、静的な画面写真の組を切り替える ──
  const flowNav = $(".flow-nav");
  if (flowNav) {
    const buttons = $$("button", flowNav);
    const panels = buttons.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
    const choose = (index) => {
      buttons.forEach((tab, i) => {
        const active = i === index;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
        panels[i].hidden = !active;
      });
    };
    buttons.forEach((tab, i) => {
      panels[i].setAttribute("role", "tabpanel");
      panels[i].setAttribute("aria-labelledby", tab.id);
      tab.addEventListener("click", () => choose(i));
      tab.addEventListener("keydown", (event) => {
        const count = buttons.length;
        const next = { ArrowRight: (i + 1) % count, ArrowLeft: (i + count - 1) % count,
          Home: 0, End: count - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        choose(next);
        buttons[next].focus({ preventScroll: true });
      });
    });
    choose(0);
    flowNav.hidden = false;
  }

  // ── 舞台: 昼と夜の地図、店の切り替え ──
  const town = $(".town");
  if (town) {
    for (const button of $$(".tone button", town)) {
      button.addEventListener("click", () => {
        town.dataset.tone = button.dataset.tone;
        $(".map-day", town).setAttribute("aria-hidden", String(button.dataset.tone !== "day"));
        for (const other of $$(".tone button", town)) other.setAttribute("aria-pressed", String(other === button));
      });
    }
    const picks = $$(".pin, .shop-tab", town); // 地図のピンと、スマホ用の札の列。どちらからでも選べる
    const shops = $$(".shop", town);
    for (const pick of picks) {
      pick.setAttribute("aria-pressed", String(pick.classList.contains("is-on")));
      pick.addEventListener("click", () => {
        const id = pick.dataset.shop;
        for (const other of picks) {
          const isCurrent = other.dataset.shop === id;
          other.classList.toggle("is-on", isCurrent);
          other.setAttribute("aria-pressed", String(isCurrent));
        }
        for (const shop of shops) {
          const on = shop.dataset.shop === id;
          shop.hidden = !on;
          shop.classList.toggle("is-in", on);
        }
        const chip = picks.find((el) => el.classList.contains("shop-tab") && el.dataset.shop === id);
        if (chip) centerIn(chip.closest(".shop-tabs"), chip);
      });
    }
  }

  // ── 場面の棚: つかんで横に送る／絵を大きく見る ──
  const lightbox = $("#lightbox");
  let activeGroup = [], shotIndex = 0, opener = null, previousOverflow = "";
  for (const shelf of $$(".shelf")) {
    let drag = null, moved = 0;
    shelf.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0 || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      drag = { x: event.clientX, left: shelf.scrollLeft };
      moved = 0;
    });
    addEventListener("pointermove", (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 4) {
        shelf.classList.add("is-drag");
        shelf.scrollLeft = drag.left - dx;
      }
    });
    const stop = () => {
      drag = null;
      setTimeout(() => { shelf.classList.remove("is-drag"); moved = 0; }, 0);
    };
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
    shelf.addEventListener("dragstart", (event) => event.preventDefault());
    shelf.addEventListener("click", (event) => {
      if (moved > 6) { event.preventDefault(); event.stopPropagation(); }
    });
    shelf.addEventListener("keydown", (event) => {
      if (event.target !== shelf || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const dir = event.key === "ArrowRight" ? 1 : -1;
      shelf.scrollBy({ left: dir * shelf.clientWidth * .66, behavior: motionPreference.matches ? "auto" : "smooth" });
    });
  }
  const showShot = (index) => {
    if (!lightbox || !activeGroup.length) return;
    shotIndex = (index + activeGroup.length) % activeGroup.length;
    const shot = activeGroup[shotIndex];
    const img = $("img", lightbox);
    img.src = shot.href;
    $(".lightbox-original", lightbox).href = shot.href;
    img.alt = $("img", shot).alt;
    $("figcaption", lightbox).textContent = shot.dataset.caption || "";
    $(".lightbox-count", lightbox).textContent = (shotIndex + 1) + " / " + activeGroup.length;
    for (const control of $$(".lightbox-step", lightbox)) control.hidden = activeGroup.length < 2;
  };
  if (lightbox && typeof lightbox.showModal === "function") {
    // A link still opens the image normally when JavaScript is unavailable
    // or the visitor deliberately opens in a new tab.
    document.addEventListener("click", (event) => {
      const shot = event.target.closest("a.shot");
      if (!shot || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const group = shot.closest("[data-shot-group]");
      activeGroup = group ? $$("a.shot", group) : [shot];
      opener = shot;
      showShot(activeGroup.indexOf(shot));
      previousOverflow = document.body.style.overflow;
      lightbox.showModal();
      document.body.style.overflow = "hidden";
    });
    lightbox.addEventListener("click", (event) => { if (event.target === lightbox || event.target.tagName === "FIGURE") lightbox.close(); });
    lightbox.addEventListener("close", () => {
      document.body.style.overflow = previousOverflow;
      opener?.focus({ preventScroll: true });
    });
    $(".lightbox-prev", lightbox)?.addEventListener("click", () => showShot(shotIndex - 1));
    $(".lightbox-next", lightbox)?.addEventListener("click", () => showShot(shotIndex + 1));
    lightbox.addEventListener("keydown", (event) => {
      if (!["ArrowRight", "ArrowLeft"].includes(event.key)) return;
      event.preventDefault();
      showShot(shotIndex + (event.key === "ArrowRight" ? 1 : -1));
    });
    onSwipe(lightbox, (step) => showShot(shotIndex + step));
  }
  $("[data-open-illustrations]")?.addEventListener("click", () => { $("#illustrations").open = true; });

  // ── スクロールに合わせた小さな動き（詩のコマ絵の帯）と、画面に入ったときの出かた ──
  const strip = $(".strip img");
  let ticking = false;
  const drift = () => {
    ticking = false;
    if (!strip || motionPreference.matches) return;
    const vh = innerHeight;
    const box = strip.parentElement.getBoundingClientRect();
    if (box.bottom < 0 || box.top > vh) return;
    if (narrow.matches) {
      // スマホ: 帯が画面の下から入って上へ抜けるまでに、絵の左端から右端までを見せる
      const over = Math.max(0, strip.offsetWidth - box.width);
      const through = Math.min(1, Math.max(0, (vh - box.top) / (vh + box.height)));
      strip.style.transform = "translate3d(" + (-through * over).toFixed(1) + "px, 0, 0)";
    } else {
      const progress = (box.top + box.height / 2 - vh / 2) / vh; // 画面の真ん中で0
      strip.style.transform = "translate3d(" + (progress * 4).toFixed(2) + "%, 0, 0)";
    }
  };
  if (strip) {
    const scheduleDrift = () => {
      if (!ticking) { ticking = true; requestAnimationFrame(drift); }
    };
    const syncDrift = () => {
      if (motionPreference.matches) {
        removeEventListener("scroll", scheduleDrift);
        removeEventListener("resize", scheduleDrift);
        strip.style.removeProperty("transform");
      } else {
        addEventListener("scroll", scheduleDrift, { passive: true });
        addEventListener("resize", scheduleDrift, { passive: true });
        drift();
      }
    };
    motionPreference.addEventListener("change", syncDrift);
    syncDrift();
  }

  const reveal = $$(".sec-head, .intro-head, .intro-body, .chapter-text, .chapter-art, .chapter-rest li, .step-text, .judge, .world-lead, .spec-table, .fan");
  if ("IntersectionObserver" in window && !motionPreference.matches) {
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-seen");
        seen.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    for (const el of reveal) { el.classList.add("rv"); seen.observe(el); }
  }
})();
