"use strict";

// 通常編集の #edit、保存処理とプレビューを一覧の選択中の1件でも使う。
const review = (() => {
  const narrow = matchMedia("(max-width:780px)");
  const feed = $("#review-feed"), cards = $("#cards"), edit = $("#edit");
  const fields = ["file", "rule", "query", "scene", "speaker", "state", "size", "ledgerState", "theme"];
  const decisions = ["据え置き", "保留", "確認済み"];
  const statuses = ["未確認", "要再確認", "保留", "据え置き", "確認済み", "修正済み", "採用", "別案で直す", "見送り", "未対応"];
  let active = false, page, current, chosen, storageKey, last, beforeMode;
  let countdown, impact, positionTimer, prior;
  const card = i => $("#card-" + i);
  const node = (tag, text, style) => {
    const n = document.createElement(tag);
    if (style) n.className = style;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const button = (text, handler, style="") => {
    const b = node("button", text, "act " + style);
    b.type = "button"; b.onclick = handler;
    return b;
  };
  const details = (label, items) => {
    const d = node("details");
    d.append(node("summary", label), ...items);
    return d;
  };
  const who = r => r.speaker || "地の文";
  const where = r => [r.file, r.scene, r.branch, r.path].filter(Boolean).join(" ／ ");
  const same = (a,b) => a && b && a.file === b.file && a.path === b.path;
  const identity = row => ({file:row.file, path:row.path, ordinal:row.ordinal, ledgerKey:row.ledgerKey});
  const position = row => ({token:page.token, index:row.index, ledger:!!row.finding});
  const endpoint = (action, args) => api("/api/review/" + action, args);

  function ready(status) {
    $("#change-count").textContent = status.changes?.length || 0;
    storageKey = "suien.editor.position.1." + status.workspace;
    try {
      last = JSON.parse(localStorage.getItem(storageKey));
      prior = last;
      $("#resume-review").hidden = !last;
    } catch { toast("前回の位置を読み込めません。判断記録は台本と別に管理します。"); }
  }

  function remember(row) {
    if (!active || !current || !row || !storageKey) return;
    last = {filters:current, at:identity(row)};
    $("#resume-review").hidden = !prior;
    try { localStorage.setItem(storageKey, JSON.stringify(last)); }
    catch { toast("位置を端末に保存できません。このタブを閉じると再開位置は失われます。"); }
  }

  feed.addEventListener("scroll", () => {
    clearTimeout(positionTimer);
    positionTimer = setTimeout(() => {
      if (!active || sel >= 0 || loading || saving) return;
      const y = feed.getBoundingClientRect().top;
      const first = lines.find(row => card(row.index)?.getBoundingClientRect().bottom > y + 24);
      if (first) remember(first);
    }, 180);
  });

  function fill(filters) {
    for (const key of fields) $("#r-" + key).value = filters[key] ?? "";
    hint();
    ledgerView.conditions(filters.rule === "ledger");
  }
  function read() {
    const output = {};
    for (const key of fields) output[key] = $("#r-" + key).value.trim();
    output.size = Number(output.size);
    return output;
  }
  function hint() {
    const rule = $("#r-rule").value;
    $("#r-tip").textContent = {
      read:"台本の収録順に表示します。条件分岐や差し込みの先はつなぎません。",
      keyword:"検索語が本文、話者、場面IDのどれかに含まれる行を表示します。",
      punctuation:"「、」「。」を含む行を色で示します。半角空白にするか、削るか、残すかは前後を読んで判断してください。",
      ledger:"旧選別の結果か台帳JSONを読み込んでください。判断と本文の保存は別々に行えます。",
      typo:"登録済みの誤字候補を照合します。本心など、ここから編集できない箇所は別にまとめます。"
    }[rule];
  }
  function error(message) {
    const el = $("#review-error");
    el.hidden = !message;
    el.textContent = message || "";
    if (message) {
      el.append(" ", button("再抽出", () => reload()));
      feed.scrollTop = 0;
    }
  }
  function mode(value) {
    active = value;
    $("#review").hidden = !value;
    $(".cols").hidden = value;
    $("#normal-mode").setAttribute("aria-pressed", String(!value));
    $("#review-mode").setAttribute("aria-pressed", String(value));
  }

  function closeEdit() {
    if (sel >= 0 && active) {
      card(lines[sel].index)?.classList.remove("open");
      const toggle = card(lines[sel].index)?.querySelector(".edit-line");
      if (toggle) toggle.textContent = "編集";
    }
    sel = -1; draft = ""; edit.replaceChildren();
    clearTimeout(countdown); impact = null;
    $(".cols").append(edit);
  }

  async function normal() {
    if (!active || !mayLeave()) return;
    const target = lines[sel] || (chosen?.editable ? chosen : beforeMode);
    $("#file").value = target?.file || beforeMode.file;
    $("#search").value = beforeMode.query;
    closeEdit(); lines = []; mode(false);
    await loadLines();
    if (target) {
      const i = lines.findIndex(row => row.path === target.path && (!target.scene || row.scene === target.scene));
      if (i >= 0) {
        if (!visibleIndices().includes(i)) {
          $("#search").value = "";
          $("#warnonly").classList.remove("on");
        }
        selectLine(i);
      }
    }
  }

  function progress(counts) {
    $("#progress").replaceChildren(...statuses.filter(s => counts[s]).map(s => {
      const label = node("b", s + " " + counts[s]);
      label.dataset.state = s;
      return label;
    }));
  }

  function showPage(result, focus, open) {
    closeEdit();
    page = result;
    lines = result.rows;
    dirty.clear();
    const {size, total, counts} = page;
    const start = page.page * size, pages = Math.ceil(total / size);
    $("#range").textContent = total ? (start+1) + "–" + (start+lines.length) + " ／ " + total.toLocaleString("ja") + "件" : "該当なし";
    $("#page-number").textContent = (pages ? page.page + 1 : 0) + " / " + pages;
    $("#page-number").disabled = pages < 2;
    $("#r-prev").disabled = page.page === 0;
    $("#r-next").disabled = $("#r-more").hidden = (page.page+1 >= pages);
    $("#r-prev").setAttribute("aria-label", "前の" + size + "件");
    $("#r-next").setAttribute("aria-label", "次の" + size + "件");
    $("#condition-summary").textContent = (current.file || "全ファイル") + " ／ " + $("#r-rule").selectedOptions[0].textContent;
    $("#out-of-scope").textContent = current.rule === "ledger" ? "台本と照合できた指摘だけ編集できます。判断、理由と未対応項目も書き出せます。" : "対象は台本の本文のみ。空の差し込み・制御用の本文 " + page.skipped + "件を除外。選択肢や本心、別バージョンは対象外です。";
    progress(counts);
    if (current.back || current.queue) {
      const nav = node("div",undefined,"scene-nav");
      nav.append(node("strong",current.scene.slice(1)));
      if (current.back) nav.append(button("元の指摘へ戻る",()=>request(current.back.filters,current.back.at)));
      if (current.queue) ledgerView.queueNav(nav, current, lines);
      $("#unlinked").replaceChildren(nav);
    }
    cards.replaceChildren();
    const shown = new Set(lines.map(r => JSON.stringify([r.file, r.path])));
    function nearby(row, list) {
      for (const neighbor of list) {
        const key = JSON.stringify([row.file, neighbor.path]);
        if (shown.has(key)) continue;
        shown.add(key);
        cards.append(contextLine(neighbor));
      }
    }
    for (const [i, row] of lines.entries()) {
      if (row.finding) {
        const box = node("article",undefined,"r-card");
        box.id = "card-" + row.index;
        box.append(ledgerView.renderCard(row, ledgerOpen));
        cards.append(box);
        continue;
      }
      const previous = lines[i-1];
      if (!previous || row.file !== previous.file || row.did !== previous.did || row.segment !== previous.segment) {
        const head = node("div", undefined, "segment");
        head.append(node("span", row.file), node("strong", row.scene));
        if (row.branch) head.append(node("span", "分岐　" + row.branch));
        if (row.segment) head.append(node("span", "条件・差し込み後"));
        cards.append(head);
      }
      nearby(row, row.before);
      cards.append(renderRow(row));
      nearby(row, row.after);
    }
    if (!total) cards.append(node("p","条件に合う台詞がありません。抽出条件を変更してお試しください。","empty"));
    error(page.warning);
    feed.scrollTop = 0;
    chosen = lines.find(row => row.index === focus) || lines[0];
    remember(chosen);
    if (chosen && (focus !== undefined || open)) {
      card(chosen.index).classList.add("located");
      card(chosen.index).scrollIntoView({block:"start"});
      if (open) openRow(chosen);
    }
  }

  async function request(filters, at, pageNo, open=false) {
    if (!mayLeave()) return;
    const entering = !active;
    if (entering) {
      prior = last;
      $("#resume-review").hidden = !prior;
      beforeMode = {file:curFile, query:$("#search").value, path:lines[sel]?.path};
      $("#r-file").replaceChildren(new Option("全ファイル", ""), ...[...$("#file").options].map(o=>new Option(o.text,o.value)));
    }
    loading = true;
    const scope = entering ? $(".cols") : $("#review");
    scope.inert = true;
    $("#extract").textContent = "読込中…";
    try {
      const send = filters.rule === "ledger" ? ledgerView.call : endpoint;
      const result = pageNo === undefined ? await send("extract", {...filters, resume:at})
        : await send("page", {token:page.token, page:pageNo});
      if (entering) {
        sel = -1;
        mode(true);
      }
      if (pageNo === undefined) {
        if (result.summary) ledgerView.summary(result.summary);
        current = filters; fill(filters);
        $("#unlinked").replaceChildren();
        if (result.unlinked?.length) {
          $("#unlinked").append(details("一覧から編集できない指摘　" + result.unlinked.length + "件",
            result.unlinked.map(s => node("p",s))));
        }
        if (result.speakers) $("#speakers").replaceChildren(...result.speakers.map(s=>new Option(s)));
        $("#conditions").open = !narrow.matches || !result.total;
      }
      showPage(result, at ? result.focus : undefined, open);
    } catch (e) {
      if (entering) toast("一覧を開けません　" + e.message, 5000);
      else error("一覧の読込失敗　" + e.message);
    } finally {
      scope.inert = false; loading = false;
      $("#extract").textContent = "再抽出";
    }
  }

  function reload() {
    return request(current, chosen && identity(chosen));
  }

  function enter() {
    if (active || loading) return;
    const query = $("#search").value.trim();
    const filters = {file:curFile, rule:query ? "keyword":"read", size:20, query};
    return request(filters, lines[sel] && identity({...lines[sel], file:curFile}));
  }
  $("#normal-mode").onclick = normal;
  $("#review-mode").onclick = enter;
  $("#review-form").onsubmit = e => { e.preventDefault(); request(read()); };
  $("#r-rule").onchange = () => {
    hint();
    ledgerView.conditions($("#r-rule").value === "ledger",true);
  };
  $("#resume-review").onclick = () => { if (prior) request(prior.filters,prior.at); };
  $("#page-number").onclick = () => {
    const pages = Math.ceil(page.total / page.size);
    const input = prompt("移動するページ（1〜" + pages + "）", String(page.page + 1));
    if (!input) return;
    const number = Number(input);
    if (!Number.isInteger(number) || number < 1 || number > pages) return toast("ページ番号を確認してください");
    if (number !== page.page+1) request(current,null,number-1);
  };
  $("#r-prev").onclick = () => request(current,null,page.page-1);
  $("#r-next").onclick = $("#r-more").onclick = () => request(current,null,page.page+1);

  function contextLine(row) {
    const line = node("div", undefined, "context");
    line.append(node("small", who(row)), row.text);
    return line;
  }
  function labelState(row) {
    const target = card(row.index);
    const badge = target.querySelector(".judgment");
    badge.textContent = row.state;
    badge.dataset.state = row.state;
    for (const b of target.querySelectorAll(".decide")) {
      const selected = b.textContent === row.state;
      b.setAttribute("aria-pressed", String(selected));
      b.title = selected ? "もう一度押すと未確認に戻ります" : b.textContent;
    }
  }
  function writeText(el, text) {
    el.replaceChildren();
    const parts = current.rule === "punctuation" ? text.split(/([、。])/g) : [text];
    for (const [i, part] of parts.entries()) el.append(i%2 ? node("mark",part) : part);
  }

  function renderRow(row) {
    const box = node("article",undefined,"r-card");
    box.id = "card-" + row.index;
    const meta = node("div",undefined,"r-meta");
    const state = node("span",row.state,"judgment");
    state.dataset.state = row.state;
    meta.append(node("span",String(row.index+1),"no"),node("strong",who(row)),state);
    if (row.variants) meta.append(node("span","別バージョンあり"));
    const body = node("div",undefined,"r-text");
    writeText(body,row.text);
    box.append(meta,body);
    for (const text of row.hints) box.append(node("p",text,"note alert"));
    const controls = node("div",undefined,"r-controls");
    for (const label of decisions) {
      const b = button(label, () => judge(row,label), "decide");
      b.setAttribute("aria-pressed",String(label === row.state));
      b.title = label === row.state ? "もう一度押すと未確認に戻ります" : label;
      controls.append(b);
    }
    const more = button("前後", () => expand(row,more), "more-context");
    more.title = "同じ場面の前後を5件まで表示";
    more.disabled = !row.before.length && !row.after.length;
    const open = button("編集", () => {
      if (!mayLeave()) return;
      if (row === lines[sel]) closeEdit();
      else openRow(row);
    },"edit-line");
    controls.append(more,open);
    box.append(controls);
    return box;
  }
  async function expand(row, b) {
    const box = card(row.index);
    if (box.querySelector(".expanded")) {
      box.querySelectorAll(".expanded").forEach(n => n.remove());
      b.textContent = "前後";
      return;
    }
    b.disabled = true;
    try {
      const response = await endpoint("context",position(row));
      if (!box.isConnected) return;
      for (const key of ["before","after"]) {
        const area = node("div",undefined,"expanded");
        area.append(...response[key].map(contextLine));
        if (key === "before") box.prepend(area);
        else box.querySelector(".r-text").after(area);
      }
      b.textContent = "閉じる";
    } catch (e) { error(e.message); }
    finally { b.disabled = false; }
  }

  async function judge(row, value) {
    if (loading || saving) return;
    if (sel >= 0 && draft !== lines[sel].text) return toast("下書きを保存するか、元に戻してから判断してください");
    const state = value === row.state ? "未確認" : value;
    loading = true;
    try {
      const result = await endpoint("mark", {...position(row),state,previous:row.state});
      row.state = result.state;
      labelState(row);
      progress(result.counts);
      chosen = row; remember(row);
    } catch (e) { error(e.message); }
    finally { loading = false; }
  }

  function ledgerOpen(row, stage) {
    if (!mayLeave()) return;
    if (!stage && row === lines[sel]) return closeEdit();
    openRow(row);
    if (stage) {
      $("#src").value = row.finding.proposal;
      refresh();
      $("#src").scrollIntoView({block:"center"});
      toast("下書きに入れました。確認後に保存してください");
    }
  }
  function ledgerUpdate(row, result) {
    Object.assign(row,result.row);
    const box = card(row.index);
    box.querySelector(".ledger-entry").replaceWith(ledgerView.renderCard(row,ledgerOpen));
    if (box.classList.contains("open") && row.editable) box.querySelector(".edit-line").textContent = "閉じる";
    progress(result.counts);
    chosen = row; remember(row);
  }
  function readScene(file, scene, source) {
    const back = source.finding ? {filters:current, at:identity(source)} : undefined;
    return request({file, rule:"read", size:20, scene:"="+scene, back, queue:source.queue});
  }
  function reopened(item) {
    return request({rule:"ledger",query:item.id,theme:item.theme,size:20});
  }
  function ledgerList(reset) {
    const config=read();
    if (reset) Object.assign(config,{file:"",query:"",speaker:"",scene:"",theme:"",ledgerState:""});
    return request(config);
  }

  function openRow(row) {
    if (row.editable === false) {
      closeEdit(); chosen = row; remember(row);
      card(row.index).scrollIntoView({block:"start"});
      toast("次の指摘は閲覧専用です");
      return;
    }
    const box = card(row.index);
    closeEdit();
    cards.querySelector(".located")?.classList.remove("located");
    sel = lines.indexOf(row); chosen = row; curFile = row.file;
    box.classList.add("open");
    box.querySelector(".edit-line").textContent = "閉じる";
    box.append(edit);
    renderEdit(); remember(row);
    (row.finding ? edit : box).scrollIntoView({block:"start"});
  }

  async function saved(row, result) {
    $("#change-count").textContent = result.count;
    if (!active) return true;
    let updated;
    try {
      const send = row.finding ? ledgerView.call : endpoint;
      updated = await send("page", {token:page.token, page:page.page});
    } catch (e) {
      error("台本は保存済みです。一覧を更新できません。 " + e.message);
      return false;
    }
    for (const [i, value] of updated.rows.entries()) {
      Object.assign(lines[i], value);
      const box = card(value.index);
      if (row.finding) {
        box.querySelector(".ledger-entry").replaceWith(ledgerView.renderCard(lines[i], ledgerOpen));
        if (i === sel && value.editable) box.querySelector(".edit-line").textContent = "閉じる";
        continue;
      }
      writeText(box.querySelector(".r-text"),value.text);
      box.querySelectorAll(".expanded").forEach(n=>n.remove());
      box.querySelector(".more-context").textContent = "前後";
      labelState(value);
    }
    progress(updated.counts);
    if (row.editable === false) closeEdit();
    if (result.warning) {
      error("台本は保存済みです。判断の記録に失敗しました。 " + result.warning);
      return false;
    }
    return true;
  }
  function next(row) {
    if (row.index + 1 >= page.total) return toast("最後の候補です");
    const following = lines.find(r => r.index === row.index + 1);
    if (following) openRow(following);
    else return request(current,null,page.page+1,true);
  }

  // 入力ごとの走査を避け、表示先・原文・下書きがすべて一致する結果だけを使う。
  function reference(ref) {
    const line = node("div",undefined,"reference");
    const title = node("strong",ref.kind + "　" + ref.file);
    title.append(node("span",":" + ref.line,"ref-number")); line.append(title);
    line.append(node("div",ref.operation + " ・ " + ref.reason + "（確度 " + ref.confidence + "）　" + ref.anchor));
    line.append(node("code",ref.excerpt));
    return line;
  }
  function impactBody(box, report, change) {
    box.replaceChildren();
    if (!report.ok) box.append(node("div","一部または全体を走査できません　"+report.errors.join(" ／ "),"alert"));
    if (!change) return;
    const {hits, weak} = change;
    if (hits.length) {
      box.append(node("strong","消える参照候補　" + hits.length + "件"));
      box.append(...hits.slice(0,3).map(reference));
      if (hits.length>3) box.append(details("残り " + (hits.length-3) + "件",hits.slice(3).map(reference)));
    } else if (report.ok) {
      box.append(node("span","主要な静的参照候補なし"));
    }
    if (weak.length) {
      const examples = weak.map(group => node("p","「" + group.anchor + "」 " + group.count + "件　" +
        group.examples.map(r => r.file + ":" + r.line).join(" ／ ")));
      box.append(details("短い語・記号など低確度の候補 " + weak.length + "種類",examples));
    }
    box.append(node("div",report.scanned + "ファイル　" + report.limitations, "note"));
  }
  function draftChange(row, text) {
    const box = $("#impact"), original = $("#original");
    const changed = row.text !== text;
    original.hidden = active || !changed;
    original.textContent = "原文　" + row.text;
    if (impact && impact.box===box && impact.before===row.text && impact.after===text) return;
    clearTimeout(countdown);
    impact = null;
    box.hidden = !changed;
    if (!changed) return;
    box.textContent = "テストと本編の参照を確認中…";
    const task = {box, before:row.text, after:text};
    impact = task;
    countdown = setTimeout(() => checkImpact(task), 320);
  }
  function checkImpact(task) {
    if (task.promise) return task.promise;
    task.promise = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      try {
        const report = await api("/api/references", {before:task.before,after:task.after}, controller.signal);
        if (impact !== task || !task.box.isConnected) return;
        impactBody(task.box,report,report.changes[0]);
        task.hits = report.changes[0]?.hits || [];
        task.completed = report.ok;
      } catch (e) {
        if (impact === task) task.box.textContent = e.name === "AbortError" ? "照合が時間切れです" : "参照の確認に失敗　" + e.message;
      } finally { clearTimeout(timeout); }
    })();
    return task.promise;
  }
  async function beforeSave(row, text) {
    const task = impact;
    if (!task || task.before !== row.text || task.after !== text) return false;
    clearTimeout(countdown);
    const wasReady = task.completed;
    await checkImpact(task);
    if (impact !== task || lines[sel] !== row || $("#src").value !== text) return false;
    if (!task.completed) return confirm("一部または全体の参照を確認できません。未確認のまま本文を保存しますか？");
    if (!wasReady && task.hits.length) {
      const examples = task.hits.slice(0,3).map(r=>r.file + ":" + r.line + "　" + r.anchor);
      return confirm("消える参照候補が " + task.hits.length + "件あります。\n" + examples.join("\n") + "\n台詞を保存しますか？");
    }
    return true;
  }

  async function showChecks() {
    try {
      const state = await api("/api/git/status");
      $("#check-state").textContent = "台詞・分岐　" + (state.checks.dialogue || "未実行") +
        "　／　組版　" + (state.checks.layout || "未実行");
    } catch (e) { $("#check-state").textContent = "検査結果を取得できません　" + e.message; }
  }

  async function changes() {
    if (saving || loading) return;
    openModal("changes-modal");
    const output = $("#changed-lines");
    output.textContent = "初回の原文と最新の保存結果を照合しています…";
    try {
      const state = await api("/api/changes", {});
      const report = state.report;
      $("#change-count").textContent = state.changes.length;
      output.replaceChildren(node("p",state.blocked || "このサーバで保存した台詞です。Git反映には台詞と分岐の検査が必要です。","note"));
      if (!report) return;
      for (const change of report.changes) {
        const box = node("article",undefined,"change");
        box.append(node("h3",where(change)),node("p","− " + change.before,"before"),node("p","＋ " + change.after,"after"));
        const info = node("div");
        impactBody(info, report,change);
        const jump = button("一覧で開く",async () => {
          $("#changes-modal").classList.remove("show");
          const row = active && lines.find(r => same(r, change));
          if (row) {
            if (row === lines[sel]) card(row.index).scrollIntoView({block:"start"});
            else if (mayLeave()) openRow(row);
          } else {
            await request({file:change.file,rule:"read",size:20},change,undefined,true);
          }
        });
        box.append(info,jump); output.append(box);
      }
    } catch (e) { output.textContent = "変更を確認できません　" + e.message; }
  }

  $("#btn-changes").onclick = changes;
  return {
    get active() { return active; },
    ready, reload, saved, next, showChecks, beforeSave, draft:draftChange,
    ledgerList, ledgerUpdate, ledgerTarget:position, readScene, reopened,
    target: row => active ? position(row) : undefined
  };
})();
