(function(){
"use strict";
const $ = s => document.querySelector(s);
const DATA = window.DATA;
const PAGE = 40;
const TYPES = {T:"True/False", M:"Multiple choice", F:"Fill in the blank", E:"Essay"};
const TMAP = {tf:"T", mcq:"M", essay:"E", fill:"F", T:"T", M:"M", F:"F", E:"E"};
const LEC = {"1":"Lecture 1","2":"Lecture 2","3":"Lecture 3","4":"Lecture 4","5":"Lecture 5"};
const SUBJECTS = [{id:"anat",label:"Anatomy"},{id:"hist",label:"Histology"},{id:"chem",label:"Chemistry"}].filter(s => DATA[s.id]);
let subject = SUBJECTS[0].id;
let tab = 0;
let filter = "all";
let partFilter = "all";
let topicFilter = "all";
let rendered = 0;
let scope = [];

function tabs(){ return DATA[subject].tabs; }
function cur(){ return tabs()[tab]; }
function stKey(sb,tb){ return "vb_" + sb + "_" + tb + "_v1"; }
const state = {};
SUBJECTS.forEach(sb => DATA[sb.id].tabs.forEach(t => {
  t.items.forEach(it => { if (TMAP[it.t]) it.t = TMAP[it.t]; });
  const k = stKey(sb.id, t.id);
  try { state[k] = JSON.parse(localStorage.getItem(k) || "{}"); } catch(e){ state[k] = {}; }
}));
function K(){ return stKey(subject, cur().id); }
function S(){ return state[K()]; }
function save(){ try { localStorage.setItem(K(), JSON.stringify(S())); } catch(e){} }
const items = () => cur().items;
const parts = () => cur().parts;
const topics = () => cur().topics || [];
function topicItems(tid){ return items().filter(it => it.tp === tid); }
function topicStats(tid){
  const a = topicItems(tid);
  let ans = 0, right = 0;
  a.forEach(it => { if (isAnswered(it)){ ans++; if (isRight(it)) right++; } });
  return {n: a.length, ans: ans, right: right, wrong: ans - right, pct: ans ? Math.round(right / ans * 100) : null};
}
function topicDone(tid){ const a = topicItems(tid); return a.length > 0 && a.every(isAnswered); }

function norm(s){
  return String(s||"").toLowerCase().trim().replace(/^[\-\s]+/,"").replace(/[\s]+$/,"")
    .replace(/[.,;:]+$/,"").replace(/\s+/g," ");
}
function isAnswered(it){
  const r = S()[it.id];
  if (!r) return false;
  if (it.t === "F") return String(r.v || "").trim() !== "";
  return r.p !== undefined && r.p !== null;
}
function isRight(it){
  const r = S()[it.id];
  if (!r) return false;
  if (it.t === "F"){
    if (!isAnswered(it)) return false;
    return [it.a].concat(it.alt||[]).map(norm).indexOf(norm(r.v)) !== -1;
  }
  if (it.t === "E") return r.p === 1;
  return r.p === it.c;
}
function matchesFilter(it){
  if (partFilter !== "all" && it.p !== partFilter) return false;
  if (filter === "wrong") return isAnswered(it) && !isRight(it);
  if (filter === "unanswered") return !isAnswered(it);
  return true;
}
function chipCounts(){
  const base = items().filter(it => partFilter === "all" || it.p === partFilter);
  let w = 0, u = 0;
  base.forEach(it => { if (!isAnswered(it)) u++; else if (!isRight(it)) w++; });
  return {all: base.length, wrong: w, unanswered: u};
}
function paintChips(){
  const c = chipCounts();
  const set = (f, n, label) => {
    const b = document.querySelector('.chip[data-filter="' + f + '"]');
    if (b) b.textContent = label + " (" + n + ")";
  };
  set("all", c.all, "All");
  set("wrong", c.wrong, "Wrong only");
  set("unanswered", c.unanswered, "Not answered");
}
function partItems(pid){ return items().filter(it => it.p === pid); }
function partDone(pid){ const a = partItems(pid); return a.length > 0 && a.every(isAnswered); }

function stats(){
  const arr = items(); let done = 0, right = 0;
  arr.forEach(it => { if (isAnswered(it)) { done++; if (isRight(it)) right++; } });
  return {total: arr.length, done: done, right: right, wrong: done - right, left: arr.length - done};
}
function paintStats(){
  const s = stats();
  $("#s-total").textContent = s.total; $("#s-done").textContent = s.done;
  $("#s-right").textContent = s.right; $("#s-wrong").textContent = s.wrong; $("#s-left").textContent = s.left;
  paintChips();
  paintFocus();
}
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }

function buildTopicOptions(){
  const sel = $("#topicsel");
  if (!sel) return;
  const tps = topics();
  const weakBtn = $("#btn-weak");
  if (weakBtn) weakBtn.style.display = tps.length ? "" : "none";
  if (!tps.length){ sel.style.display = "none"; topicFilter = "all"; return; }
  sel.style.display = "";
  const keep = topicFilter;
  const list = partFilter === "all" ? tps : tps.filter(t => t.session === partFilter);
  const pad = n => (n < 10 ? "0" + n : String(n));
  sel.innerHTML = '<option value="all">All topics</option>' + list.map(t =>
    '<option value="' + t.id + '">' + esc((partFilter === "all" ? t.session.toUpperCase() + " · " : "") + pad(t.order) + " · " + t.name) +
    " (" + topicItems(t.id).length + ')</option>').join("");
  sel.value = list.some(t => t.id === keep) ? keep : "all";
  topicFilter = sel.value;
}
function mmss(sec){
  const s = Math.round(sec); const m = Math.floor(s / 60), x = s % 60;
  return m + ":" + (x < 10 ? "0" : "") + x;
}
function studyBtn(t){
  if (!t || t.start === undefined || t.start === null) return '';
  const ses = String(t.session || '').replace(/^s/i, '');
  const ref = 'S' + ses + ' · ' + mmss(t.start);
  return '<span class="tbtn study" dir="rtl" data-copy="' + esc(ref) + '" title="' + esc(ref) + '">' +
      '<bdi>▶</bdi> ذاكر من <bdi>' + mmss(t.start) + '</bdi> · فيديو <bdi>S' + ses + '</bdi></span>' +
    '<button class="tbtn copy" type="button" data-copy="' + esc(ref) + '">نسخ</button>';
}
function copyText(txt, done){
  let settled = false;
  const finish = () => { if (settled) return; settled = true; if (done) done(); };
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(finish).catch(() => legacyCopy(txt, finish));
    setTimeout(() => { if (!settled) legacyCopy(txt, finish); }, 350);
  } else legacyCopy(txt, finish);
}
function legacyCopy(txt, ok){
  const ta = document.createElement("textarea");
  ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); ok(); } catch(e){ toast("مقدرتش أنسخ: " + txt); }
  ta.remove();
}
document.addEventListener("click", e => {
  const c = e.target.closest("[data-copy]");
  if (!c) return;
  const txt = c.dataset.copy;
  copyText(txt, () => toast("اتنسخ: " + txt));
});
function topicHead(tid){
  const t = topics().filter(x => x.id === tid)[0];
  const st = topicStats(tid);
  const full = st.n > 0 && st.ans === st.n;
  const pad = n => (n < 10 ? "0" + n : String(n));
  const d = document.createElement("div");
  d.className = "tophead"; d.dataset.tid = tid;
  const word = st.n <= 10 ? "أسئلة" : "سؤال";
  d.innerHTML = '<div class="trow" dir="rtl">' +
      '<span class="tcheck' + (full ? " done" : "") + '">' + (full ? "✓" : "○") + '</span>' +
      '<bdi class="tnum">' + esc(pad(t ? t.order : 0)) + '</bdi>' +
      '<bdi class="tsep">·</bdi>' +
      '<bdi class="tn" dir="ltr">' + esc(t ? t.name : "") + '</bdi>' +
      '<bdi class="tc">' + st.n + ' ' + word + '</bdi>' +
      '<bdi class="tsep">·</bdi>' +
      '<bdi class="tp">' + (st.pct === null ? "—" : st.pct + "%") + '</bdi>' +
      '<bdi class="td">' + st.ans + "/" + st.n + '</bdi>' +
    '</div>' +
    '<div class="tacts">' +
      (AUDIO[(topics().filter(x => x.id === tid)[0] || {}).session] ? '<button class="tbtn" type="button" data-aud="' + tid + '">اسمع الشرح ▶</button>' : '') +
      '<button class="tbtn" type="button" data-drill="' + tid + '">دريل 10 أسئلة</button>' +
      (studyBtn(t) || (hasStory() ? '<button class="tbtn ghost" type="button" disabled>ذاكر الجزء</button>' : '')) +
    '</div>';
  return d;
}
function buildPartOptions(){
  const sel = $("#partsel"); const keep = partFilter;
  sel.innerHTML = '<option value="all">All parts</option>' + parts().map(p => {
    const arr = partItems(p.id); const done = arr.filter(isAnswered).length;
    const lab = (p.lec && LEC[p.lec] ? LEC[p.lec] + " · " : "") + p.name + " (" + done + "/" + arr.length + ")";
    return '<option value="' + p.id + '">' + esc(lab) + '</option>';
  }).join("");
  sel.value = parts().some(p => p.id === keep) ? keep : "all";
  partFilter = sel.value;
}
function buildScope(){
  const tps = topics();
  const pOrder = {}; parts().forEach((p,i) => pOrder[p.id] = i);
  const tOrder = {}; tps.forEach(t => tOrder[t.id] = t.order || 0);
  const idx = {}; items().forEach((it,i) => idx[it.id] = i);
  scope = items().filter(it => {
    if (partFilter !== "all" && it.p !== partFilter) return false;
    if (topicFilter !== "all" && it.tp !== topicFilter) return false;
    if (filter === "wrong") return isAnswered(it) && !isRight(it);
    if (filter === "unanswered") return !isAnswered(it);
    return true;
  });
  if (tps.length) scope.sort((a,b) =>
    ((pOrder[a.p]||0) - (pOrder[b.p]||0)) ||
    ((tOrder[a.tp]||0) - (tOrder[b.tp]||0)) ||
    (idx[a.id] - idx[b.id]));
}
function partHead(pid){
  const p = parts().filter(x => x.id === pid)[0];
  const arr = partItems(pid); const done = arr.filter(isAnswered).length;
  const d = document.createElement("div");
  d.className = "parthead"; d.dataset.pid = pid;
  const lab = (p.lec && LEC[p.lec] ? LEC[p.lec] + " · " : "") + (p.sub || "");
  d.innerHTML = '<span class="pcheck' + (partDone(pid) ? " done" : "") + '">' + (partDone(pid) ? "✓" : "○") + '</span>' +
    '<span class="pn">' + esc(p.name) + '</span>' +
    '<span class="pl">' + esc(lab) + (lab ? " · " : "") + done + "/" + arr.length + '</span>';
  return d;
}
function card(it, num){
  const d = document.createElement("div");
  d.className = "q"; d.dataset.id = it.id;
  const revLabel = it.t === "E" ? "Show model answer" : "Show answer";
  let body = '<div class="qhead"><span class="num">' + num + '</span>' +
    '<span class="badge ' + it.t + '">' + TYPES[it.t] + '</span>' +
    '<div class="qmain"><div class="qtxt">' + esc(it.q) + '</div>' +
    (it.t === "T" ? '<div class="tfrow"><button class="tf" type="button" data-v="0">True</button><button class="tf" type="button" data-v="1">False</button></div>'
      : it.t === "M" ? '' : '<button class="reveal" type="button">' + revLabel + '</button>') +
    '</div></div>';
  if (it.exams) body += '<div class="examrow">' + esc(it.exams) + '</div>';
  if (it.sec && subject === "chem") body += '<div class="examrow">Section ' + esc(it.sec) + '</div>';
  if (it.src && subject !== "chem") body += '<div class="examrow">' + esc(it.src) + '</div>';

  if (it.t === "M") body += '<div class="optwrap"><div class="opts">' +
      it.opts.map((o,i) => '<button class="opt" type="button" data-i="' + i + '">' + esc(o) + '</button>').join("") + '</div></div>';
  if (it.t === "F") body += '<div class="optwrap"><input class="blankin" type="text" placeholder="type the answer" autocomplete="off" autocapitalize="off" spellcheck="false"></div>';
  if (it.t === "E") body += '<div class="optwrap"><textarea class="myans" rows="3" placeholder="Write your answer, then show the model answer" autocomplete="off" spellcheck="false"></textarea></div>';
  const answer = (it.t === "F" || it.t === "E") ? esc(it.a) : esc(it.opts[it.c]);
  body += '<div class="ans"><div class="lbl">' + (it.t === "E" ? "Model answer" : "Answer") + '</div><div class="atxt">' + answer + '</div>' +
    (it.e ? '<div class="full">' + esc(it.e) + '</div>' : '') +
    (it.eAr ? '<div class="full ar" dir="rtl" lang="ar">' + esc(it.eAr) + '</div>' : '') +
    (it.t === "E" ? '<div class="marks"><button class="mk right" type="button" data-self="1">Got it right</button>' +
      '<button class="mk wrong" type="button" data-self="0">Missed it</button></div>' : '') +
    '<div class="qacts">' +
      (hasBook() && bookPage(it) ? '<button class="qact book" type="button" data-book="' + bookPage(it) + '">افتح الكتاب · ص ' + bookPage(it) + '</button>' : '') +
      '<button class="qact gem" type="button" data-gem="' + esc(it.id) + '">اشرح بـGemini</button>' +
      '<button class="qact wa" type="button" data-wa="' + esc(it.id) + '">اشرح على واتساب</button>' +
    '</div>' +
    '</div>';
  d.innerHTML = body;
  return d;
}
function renderChunk(){
  const list = $("#list");
  const end = Math.min(rendered + PAGE, scope.length);
  let curP = rendered > 0 ? scope[rendered - 1].p : null;
  let curT = rendered > 0 ? scope[rendered - 1].tp : null;
  const hasTopics = topics().length > 0;
  const frag = document.createDocumentFragment();
  for (let i = rendered; i < end; i++){
    const it = scope[i];
    if (it.p !== curP){ frag.appendChild(partHead(it.p)); curP = it.p; curT = null; }
    if (hasTopics && it.tp && it.tp !== curT){ frag.appendChild(topicHead(it.tp)); curT = it.tp; }
    frag.appendChild(card(it, items().indexOf(it) + 1));
  }
  rendered = end;
  const old = document.getElementById("more"); if (old) old.remove();
  list.appendChild(frag);
  applyMarks();
  const emptyEl = $("#empty");
  emptyEl.style.display = scope.length ? "none" : "block";
  emptyEl.textContent = cur().empty || (items().length === 0 ? "لم يتم وضع أسئلة حتى الآن" : "No questions in this filter.");
  if (rendered < scope.length){
    const b = document.createElement("button");
    b.className = "more"; b.id = "more"; b.type = "button";
    b.textContent = "Show more (" + (scope.length - rendered) + " left)";
    b.addEventListener("click", renderChunk);
    list.appendChild(b);
  }
  updateScopeNote();
}
function updateScopeNote(){
  const n = $("#scope-note");
  if (filter === "all" && partFilter === "all" && topicFilter === "all"){ n.className = "scopenote"; n.textContent = ""; return; }
  const pname = partFilter === "all" ? "All parts" : parts().filter(p => p.id === partFilter)[0].name;
  const t = topicFilter === "all" ? null : topics().filter(x => x.id === topicFilter)[0];
  n.className = "scopenote on";
  n.innerHTML = "<b>" + esc(pname) + "</b>" + (t ? " · " + esc(t.name) : "") + " · " + scope.length + " questions";
}
function paintCard(d){
  const it = items().filter(x => x.id === d.dataset.id)[0];
  const r = S()[it.id];
  const answered = isAnswered(it), right = isRight(it);
  d.classList.toggle("mk-right", answered && right);
  d.classList.toggle("mk-wrong", answered && !right);
  if (it.t === "T") d.querySelectorAll(".tf").forEach(b => {
    const v = Number(b.dataset.v);
    b.classList.remove("on","good","bad","rightans");
    if (r && r.p === v) b.classList.add("on", v === it.c ? "good" : "bad");
    if (answered && v === it.c && !(r && r.p === v)) b.classList.add("rightans");
  });
  if (it.t === "M") d.querySelectorAll(".opt").forEach((b,i) => {
    b.classList.remove("on","good","bad","rightans");
    if (r && r.p === i) b.classList.add("on", i === it.c ? "good" : "bad");
    if (answered && i === it.c && !(r && r.p === i)) b.classList.add("rightans");
  });
  if (it.t === "F"){
    const inp = d.querySelector(".blankin");
    if (inp && document.activeElement !== inp) inp.value = (r && r.v) || "";
    if (inp){ inp.classList.toggle("good", answered && right); inp.classList.toggle("bad", answered && !right); }
  }
  if (it.t === "E"){
    const ta = d.querySelector(".myans");
    if (ta && document.activeElement !== ta) ta.value = (r && r.v) || "";
    d.querySelectorAll(".mk").forEach(b => {
      b.classList.toggle("on", !!(r && r.p === Number(b.dataset.self)));
    });
  }
  const showAr = it.t === "E" ? d.classList.contains("open") : answered;
  d.classList.toggle("ar-on", !!showAr && !!it.eAr);
}
function applyMarks(){
  document.querySelectorAll("#list .q").forEach(paintCard);
  paintStats(); rebuildHeads();
}
function rebuildTopicHeads(){
  document.querySelectorAll("#list .tophead").forEach(h => {
    const tid = h.dataset.tid;
    const st = topicStats(tid);
    const full = st.n > 0 && st.ans === st.n;
    const chk = h.querySelector(".tcheck");
    chk.textContent = full ? "✓" : "○"; chk.classList.toggle("done", full);
    const tc = h.querySelector(".tc");
    if (tc) tc.textContent = st.n + " " + (st.n <= 10 ? "أسئلة" : "سؤال");
    const tp = h.querySelector(".tp");
    if (tp) tp.textContent = st.pct === null ? "—" : st.pct + "%";
    const td = h.querySelector(".td"); if (td) td.textContent = st.ans + "/" + st.n;
  });
}
function rebuildHeads(){
  rebuildTopicHeads();
  document.querySelectorAll("#list .parthead").forEach(h => {
    const pid = h.dataset.pid; const p = parts().filter(x => x.id === pid)[0];
    if (!p) return;
    const arr = partItems(pid); const done = arr.filter(isAnswered).length;
    const chk = h.querySelector(".pcheck");
    chk.textContent = partDone(pid) ? "✓" : "○"; chk.classList.toggle("done", partDone(pid));
    const lab = (p.lec && LEC[p.lec] ? LEC[p.lec] + " · " : "") + (p.sub || "");
    h.querySelector(".pl").textContent = lab + (lab ? " · " : "") + done + "/" + arr.length;
  });
}
function answer(it, val){
  if (it.t === "F"){
    const v = String(val || "").trim(); if (!v) return;
    S()[it.id] = {v: v};
  } else S()[it.id] = {p: val};
  save();
  const d = document.querySelector('#list .q[data-id="' + it.id + '"]');
  if (d){ paintCard(d); d.classList.add("open"); }
  paintStats(); rebuildHeads(); buildPartOptions();
  afterAnswer(it);
}
/* ---------- answering (wiring) ---------- */
function cardItem(el){
  const q = el.closest("#list .q");
  if (!q) return null;
  return items().filter(x => x.id === q.dataset.id)[0] || null;
}
document.addEventListener("click", e => {
  const it = cardItem(e.target);
  if (!it) return;
  const tf = e.target.closest(".tf");
  if (tf){ answer(it, Number(tf.dataset.v)); return; }
  const op = e.target.closest(".opt");
  if (op){ answer(it, Number(op.dataset.i)); return; }
  const rv = e.target.closest(".reveal");
  if (rv){
    const q = rv.closest("#list .q");
    if (q) q.classList.add("open");
    return;
  }
  const mk = e.target.closest(".mk");
  if (mk){
    const r = S()[it.id] || {};
    r.p = Number(mk.dataset.self);
    S()[it.id] = r; save();
    const q = mk.closest("#list .q");
    if (q){ q.classList.add("open"); paintCard(q); }
    paintStats(); rebuildHeads(); buildPartOptions();
    afterAnswer(it);
  }
});
document.addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  const inp = e.target.closest ? e.target.closest(".blankin") : null;
  if (!inp) return;
  const it = cardItem(inp);
  if (!it) return;
  e.preventDefault();
  inp.blur();
  answer(it, inp.value);
});
document.addEventListener("change", e => {
  const inp = e.target.closest ? e.target.closest(".blankin") : null;
  if (!inp) return;
  const it = cardItem(inp);
  if (!it) return;
  if (String(inp.value || "").trim()) answer(it, inp.value);
});

