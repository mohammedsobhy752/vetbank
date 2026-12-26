(function(){
"use strict";
const $ = s => document.querySelector(s);
const DATA = window.DATA;
const PAGE = 40;
const TYPES = {T:"True/False", M:"Multiple choice", F:"Completion"};
const LEC = {"1":"Lecture 1","2":"Lecture 2","3":"Lecture 3","4":"Lecture 4","5":"Lecture 5"};
let bank = "file";
let filter = "all";
let partFilter = "all";
let rendered = 0;
let scope = [];

function stKey(b){ return "vb_" + b + "_v1"; }
const state = {};
["file","train"].forEach(b => {
  try { state[b] = JSON.parse(localStorage.getItem(stKey(b)) || "{}"); }
  catch(e){ state[b] = {}; }
});
function save(){ try { localStorage.setItem(stKey(bank), JSON.stringify(state[bank])); } catch(e){} }
const S = () => state[bank];
const items = () => DATA[bank].items;
const parts = () => DATA[bank].parts;

function norm(s){
  return String(s||"").toLowerCase().trim()
    .replace(/^[\-\s]+/,"").replace(/[\s]+$/,"")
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
    const want = [it.a].concat(it.alt||[]).map(norm);
    return want.indexOf(norm(r.v)) !== -1;
  }
  return r.p === it.c;
}
function partItems(pid){ return items().filter(it => it.p === pid); }
function partDone(pid){ const arr = partItems(pid); return arr.length > 0 && arr.every(isAnswered); }

function stats(){
  const arr = items();
  let done = 0, right = 0;
  arr.forEach(it => { if (isAnswered(it)) { done++; if (isRight(it)) right++; } });
  return {total: arr.length, done: done, right: right, wrong: done - right, left: arr.length - done};
}
function paintStats(){
  const s = stats();
  $("#s-total").textContent = s.total;
  $("#s-done").textContent = s.done;
  $("#s-right").textContent = s.right;
  $("#s-wrong").textContent = s.wrong;
  $("#s-left").textContent = s.left;
}

function buildPartOptions(){
  const sel = $("#partsel");
  const cur = partFilter;
  sel.innerHTML = '<option value="all">All parts</option>' +
    parts().map(p => {
      const arr = partItems(p.id);
      const done = arr.filter(isAnswered).length;
      const label = (bank === "train" && LEC[p.lec] ? LEC[p.lec] + " · " : "") + p.name + " (" + done + "/" + arr.length + ")";
      return '<option value="' + p.id + '">' + esc(label) + '</option>';
    }).join("");
  sel.value = parts().some(p => p.id === cur) ? cur : "all";
  partFilter = sel.value;
}
function esc(s){ return String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }

function buildScope(){
  const pf = partFilter;
  scope = items().filter(it => {
    if (pf !== "all" && it.p !== pf) return false;
    if (filter === "wrong") return isAnswered(it) && !isRight(it);
    if (filter === "unanswered") return !isAnswered(it);
    return true;
  });
}

function partHead(pid){
  const p = parts().filter(x => x.id === pid)[0];
  const arr = partItems(pid);
  const done = arr.filter(isAnswered).length;
  const d = document.createElement("div");
  d.className = "parthead";
  d.dataset.pid = pid;
  const label = (bank === "train" && LEC[p.lec] ? LEC[p.lec] + " · " : "") + (p.sub || "");
  d.innerHTML = '<span class="pcheck' + (partDone(pid) ? " done" : "") + '">' + (partDone(pid) ? "✓" : "○") + '</span>' +
    '<span class="pn">' + esc(p.name) + '</span>' +
    '<span class="pl">' + esc(label) + (label ? " · " : "") + done + "/" + arr.length + '</span>';
  return d;
}

function card(it, num){
  const d = document.createElement("div");
  d.className = "q";
  d.dataset.id = it.id;
  let body = '<div class="qhead"><span class="num">' + num + '</span>' +
    '<span class="badge ' + it.t + '">' + TYPES[it.t] + '</span>' +
    '<div class="qmain"><div class="qtxt">' + esc(it.q) + '</div>' +
    (it.t === "T"
      ? '<div class="tfrow"><button class="tf" type="button" data-v="0">True</button><button class="tf" type="button" data-v="1">False</button></div>'
      : it.t === "M" ? '' : '<button class="reveal" type="button">Show answer</button>') +
    '</div></div>';
  if (it.exams){
    body += '<div class="examrow">' + esc(it.exams) + '</div>';
  }
  if (it.t === "M"){
    body += '<div class="optwrap"><div class="opts">' +
      it.opts.map((o,i) => '<button class="opt" type="button" data-i="' + i + '">' + esc(o) + '</button>').join("") +
      '</div></div>';
  }
  if (it.t === "F"){
    body += '<div class="optwrap"><input class="blankin" type="text" placeholder="type the answer" autocomplete="off" autocapitalize="off" spellcheck="false"></div>';
  }
  let answer;
  if (it.t === "F") answer = esc(it.a);
  else answer = esc(it.opts[it.c]);
  body += '<div class="ans"><div class="lbl">Answer</div><div class="atxt">' + answer + '</div>' +
    (it.e ? '<div class="full">' + esc(it.e) + '</div>' : '') + '</div>';
  d.innerHTML = body;
  return d;
}

function renderChunk(){
  const list = $("#list");
  const end = Math.min(rendered + PAGE, scope.length);
  let cur = rendered > 0 ? scope[rendered - 1].p : null;
  const frag = document.createDocumentFragment();
  for (let i = rendered; i < end; i++){
    const it = scope[i];
    if (it.p !== cur){ frag.appendChild(partHead(it.p)); cur = it.p; }
    frag.appendChild(card(it, items().indexOf(it) + 1));
  }
  rendered = end;
  const old = document.getElementById("more");
  if (old) old.remove();
  list.appendChild(frag);
  applyMarks();
  $("#empty").style.display = scope.length ? "none" : "block";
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
  if (filter === "all" && partFilter === "all"){ n.className = "scopenote"; n.textContent = ""; return; }
  const pname = partFilter === "all" ? "All parts" : parts().filter(p => p.id === partFilter)[0].name;
  n.className = "scopenote on";
  n.innerHTML = "<b>" + esc(pname) + "</b> · " + scope.length + " questions";
}

function paintCard(d){
  const it = items().filter(x => x.id === d.dataset.id)[0];
  const r = S()[it.id];
  const answered = isAnswered(it);
  const right = isRight(it);
  d.classList.toggle("mk-right", answered && right);
  d.classList.toggle("mk-wrong", answered && !right);
  if (it.t === "T"){
    d.querySelectorAll(".tf").forEach(b => {
      const v = Number(b.dataset.v);
      b.classList.remove("on","good","bad","rightans");
      if (r && r.p === v){ b.classList.add("on", v === it.c ? "good" : "bad"); }
      if (answered && v === it.c && !(r && r.p === v)) b.classList.add("rightans");
    });
  }
  if (it.t === "M"){
    d.querySelectorAll(".opt").forEach((b,i) => {
      b.classList.remove("on","good","bad","rightans");
      if (r && r.p === i){ b.classList.add("on", i === it.c ? "good" : "bad"); }
      if (answered && i === it.c && !(r && r.p === i)) b.classList.add("rightans");
    });
  }
  if (it.t === "F"){
    const inp = d.querySelector(".blankin");
    if (inp && document.activeElement !== inp) inp.value = (r && r.v) || "";
    if (inp){ inp.classList.toggle("good", answered && right); inp.classList.toggle("bad", answered && !right); }
  }
}
function applyMarks(){
  document.querySelectorAll("#list .q").forEach(paintCard);
  paintStats();
  document.querySelectorAll("#list .parthead").forEach((h,i)=>{});
  rebuildHeads();
}
function rebuildHeads(){
  // refresh ✓ marks and counts on part heads already in the DOM
  const heads = document.querySelectorAll("#list .parthead");
  heads.forEach(h => {
    const pid = h.dataset.pid;
    const p = parts().filter(x => x.id === pid)[0];
    if (!p) return;
    const arr = partItems(pid);
    const done = arr.filter(isAnswered).length;
    const chk = h.querySelector(".pcheck");
    chk.textContent = partDone(pid) ? "✓" : "○";
    chk.classList.toggle("done", partDone(pid));
    const pl = h.querySelector(".pl");
    const label = (bank === "train" && LEC[p.lec] ? LEC[p.lec] + " · " : "") + (p.sub || "");
    pl.textContent = label + (label ? " · " : "") + done + "/" + arr.length;
  });
}

function answer(it, val){
  if (it.t === "F"){
    const v = String(val || "").trim();
    if (!v) return;
    S()[it.id] = {v: v};
  } else {
    if (S()[it.id] && S()[it.id].p !== undefined && S()[it.id].p !== null) {
      // allow changing the answer? keep first answer (like an exam) — no: allow re-tap
      S()[it.id] = {p: val};
    } else {
      S()[it.id] = {p: val};
    }
  }
  save();
  const d = document.querySelector('#list .q[data-id="' + it.id + '"]');
  if (d){
    paintCard(d);
    d.classList.add("open");   // the answer and the explanation show after answering
  }
  paintStats();
  rebuildHeads();
  buildPartOptions();
}

function reset(pid){
  const s = S();
  const target = pid === "all" ? items() : partItems(pid);
  target.forEach(it => { delete s[it.id]; });
  save();
  rerender();
  toast(pid === "all" ? "All answers reset" : "This part reset");
}

function rerender(){
  $("#list").innerHTML = "";
  rendered = 0;
  buildScope();
  buildPartOptions();
  renderChunk();
}

function toast(m){
  const t = $("#toast");
  t.textContent = m; t.classList.add("show");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 1600);
}

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const q = e.target.closest("#list .q");
  if (q){
    const it = items().filter(x => x.id === q.dataset.id)[0];
    if (!it) return;
    const tf = e.target.closest(".tf");
    if (tf){ answer(it, Number(tf.dataset.v)); return; }
    const opt = e.target.closest(".opt");
    if (opt){ answer(it, Number(opt.dataset.i)); return; }
    const rv = e.target.closest(".reveal");
    if (rv){
      const open = q.classList.toggle("open");
      rv.textContent = open ? "Hide answer" : "Show answer";
      return;
    }
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.classList && e.target.classList.contains("blankin")){
    const q = e.target.closest(".q");
    const it = items().filter(x => x.id === q.dataset.id)[0];
    answer(it, e.target.value);
    e.target.blur();
  }
});
document.addEventListener("change", e => {
  if (e.target.classList && e.target.classList.contains("blankin")){
    const q = e.target.closest(".q");
    const it = items().filter(x => x.id === q.dataset.id)[0];
    answer(it, e.target.value);
  }
});

