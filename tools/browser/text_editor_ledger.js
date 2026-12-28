"use strict";

// 旧選別画面とは別の保存先。取込ファイルの値はすべてテキストとして表示する。
const ledgerView = (() => {
  const modal = $("#ledger-dialog"), fields = $("#ledger-body");
  const actions = ["未選択", "採用", "別案で直す", "見送り", "保留"];
  const call = (op, input={}) => api("/api/ledger/" + op, input);
  const el = (tag,text,style) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (style) n.className = style;
    return n;
  };
  const btn = (text, handler, primary=false) => {
    const b = el("button",text,"act" + (primary ? " primary":""));
    b.type = "button";
    b.onclick = async () => {
      if (b.inert) return;
      b.inert = true;
      try { await handler(); }
      catch (e) { message(e.message); }
      finally { b.inert = false; }
    };
    return b;
  };
  const controls = (...items) => {
    const area = el("div",undefined,"controls");
    area.append(...items);
    return area;
  };
  const label = (title, input) => {
    const area = el("label",title);
    area.append(input);
    return area;
  };
  const decisions = r => r.decision + (r.decisionReason ? "　" + r.decisionReason : "");
  const code = record => record.revisitOf ? record.revisitOf + " の再点検" : record.legacy ? "案 " + record.legacy : record.id;
  const idle = () => {
    if (loading || saving) return false;
    if (sel >= 0 && draft !== lines[sel].text) {
      toast("先に下書きを保存するか元に戻してください");
      return false;
    }
    return true;
  };
  function message(text) {
    if (modal.open) {
      $("#ledger-error").textContent = text;
      $("#ledger-error").hidden = false;
      modal.scrollTop = 0;
    } else toast(text,6000);
  }
  function show(title, ...nodes) {
    fields.replaceChildren(...nodes);
    $("#ledger-heading").textContent = title;
    $("#ledger-error").hidden = true;
    modal.scrollTop = 0;
    if (!modal.open) modal.showModal();
  }
  let coverageThemes = [];
  function summary(state) {
    coverageThemes = state.coverageThemes || [];
    const themes = $("#r-theme"), old = themes.value;
    themes.replaceChildren(new Option("すべてのテーマ",""),...state.themes.map(t=>new Option(t,t)));
    if (state.themes.includes(old)) themes.value = old;
    $("#ledger-total").textContent = "指摘 " + state.entries + "件 ／ 点検記録 " +
      state.coverage + "件（うち指摘なし " + state.empty + "件）";
    $("#ledger-export").disabled = !state.entries && !state.coverage;
  }
  async function conditions(enabled, reset=false) {
    $("#ledger-tools").hidden = !enabled;
    $("#r-state").parentElement.hidden = enabled;
    $("#r-ledgerState").parentElement.hidden = !enabled;
    $("#r-query").placeholder = enabled ? "案番号・指摘ID・原文・理由" : "本文・話者・場面ID";
    if (!enabled) return;
    if (reset) {
      for (const k of ["file","query","scene","speaker","state","theme","ledgerState"]) $("#r-"+k).value="";
      try { summary(await call("summary")); }
      catch (e) { message(e.message); }
    }
  }
  let pending = null;
  async function preview(data) {
    if (!idle()) return;
    show("指摘の照合", el("p","原文・前後・話者を照合しています…"));
    const result = await call("preview",data);
    if (!modal.open) { await call("cancel",{token:result.token}); return; }
    pending = result.token;
    const total = el("div",undefined,"ledger-totals");
    for (const [key,n] of Object.entries(result.counts)) {
      const chip = el("div",key);
      chip.append(el("b",String(n)));
      total.append(chip);
    }
    const reasons = el("ul");
    for (const [reason,n] of Object.entries(result.reasons)) reasons.append(el("li",reason + "　" + n + "件"));
    const selection = new Map(), conflicts = el("div");
    if (result.conflicts.length) {
      conflicts.append(el("h3","競合した判断を選んでください"));
      conflicts.append(controls(btn("すべて手元を優先",() => selection.forEach(s=>s.value="local")),
        btn("すべて読込分を優先",() => selection.forEach(s=>s.value="incoming"))));
      for (const c of result.conflicts) {
        const choice = el("select");
        choice.append(new Option("手元を残す","local"), new Option("読込分に替える","incoming"));
        selection.set(c.key,choice);
        const title = c.theme + " ／ " + c.id + (c.different ? "　指摘内容にも変更あり" : "");
        conflicts.append(label(title,choice),
          el("p","手元　" + c.before + " " + c.oldReason + "\n読込　" + c.after + " " + c.newReason,"note"));
      }
    }
    const cancel = btn("取り消す",()=>modal.close());
    const apply = btn("確認して取り込む", async () => {
      const choices = Object.fromEntries([...selection].map(([k,select])=>[k,select.value]));
      const result = await call("apply",{token:pending,choices});
      pending = null;
      summary(result);
      modal.close();
      await review.ledgerList(true);
      toast("台帳に取り込みました。台本の変更はありません");
    },true);
    show("指摘 " + result.total + "件の取込確認", total,
      el("p","新規 " + result.added + "件　内容変更 " + result.changed + "件　点検記録の追加 " + result.coverage + "件"),
      reasons, el("p","「一致」の指摘だけ編集できます。要再確認・未対応も理由付きで残ります。採用の判断は台本に反映されません。","note"),
      ...(result.comparable ? [el("p","うち "+result.comparable+"件は句読点・空白の差を新旧で比較できます。取込後に「指摘の状態」で「区切り差」を選んでください。","note")] : []),
      conflicts, controls(cancel,apply));
  }
  modal.addEventListener("close",() => {
    if (pending) call("cancel",{token:pending}).catch(()=>{});
    pending = null;
  });
  $("#ledger-close").onclick = () => modal.close();
  $("#ledger-original").onclick = () => preview({builtin:true}).catch(e=>message(e.message));
  $("#ledger-import").onclick = () => {
    if (!idle()) return;
    $("#ledger-file").value = "";
    $("#ledger-file").click();
  };
  $("#ledger-file").onchange = async e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size>8*1024*1024) throw Error("8MB以内のJSONを選んでください");
      const source = new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
      await preview({source});
    } catch (err) { message("取り込めません　"+err.message); }
  };
  $("#ledger-export").onclick = async () => {
    try {
      const data = await call("export");
      const a=el("a");
      a.href=URL.createObjectURL(new Blob([JSON.stringify(data)+"\n"], {type:"application/json"}));
      a.download="水煙前線-指摘台帳.json";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    } catch (e) { message("書き出せません　" + e.message); }
  };

  function askDecision(row) {
    if (!idle()) return;
    const item = row.finding;
    const decision = el("select"), reason = el("textarea");
    decision.id = "decision-choice"; reason.id = "decision-reason";
    decision.append(...actions.map(s=>new Option(s,s)));
    decision.value = item.decision;
    reason.value = item.decisionReason; reason.maxLength = 10000;
    const saveDecision = btn("判断を記録", async () => {
      const data=await call("decide",{...review.ledgerTarget(row),decision:decision.value,reason:reason.value});
      review.ledgerUpdate(row,data);
      modal.close(); toast("判断を記録しました。台本は変更していません");
    },true);
    show(code(item) + " の判断", el("p",item.original,"ledger-copy"),
      label("判断",decision),label("判断理由（任意）",reason),
      el("p","「採用」を選んだ後も、台本に反映するには下書きの明示保存が必要です。","note"),
      controls(btn("取り消す",()=>modal.close()),saveDecision));
  }

  function textLine(title, text, style="") {
    const block = el("div",undefined,"ledger-line " + style);
    block.append(el("small",title),el("div",text || "—"));
    return block;
  }
  function revisit(row) {
    if (!idle()) return;
    const item = row.finding, hint = row.currentHint;
    const context = (title,r) => {
      const area = el("div",undefined,"ledger-source");
      area.append(el("b",title),textLine("前",r.prev),textLine("本文",r.original,"ledger-copy"),textLine("後",r.next));
      return area;
    };
    const create = btn("この台詞を再点検する",async()=>{
      const item = await call("revisit",{...review.ledgerTarget(row),hint});
      summary(item.summary);
      modal.close();
      await review.reopened(item);
      toast("現行版の指摘を開きました。旧判断と台本は変更していません");
    },true);
    show(code(item) + " の前後を比較",
      el("p",item.file + " ／ " + item.scene + " ／ " + (hint.branch || "主列") + " ／ " + (hint.speaker || "地の文"),"note"),
      context("点検時",{...item,original:item.history.at(-1)?.after || item.original}),
      context("現在の台本",hint),
      el("p","本文と前後で句読点・空白を除いて一致する候補が1件あります。同じ台詞か確認してください。旧指摘を残し、現行版の指摘を未選択で作ります。すでに作成済みなら開きます。台本は変わりません。","note"),
      controls(btn("取り消す",()=>modal.close()),create));
  }

  function renderCard(row, open) {
    const item = row.finding;
    const panel = el("div",undefined,"ledger-entry");
    const meta = el("div",undefined,"r-meta");
    const badge = el("span",row.state,"judgment");
    badge.dataset.state = row.state;
    meta.append(el("span", String(row.index+1),"no"),el("strong",item.theme),el("b",code(item)),badge);
    if (item.change) meta.append(el("span",item.change,"new"));
    const speaker = item.speaker || "地の文";
    const who = row.editable && row.speaker && row.speaker!==speaker ? speaker + "（"+row.speaker+"）" : speaker;
    const where = el("p",[item.file, row.scene, row.branch, who].filter(Boolean).join(" ／ "),"note");
    panel.append(meta,where);
    if (item.revisitOf) panel.append(el("p", item.revisitOf + " から再点検。提案には旧表記が含まれる場合があります。","note"));
    if (row.problem) panel.append(el("p","閲覧専用　" + row.problem,"note alert"));
    const evidence = el("div",undefined,"ledger-source");
    evidence.append(textLine("前",item.prev),textLine("原文",item.original,"ledger-copy"),textLine("後",item.next));
    panel.append(evidence,textLine("理由",item.reason));
    if (item.proposal) panel.append(textLine("提案",item.proposal,"suggestion"));
    if (item.history.length) {
      const end = item.history.at(-1);
      panel.append(textLine("保存",end.after,"latest"));
    }
    panel.append(textLine("判断",decisions(item)));
    const more = el("details");
    more.append(el("summary","点検版・保存履歴　" + item.history.length + "件"));
    more.append(el("div",item.revision + " ／ " + item.id + (item.line ? " ／ 原票 " + item.line + "行":"")));
    for (const saved of [...item.history].reverse()) {
      more.append(el("p",saved.at + "　" + (saved.proposal===saved.after ? "提案どおり" : "別の本文で保存") +
        "\n− " + saved.before + "\n＋ " + saved.after,"note"));
    }
    panel.append(more);
    if (row.currentHint) panel.append(textLine("現在",row.currentHint.original,"latest"));
    const buttons = controls(btn("判断と理由",()=>askDecision(row)));
    if (row.readFile) buttons.append(btn("現在の場面を通読",()=>review.readScene(row.readFile,row.scene,row)));
    if (row.currentHint) buttons.append(btn("前後を比べて再点検",()=>revisit(row),true));
    if (row.editable) {
      if (item.proposal) {
        const stage=btn("修正案を下書きに入れる",()=>open(row,true),true);
        stage.classList.add("stage");
        buttons.append(stage);
      }
      const edit=btn("編集",()=>open(row,false));
      edit.classList.add("edit-line");
      buttons.append(edit);
    }
    panel.append(buttons);
    return panel;
  }

  $("#ledger-coverage").onclick = async () => {
    if (!idle()) return;
    const query=el("input"), check=el("input"), found=el("div");
    query.type="text"; query.placeholder="テーマ・ファイル・場面ID"; query.id="cover-search";
    check.type="checkbox"; check.id="cover-empty";
    const next=btn("次の50件",()=>find(offset+50)), prev=btn("前の50件",()=>find(offset-50));
    const count=el("p",undefined,"note");
    let offset=0, serial=0;
    async function find(start) {
      const id=++serial;
      try {
        const data=await call("covered",{query:query.value, empty:check.checked, start});
        if (id!==serial) return;
        offset=start; prev.disabled=start===0; next.disabled=start+50>=data.total;
        count.textContent = data.total ? (start+1) + "〜" + (start+data.rows.length) + " ／ " + data.total + "件" : "該当なし";
        found.replaceChildren(...data.rows.map(x=>{
          const box=el("div",undefined,"cover-row");
          box.append(el("strong",x.scene),el("div",x.theme+" ／ "+x.file + " ／ 指摘 " + (x.count ?? "不明") +
            "件" + (x.reads ? " ／ 既読 " + x.reads + "回" : "")),el("code",x.revision));
          return box;
        }));
      } catch(e) { message(e.message); }
    }
    const newTheme=el("input"), file=el("select"), scene=el("input");
    newTheme.type=scene.type="text"; newTheme.value=$("#r-theme").value;
    scene.value=$("#r-scene").value.replace(/^=/,"");
    file.append(new Option("台本を選択",""), ...[...$("#file").options].map(o=>new Option(o.text,o.value)));
    file.value=$("#r-file").value;
    const add=btn("この場面の点検を記録",async()=>{
      const state=await call("cover",{theme:newTheme.value,file:file.value,scene:scene.value});
      summary(state); modal.close();
      await review.ledgerList(false);
      toast("点検した場面と台本の版を記録しました");
    },true);
    const form=el("details");
    form.append(el("summary","場面を記録する（指摘がない場合も可）"),label("テーマ",newTheme),
      label("対象ファイル",file),label("場面ID",scene),controls(add));
    query.oninput=check.onchange=()=>find(0);
    show("点検済みの場面",controls(btn("未点検・変更を探す",()=>queue(),true)),form,
      controls(query,label("指摘なしのみ",check)),controls(prev,count,next),found);
    await find(0);
  };

  async function queue(options={}) {
    if (!idle()) return;
    const status=el("select"),theme=el("select"),file=el("select");
    status.id="queue-status"; theme.id="queue-theme"; file.id="queue-file";
    const list=[...new Set([...coverageThemes,...[...$("#r-theme").options].map(o=>o.value),options.theme].filter(Boolean))];
    if (!list.length) { message("まず指摘JSONの取込か、点検した場面の記録を行ってください。"); return; }
    theme.append(...list.map(t=>new Option(t,t)));
    const selected = $("#r-theme").value;
    theme.value=options.theme || (coverageThemes.includes(selected) ? selected : coverageThemes[0]) || selected || list[0];
    file.append(...[...$("#r-file").options].map(o=>new Option(o.text,o.value)));
    file.value=options.file ?? $("#r-file").value;
    status.append(new Option("未点検と変更あり",""), ...["未点検","変更あり","区切り差","版未照合","点検済み"].map(s=>new Option(s,s)));
    status.value=options.state || "";
    const totals=el("p",undefined,"note"), found=el("div"), count=el("span","","note");
    let offset=options.start || 0, serial=0;
    const next=btn("次の50件",()=>find(offset+50)), prev=btn("前の50件",()=>find(offset-50));
    async function find(start) {
      const id=++serial, args={theme:theme.value, file:file.value, state:status.value, start};
      found.textContent="現行の場面を照合中…";
      prev.disabled=next.disabled=true;
      try {
        const data=await call("recheck",args);
        if (id!==serial) return;
        if (start && !data.rows.length) return find(0);
        offset=start; prev.disabled=start===0; next.disabled=start+50>=data.total;
        count.textContent=data.total ? (start+1)+"〜"+(start+data.rows.length)+" ／ "+data.total+"件" : "該当なし";
        totals.textContent=Object.entries(data.counts).map(([k,n])=>k+" "+n+"件").join("　");
        found.replaceChildren(...data.rows.map(row=>{
          const box=el("div",undefined,"cover-row");
          box.append(el("b",row.status + "　" + row.scene),el("div",row.file,"note"));
          if (row.readable) box.append(btn("この場面を通読",()=>{
            modal.close(); return review.readScene(row.file,row.scene,{queue:args});
          }));
          else box.append(el("span","一覧で読める本文なし","note"));
          return box;
        }));
      } catch(e) { if (id===serial) message(e.message); }
    }
    theme.onchange=file.onchange=status.onchange=()=>find(0);
    const help = el("details");
    help.append(el("summary","区切り差・版未照合の見方"),
      el("p","本編の台詞JSONが対象です。「区切り差」は本文や本心の句読点・空白を除くと同じ場面です。「版未照合」は手元に以前の版がないなどで比較できない場面です。どちらも下で選べます。","note"));
    show("再点検する場面",label("点検テーマ",theme),label("対象ファイル",file),totals,help,
      label("表示する場面",status),controls(prev,count,next),found);
    await find(offset);
  }

  function queueNav(area, filters, rows) {
    const args = filters.queue, scene=filters.scene.slice(1);
    area.append(el("span",args.theme),btn("再点検一覧へ",()=>queue(args)));
    if (rows.length) area.append(btn("この場面の点検を記録",async()=>{
      if (!idle()) return;
      const state=await call("cover",{theme:args.theme,file:filters.file,scene,version:rows[0].version});
      summary(state); toast("通読した場面の版を記録しました"); await queue(args);
    },true));
  }

  return {call, conditions, summary, renderCard, queueNav};
})();