const pendingDrop = new Set();
let dropObserver = null;
function deferDrop(it){
  const d = document.querySelector('#list .q[data-id="' + it.id + '"]');
  if (!d || pendingDrop.has(it.id)) return;
  pendingDrop.add(it.id);
  if (!dropObserver){
    dropObserver = new IntersectionObserver(entries => {
      entries.forEach(en => {
        const id = en.target.dataset.id;
        if (!pendingDrop.has(id)) return;
        if (en.isIntersecting){ en.target._wasIn = true; return; }
        if (en.target._wasIn){
          pendingDrop.delete(id);
          dropFromList(items().filter(x => x.id === id)[0] || {id: id});
        }
      });
    }, {threshold: 0});
  }
  d._wasIn = false;
  dropObserver.observe(d);
}
function flushPendingDrop(exceptId){
  if (!pendingDrop.size) return;
  [...pendingDrop].forEach(id => {
    if (id === exceptId) return;
    pendingDrop.delete(id);
    dropFromList(items().filter(x => x.id === id)[0] || {id: id});
  });
}
function afterAnswer(it){
  flushPendingDrop(it.id);
  if (matchesFilter(it)) return;
  if (filter === "unanswered") deferDrop(it);
  else dropFromList(it);
}
function dropFromList(it){
  const d = document.querySelector('#list .q[data-id="' + it.id + '"]');
  if (!d) return;
  d.remove();
  scope = scope.filter(x => x.id !== it.id);
  rendered = Math.max(0, rendered - 1);
  document.querySelectorAll('#list .parthead').forEach(h => {
    let n = h.nextElementSibling, any = false;
    while (n && !n.classList.contains("parthead")){
      if (n.classList.contains("q")){ any = true; break; }
      if (n.id === "more") break;
      n = n.nextElementSibling;
    }
    if (!any) h.remove();
  });
  const more = document.getElementById("more");
  if (more){
    const left = scope.length - rendered;
    if (left <= 0) more.remove(); else more.textContent = "Show more (" + left + " left)";
  }
  if (!document.querySelector("#list .q")){
    const emptyEl = $("#empty");
    emptyEl.style.display = "block";
    emptyEl.textContent = cur().empty || (items().length === 0 ? "لم يتم وضع أسئلة حتى الآن" : "No questions in this filter.");
  }
  updateScopeNote();
}
function selfMark(it, val){
  const r = S()[it.id] || {};
  const d0 = document.querySelector('#list .q[data-id="' + it.id + '"]');
  const ta = d0 ? d0.querySelector(".myans") : null;
  if (ta && ta.value) r.v = ta.value;
  r.p = val;
  S()[it.id] = r; save();
  if (d0){ d0.classList.add("open"); paintCard(d0); }
  paintStats(); rebuildHeads(); buildPartOptions();
  afterAnswer(it);
}
function rerender(){
  if (stab === "report"){ renderReport(); return; }
  pendingDrop.clear(); $("#list").innerHTML = ""; rendered = 0; buildPartOptions(); buildTopicOptions(); buildScope(); renderChunk();
}
function toast(m){ const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 1600); }