function setBank(b){
  bank = b;
  rendered = 0;
  $("#list").innerHTML = "";
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", t.dataset.bank === b));
  partFilter = "all";
  filter = "all";
  document.querySelectorAll(".chip[data-filter]").forEach(c => c.classList.toggle("on", c.dataset.filter === "all"));
  buildScope(); buildPartOptions(); renderChunk();
}
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => setBank(t.dataset.bank)));
document.querySelectorAll(".chip[data-filter]").forEach(c => c.addEventListener("click", () => {
  filter = c.dataset.filter;
  document.querySelectorAll(".chip[data-filter]").forEach(x => x.classList.toggle("on", x === c));
  rerender();
}));
$("#partsel").addEventListener("change", e => { partFilter = e.target.value; rerender(); });

/* reset modal */
let resetTarget = "all";
$("#btn-reset").addEventListener("click", () => {
  $("#resetmodal").hidden = false;
  $("#rm-step1").hidden = false;
  $("#rm-step2").hidden = true;
  const p = partFilter === "all" ? null : parts().filter(x => x.id === partFilter)[0];
  const pickPart = $("#rm-pick-part");
  if (p){ pickPart.hidden = false; pickPart.textContent = "Only this part — " + p.name; }
  else pickPart.hidden = true;
  $("#rm-pick-all").textContent = "All parts — the whole tab (" + items().length + " questions)";
});
$("#rm-pick-part").addEventListener("click", () => { resetTarget = partFilter; askConfirm(); });
$("#rm-pick-all").addEventListener("click", () => { resetTarget = "all"; askConfirm(); });
function askConfirm(){
  $("#rm-step1").hidden = true;
  $("#rm-step2").hidden = false;
  const p = resetTarget === "all" ? null : parts().filter(x => x.id === resetTarget)[0];
  const n = resetTarget === "all" ? items().length : partItems(resetTarget).length;
  $("#rm-confirmtext").textContent = "Reset " + n + " questions" + (p ? " in " + p.name : " — the whole tab") + "?";
}
$("#rm-yes").addEventListener("click", () => { $("#resetmodal").hidden = true; reset(resetTarget); });
$("#rm-no").addEventListener("click", () => { $("#resetmodal").hidden = true; });
$("#rm-cancel1").addEventListener("click", () => { $("#resetmodal").hidden = true; });