const SUBJECT_META = {
  anat: { name: "الأناتومي", en: "Anatomy", color: "#d9b25a",
    sub: "11 جلسة · مجموعات وفيديو وكتاب",
    icon: '<svg viewBox="0 0 24 24"><path d="M8 3c-2 0-3 1.4-3 3.2 0 1 .3 1.7.3 2.6 0 1.3-.8 2-1.4 3.2-.5 1-.6 2.4.4 3.3.8.7 1.7.6 2.2 1.5.4.8.3 1.9 1.1 2.6.9.8 2.4.6 3-.4"/><path d="M16 3c2 0 3 1.4 3 3.2 0 1-.3 1.7-.3 2.6 0 1.3.8 2 1.4 3.2.5 1 .6 2.4-.4 3.3-.8.7-1.7.6-2.2 1.5-.4.8-.3 1.9-1.1 2.6-.9.8-2.4.6-3-.4"/><path d="M12 3v18"/></svg>' },
  hist: { name: "الهيستولوجي", en: "Histology", color: "#8fc7ff",
    sub: "9 محاضرات · بنك أسئلة كامل",
    icon: '<svg viewBox="0 0 24 24"><path d="M6 20l4-4"/><path d="M14 4l6 6"/><circle cx="9" cy="15" r="4"/><path d="M4 20l2-2"/><path d="M13 5l6 6"/><circle cx="16.5" cy="7.5" r="2.5"/></svg>' },
  chem: { name: "الكيمستري", en: "Chemistry", color: "#8fe0b8",
    sub: "عضوية وفيزيائية",
    icon: '<svg viewBox="0 0 24 24"><path d="M9 3h6"/><path d="M10 3v5.5L5.5 17a2.5 2.5 0 0 0 2.2 3.5h8.6a2.5 2.5 0 0 0 2.2-3.5L14 8.5V3"/><path d="M7 14h10"/></svg>' }
};
let stab = "train";
function hasStory(){ return subject === "anat"; }
const BOOKS = { anat: "anatomy-book.pdf", hist: "histology-book.pdf" };
const BOOK_DL = { anat: 1, hist: 1 };
const STORY_BOOKS = { hist: "histology-stories.pdf" };
const STORY_DL = { hist: 1 };
const BKPOS = { book: 1, stories: 1 };
let bkKind = "book";
function hasStoryBookTab(){ return Object.prototype.hasOwnProperty.call(STORY_BOOKS, subject); }
function inBook(){ return stab === "book" || stab === "stories"; }
function setBkKind(k){
  if (bkKind === k) return;
  BKPOS[bkKind] = BK.current || 1;
  bkKind = k;
  BK.current = BKPOS[k] || 1;
}
function bookPage(it){
  if (it.bk) return it.bk;
  const map = window.ANAT_BK || {};
  if (map[it.id]) return map[it.id];
  return it.bp || null;
}
function hasBook(){ return !!BOOKS[subject]; }
function subjectTabList(){
  const out = [{id: "train", label: "التدريب"}];
  if (DATA[subject].tabs[1]) out.push({id: "exams", label: "الامتحانات"});
  out.push({id: "report", label: "تقريري"});
  if (hasStory()) out.push({id: "story", label: "حكاية السيشن"});
  if (hasBook()) out.push({id: "book", label: "الكتاب"});
  if (hasStoryBookTab()) out.push({id: "stories", label: "القصص"});
  return out;
}
function renderSubjectTabs(){
  const bar = $("#subjtabbar");
  bar.innerHTML = subjectTabList().map(t =>
    '<button class="tab' + (t.id === stab ? " on" : "") + '" data-stab="' + t.id + '" type="button">' + esc(t.label) + '</button>').join("");
  bar.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => setStab(b.dataset.stab)));
}
function setView(v){
  document.body.classList.toggle("home", v === "home");
  document.body.classList.toggle("subject", v === "subject");
  document.getElementById("home").hidden = v !== "home";
  document.getElementById("subjectpage").hidden = v !== "subject";
  document.getElementById("btn-back").hidden = v !== "subject";
}
function renderHome(){
  const box = document.getElementById("homecards");
  box.innerHTML = SUBJECTS.map(sb => {
    const m = SUBJECT_META[sb.id] || {name: sb.label, en: "", color: "#d9b25a", icon: "", sub: ""};
    const tb = DATA[sb.id].tabs;
    const trainN = tb[0] ? tb[0].items.length : 0;
    const examN = tb[1] ? tb[1].items.length : 0;
    const meta = trainN ? (trainN + " سؤال" + (examN ? " · " + examN + " امتحان" : "")) : "الأسئلة لسه هتنزل";
    return '<button class="subjcard" type="button" data-subject="' + sb.id + '" style="--ac:' + m.color + '">' +
      '<span class="scicon">' + m.icon + '</span>' +
      '<span class="scname">' + esc(m.name) + '</span>' +
      '<span class="scen">' + esc(m.en) + '</span>' +
      '<span class="scmeta">' + esc(meta) + '</span></button>';
  }).join("");
  box.querySelectorAll(".subjcard").forEach(b => b.addEventListener("click", () => openSubject(b.dataset.subject)));
}
/* ---------- remember where you were (refresh restores it) ---------- */
const UI_PREFIX = "vb_ui_";
function uiKey(){ return UI_PREFIX + subject; }
function saveUI(){
  try{
    localStorage.setItem(uiKey(), JSON.stringify({
      stab: stab, partFilter: partFilter, topicFilter: topicFilter, filter: filter,
      scroll: Math.round(window.scrollY || 0),
      bkPage: (inBook() ? BK.current : null),
      bkScroll: (inBook() ? Math.round(BK.scroll || 0) : null), t: Date.now()
    }));
  }catch(e){}
}
let uiTimer = null;
function saveUISoon(){ clearTimeout(uiTimer); uiTimer = setTimeout(saveUI, 250); }
window.addEventListener("scroll", saveUISoon, {passive: true});
window.addEventListener("beforeunload", saveUI);
function clearOtherUI(){
  Object.keys(localStorage).forEach(k => {
    if (k.indexOf(UI_PREFIX) === 0 && k !== uiKey()){ try{ localStorage.removeItem(k); }catch(e){} }
  });
}
function restoreScroll(y){
  if (!y) return;
  let guard = 0;
  while (document.documentElement.scrollHeight < y + window.innerHeight){
    const more = document.getElementById("more");
    if (!more || guard++ > 80) break;
    more.click();
  }
  window.scrollTo(0, y);
}
function restoreUI(){
  let st = null;
  try{ st = JSON.parse(localStorage.getItem(uiKey()) || "null"); }catch(e){ st = null; }
  clearOtherUI();
  if (!st) return;
  if (st.partFilter && st.partFilter !== "all" && parts().some(x => x.id === st.partFilter)) partFilter = st.partFilter;
  if (st.topicFilter && st.topicFilter !== "all" && topics().some(x => x.id === st.topicFilter)) topicFilter = st.topicFilter;
  filter = (st.filter === "wrong" || st.filter === "unanswered") ? st.filter : "all";
  document.querySelectorAll(".chip[data-filter]").forEach(c => c.classList.toggle("on", c.dataset.filter === filter));
  const want = (st.stab === "exams" || st.stab === "report" || st.stab === "book" || st.stab === "stories" || (st.stab === "story" && hasStory())) ? st.stab : "train";
  if (want === "book" || want === "stories"){
    if (st.bkPage) BK.current = st.bkPage;
    if (st.bkScroll !== undefined && st.bkScroll !== null) BK.pendingScroll = st.bkScroll;
  }
  if (want === "train"){ rerender(); }
  else setStab(want, true);
  restoreScroll(st.scroll || 0);
}
function openSubject(id, noRestore){
  subject = id;
  try{ localStorage.setItem("vb_last_subject", id); }catch(e){} stab = "train"; tab = 0;
  partFilter = "all"; topicFilter = "all"; filter = "all";
  document.querySelectorAll(".chip[data-filter]").forEach(c => c.classList.toggle("on", c.dataset.filter === "all"));
  const m = SUBJECT_META[id] || {};
  $("#subj-title").textContent = m.name || id;
  $("#subj-sub").textContent = m.sub || "";
  setView("subject");
  document.getElementById("bookview").hidden = true;
  document.body.classList.remove("book");
  renderSubjectTabs();
  rerender();
  window.scrollTo(0, 0);
  if (!noRestore) restoreUI();
}
function goHome(){
  setView("home");
  document.getElementById("bookview").hidden = true;
  document.body.classList.remove("book");
  $("#subj-title").textContent = "المواد";
  $("#subj-sub").textContent = "اختار المادة اللي عايز تذاكرها";
  renderHome();
  window.scrollTo(0, 0);
}
let bkResizeTimer = null;
if (window.visualViewport) window.visualViewport.addEventListener("resize", () => { if (!document.getElementById("bookview").hidden) bkRelayoutSoon(); });
window.addEventListener("resize", () => {
  if (document.getElementById("bookview").hidden) return;
  clearTimeout(bkResizeTimer);
  bkResizeTimer = setTimeout(() => { const k = BK.current; bkBuild().then(() => bkGo(k, true)); }, 250);
});
function loadBookTab(){
  const m = SUBJECT_META[subject] || {};
  const isStories = (bkKind === "stories");
  const pdf = isStories ? (STORY_BOOKS[subject] || null) : (BOOKS[subject] || null);
  document.getElementById("bookview-title").textContent = isStories
    ? ("القصص — " + (m.name || "المادة"))
    : ("كتاب " + (m.name || "المادة"));
  const nav = document.querySelector(".booknav");
  if (nav) nav.style.display = pdf ? "" : "none";
  bkFitLabel();
  const dl = document.getElementById("bk-dl");
  const canDl = !!pdf && !!(isStories ? STORY_DL[subject] : BOOK_DL[subject]);
  if (dl){
    dl.hidden = !canDl;
    if (canDl){
      dl.href = pdf;
      dl.setAttribute("download", "VetBank-" + (m.en || "Book") + (isStories ? "-Stories" : "") + ".pdf");
    }
  }
  document.body.classList.toggle("hasdl", canDl);
  if (pdf){ bkLoad(pdf, BK.current || 1); }
  else {
    const empty = document.getElementById("bookempty");
    if (empty) empty.textContent = isStories
      ? "النسخة القصصية لسه بتتجهّز — هتنزل هنا أول ما تخلص."
      : "كتاب " + (m.name || "المادة") + " قريبًا — لسه مش مرفوع على الموقع.";
    bkLoad(null);
  }
}
function setStab(st, keepFilters){
  if (st === "story" && !hasStory()) st = "train";
  if (st === "stories" && !hasStoryBookTab()) st = "book";
  stab = st;
  if (st === "stories") setBkKind("stories");
  else if (st === "book") setBkKind("book");
  const hdr0 = document.querySelector("header");
  if (hdr0) hdr0.classList.remove("hdr-hide");
  hdrLast = 0;
  setTimeout(() => { try{ audPaint(); }catch(e){} }, 0);
  if (st === "train") tab = 0;
  else if (st === "exams") tab = 1;
  renderSubjectTabs();
  const isBook = (st === "book" || st === "stories");
  const isStory = st === "story";
  document.getElementById("bookview").hidden = !isBook;
  const sv = document.getElementById("storyview");
  if (sv) sv.hidden = !isStory;
  document.body.classList.toggle("book", isBook);
  document.body.classList.toggle("report", st === "report");
  document.body.classList.toggle("story", isStory);
  if (isStory){ renderStory(); saveUISoon(); return; }
  document.getElementById("btn-exam-year").style.display = st === "exams" ? "" : "none";
  if (isBook){
    renderAudRow(); loadBookTab(); saveUISoon();
    setTimeout(() => {
      const w = document.getElementById("bk-scroll");
      if (BK.doc && w && Math.abs((BK.builtFor || 0) - w.clientWidth) > 6){
        const k = BK.current;
        bkBuild().then(() => bkGo(k, true));
      }
    }, 220);
    return;
  }
  if (!keepFilters){ partFilter = "all"; topicFilter = "all"; }
  rerender();
  if (!keepFilters) window.scrollTo(0, 0);
  saveUISoon();
}
$("#btn-back").addEventListener("click", goHome);
document.querySelectorAll(".chip[data-filter]").forEach(c => c.addEventListener("click", () => {
  filter = c.dataset.filter;
  document.querySelectorAll(".chip[data-filter]").forEach(x => x.classList.toggle("on", x === c));
  rerender();
  saveUI();
}));
$("#partsel").addEventListener("change", e => { partFilter = e.target.value; topicFilter = "all"; rerender(); saveUI(); });
$("#topicsel").addEventListener("change", e => { topicFilter = e.target.value; rerender(); saveUI(); });

/* ---------- reset ---------- */
let resetTarget = "all";
$("#btn-reset").addEventListener("click", () => {
  $("#resetmodal").hidden = false; $("#rm-step1").hidden = false; $("#rm-step2").hidden = true;
  const p = partFilter === "all" ? null : parts().filter(x => x.id === partFilter)[0];
  const t = topicFilter === "all" ? null : topics().filter(x => x.id === topicFilter)[0];
  const pickT = $("#rm-pick-topic");
  if (t){ pickT.hidden = false; pickT.textContent = "Only this topic — " + t.name; } else pickT.hidden = true;
  const pick = $("#rm-pick-part");
  if (p){ pick.hidden = false; pick.textContent = "Only this part — " + p.name; } else pick.hidden = true;
  $("#rm-pick-all").textContent = "All parts — the whole tab (" + items().length + " questions)";
});
$("#rm-pick-topic").addEventListener("click", () => { resetTarget = "topic"; askConfirm(); });
$("#rm-pick-part").addEventListener("click", () => { resetTarget = partFilter; askConfirm(); });
$("#rm-pick-all").addEventListener("click", () => { resetTarget = "all"; askConfirm(); });
function askConfirm(){
  $("#rm-step1").hidden = true; $("#rm-step2").hidden = false;
  if (resetTarget === "topic"){
    const t = topics().filter(x => x.id === topicFilter)[0];
    $("#rm-confirmtext").textContent = "Reset " + topicItems(topicFilter).length + " questions in " + (t ? t.name : "this topic") + "?";
    return;
  }
  const p = resetTarget === "all" ? null : parts().filter(x => x.id === resetTarget)[0];
  const n = resetTarget === "all" ? items().length : partItems(resetTarget).length;
  $("#rm-confirmtext").textContent = "Reset " + n + " questions" + (p ? " in " + p.name : " — the whole tab") + "?";
}
$("#rm-yes").addEventListener("click", () => {
  $("#resetmodal").hidden = true;
  const s = S();
  const target = resetTarget === "all" ? items() : resetTarget === "topic" ? topicItems(topicFilter) : partItems(resetTarget);
  target.forEach(it => { delete s[it.id]; });
  save(); rerender(); toast(resetTarget === "all" ? "All answers reset" : "This part reset");
});
$("#rm-no").addEventListener("click", () => { $("#resetmodal").hidden = true; });
$("#rm-cancel1").addEventListener("click", () => { $("#resetmodal").hidden = true; });

/* ---------- sync ---------- */
const RESET_IDS = window.TF_RESET || [];
const RESET_FLAG = "vb_migr_tf_false_v1";
function migrateResetIds(){
  try { if (localStorage.getItem(RESET_FLAG)) return; } catch(e){ return; }
  if (!RESET_IDS.length){ try { localStorage.setItem(RESET_FLAG, "1"); } catch(e){} return; }
  let n = 0;
  allKeys().forEach(k => {
    const rec = state[k]; if (!rec) return;
    RESET_IDS.forEach(id => { if (Object.prototype.hasOwnProperty.call(rec, id)){ delete rec[id]; n++; } });
  });
  persistAll();
  try { localStorage.setItem(RESET_FLAG, "1"); } catch(e){}
  if (n) setTimeout(() => toast("اتشال " + n + " إجابة على أسئلة اتغيّر نصها"), 900);
}
function b64e(str){ return btoa(unescape(encodeURIComponent(str))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""); }
function b64d(str){ return decodeURIComponent(escape(atob(str.replace(/-/g,"+").replace(/_/g,"/")))); }
function allKeys(){ const k=[]; SUBJECTS.forEach(sb => DATA[sb.id].tabs.forEach(t => k.push(stKey(sb.id,t.id)))); return k; }
function encodeProgress(){
  const out=["v1"];
  allKeys().forEach(k => {
    const recs=state[k]||{}; const list=[];
    Object.keys(recs).forEach(id => {
      const r=recs[id]||{}; let v="";
      if (r.p!==undefined && r.p!==null) v=String(r.p);
      else if (r.v) v="s"+encodeURIComponent(r.v);
      if (v) list.push(id+"="+v);
    });
    out.push(k); out.push(list.join(","));
  });
  return b64e(out.join("|"));
}
function decodeProgress(code){
  let c=String(code||"").trim(); const i=c.indexOf("#p="); if (i>=0) c=c.slice(i+3);
  const parts=b64d(c).split("|"); if (parts[0]!=="v1") throw new Error("bad");
  let n=0;
  for (let k=1;k+1<parts.length;k+=2){
    const key=parts[k], list=parts[k+1];
    if (!state[key]) continue;
    if (!list) continue;
    list.split(",").forEach(pair => {
      const eq=pair.indexOf("="); if (eq<1) return;
      const id=pair.slice(0,eq), v=pair.slice(eq+1); if (!v) return;
      if (RESET_IDS.indexOf(id) !== -1) return;
      if (v.charAt(0)==="s") state[key][id]={v:decodeURIComponent(v.slice(1))}; else state[key][id]={p:Number(v)};
      n++;
    });
  }
  return n;
}
function persistAll(){ allKeys().forEach(k => { try { localStorage.setItem(k, JSON.stringify(state[k]||{})); } catch(e){} }); }
$("#btn-sync").addEventListener("click", () => {
  $("#syncmodal").hidden = false;
  $("#synclink").value = location.origin + location.pathname + "#p=" + encodeProgress();
  let total = 0; allKeys().forEach(k => total += Object.keys(state[k]||{}).length);
  $("#syncinfo").textContent = total + " answered on this device. Copy the link and open it on the other device.";
  $("#syncpaste").value = "";
});
$("#sync-close").addEventListener("click", () => { $("#syncmodal").hidden = true; });
$("#sync-copy").addEventListener("click", () => {
  const f = $("#synclink"); f.select(); f.setSelectionRange(0, f.value.length);
  let ok=false; try { ok=document.execCommand("copy"); } catch(e){}
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(f.value).then(()=>toast("Link copied")).catch(()=>toast(ok?"Link copied":"Copy it manually"));
  else toast(ok?"Link copied":"Copy it manually");
});
$("#sync-load").addEventListener("click", () => {
  try { const n = decodeProgress($("#syncpaste").value); persistAll(); $("#syncmodal").hidden = true; rerender(); toast("Loaded " + n + " answers"); }
  catch(e){ toast("That link or code is not valid"); }
});
(function(){
  if (location.hash.indexOf("#p=") === 0){
    try { const n = decodeProgress(location.hash); persistAll();
      history.replaceState(null, "", location.pathname + location.search);
      setTimeout(() => toast("Loaded " + n + " answers from the link"), 400);
    } catch(e){}
  }
})();


/* ---------- focus report ---------- */
function sessionStats(pid){
  const arr = partItems(pid);
  let ans = 0, right = 0;
  arr.forEach(it => { if (isAnswered(it)){ ans++; if (isRight(it)) right++; } });
  return {n: arr.length, ans: ans, right: right, wrong: ans - right, pct: ans ? Math.round(right / ans * 100) : null};
}
function focusSentence(t, st){
  const ses = String(t.session || '').replace(/^s/i, '');
  const drill = 'ثم دريل ١٠';
  if (t.start !== undefined && t.start !== null) return 'ذاكر من ' + mmss(t.start) + ' في فيديو S' + ses + ' ' + drill;
  return 'اعمل دريل ١٠ على المجموعة';
}
function sesTag(s){
  const raw = String(s || '');
  const m = raw.match(/^([A-Za-z]*)(\d+)$/);
  if (!m) return raw.toUpperCase();
  return (m[1] ? m[1].toUpperCase() : 'S') + String(Number(m[2]));
}
function focusRow(t, st){
  const ses = sesTag(t.session);
  const pad = n => (n < 10 ? "0" + n : String(n));
  const pct = st.pct === null ? "—" : st.pct + "%";
  const hasYears = (DATA[subject].tabs[1] || {items: []}).items.some(x => x.p === t.session);
  return '<div class="frow">' +
    '<div class="ft"><bdi>' + esc(ses + ' · مجموعة ' + pad(t.order)) + '</bdi> · ' + esc(t.name) + '</div>' +
    '<div class="fm"><bdi class="fp">' + pct + '</bdi> على <bdi>' + st.ans + '</bdi> من <bdi>' + st.n + '</bdi> · ' +
      (st.wrong ? '<bdi class="fw">' + st.wrong + ' غلط</bdi>' : '<bdi class="fw ok">مفيش غلط</bdi>') + '</div>' +
    '<div class="fs">' + esc(focusSentence(t, st)) + '</div>' +
    '<div class="fb"><button class="fbtn go" type="button" data-drill="' + t.id + '">دريل ١٠</button>' +
      (hasYears ? '<button class="fbtn" type="button" data-yearexam="' + t.session + '">امتحن على أسئلة السنوات</button>' : '') +
      '<button class="fbtn" type="button" data-open="' + t.id + '">افتح المجموعة</button></div>' +
    '</div>';
}
function renderReport(){
  const box = document.getElementById("list");
  const tps = topics();
  const rows = tps.map(t => ({t: t, s: topicStats(t.id)}));
  const done = rows.filter(r => r.s.ans > 0)
    .sort((a, b) => (a.s.pct - b.s.pct) || ((b.s.ans - b.s.right) - (a.s.ans - a.s.right)));
  const fresh = rows.filter(r => r.s.ans === 0);
  const sess = parts().map(p2 => ({p: p2, s: sessionStats(p2.id)}))
    .filter(r => r.s.ans > 0)
    .sort((a, b) => (a.s.pct - b.s.pct) || (b.s.wrong - a.s.wrong));
  const answeredTotal = items().filter(isAnswered).length;
  let h = '<div class="rep">';
  h += '<div class="repsum">';
  h += '<div class="rtitle">تقريري</div>';
  h += '<div class="rline">حليت <bdi>' + answeredTotal + '</bdi> من <bdi>' + items().length + '</bdi> سؤال في التدريب.</div>';
  if (sess.length){
    h += '<div class="rline">أضعف ٣ محاضرات عندك: ' + sess.slice(0, 3).map(r =>
      '<bdi class="rweak">' + esc(r.p.name) + ' · ' + r.s.pct + '%</bdi>').join(' — ') + '</div>';
  } else {
    h += '<div class="rline">لسه مفيش إجابات كفاية. ابدأ من التدريب وارجع هنا.</div>';
  }
  h += '</div>';
  h += '<div class="fsec">أضعف المجموعات — ابدأ من هنا</div>';
  h += done.length ? done.slice(0, 8).map(r => focusRow(r.t, r.s)).join("")
                   : '<div class="fempty">لسه محلتش أي سؤال.</div>';
  if (fresh.length){
    h += '<div class="fsec">لسه محلتش (' + fresh.length + ')</div>';
    h += fresh.map(r => focusRow(r.t, r.s)).join("");
  }
  if (sess.length){
    h += '<div class="fsec">المحاضرات</div>';
    h += sess.map(r => '<div class="frow srow"><div class="ft"><bdi>' + esc(r.p.name) + '</bdi> · ' + esc(r.p.sub || "") + '</div>' +
      '<div class="fm"><bdi class="fp">' + r.s.pct + '%</bdi> على <bdi>' + r.s.ans + '</bdi> من <bdi>' + r.s.n + '</bdi> · ' +
      (r.s.wrong ? '<bdi class="fw">' + r.s.wrong + ' غلط</bdi>' : '<bdi class="fw ok">مفيش غلط</bdi>') + '</div></div>').join("");
  }
  h += '</div>';
  box.innerHTML = h;
}
function paintFocus(){ if (stab === "report") renderReport(); }
document.addEventListener("click", e => {
  const b = e.target.closest("[data-yearexam]");
  if (!b) return;
  const ses = b.dataset.yearexam;
  const years = (DATA[subject].tabs[1] || {items: []}).items.filter(x => x.p === ses);
  if (!years.length){ toast("مفيش أسئلة سنوات للمحاضرة دي"); return; }
  startExamPool(years, 120, "امتحانات " + ses.toUpperCase());
});
document.addEventListener("click", e => {
  const o = e.target.closest("[data-open]");
  if (!o) return;
  const tid = o.dataset.open;
  const t = topics().filter(x => x.id === tid)[0];
  if (!t) return;
  setStab("train");
  partFilter = t.session; topicFilter = tid; filter = "all";
  document.querySelectorAll(".chip[data-filter]").forEach(c => c.classList.toggle("on", c.dataset.filter === "all"));
  rerender();
  window.scrollTo(0, 0);
});

/* ---------- ask Gemini ---------- */
function geminiPrompt(it){
  let s = 'اشرح لي السؤال ده بالتفصيل: ' + it.q;
  if (it.opts && it.opts.length) s += ' — الاختيارات: ' + it.opts.join(' / ');
  const ans = (it.t === "F" || it.t === "E") ? it.a : (it.opts ? it.opts[it.c] : "");
  if (ans) s += ' — والإجابة الصح: ' + ans;
  s += '. أنا مش فاهمه.';
  return s;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-gem]");
  if (!b) return;
  const it = itemById(b.dataset.gem);
  if (!it) return;
  const prompt = geminiPrompt(it);
  const url = "https://gemini.google.com/app?q=" + encodeURIComponent(prompt);
  const a = document.createElement("a");
  a.href = url; a.target = "_blank"; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  toast("السؤال اتنسخ");
  copyText(prompt);
});

/* ---------- explain on WhatsApp ---------- */
function waPrompt(it){
  const ans = (it.t === "F" || it.t === "E") ? it.a : (it.opts ? it.opts[it.c] : "");
  let s = "Explain this question and why the answer is correct: " + it.q;
  if (ans) s += "\nAnswer: " + ans;
  return s;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-wa]");
  if (!b) return;
  const it = itemById(b.dataset.wa);
  if (!it) return;
  const text = waPrompt(it);
  const url = "https://wa.me/?text=" + encodeURIComponent(text);
  window.location.href = url;
  copyText(text, () => toast("النص اتنسخ كمان — لو واتساب مفتحش الصقه"));
});

/* ---------- embedded book viewer: one long scroll, lazy pages ---------- */
const BK = {doc: null, url: null, zoom: 1, total: 0, scale: 1, pageW: 0, pageH: 0,
            io: null, current: 1, scroll: 0, pendingScroll: null};
if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.min.js";
function bkBox(){ return document.getElementById("bk-pages"); }
function bkPageEls(){ return [].slice.call(document.querySelectorAll("#bk-pages .bkpage")); }
function bkPageEl(n){ return document.querySelector('#bk-pages .bkpage[data-page="' + n + '"]'); }

let bkSeq = 0;
async function bkLoad(url, page){
  const seq = ++bkSeq;
  const want = page || BK.current || 1;
  const scroll = document.getElementById("bk-scroll");
  const empty = document.getElementById("bookempty");
  if (!url){ scroll.hidden = true; empty.hidden = false; return; }
  scroll.hidden = false; empty.hidden = true;
  if (BK.url === url && BK.doc){
    await bkBuild();
    if (seq !== bkSeq) return;
    bkGo(want, true);
  } else {
    BK.url = url; BK.doc = null; BK.total = 0;
    let doc = null;
    try{ doc = await pdfjsLib.getDocument(url).promise; }
    catch(e){ if (seq === bkSeq){ empty.hidden = false; empty.textContent = "مقدرتش أحمّل الكتاب."; scroll.hidden = true; } return; }
    if (seq !== bkSeq) return;
    BK.doc = doc; BK.total = doc.numPages;
    document.getElementById("bk-total").textContent = "/ " + BK.total;
    await loadPageMap();
    if (bkKind === "book") await loadCancelled();
    if (seq !== bkSeq) return;
    await bkBuild();
    if (seq !== bkSeq) return;
    bkGo(want, true);
  }
  bkStartTick();
  audFollow();
  if (BK.pendingScroll !== null){
    const y = BK.pendingScroll;
    BK.pendingScroll = null;
    setTimeout(() => { scroll.scrollTop = y; }, 60);
  }
}