/* ---------- sync between devices (no account) ---------- */
function b64e(str){ return btoa(unescape(encodeURIComponent(str))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""); }
function b64d(str){ return decodeURIComponent(escape(atob(str.replace(/-/g,"+").replace(/_/g,"/")))); }
function encodeProgress(){
  const parts = ["v1"];
  ["file","train"].forEach(b => {
    const recs = state[b]; const list = [];
    Object.keys(recs).forEach(id => {
      const r = recs[id] || {};
      let v = "";
      if (r.p !== undefined && r.p !== null) v = String(r.p);
      else if (r.v) v = "s" + encodeURIComponent(r.v);
      if (v) list.push(id + "=" + v);
    });
    parts.push(b); parts.push(list.join(","));
  });
  return b64e(parts.join("|"));
}
function decodeProgress(code){
  let c = String(code || "").trim();
  const i = c.indexOf("#p=");
  if (i >= 0) c = c.slice(i + 3);
  const raw = b64d(c);
  const parts = raw.split("|");
  if (parts[0] !== "v1") throw new Error("bad code");
  let n = 0;
  for (let k = 1; k + 1 < parts.length; k += 2){
    const b = parts[k], list = parts[k+1];
    if (!state[b]) continue;
    if (!list) continue;
    list.split(",").forEach(pair => {
      const eq = pair.indexOf("=");
      if (eq < 1) return;
      const id = pair.slice(0, eq), v = pair.slice(eq + 1);
      if (!v) return;
      if (v.charAt(0) === "s") state[b][id] = {v: decodeURIComponent(v.slice(1))};
      else state[b][id] = {p: Number(v)};
      n++;
    });
  }
  return n;
}
function syncLink(){
  return location.origin + location.pathname + "#p=" + encodeProgress();
}
function openSync(){
  const box = $("#syncmodal");
  box.hidden = false;
  $("#synclink").value = syncLink();
  const total = ["file","train"].reduce((a,b)=>a + Object.keys(state[b]).length, 0);
  $("#syncinfo").textContent = total + " answered on this device. Copy the link and open it on the other device.";
  $("#syncpaste").value = "";
}
$("#btn-sync").addEventListener("click", openSync);
$("#sync-close").addEventListener("click", () => { $("#syncmodal").hidden = true; });
$("#sync-copy").addEventListener("click", () => {
  const f = $("#synclink");
  f.select(); f.setSelectionRange(0, f.value.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch(e){}
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(f.value).then(()=>toast("Link copied")).catch(()=>toast(ok ? "Link copied" : "Copy it manually"));
  } else toast(ok ? "Link copied" : "Copy it manually");
});
$("#sync-load").addEventListener("click", () => {
  try {
    const n = decodeProgress($("#syncpaste").value);
    ["file","train"].forEach(b => { try { localStorage.setItem(stKey(b), JSON.stringify(state[b])); } catch(e){} });
    $("#syncmodal").hidden = true;
    rerender();
    toast("Loaded " + n + " answers");
  } catch(e){ toast("That link or code is not valid"); }
});

/* boot: a link carrying progress */
(function(){
  if (location.hash.indexOf("#p=") === 0){
    try {
      const n = decodeProgress(location.hash);
      ["file","train"].forEach(b => { try { localStorage.setItem(stKey(b), JSON.stringify(state[b])); } catch(e){} });
      history.replaceState(null, "", location.pathname + location.search);
      setTimeout(() => toast("Loaded " + n + " answers from the link"), 400);
    } catch(e){}
  }
})();

/* boot */
setBank("file");
})();