let FIT = "width";
try{ FIT = localStorage.getItem("vb_fit") || "width"; }catch(e){}
function bkAvail(){
  const wrap = document.getElementById("bk-scroll");
  if (!wrap) return {w: 320, h: 480};
  const bar = document.querySelector(".bookbar2");
  const row = document.getElementById("audrow");
  const ab = document.getElementById("audbar");
  const vv = window.visualViewport;
  const vh = (vv && vv.height) || window.innerHeight || document.documentElement.clientHeight;
  let h = vh - (bar ? bar.offsetHeight : 0);
  if (row && !row.hidden) h -= row.offsetHeight;
  if (ab && !ab.hidden) h -= ab.offsetHeight;
  h = Math.max(200, Math.round(h) - 2);
  wrap.style.height = h + "px";
  const w = Math.max(200, (wrap.clientWidth || window.innerWidth || 360) - 2);
  return {w: w, h: h};
}
let bkRelayTimer = null;
function bkRelayoutSoon(){
  if (bkRelayTimer) return;
  bkRelayTimer = setTimeout(() => {
    bkRelayTimer = null;
    if (!inBook() || !BK.doc) return;
    const wrap = document.getElementById("bk-scroll");
    if (!wrap) return;
    const before = wrap.clientHeight;
    const av = bkAvail();
    if (Math.abs(av.h - before) > 8){
      const keep = BK.current || 1;
      bkBuild().then(() => bkGo(keep, true));
    }
  }, 220);
}
function bkFitLabel(){
  const b = document.getElementById("bk-fit");
  if (b){
    b.textContent = FIT === "width" ? "⤢ صفحة كاملة" : "⤢ ملء العرض";
    b.title = FIT === "width" ? "ملء العرض — دوس تخلي الصفحة كاملة" : "الصفحة كاملة — دوس تخليها بعرض الشاشة";
    b.classList.toggle("on", FIT === "width");
  }
}
function bkToggleFit(){
  FIT = FIT === "width" ? "page" : "width";
  try{ localStorage.setItem("vb_fit", FIT); }catch(e){}
  bkFitLabel();
  const keep = BK.current || 1;
  bkBuild().then(() => bkGo(keep, true));
}

async function bkBuild(){
  if (!BK.doc) return;
  const wrap = document.getElementById("bk-scroll");
  const p1 = await BK.doc.getPage(1);
  const base = p1.getViewport({scale: 1});
  const av = bkAvail();
  const fitW = av.w / base.width;
  const fitH = (av.h - 12) / base.height;
  BK.scale = (FIT === "width" ? fitW : Math.min(fitW, fitH)) * BK.zoom;
  BK.builtFor = wrap.clientWidth || 0;
  BK.pageW = Math.floor(base.width * BK.scale);
  BK.pageH = Math.floor(base.height * BK.scale);
  const box = bkBox();
  if (BK.io){ BK.io.disconnect(); BK.io = null; }
  let h = "";
  for (let i = 1; i <= BK.total; i++){
    const c = cancelledFor(i);
    h += '<div class="bkpage' + (c ? " cancelled" : "") + '" data-page="' + i + '" style="width:' + BK.pageW + 'px;height:' + BK.pageH + 'px">' +
         (c ? '<div class="bk-flag">' + esc(c.label || "ملغي") + '</div>' : '') +
         '<canvas></canvas><div class="bktl"></div></div>';
  }
  box.innerHTML = h;
  BK.io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const n = Number(en.target.dataset.page);
      bkEnsure(n); bkEnsure(n - 1); bkEnsure(n + 1);
    });
  }, {root: wrap, rootMargin: "150% 0px", threshold: 0});
  bkPageEls().forEach(el => BK.io.observe(el));
  bkEnsure(1);
}

function bkEnsure(n){
  if (!BK.doc || n < 1 || n > BK.total) return;
  const w = bkPageEl(n);
  if (!w || w.dataset.done === "1" || w.dataset.busy === "1") return;
  w.dataset.busy = "1";
  BK.doc.getPage(n).then(async page => {
    const vp = page.getViewport({scale: BK.scale});
    const canvas = w.querySelector("canvas");
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(vp.width * ratio);
    canvas.height = Math.floor(vp.height * ratio);
    canvas.style.width = Math.floor(vp.width) + "px";
    canvas.style.height = Math.floor(vp.height) + "px";
    await page.render({canvasContext: canvas.getContext("2d"), viewport: vp,
      transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null}).promise;
    if (Math.abs(w.offsetHeight - vp.height) > 2) w.style.height = Math.floor(vp.height) + "px";
    const tl = w.querySelector(".bktl");
    tl.style.width = Math.floor(vp.width) + "px";
    tl.style.height = Math.floor(vp.height) + "px";
    try{
      const tc = await page.getTextContent();
      const frag = document.createDocumentFragment();
      const made = [];
      tc.items.forEach(item => {
        const str = item.str;
        if (!str || !str.trim()) return;
        const tr = pdfjsLib.Util.transform(vp.transform, item.transform);
        const fh = Math.hypot(tr[2], tr[3]) || 10;
        const sp = document.createElement("span");
        sp.textContent = str;
        sp.style.left = tr[4].toFixed(2) + "px";
        sp.style.top = (tr[5] - fh).toFixed(2) + "px";
        sp.style.fontSize = fh.toFixed(2) + "px";
        sp.style.fontFamily = "sans-serif";
        sp.style.width = "auto";
        sp.style.padding = "0 6px 0 0";
        made.push({sp: sp, expect: (item.width || 0) * vp.scale});
        frag.appendChild(sp);
      });
      tl.appendChild(frag);
      made.forEach(m => {
        const w = m.sp.getBoundingClientRect().width;
        const need = Math.max(m.expect || 0, w) + 6;
        if (need > w + 1) m.sp.style.width = Math.round(need) + "px";
      });
    }catch(e){ /* keep the page usable without a text layer */ }
    w.dataset.done = "1";
    delete w.dataset.busy;
  }).catch(() => { delete w.dataset.busy; });
}

function bkGo(n, silent){
  if (!BK.doc) return;
  const p = Math.max(1, Math.min(Number(n) || 1, BK.total));
  const el = bkPageEl(p);
  const wrap = document.getElementById("bk-scroll");
  if (el){
    const top = el.getBoundingClientRect().top - wrap.getBoundingClientRect().top + wrap.scrollTop - 8;
    wrap.scrollTop = Math.max(0, top);
    bkEnsure(p); bkEnsure(p - 1); bkEnsure(p + 1);
  }
  BK.current = p;
  document.getElementById("bk-page").value = p;
  if (!silent) saveUISoon();
}

function bkTrack(){
  const wrap = document.getElementById("bk-scroll");
  if (!BK.doc || !wrap || wrap.hidden) return;
  const best = bkCurrentPageFromViewport();
  if (best !== BK.current){
    BK.current = best;
    const inp = document.getElementById("bk-page");
    if (inp) inp.value = best;
  }
  BK.scroll = Math.round(wrap.scrollTop || 0);
  const inp = document.getElementById("bk-page");
  if (inp) inp.classList.toggle("cancelled", !!cancelledFor(best));
  audFollow();
  saveUISoon();
}
let bkTickTimer = null;
function bkStartTick(){
  if (bkTickTimer) return;
  bkTickTimer = setInterval(() => { if (inBook() && BK.doc) bkTrack(); }, 500);
}
window.addEventListener("scroll", () => { if (inBook()) bkTrack(); }, {capture: true, passive: true});
function bkZoom(d){
  BK.zoom = Math.max(1, Math.min(3, BK.zoom + d));
  const keep = BK.current;
  bkBuild().then(() => bkGo(keep, true));
}
document.getElementById("bk-scroll").addEventListener("scroll", bkTrack, {passive: true});

/* pinch to zoom the book page, with the fingers, then re-render sharp */
let pz = null;
function pzDist(t){ return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1; }
function pzMid(t){ return {x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2}; }
(function(){
  const wrap = document.getElementById("bk-scroll");
  if (!wrap) return;
  wrap.addEventListener("touchstart", e => {
    if (e.touches.length !== 2 || !BK.doc) return;
    const r = wrap.getBoundingClientRect();
    const mid = pzMid(e.touches);
    pz = {d0: pzDist(e.touches), s: 1, z0: BK.zoom, l: r.left, t: r.top,
          ox: mid.x - r.left, oy: mid.y - r.top, sl: wrap.scrollLeft, st: wrap.scrollTop,
          box: document.getElementById("bk-pages")};
    if (pz.box){ pz.box.style.transformOrigin = "0 0"; pz.box.style.willChange = "transform"; }
  }, {passive: true});
  wrap.addEventListener("touchmove", e => {
    if (!pz || e.touches.length !== 2) return;
    e.preventDefault();
    const s = Math.max(0.4, Math.min(4, pzDist(e.touches) / pz.d0));
    pz.s = s;
    const m = pzMid(e.touches);
    const cx = pz.sl + pz.ox, cy = pz.st + pz.oy;
    const tx = (m.x - pz.l) - cx * s + pz.sl;
    const ty = (m.y - pz.t) - cy * s + pz.st;
    if (pz.box) pz.box.style.transform = "translate(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px) scale(" + s.toFixed(3) + ")";
  }, {passive: false});
  const finish = () => {
    if (!pz) return;
    const s = pz.s, z0 = pz.z0, box = pz.box;
    pz = null;
    if (box){ box.style.transform = ""; box.style.transformOrigin = ""; box.style.willChange = ""; }
    const z = Math.max(1, Math.min(3, z0 * s));
    if (Math.abs(z - BK.zoom) > 0.02){
      BK.zoom = z;
      const keep = bkCurrentPageFromViewport();
      bkBuild().then(() => bkGo(keep, true));
      toast("زوم " + Math.round(z * 100) + "%");
    }
  };
  wrap.addEventListener("touchend", e => { if (!pz) return; if (e.touches.length < 2) finish(); }, {passive: true});
  wrap.addEventListener("touchcancel", finish, {passive: true});
})();

/* clean reading: hide the top header while scrolling down, bring it back on scroll up */
let hdrLast = 0;
function hdrToggle(y){
  const hdr = document.querySelector("header");
  if (!hdr) return;
  if (y > hdrLast + 8 && y > 70) hdr.classList.add("hdr-hide");
  else if (y < hdrLast - 8 || y <= 40) hdr.classList.remove("hdr-hide");
  hdrLast = y;
}
document.getElementById("bk-scroll").addEventListener("scroll", e => hdrToggle(e.target.scrollTop), {passive: true});
window.addEventListener("scroll", () => { if (stab === "train") hdrToggle(window.scrollY || 0); }, {passive: true});

/* ---------- select a word in the book: pronounce + translate ---------- */
const SELP = {txt: ""};
let glossaryCache = null;
function hideSelPop(){ const p = document.getElementById("selpop"); if (p) p.hidden = true; }
function normSel(s){ return String(s || "").toLowerCase().replace(/[^a-z\s'\-]/g, " ").replace(/\s+/g, " ").trim(); }
function cleanSel(s){ return String(s || "").replace(/\s+/g, " ").replace(/^[^A-Za-z]+|[^A-Za-z.?!]+$/g, "").trim(); }
function mmCache(){ try{ return JSON.parse(localStorage.getItem("vb_tr") || "{}"); }catch(e){ return {}; } }
function mmSave(k, v){
  try{
    let c = mmCache();
    if (Object.keys(c).length > 400) c = {};
    c[k] = v;
    localStorage.setItem("vb_tr", JSON.stringify(c));
  }catch(e){}
}
async function mmTranslate(text){
  const key = text.slice(0, 300);
  const c = mmCache();
  if (c[key]) return c[key];
  try{
    const r = await fetch("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) + "&langpair=en|ar");
    const j = await r.json();
    let t = j && j.responseData ? String(j.responseData.translatedText || "") : "";
    if (!t || /MYMEMORY WARNING|QUERY LENGTH|INVALID|PLEASE SELECT/i.test(t)) return "";
    t = t.trim();
    mmSave(key, t);
    return t;
  }catch(e){ return ""; }
}
async function gtTranslate(text){
  const key = "g:" + text.slice(0, 300);
  const c = mmCache();
  if (c[key]) return c[key];
  try{
    const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ar&dt=t&q=" + encodeURIComponent(text);
    const r = await fetch(url);
    if (!r.ok) return "";
    const j = await r.json();
    const out = (j && j[0] ? j[0] : []).map(x => x && x[0] ? x[0] : "").join("").trim();
    if (out){ mmSave(key, out); return out; }
  }catch(e){}
  return "";
}
function splitForApi(text, max){
  const words = text.split(" ");
  const out = [];
  let cur = "";
  words.forEach(w => {
    if ((cur + " " + w).trim().length > max){ if (cur) out.push(cur.trim()); cur = w; }
    else cur = (cur ? cur + " " : "") + w;
  });
  if (cur.trim()) out.push(cur.trim());
  return out;
}
async function translateSelection(raw){
  const clean = cleanSel(raw);
  if (!clean) return "";
  const words = clean.split(" ").filter(Boolean);
  if (words.length <= 3){
    const key = normSel(clean);
    if (key){
      const g = await glossary();
      if (g && g[key]) return g[key];
    }
  }
  const parts = splitForApi(clean, 480);
  const out = [];
  for (let i = 0; i < parts.length; i++){
    let t = await mmTranslate(parts[i]);
    if (!t) t = await gtTranslate(parts[i]);
    if (t) out.push(t);
    if (i >= 5) break;
  }
  return out.join(" ");
}
function pickWords(s, max){
  const w = normSel(s).split(" ").filter(Boolean);
  return w.slice(0, max).join(" ");
}
async function glossary(){
  if (glossaryCache) return glossaryCache;
  try{
    const r = await fetch("glossary.json", {cache: "force-cache"});
    glossaryCache = await r.json();
  }catch(e){ glossaryCache = {}; }
  return glossaryCache;
}
async function translateWord(w){
  const g = await glossary();
  if (g && g[w]) return g[w];
  let cache = {};
  try{ cache = JSON.parse(localStorage.getItem("vb_tr") || "{}"); }catch(e){ cache = {}; }
  if (cache[w]) return cache[w];
  try{
    const r = await fetch("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(w) + "&langpair=en|ar");
    const j = await r.json();
    let t = j && j.responseData ? String(j.responseData.translatedText || "") : "";
    if (t && !/MYMEMORY WARNING|QUERY LENGTH|INVALID/i.test(t)){
      t = t.trim();
      if (Object.keys(cache).length > 400) cache = {};
      cache[w] = t;
      try{ localStorage.setItem("vb_tr", JSON.stringify(cache)); }catch(e){}
      return t;
    }
  }catch(e){ /* offline: just show the word and the speak button */ }
  return "";
}
function speakEn(text){
  if (!("speechSynthesis" in window)){ toast("الصوت الإنجليزي مش متاح على الجهاز"); return; }
  const voices = speechSynthesis.getVoices() || [];
  const en = voices.filter(v => /^en/i.test(v.lang));
  if (voices.length && !en.length){ toast("الصوت الإنجليزي مش متاح على الجهاز"); return; }
  try{
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.6;
    u.pitch = 1;
    const pick = en.filter(v => /^en[-_]US/i.test(v.lang)).concat(en.filter(v => /^en[-_]GB/i.test(v.lang))).concat(en);
    const clear = pick.filter(v => /google|natural|enhanced|premium|samantha|daniel|aria/i.test(v.name || ""));
    u.voice = (clear[0] || pick[0] || null);
    if (u.voice && u.voice.lang) u.lang = u.voice.lang;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }catch(e){ toast("الصوت الإنجليزي مش متاح على الجهاز"); }
}
function showSelPop(raw, rect){
  const pop = document.getElementById("selpop");
  const full = String(raw || "").replace(/\s+/g, " ").trim();
  if (!full){ hideSelPop(); return; }
  SELP.txt = full.slice(0, 400);
  SELP.key = full;
  document.getElementById("sp-word").textContent = full.slice(0, 220) + (full.length > 220 ? "…" : "");
  const ar = document.getElementById("sp-ar");
  ar.hidden = false; ar.textContent = "… جاري الترجمة";
  pop.hidden = false;
  const isSheet = window.matchMedia("(max-width: 640px)").matches;
  if (isSheet){
    pop.style.left = ""; pop.style.top = "";
    const vv = window.visualViewport;
    const lift = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
    pop.style.bottom = lift + "px";
    requestAnimationFrame(() => {
      const pr = pop.getBoundingClientRect();
      const sc = document.getElementById("bk-scroll");
      if (sc && rect.bottom > pr.top - 10){
        sc.scrollTop += Math.ceil(rect.bottom - (pr.top - 10) + 6);
      }
    });
  } else {
    const w = pop.offsetWidth || 200, h = pop.offsetHeight || 80;
    let left = Math.min(window.innerWidth - w - 8, Math.max(8, rect.left + rect.width / 2 - w / 2));
    let top = rect.top - h - 14;
    if (top < 8) top = Math.min(window.innerHeight - h - 8, rect.bottom + 14);
    pop.style.left = Math.round(left) + "px";
    pop.style.top = Math.round(top) + "px";
  }
  translateSelection(full).then(t => {
    if (SELP.key !== full) return;
    ar.textContent = t || "مش لاقي ترجمة";
  });
}
function bkWordAt(x, y){
  let node = null, off = 0;
  try{
    if (document.caretRangeFromPoint){
      const r = document.caretRangeFromPoint(x, y);
      if (r){ node = r.startContainer; off = r.startOffset; }
    } else if (document.caretPositionFromPoint){
      const p = document.caretPositionFromPoint(x, y);
      if (p){ node = p.offsetNode; off = p.offset; }
    }
  }catch(e){ return null; }
  if (!node || node.nodeType !== 3) return null;
  const txt = node.nodeValue || "";
  const isW = c => /[A-Za-z'-]/.test(c);
  let s = Math.max(0, Math.min(off, txt.length));
  let a = s, b = s;
  while (a > 0 && isW(txt.charAt(a - 1))) a--;
  while (b < txt.length && isW(txt.charAt(b))) b++;
  if (a === b && a > 0){ b = a; a = a - 1; while (a > 0 && isW(txt.charAt(a - 1))) a--; }
  const word = txt.slice(a, b);
  if (!word || !/[A-Za-z]{2}/.test(word)) return null;
  const rng = document.createRange();
  try{ rng.setStart(node, a); rng.setEnd(node, b); }catch(e){ return null; }
  const rect = rng.getBoundingClientRect();
  if (!rect || (!rect.width && !rect.height)) return null;
  return {word: word, rect: rect};
}
document.addEventListener("click", e => {
  const tl = document.getElementById("bk-pages");
  if (!tl) return;
  const sp = e.target && e.target.closest ? e.target.closest("#bk-pages .bktl span") : null;
  if (!sp){ if (tl.contains(e.target)) hideSelPop(); return; }
  const hit = bkWordAt(e.clientX, e.clientY);
  if (!hit){ hideSelPop(); return; }
  showSelPop(hit.word, hit.rect);
});
document.addEventListener("click", e => {
  const p = document.getElementById("selpop");
  if (!p || p.hidden) return;
  if (p.contains(e.target)) return;
  const tl = document.getElementById("bk-pages");
  if (tl && tl.contains(e.target)) return;
  hideSelPop();
}, true);
document.getElementById("sp-say").addEventListener("click", e => {
  e.preventDefault(); e.stopPropagation();
  if (SELP.txt) speakEn(SELP.txt);
});
const spClose = document.getElementById("sp-close");
if (spClose) spClose.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); hideSelPop(); });
document.getElementById("bk-scroll").addEventListener("scroll", () => { if (!window.matchMedia("(max-width: 640px)").matches) hideSelPop(); }, {passive: true});
if ("speechSynthesis" in window) setTimeout(() => { try{ speechSynthesis.getVoices(); }catch(e){} }, 800);

document.getElementById("bk-close").addEventListener("click", () => setStab("train"));
document.getElementById("bk-prev").addEventListener("click", () => bkGo(BK.current - 1));
document.getElementById("bk-next").addEventListener("click", () => bkGo(BK.current + 1));
document.getElementById("bk-page").addEventListener("change", e => bkGo(parseInt(e.target.value, 10) || 1));
document.getElementById("bk-zin").addEventListener("click", () => bkZoom(0.25));
const bkFitBtn = document.getElementById("bk-fit");
if (bkFitBtn) bkFitBtn.addEventListener("click", bkToggleFit);
document.getElementById("bk-zout").addEventListener("click", () => bkZoom(-0.25));
document.addEventListener("click", e => {
  const b = e.target.closest("[data-book]");
  if (!b) return;
  const pg = parseInt(b.dataset.book, 10) || 1;
  setStab("book");
  bkLoad(BOOKS[subject] || "anatomy-book.pdf", pg);
});

/* ---------- exam mode ---------- */
let exam = null;
let lastCfg = null;
function shuffleArr(a){ for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function fmtT(s){ s=Math.max(0,s); const m=Math.floor(s/60), x=s%60; return (m<10?"0":"")+m+":"+(x<10?"0":"")+x; }

$("#btn-exam").addEventListener("click", () => {
  if (!items().length){ toast("مفيش أسئلة في القسم ده"); return; }
  const ps = parts().filter(p => partItems(p.id).length);
  $("#ex-part").innerHTML = '<option value="all">كل الأقسام (' + items().length + ')</option>' +
    ps.map(p => '<option value="' + p.id + '">' + esc(p.name + (p.sub ? " · " + p.sub : "")) + ' (' + partItems(p.id).length + ')</option>').join("");
  const tot = items().length;
  const counts = [10,20,30,50,75,100].filter(n => n < tot).concat([tot]);
  $("#ex-count").innerHTML = counts.map(n => '<option value="' + n + '">' + (n === tot ? "الكل (" + n + ")" : n + " سؤال") + '</option>').join("");
  $("#ex-count").value = String(Math.min(20, tot));
  $("#ex-min").value = stab === "exams" ? "120" : "20";
  buildExamTopics($("#ex-part").value);
  $("#examsetup").hidden = false;
});
function buildExamTopics(pid){
  const sel = $("#ex-topic");
  const tps = topics();
  if (!tps.length){ sel.style.display = "none"; return; }
  sel.style.display = "";
  const list = pid === "all" ? tps : tps.filter(t => t.session === pid);
  const pad = n => (n < 10 ? "0" + n : String(n));
  sel.innerHTML = '<option value="all">كل الأجزاء</option>' + list.map(t =>
    '<option value="' + t.id + '">' + esc((pid === "all" ? t.session.toUpperCase() + " · " : "") + pad(t.order) + " · " + t.name) +
    " (" + topicItems(t.id).length + ')</option>').join("");
}
$("#ex-part").addEventListener("change", e => buildExamTopics(e.target.value));
$("#ex-cancel").addEventListener("click", () => { $("#examsetup").hidden = true; });
$("#btn-exam-year").addEventListener("click", () => {
  const pid = partFilter === "all" ? "all" : partFilter;
  const pool = (pid === "all" ? items() : partItems(pid)).slice();
  if (!pool.length){ toast("مفيش أسئلة"); return; }
  const label = pid === "all" ? "كل السنوات" : ((parts().filter(p => p.id === pid)[0] || {}).name || "امتحان");
  startExamPool(pool, 120, label);
});
$("#btn-weak").addEventListener("click", () => {
  const ranked = topics().map(t => ({t:t, s:topicStats(t.id)})).filter(r => r.s.ans > 0)
    .sort((a,b) => (a.s.pct - b.s.pct) || (b.s.ans - a.s.ans)).slice(0,5);
  if (!ranked.length){ toast("لسه محلتش أسئلة عشان نعرف الأضعف"); return; }
  let pool = [];
  ranked.forEach(r => { pool = pool.concat(topicItems(r.t.id)); });
  shuffleArr(pool);
  pool = pool.slice(0, Math.min(40, pool.length));
  startExamPool(pool, Math.max(5, pool.length), ranked.length === 1 ? "أضعف جزء" : "أضعف " + ranked.length + " أجزاء");
});
/* ---------- audio: listen to the lecture explanation ---------- */
const AUDIO = {
  s1: "audio/s1.m4a", s2: "audio/s2.m4a", s3: "audio/s3.m4a", s4: "audio/s4.m4a",
  s5: "audio/s5.m4a", s6: "audio/s6.m4a", s7: "audio/s7.m4a", s8: "audio/s8.m4a",
  s9: "audio/s9.m4a", s10: "audio/s10.m4a", s11: "audio/s11.m4a"
};
let aud = null, audTopic = null, audStart = 0, audEnd = Infinity, audLabel = "";
let audCurGroup = null, PAGE_GROUPS = null;
async function loadPageMap(){
  if (PAGE_GROUPS) return PAGE_GROUPS;
  try{ const r = await fetch("bookmap.json", {cache: "force-cache"}); PAGE_GROUPS = await r.json(); }
  catch(e){ PAGE_GROUPS = {}; }
  return PAGE_GROUPS;
}
let CANCELLED = null;
async function loadCancelled(){
  if (CANCELLED) return CANCELLED;
  try{
    const r = await fetch("/data/cancelled-anat.json", {cache: "no-cache"});
    const j = await r.json();
    CANCELLED = Array.isArray(j) ? j : [];
  }catch(e){ CANCELLED = []; }
  return CANCELLED;
}
function cancelledFor(p){
  if (subject !== "anat" || bkKind !== "book") return null;
  const rs = CANCELLED || [];
  for (let i = 0; i < rs.length; i++){
    if (p >= rs[i].from && p <= rs[i].to) return rs[i];
  }
  return null;
}
function groupForPage(p){
  const map = PAGE_GROUPS || {};
  const rs = map[subject] || [];
  for (let i = 0; i < rs.length; i++){ if (p >= rs[i].from && p <= rs[i].to) return rs[i].g; }
  let best = null, bd = 1e9;
  rs.forEach(r => { const d = Math.min(Math.abs(p - r.from), Math.abs(p - r.to)); if (d < bd){ bd = d; best = r.g; } });
  return best;
}
function bkCurrentPageFromViewport(){
  const wrap = document.getElementById("bk-scroll");
  if (!wrap) return BK.current || 1;
  const wr = wrap.getBoundingClientRect();
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const top = Math.max(wr.top, 0);
  const bottom = Math.min(wr.bottom, vh);
  if (bottom <= top) return BK.current || 1;
  const anchor = top + Math.min(180, (bottom - top) * 0.35);
  let hit = null;
  bkPageEls().forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.top <= anchor && r.bottom >= anchor) hit = Number(el.dataset.page);
  });
  if (hit) return hit;
  let bp = BK.current || 1, bd = Infinity;
  bkPageEls().forEach(el => {
    const r = el.getBoundingClientRect();
    const d = Math.abs(r.top - anchor);
    if (d < bd){ bd = d; bp = Number(el.dataset.page); }
  });
  return bp;
}
function groupLabel(gid){
  const t = topics().filter(x => x.id === gid)[0];
  if (!t) return "";
  const rs = (PAGE_GROUPS && PAGE_GROUPS[subject]) || [];
  const r = rs.filter(x => x.g === gid)[0];
  const ses = String(t.session || "").replace(/^s/i, "");
  const pad = n => (n < 10 ? "0" + n : String(n));
  return "Session " + ses + " · المجموعة " + pad(t.order) + ": من صفحة " + (r ? r.from : "?") + " لصفحة " + (r ? r.to : "?");
}
function audFollow(){
  if (stab !== "book") return;
  const g = groupForPage(BK.current || 1);
  if (g !== audCurGroup){ audCurGroup = g; audPaint(); }
}
function audEl(){
  if (!aud){
    aud = new Audio();
    aud.preload = "metadata";
    aud.addEventListener("timeupdate", audTick);
    aud.addEventListener("play", audPaint);
    aud.addEventListener("pause", audPaint);
    aud.addEventListener("loadedmetadata", audPaint);
    aud.id = "vb-audio";
    aud.style.display = "none";
    document.body.appendChild(aud);
  }
  return aud;
}
function audSection(t){
  const list = topics().filter(x => x.session === t.session).sort((a, b) => (a.order || 0) - (b.order || 0));
  const i = list.findIndex(x => x.id === t.id);
  const nx = list[i + 1];
  const start = Number(t.start) || 0;
  const end = nx && nx.start !== undefined && nx.start !== null ? Number(nx.start) : Infinity;
  return {start: start, end: end};
}
function audTotal(){
  const el = audEl();
  const d = isFinite(audEnd) ? audEnd : (isFinite(el.duration) ? el.duration : 0);
  return Math.max(0, d - audStart);
}
function audFmt(x){ x = Math.max(0, Math.round(x)); const m = Math.floor(x / 60), s = x % 60; return m + ":" + (s < 10 ? "0" : "") + s; }
function audPaint(){
  const bar = document.getElementById("audbar");
  if (!bar) return;
  const playBtn = document.getElementById("aud-play");
  const ttlEl = document.getElementById("aud-ttl");
  const sw = document.getElementById("aud-switch");
  const curT = audCurGroup ? topics().filter(t => t.id === audCurGroup)[0] : null;
  const curName = curT ? ("S" + String(curT.session || "").replace(/^s/i, "") + " · " + curT.name) : "";
  if (!audTopic){
    if (stab === "book" && curT){
      bar.hidden = false;
      const cxl = cancelledFor(BK.current || 1);
      ttlEl.textContent = (cxl ? "الجزء ده ملغي · " : "") + groupLabel(audCurGroup) + " · " + "\u2066" + curName + "\u2069";
      playBtn.textContent = "▶";
      playBtn.style.display = AUDIO[curT.session] ? "" : "none";
      document.getElementById("aud-fill").style.width = "0%";
      document.getElementById("aud-time").textContent = "—";
      if (sw) sw.hidden = true;
      return;
    }
    playBtn.style.display = "";
    bar.hidden = true;
    if (stab === "book") bkRelayoutSoon();
    return;
  }
  playBtn.style.display = "";
  const el = audEl();
  bar.hidden = false;
  const playingSame = !!(curT && audTopic === curT.id);
  const iso = s => "\u2066" + s + "\u2069";
  const cxlNow = (stab === "book") ? cancelledFor(BK.current || 1) : null;
  document.getElementById("aud-ttl").textContent = (stab === "book" && curT)
    ? ((cxlNow ? "الجزء ده ملغي · " : "") + groupLabel(audCurGroup) + " · " + (playingSame ? "بيشغّل الشرح" : "بيشغّل: " + iso(audLabel || "")))
    : iso(audLabel || "شرح");
  document.getElementById("aud-play").textContent = el.paused ? "▶" : "⏸";
  const total = audTotal();
  const done = Math.min(total, Math.max(0, (el.currentTime || 0) - audStart));
  document.getElementById("aud-fill").style.width = (total ? Math.min(100, done / total * 100) : 0) + "%";
  document.getElementById("aud-time").textContent = audFmt(done) + " / " + audFmt(total);
  if (sw){
    const can = !!(curT && audTopic !== curT.id && AUDIO[curT.session]);
    sw.hidden = !can;
    if (can) sw.textContent = "انتقل لشرح الجزئية دي ▶";
  }
  if (stab === "book") bkRelayoutSoon();
}
function audTick(){
  const el = audEl();
  if (!audTopic) return;
  if (isFinite(audEnd) && el.currentTime >= audEnd - 0.05){
    el.pause();
    try{ el.currentTime = audEnd; }catch(e){}
  }
  audPaint();
}
function audPlayTopic(tid){
  const t = topics().filter(x => x.id === tid)[0];
  if (!t){ toast("الجزئية دي مش في المادة الحالية"); return; }
  const src = AUDIO[t.session];
  if (!src){ toast("مفيش صوت للمحاضرة دي لسه"); return; }
  const el = audEl();
  if (audTopic === tid && !el.paused){ el.pause(); audPaint(); return; }
  const sec = audSection(t);
  audStart = sec.start; audEnd = sec.end;
  if (el.getAttribute("data-src") !== src){
    el.setAttribute("data-src", src);
    el.src = src;
  }
  audTopic = tid;
  audLabel = "S" + String(t.session || "").replace(/^s/i, "") + " · " + t.name;
  const seek = () => { try{ el.currentTime = audStart; }catch(e){} audPaint(); };
  if (el.readyState >= 1) seek();
  else el.addEventListener("loadedmetadata", seek, {once: true});
  audApplyRate();
  const pr = el.play();
  if (pr && pr.catch) pr.catch(() => toast("الصوت مش راضي يشتغل — دوس ▶ تاني"));
  audPaint();
}
function audStop(){
  const el = audEl();
  el.pause();
  audTopic = null;
  const bar = document.getElementById("audbar");
  if (bar) bar.hidden = true;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-aud]");
  if (b){ audPlayTopic(b.dataset.aud); return; }
});
document.getElementById("aud-play").addEventListener("click", () => {
  const el = audEl();
  if (!audTopic){ if (audCurGroup) audPlayTopic(audCurGroup); return; }
  if (el.paused){ el.play().catch(() => {}); } else el.pause();
  audPaint();
});
document.getElementById("aud-x").addEventListener("click", audStop);
const RATES = [0.75, 1, 1.25, 1.5];
function audRate(){ const r = parseFloat(localStorage.getItem("vb_rate") || "1"); return RATES.indexOf(r) >= 0 ? r : 1; }
function audApplyRate(){
  const el = audEl();
  el.playbackRate = audRate();
  const b = document.getElementById("aud-rate");
  if (b) b.textContent = audRate() + "×";
}
document.getElementById("aud-rate").addEventListener("click", () => {
  const i = RATES.indexOf(audRate());
  const next = RATES[(i + 1) % RATES.length];
  try{ localStorage.setItem("vb_rate", String(next)); }catch(e){}
  audApplyRate();
});
document.getElementById("aud-switch").addEventListener("click", () => { if (audCurGroup) audPlayTopic(audCurGroup); });
document.getElementById("aud-bar").addEventListener("click", e => {
  if (!audTopic) return;
  const el = audEl();
  const r = e.currentTarget.getBoundingClientRect();
  const total = audTotal();
  if (!total) return;
  const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  try{ el.currentTime = audStart + ratio * total; }catch(err){}
  audPaint();
});
let audSes = null;
function audSessions(){
  const seen = [];
  topics().forEach(t => { if (AUDIO[t.session] && seen.indexOf(t.session) < 0) seen.push(t.session); });
  return seen.sort((a, b) => Number(String(a).replace(/\D/g, "")) - Number(String(b).replace(/\D/g, "")));
}
function renderAudRow(){
  const box = document.getElementById("audrow");
  if (!box) return;
  const pad2 = n => (n < 10 ? "0" + n : String(n));
  const ses = audSessions();
  if (!ses.length){ box.hidden = true; box.innerHTML = ""; return; }
  if (!audSes || ses.indexOf(audSes) < 0) audSes = ses[0];
  box.hidden = false;
  const tps = topics().filter(t => t.session === audSes).sort((a, b) => (a.order || 0) - (b.order || 0));
  box.innerHTML = '<span class="audrowlbl">اسمع الشرح</span>' +
    '<select class="audsel" id="aud-ses">' + ses.map(x =>
      '<option value="' + x + '"' + (x === audSes ? " selected" : "") + '>S' + String(x).replace(/^s/i, "") + '</option>').join("") + '</select>' +
    tps.map(t => '<button class="audchip' + (t.id === audCurGroup ? " on" : "") + '" type="button" data-aud="' + t.id + '">مجموعة ' + pad2(t.order) + ' · ▶</button>').join("");
  const sel = document.getElementById("aud-ses");
  if (sel) sel.addEventListener("change", e => { audSes = e.target.value; renderAudRow(); });
}

/* ---------- session story ---------- */
let STORIES = null;
let storyPick = null;
async function loadStories(){
  if (STORIES) return STORIES;
  try{
    const r = await fetch("/data/session-stories.json", {cache: "no-cache"});
    if (!r.ok) throw new Error("no file");
    const j = await r.json();
    STORIES = Array.isArray(j) ? j : [];
  }catch(e){ STORIES = []; }
  return STORIES;
}
function storySessions(){
  const seen = [];
  topics().forEach(t => { if (t.session && seen.indexOf(t.session) < 0) seen.push(t.session); });
  if (!seen.length){
    const tb = DATA[subject] && DATA[subject].tabs && DATA[subject].tabs[0];
    (tb && tb.parts ? tb.parts : []).forEach(p => { if (p.id && seen.indexOf(p.id) < 0) seen.push(p.id); });
  }
  return seen.sort((a, b) => Number(String(a).replace(/\D/g, "")) - Number(String(b).replace(/\D/g, "")));
}
function voiceList(){ try{ return speechSynthesis.getVoices() || []; }catch(e){ return []; } }
function arVoice(){ return voiceList().filter(v => /^ar/i.test(v.lang || ""))[0] || null; }
function waitVoices(){
  return new Promise(res => {
    if (!("speechSynthesis" in window)){ res([]); return; }
    if (voiceList().length){ res(voiceList()); return; }
    let done = false, tries = 0;
    const finish = () => { if (done) return; done = true; res(voiceList()); };
    try{ speechSynthesis.addEventListener("voiceschanged", finish, {once: true}); }catch(e){}
    const tick = () => {
      if (done) return;
      if (voiceList().length || tries++ >= 8){ finish(); return; }
      setTimeout(tick, 150);
    };
    tick();
  });
}
function markNoArVoice(){
  const say = document.getElementById("story-say");
  if (say) say.disabled = true;
  if (document.getElementById("story-voice-note")) return;
  const bar = document.querySelector(".storybar");
  if (!bar) return;
  const note = document.createElement("div");
  note.id = "story-voice-note";
  note.className = "storyvoicenote";
  note.textContent = "جهازك ماعندوش صوت عربي";
  bar.appendChild(note);
}
function speakAr(text){
  if (!("speechSynthesis" in window)){ markNoArVoice(); return; }
  const v = arVoice();
  if (!v){ markNoArVoice(); return; }
  try{
    const u = new SpeechSynthesisUtterance(String(text).slice(0, 4000));
    u.lang = v.lang || "ar-EG";
    u.rate = 0.9; u.pitch = 1;
    u.voice = v;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }catch(e){ markNoArVoice(); }
}
async function renderStory(){
  const body = document.getElementById("storybody");
  const sel = document.getElementById("story-ses");
  const say = document.getElementById("story-say");
  if (!body || !sel) return;
  const sessions = storySessions();
  if (!storyPick || sessions.indexOf(storyPick) < 0) storyPick = sessions[0] || null;
  sel.innerHTML = sessions.map(x => '<option value="' + x + '"' + (x === storyPick ? " selected" : "") + '>Session ' + String(x).replace(/^s/i, "") + '</option>').join("");
  if (!sel._bound){
    sel._bound = true;
    sel.addEventListener("change", e => { storyPick = e.target.value; renderStory(); });
  }
  body.innerHTML = '<div class="storywait">… بجيب الحكاية</div>';
  const list = await loadStories();
  const item = list.filter(x => x && String(x.session) === String(storyPick))[0];
  if (!item || !item.story){
    body.innerHTML = '<div class="storyempty">الحكاية جاية</div>';
    if (say) say.disabled = true;
    return;
  }
  const paras = String(item.story).split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);
  body.innerHTML = '<div class="storytitle">' + esc(item.title || ("Session " + String(storyPick).replace(/^s/i, ""))) + '</div>' +
    '<div class="storytxt">' + paras.map(t => '<p>' + esc(t) + '</p>').join("") + '</div>';
  if (say){
    const note = document.getElementById("story-voice-note");
    if (note) note.remove();
    say.disabled = false;
    say.onclick = () => speakAr((item.title ? item.title + ". " : "") + paras.join(" "));
    if (!arVoice()){
      waitVoices().then(vs => {
        if (!(vs || []).some(x => /^ar/i.test(x.lang || ""))) markNoArVoice();
      });
    }
  }
}

/* ---------- drill setup ---------- */
let drillTopic = null;
let drillOrd = localStorage.getItem("vb_drill_order") || "seq";
function setDrillOrd(v){
  drillOrd = v;
  document.querySelectorAll("#dr-order .seg").forEach(b => b.classList.toggle("on", b.dataset.ord === v));
}
document.addEventListener("click", e => {
  const d = e.target.closest("[data-drill]");
  if (!d) return;
  const tid = d.dataset.drill;
  const n = topicItems(tid).length;
  if (!n){ toast("مفيش أسئلة في الجزء ده"); return; }
  drillTopic = tid;
  const t = topics().filter(x => x.id === tid)[0];
  $("#dr-title").textContent = "دريل " + Math.min(10, n) + " أسئلة";
  $("#dr-sub").textContent = t ? t.name + " · " + n + " سؤال في المجموعة" : "";
  setDrillOrd(drillOrd);
  $("#drillsetup").hidden = false;
});
document.addEventListener("click", e => {
  const b = e.target.closest("#dr-order .seg");
  if (!b) return;
  setDrillOrd(b.dataset.ord);
  localStorage.setItem("vb_drill_order", drillOrd);
});
$("#dr-cancel").addEventListener("click", () => { $("#drillsetup").hidden = true; });
$("#dr-start").addEventListener("click", () => {
  if (!drillTopic) return;
  const pool = topicItems(drillTopic).slice();
  if (!pool.length) return;
  if (drillOrd === "rand") shuffleArr(pool);
  const qs = pool.slice(0, Math.min(10, pool.length));
  const t = topics().filter(x => x.id === drillTopic)[0];
  $("#drillsetup").hidden = true;
  startExamPool(qs, Math.max(5, qs.length), t ? t.name : "دريل", {noShuffle: drillOrd === "seq"});
});
$("#ex-start").addEventListener("click", () => {
  startExam($("#ex-part").value, $("#ex-topic").value, Number($("#ex-count").value), Number($("#ex-min").value));
});

function itemById(id){
  for (let i = 0; i < SUBJECTS.length; i++){
    const tb = DATA[SUBJECTS[i].id].tabs;
    for (let j = 0; j < tb.length; j++){
      const f = tb[j].items.filter(x => x.id === id)[0];
      if (f) return f;
    }
  }
  return null;
}
function startExam(pid, tid, want, mins){
  let pool = (pid === "all" ? items() : partItems(pid)).slice();
  if (tid && tid !== "all") pool = pool.filter(it => it.tp === tid);
  if (!pool.length) return;
  shuffleArr(pool);
  const t = tid && tid !== "all" ? topics().filter(x => x.id === tid)[0] : null;
  const p = pid !== "all" ? parts().filter(x => x.id === pid)[0] : null;
  const label = t ? t.name : (p ? p.name : "كل الأقسام");
  startExamPool(pool.slice(0, Math.min(want, pool.length)), mins, label);
}
function startExamPool(pool, mins, label, opts){
  const qs = pool.slice();
  if (!qs.length) return;
  if (!(opts && opts.noShuffle)) shuffleArr(qs);
  if (exam && exam.timer) clearInterval(exam.timer);
  exam = {qs:qs, i:0, ans:{}, left:mins*60, mins:mins, timer:null, over:false, label:label || "امتحان"};
  lastCfg = {ids:qs.map(x => x.id), mins:mins, label:label || "امتحان"};
  const lbl = document.getElementById("ex-lbl");
  if (lbl) lbl.textContent = exam.label;
  $("#examsetup").hidden = true;
  const el = document.getElementById("exammode");
  el.hidden = false; el.scrollTop = 0;
  document.querySelector(".exfoot").style.display = "flex";
  document.body.style.overflow = "hidden";
  paintExam();
  exam.timer = setInterval(tickExam, 1000);
}
function tickExam(){
  if (!exam || exam.over) return;
  exam.left--;
  const t = document.getElementById("ex-time");
  if (t){ t.textContent = fmtT(exam.left); t.classList.toggle("low", exam.left <= 60); }
  if (exam.left <= 0) finishExam();
}
function paintExam(){
  const it = exam.qs[exam.i];
  document.getElementById("ex-count-lbl").textContent = (exam.i+1) + " / " + exam.qs.length;
  const t = document.getElementById("ex-time");
  t.textContent = fmtT(exam.left); t.classList.toggle("low", exam.left <= 60);
  document.getElementById("ex-progress").style.width = (((exam.i+1)/exam.qs.length)*100) + "%";
  const a = exam.ans[it.id];
  let h = '<div class="exq"><div class="exmeta"><span class="badge ' + it.t + '">' + TYPES[it.t] + '</span>' +
    (it.src ? '<span class="exsrc">' + esc(it.src) + '</span>' : '') + '</div>' +
    '<div class="exqtxt">' + esc(it.q) + '</div>';
  if (it.t === "T") h += '<div class="exopts">' + ["True","False"].map((o,i) =>
      '<button class="exopt' + (a === i ? " on" : "") + '" data-i="' + i + '" type="button">' + o + '</button>').join("") + '</div>';
  else if (it.t === "M") h += '<div class="exopts">' + it.opts.map((o,i) =>
      '<button class="exopt' + (a === i ? " on" : "") + '" data-i="' + i + '" type="button">' + esc(o) + '</button>').join("") + '</div>';
  else if (it.t === "F") h += '<input class="exfill" id="exfill" type="text" placeholder="type the answer" autocomplete="off" value="' + esc(a || "") + '">';
  else h += '<textarea class="exessay" id="exessay" rows="4" placeholder="Write your answer" autocomplete="off">' + esc(a || "") + '</textarea>';
  h += '</div>';
  document.getElementById("exbody").innerHTML = h;
  document.getElementById("ex-next").textContent = exam.i === exam.qs.length-1 ? "Finish" : "Next";
  document.getElementById("ex-prev").disabled = exam.i === 0;
}
document.getElementById("exbody").addEventListener("click", e => {
  if (!exam || exam.over) return;
  const b = e.target.closest(".exopt");
  if (!b) return;
  exam.ans[exam.qs[exam.i].id] = Number(b.dataset.i);
  paintExam();
});
document.getElementById("exbody").addEventListener("input", e => {
  if (!exam || exam.over) return;
  if (e.target.id === "exfill" || e.target.id === "exessay") exam.ans[exam.qs[exam.i].id] = e.target.value;
});
document.getElementById("ex-prev").addEventListener("click", () => { if (exam && exam.i > 0){ exam.i--; paintExam(); } });
document.getElementById("ex-next").addEventListener("click", () => {
  if (!exam) return;
  if (exam.i === exam.qs.length - 1){ finishExam(); return; }
  exam.i++; paintExam();
});
document.getElementById("ex-quit").addEventListener("click", () => { if (exam) closeExam(); });
function closeExam(){
  if (exam && exam.timer) clearInterval(exam.timer);
  exam = null;
  document.getElementById("exammode").hidden = true;
  document.body.style.overflow = "";
  if (stab === "train" || stab === "exams"){
    if (filter === "wrong" || filter === "unanswered") rerender();
    else { applyMarks(); paintStats(); rebuildHeads(); buildPartOptions(); }
  }
  if (stab === "report") renderReport();
}
function recordExamAnswers(){
  if (!exam) return false;
  const st = S();
  let changed = false;
  exam.qs.forEach(it => {
    const a = exam.ans[it.id];
    if (a === undefined || a === null || a === "") return;
    const r = st[it.id] || {};
    if (it.t === "F"){
      const v = String(a).trim();
      if (!v) return;
      r.v = v;
    } else if (it.t === "E"){
      r.v = String(a);
    } else {
      r.p = a;
    }
    st[it.id] = r; changed = true;
  });
  if (changed) save();
  return changed;
}
function finishExam(){
  if (!exam || exam.over) return;
  exam.over = true;
  if (exam.timer) clearInterval(exam.timer);
  recordExamAnswers();
  const used = exam.mins*60 - Math.max(0, exam.left);
  const rows = exam.qs.map(it => {
    const a = exam.ans[it.id];
    if (it.t === "T" || it.t === "M"){
      const right = it.t === "T" ? (it.c === 0 ? "True" : "False") : it.opts[it.c];
      const yours = (a === undefined || a === null || a === "") ? "—" : (it.t === "T" ? (a === 0 ? "True" : "False") : it.opts[a]);
      return {it:it, ok: a === it.c, yours: yours, right: right};
    }
    if (it.t === "F"){
      const yours = String(a || "").trim() || "—";
      const ok = yours !== "—" && [it.a].concat(it.alt || []).map(norm).indexOf(norm(yours)) !== -1;
      return {it:it, ok: ok, yours: yours, right: it.a};
    }
    return {it:it, ok: null, yours: String(a || "").trim() || "—", right: it.a};
  });
  const graded = rows.filter(r => r.ok !== null);
  const rightN = graded.filter(r => r.ok).length;
  const pct = graded.length ? Math.round(rightN / graded.length * 100) : 0;
  const essays = rows.length - graded.length;
  let h = '<div class="exres"><div class="exscore"><div class="big">' + rightN + ' / ' + graded.length + '</div>' +
    '<div class="sub">' + pct + '% · الوقت المستخدم ' + fmtT(used) + (essays ? ' · ' + essays + ' سؤال مقالي بيتصحح يدوي' : '') + '</div></div>' +
    '<div class="exq" style="padding:12px"><div style="font-weight:800;color:var(--gold);margin-bottom:4px">التصحيح بالشرح</div>';
  rows.forEach((r, i) => {
    const cls = r.ok === null ? "essay" : (r.ok ? "ok" : "no");
    h += '<div class="exrow ' + cls + '"><div class="rq">' + (i+1) + '. ' + esc(r.it.q) + '</div>' +
      (r.ok === null
        ? '<div class="rx">إجابتك: ' + esc(r.yours) + '</div><div class="ra">الإجابة النموذجية: ' + esc(r.right) + '</div>'
        : '<div class="' + (r.ok ? 'ra' : 'ry') + '">إجابتك: ' + esc(r.yours) + (r.ok ? ' ✓' : ' ✗') + '</div>' +
          (r.ok ? '' : '<div class="ra">الإجابة الصحيحة: ' + esc(r.right) + '</div>')) +
      (r.it.e ? '<div class="rx">' + esc(r.it.e) + '</div>' : '') +
      (r.it.eAr ? '<div class="xar">' + esc(r.it.eAr) + '</div>' : '') + '</div>';
  });
  h += '</div><div class="rmrow" style="margin:12px 0 0">' +
    '<button class="rmbtn" id="ex-retake" type="button">امتحان تاني</button>' +
    '<button class="rmbtn rmghost" id="ex-done" type="button">قفل</button></div></div>';
  document.getElementById("exbody").innerHTML = h;
  document.querySelector(".exfoot").style.display = "none";
  const t = document.getElementById("ex-time");
  t.textContent = fmtT(used); t.classList.remove("low");
  document.getElementById("ex-progress").style.width = "100%";
  const el = document.getElementById("exammode"); el.scrollTop = 0;
  document.getElementById("ex-retake").addEventListener("click", () => {
  const c = lastCfg; if (!c) { closeExam(); return; }
  const pool = c.ids.map(itemById).filter(Boolean);
  closeExam(); startExamPool(pool, c.mins, c.label);
});
  document.getElementById("ex-done").addEventListener("click", closeExam);
}

/* boot */
migrateResetIds();
renderHome();
setView("home");
$("#subj-title").textContent = "المواد";
$("#subj-sub").textContent = "اختار المادة اللي عايز تذاكرها";
buildPartOptions(); buildTopicOptions(); buildScope(); renderChunk();
/* reopen where the user was after a refresh */
(function reopenLast(){
  let last = null;
  try{ last = localStorage.getItem("vb_last_subject"); }catch(e){ last = null; }
  if (!last || !DATA[last]) return;
  let st = null;
  try{ st = JSON.parse(localStorage.getItem(UI_PREFIX + last) || "null"); }catch(e){ st = null; }
  if (!st) return;
  openSubject(last, true);
  restoreUI();
})();
})();
