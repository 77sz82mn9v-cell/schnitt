// SCHNITT · Schnittmuster-Archiv
// Inhalte kommen aus data.json (pflegt Claude im Repo). Nähstatus, Material-Haken und eigene Fotos
// speichert nur dieses Gerät (localStorage / IndexedDB).
'use strict';
{
const $ = s => document.querySelector(s);
const ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ESC[c]);
const okSrc = v => typeof v === 'string' && v.length < 300 && /^[A-Za-z0-9_][A-Za-z0-9_\-./]*$/.test(v) && !v.includes('..') && !v.includes('//');
const okDoc = v => typeof v === 'string' && /^[A-Za-z0-9_.~:@+-]{1,200}$/.test(v) && v !== '.' && v !== '..';
const slugOk = v => typeof v === 'string' && /^[a-z0-9-]{1,60}$/.test(v);
const okKey = v => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v);
const arr = v => Array.isArray(v) ? v : [];
const dateDe = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
const toNum = v => typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.'));
const num = v => { const n = toNum(v); return Number.isFinite(n) ? String(n).replace('.', ',') : '–'; };
const plus = v => { const n = toNum(v); return Number.isFinite(n) ? (n > 0 ? '+' : n < 0 ? '−' : '±') + String(Math.abs(n)).replace('.', ',') : '–'; };
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const FNAME = /^[^\\/:*?"<>|\u0000-\u001f]{1,200}\.(pdf|png|jpe?g|webp|zip)$/i;
const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const RENDER_W = 1400;
const LS_PROG = 'schnitt.progress.v1';
const LS_HINT = 'schnitt.installHint.v1';
const FILES_CACHE = 'schnitt-files';
const STEPS = [
  {label: 'Geplant'},
  {label: 'Papierschnitt fertig', hint: 'gedruckt, geklebt, ausgeschnitten'},
  {label: 'Zugeschnitten', hint: 'Stoff gewaschen und geschnitten'},
  {label: 'Am Nähen'},
  {label: 'Fertig'}
];
const LAST = STEPS.length - 1;

const svg = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const I_DOWN = svg('<path d="M10 3v11M5 9.5l5 5 5-5M4 17.5h12" fill="none" stroke="currentColor" stroke-width="1.6"/>');
const I_EYE = svg('<path d="M1.5 10S4.8 4.2 10 4.2 18.5 10 18.5 10 15.2 15.8 10 15.8 1.5 10 1.5 10z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="2.7" fill="none" stroke="currentColor" stroke-width="1.5"/>');
const I_RIGHT = svg('<path d="M3 10h13M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/>');
const I_ZIN = svg('<circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12.6 12.6L17.5 17.5M6 8.5h5M8.5 6v5" stroke="currentColor" stroke-width="1.6"/>');
const I_ZOUT = svg('<circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12.6 12.6L17.5 17.5M6 8.5h5" stroke="currentColor" stroke-width="1.6"/>');
const SQUARE = '<svg class="sq" viewBox="0 0 260 272" aria-hidden="true" fill="none" stroke="currentColor">'
  + '<rect x="50" y="10" width="200" height="200" stroke-width="2.5"/>'
  + '<path d="M50 110h200M150 10v200" stroke-width="1" stroke-dasharray="4 6" opacity=".5"/>'
  + '<path d="M50 234h200M50 227v14M250 227v14M26 10v200M19 10h14M19 210h14" stroke-width="1.5"/>'
  + '<g fill="currentColor" stroke="none" style="font:500 15px var(--sans)" text-anchor="middle">'
  + '<text x="150" y="264">10 cm</text><text transform="translate(12 110) rotate(-90)">10 cm</text></g></svg>';
const HINT = '<p class="hint">Drucken immer in Originalgröße (100 %). Danach das 10-cm-Quadrat nachmessen.</p>';

let items = [], wis = [], masse = [], loaded = false, target = null, tt = 0;
let view = '', ovScroll = 0, query = '', filt = 'alle';
const prog = new Map(), photos = new Map(), cache = new Map();
const V = {file: null, doc: null, io: null, urls: [], token: 0, opener: null};
let chain = Promise.resolve();
let pdfjsP = null;

function toast(t) {
  const el = $('#toast');
  el.textContent = t;
  el.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => el.classList.remove('on'), 3800);
}

function showState(t, small) {
  const s = $('#state');
  s.hidden = !t;
  s.innerHTML = t ? esc(t) + (small ? `<small>${esc(small)}</small>` : '') : '';
}

// ---------- gespeichert auf diesem Gerät ----------
function loadProg() {
  prog.clear();
  try {
    const o = JSON.parse(localStorage.getItem(LS_PROG) || '{}');
    if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (okDoc(k) && v && typeof v === 'object') prog.set(k, v);
  } catch (e) {}
}

function saveProg() {
  try { localStorage.setItem(LS_PROG, JSON.stringify(Object.fromEntries(prog))); }
  catch (e) { toast('Das konnte nicht gespeichert werden. Ist der Speicher voll?'); }
}

const photoDB = (() => {
  let p = null;
  const open = () => p || (p = new Promise((res, rej) => {
    const r = indexedDB.open('schnitt', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', {keyPath: 'id'});
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }).catch(e => { p = null; throw e; }));
  const run = (mode, fn) => open().then(d => new Promise((res, rej) => {
    const t = d.transaction('photos', mode), q = fn(t.objectStore('photos'));
    t.oncomplete = () => res(q ? q.result : undefined);
    t.onerror = t.onabort = () => rej(t.error);
  }));
  return {
    all: () => run('readonly', s => s.getAll()),
    put: rec => run('readwrite', s => s.put(rec)),
    del: id => run('readwrite', s => s.delete(id))
  };
})();

async function loadPhotos() {
  try {
    for (const r of arr(await photoDB.all())) {
      if (r && okDoc(r.id) && r.blob instanceof Blob) photos.set(r.id, URL.createObjectURL(r.blob));
    }
  } catch (e) {}
}

// ---------- Darstellung ----------
const archive = () => items.filter(p => p.section !== 'werkzeug');
const isPdf = f => /\.pdf$/i.test((f && (f.name || f.src)) || '');
const hasPdf = p => arr(p.files).some(isPdf);
const noImg = p => `<div class="noimg">${esc(String(p.title || '?').charAt(0))}</div>`;
const imgOf = p => photos.get(p.id) || (okSrc(p.image) ? p.image : '');

function progOf(id) {
  const d = prog.get(id) || {};
  const step = Number.isInteger(d.step) && d.step >= 0 && d.step <= LAST ? d.step : 0;
  const dates = STEPS.map((_, i) => typeof arr(d.dates)[i] === 'string' ? d.dates[i] : '');
  return {step, dates, have: arr(d.have).filter(k => typeof k === 'string')};
}

function kick(p, withNr, withTag) {
  const nr = withNr && Number.isFinite(p.nr) ? `<b>Nr. ${esc(p.nr)}</b>` : '';
  const rev = Number(p.rev) > 1 ? `<span class="rev">Fassung ${esc(p.rev)}</span>` : '';
  const st = withTag ? progOf(p.id).step : 0;
  const tag = st > 0 ? `<span class="tag${st === LAST ? ' ok' : ''}">${STEPS[st].label}</span>` : '';
  return `<p class="kick">${nr}${p.kind ? `<span>${esc(p.kind)}</span>` : ''}${rev}${dateDe(p.date) ? `<span>${dateDe(p.date)}</span>` : ''}${tag}</p>`;
}

function fileHtml(p, f, i, o) {
  if (!f || !okSrc(f.src)) return '';
  const data = `data-id="${esc(p.id)}" data-i="${i}"${o == null ? '' : ` data-o="${o}"`}`;
  return `<div class="file"><b>${esc(f.label || 'Datei')}</b>${f.note ? `<small>${esc(f.note)}</small>` : ''}`
    + `<div class="fa"><button class="act${o == null && i === 0 ? ' main' : ''}" type="button" data-act="view" ${data}>${I_EYE}Ansehen</button>`
    + `<button class="act" type="button" data-act="dl" ${data}>${I_DOWN}Herunterladen</button></div></div>`;
}

const filesHtml = (p, list, o) => `<div class="files">${arr(list).map((f, i) => fileHtml(p, f, i, o)).join('')}</div>`;

function rowHtml(p) {
  const src = imgOf(p);
  const img = src ? `<img src="${esc(src)}" alt="" loading="lazy">` : noImg(p);
  const inner = `<figure class="rthumb">${img}</figure><div class="rt">${kick(p, true, true)}<h3>${esc(p.title)}</h3>`
    + (p.fit ? `<p class="fit">${esc(p.fit)}</p>` : '')
    + `<span class="open">Öffnen ${I_RIGHT}</span></div>`;
  return slugOk(p.id) ? `<a class="row" href="#teil-${p.id}">${inner}</a>` : `<div class="row">${inner}</div>`;
}

function wRow(w) {
  const id = esc(w.id);
  return `<div class="row wrow" data-act="view" data-w="${id}"><figure class="rthumb wide"><img src="${esc(w.image)}" alt="" loading="lazy"></figure>`
    + `<div class="rt"><p class="kick"><span>Wissen</span></p><h3>${esc(w.title)}</h3>${w.text ? `<p class="wt">${esc(w.text)}</p>` : ''}`
    + `<button class="open" type="button" data-act="view" data-w="${id}">${I_EYE}Ansehen</button></div></div>`;
}

function statusHtml(p) {
  return `<section><h3 class="bh">Nähstatus</h3><fieldset class="steps" data-pid="${esc(p.id)}"><legend class="sr">Nähstatus</legend>`
    + STEPS.map((s, i) => `<label class="step"><input type="radio" name="st" value="${i}" data-step data-pid="${esc(p.id)}"><span class="dot" aria-hidden="true"></span>`
      + `<span class="sl">${s.label}${s.hint ? `<small>${s.hint}</small>` : ''}</span><time></time></label>`).join('')
    + '</fieldset></section>';
}

function matHtml(p) {
  const list = arr(p.material).filter(m => m && okKey(m.id) && m.text);
  if (!list.length) return '';
  const groups = [];
  list.forEach(m => {
    const g = typeof m.group === 'string' ? m.group : '';
    let G = groups.find(x => x.g === g);
    if (!G) groups.push(G = {g, items: []});
    G.items.push(m);
  });
  return `<section class="mat" data-pid="${esc(p.id)}"><h3 class="bh">Material<small class="cnt"></small></h3><p class="bsub">Hak ab, was du schon hast.</p>`
    + groups.map(G => (G.g ? `<h4 class="mg">${esc(G.g)}</h4>` : '') + G.items.map(m =>
      `<label class="chk"><input type="checkbox" data-mat="${m.id}" data-pid="${esc(p.id)}"><span class="box" aria-hidden="true"></span>`
      + `<span class="ct"><b>${esc(m.text)}</b>${m.note ? `<small>${esc(m.note)}</small>` : ''}</span></label>`).join('')).join('')
    + '</section>';
}

function passHtml(p) {
  const list = arr(p.ease).filter(e => e && e.label);
  if (!list.length) return '';
  return `<section class="pass"><h3 class="bh">Passform</h3>${p.easeNote ? `<p class="bsub">${esc(p.easeNote)}</p>` : ''}`
    + '<table class="et"><thead><tr><th scope="col">Maß</th><th scope="col">Körper</th><th scope="col">Weite</th><th scope="col">Fertig</th></tr></thead><tbody>'
    + list.map(e => `<tr><th scope="row">${esc(e.label)}</th><td>${num(e.body)}</td><td>${plus(e.plus)}</td><td><b>${num(e.done)}</b></td></tr>`).join('')
    + `</tbody></table><p class="hint">Alle Angaben in cm. Weite heißt: so viel größer als dein Körper ist das fertige Teil.</p><a class="open" href="#masse">Meine Maße ${I_RIGHT}</a></section>`;
}

function olderHtml(p) {
  const list = arr(p.older).map((v, o) => ({v, o})).filter(x => x.v && arr(x.v.files).length);
  if (!list.length) return '';
  list.sort((a, b) => (toNum(b.v.rev) || 0) - (toNum(a.v.rev) || 0));
  return '<section><h3 class="bh">Frühere Fassungen</h3><p class="bsub">Bleiben hier gespeichert, falls du zurück willst.</p>'
    + list.map(({v, o}) => `<div class="ver"><p class="vh"><b>Fassung ${esc(v.rev ?? '?')}</b>${dateDe(v.date) ? `<span>${dateDe(v.date)}</span>` : ''}</p>`
      + (v.change ? `<p class="vc">${esc(v.change)}</p>` : '') + filesHtml(p, v.files, o) + '</div>').join('')
    + '</section>';
}

function detailHtml(p) {
  const facts = arr(p.facts);
  const rev = Number(p.rev);
  const src = imgOf(p), own = photos.has(p.id);
  const img = src ? `<img src="${esc(src)}" alt="${esc(p.title)}">` : noImg(p);
  const note = own ? 'Dein Foto · nur auf diesem Gerät' : p.imageNote;
  const over = `<figcaption class="over"><h2>${esc(p.title)}</h2>${note ? `<p class="cred">${esc(note)}</p>` : ''}</figcaption>`;
  const swaps = `<div class="swaps">${own ? `<button class="swap" type="button" data-orig="${esc(p.id)}">Original</button>` : ''}<button class="swap" type="button" data-swap="${esc(p.id)}">Bild ändern</button></div>`;
  const more = passHtml(p) + statusHtml(p) + matHtml(p) + olderHtml(p);
  return `<article class="cover"><figure class="pic">${img}${over}${swaps}</figure><div class="txt">${kick(p, true, false)}`
    + (rev > 1 && p.change ? `<p class="chg"><b>Neu in Fassung ${esc(rev)}:</b> ${esc(p.change)}</p>` : '')
    + (p.summary ? `<p class="sum">${esc(p.summary)}</p>` : '')
    + (facts.length ? `<ul class="facts">${facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : '')
    + (p.fit ? `<p class="fit">${esc(p.fit)}</p>` : '')
    + filesHtml(p, p.files) + (hasPdf(p) ? HINT : '') + '</div></article>'
    + `<div class="more2">${more}</div>`;
}

function toolHtml(p) {
  return `<article class="tool">${SQUARE}<div>${kick(p, false, false)}<h3>${esc(p.title)}</h3>`
    + (p.summary ? `<p class="txt">${esc(p.summary)}</p>` : '')
    + (p.fit ? `<p class="fit">${esc(p.fit)}</p>` : '')
    + filesHtml(p, p.files) + '</div></article>';
}

function extrasHtml() {
  const m = masse[0];
  const mText = m ? `Zuletzt gemessen am ${dateDe(m.date) || '?'} · ${arr(m.values).length} Maße`
    : 'Noch keine Maße. Wir nehmen sie zusammen, wenn du mit dem Longsleeve startest.';
  let out = `<a class="ex" href="#masse"><span class="exk">Passform</span><h2>Meine Maße</h2><p>${esc(mText)}</p><span class="open">Öffnen ${I_RIGHT}</span></a>`;
  if (wis.length) {
    const topics = wis.map(w => w.short || w.title).join(', ');
    out += `<a class="ex" href="#wissen"><span class="exk">Nachschlagen</span><h2>Wissen</h2><p>${wis.length} Erklärbilder: ${esc(topics)}</p><span class="open">Öffnen ${I_RIGHT}</span></a>`;
  }
  return out;
}

const pageHead = (k, h, t) => `<div class="pagehead"><p class="exk">${k}</p><h2 class="ph">${h}</h2><p class="sum">${t}</p></div>`;

function wissenPage() {
  const head = pageHead('Nachschlagen', 'Wissen', 'Erklärbilder zum Nachschlagen. Antippen zum Vergrößern und Herunterladen.');
  if (!wis.length) return head + `<p class="state">${loaded ? 'Noch keine Erklärbilder hier.' : 'Wird geladen …'}</p>`;
  return head + `<div class="page-rows"><div class="rows">${wis.map(wRow).join('')}</div></div>`;
}

function setHtml(s, inner) {
  const vals = arr(s.values).filter(v => v && v.label);
  return `<section class="mset">${inner ? '' : `<p class="kick"><b>Aktuell</b><span>Gemessen am ${dateDe(s.date) || '?'}</span></p>`}`
    + (s.note ? `<p class="bsub">${esc(s.note)}</p>` : '')
    + `<dl class="mlist">${vals.map(v => `<div><dt>${esc(v.label)}${v.how ? `<small>${esc(v.how)}</small>` : ''}</dt><dd>${num(v.cm)} cm</dd></div>`).join('')}</dl></section>`;
}

function massePage() {
  const head = pageHead('Passform', 'Meine Maße', 'Ein Schnitt ist nie genau dein Körpermaß: Dazu kommt Weite, für Bewegung und für den Look. Hier stehen deine Maße mit Datum. Bei jedem Teil siehst du dann, wie viel Weite dazukam.');
  if (!masse.length) {
    if (!loaded) return head + '<p class="state">Wird geladen …</p>';
    return head + '<div class="empty"><p class="e1">Noch keine Maße gespeichert.</p><p>Wir nehmen sie zusammen mit einer Messanleitung, wenn du mit dem Longsleeve startest.</p><p>Bis dahin steht hier absichtlich nichts, auch keine Standardgrößen.</p></div>';
  }
  const [cur, ...old] = masse;
  return head + setHtml(cur, false)
    + (old.length ? '<h3 class="bh">Frühere Messungen</h3>' + old.map(s => `<details class="mold"><summary>Gemessen am ${dateDe(s.date) || '?'}</summary>${setHtml(s, true)}</details>`).join('') : '')
    + '<div class="page-rows"></div>';
}

function matches(p, words) {
  const st = progOf(p.id).step;
  if (filt === 'arbeit' && !(st > 0 && st < LAST)) return false;
  if (filt === 'fertig' && st !== LAST) return false;
  if (filt.startsWith('k:') && p.kind !== filt.slice(2)) return false;
  if (!words.length) return true;
  const hay = norm([p.title, p.kind, p.summary, p.fit, STEPS[st].label, ...arr(p.facts), ...arr(p.material).map(m => m && m.text)].join(' '));
  return words.every(w => hay.includes(w));
}

function renderChips(arch) {
  const kinds = [...new Set(arch.map(p => p.kind).filter(k => typeof k === 'string' && k))];
  const list = [['alle', 'Alle'], ...kinds.map(k => ['k:' + k, k]), null, ['arbeit', 'In Arbeit'], ['fertig', 'Fertig']];
  if (!list.some(c => c && c[0] === filt)) filt = 'alle';
  const box = $('#chips'), sig = JSON.stringify(list);
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    box.innerHTML = list.map(c => c ? `<button class="chip" type="button" data-f="${esc(c[0])}" aria-pressed="false">${esc(c[1])}</button>` : '<span class="csep" aria-hidden="true"></span>').join('');
  }
  box.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === filt)));
}

function renderRows() {
  const arch = archive();
  renderChips(arch);
  const words = norm(query).split(/\s+/).filter(Boolean);
  const shown = arch.filter(p => matches(p, words));
  $('#rows').innerHTML = shown.length ? shown.map(rowHtml).join('')
    : '<div class="none">Keine Teile gefunden.<button type="button" class="reset">Alles zeigen</button></div>';
  const wm = words.length ? wis.filter(w => { const h = norm([w.title, w.short, w.text].join(' ')); return words.every(x => h.includes(x)); }) : [];
  const f = $('#found');
  f.hidden = !wm.length;
  f.innerHTML = wm.length ? `<h3 class="fh">Aus dem Wissen</h3><div class="rows">${wm.map(wRow).join('')}</div>` : '';
}

function patchProgress() {
  document.querySelectorAll('fieldset.steps').forEach(fs => {
    const pr = progOf(fs.dataset.pid);
    fs.querySelectorAll('.step').forEach((lab, i) => {
      lab.querySelector('input').checked = i === pr.step;
      lab.classList.toggle('done', i < pr.step);
      lab.classList.toggle('now', i === pr.step);
      lab.querySelector('time').textContent = i <= pr.step ? dateDe(pr.dates[i]) : '';
    });
  });
  document.querySelectorAll('.mat[data-pid]').forEach(box => {
    const have = new Set(progOf(box.dataset.pid).have);
    const ins = box.querySelectorAll('input[data-mat]');
    let n = 0;
    ins.forEach(inp => { inp.checked = have.has(inp.dataset.mat); if (inp.checked) n++; });
    box.querySelector('.cnt').textContent = `${n} von ${ins.length} da`;
  });
}

function render() {
  const arch = archive();
  const tools = items.filter(p => p.section === 'werkzeug');
  const p = view.startsWith('teil-') ? arch.find(x => x.id === view.slice(5)) : null;
  const sub = !!p || view === 'wissen' || view === 'masse';
  document.body.classList.toggle('is-detail', sub);
  $('#count').textContent = arch.length ? `${arch.length} ${arch.length === 1 ? 'Schnitt' : 'Schnitte'}` : '';
  $('#toc').hidden = sub || !arch.length;
  $('#extras').hidden = sub || !loaded;
  $('#tools').hidden = sub || !tools.length;
  if (sub) {
    $('#rows').innerHTML = $('#found').innerHTML = $('#extras').innerHTML = $('#toollist').innerHTML = '';
    $('#page').innerHTML = p ? detailHtml(p) : view === 'wissen' ? wissenPage() : massePage();
    patchProgress();
  } else {
    $('#page').innerHTML = '';
    if (arch.length) renderRows();
    $('#extras').innerHTML = extrasHtml();
    $('#toollist').innerHTML = tools.map(toolHtml).join('');
  }
  if (items.length || sub) showState('');
  else if (loaded) showState('Noch keine Schnitte hier.', 'Bestell im Chat bei Claude deinen ersten Schnitt. Er erscheint dann hier.');
}

function route() {
  const h = location.hash.slice(1);
  let v = '';
  if (h === 'wissen' || h === 'masse') v = h;
  else if (h.startsWith('teil-')) {
    const id = h.slice(5);
    if (slugOk(id) && (!loaded || archive().some(p => p.id === id))) v = h;
  }
  const prev = view;
  view = v;
  if (prev === view) { render(); return; }
  closeViewer();
  if (view && !prev) ovScroll = window.scrollY;
  render();
  window.scrollTo(0, view ? 0 : ovScroll);
}

// ---------- Nähstatus und Material ----------
function writeProg(id, next) {
  if (!okDoc(id)) return;
  prog.set(id, next);
  saveProg();
  patchProgress();
}

function setStep(id, s) {
  const pr = progOf(id);
  if (!(s >= 0 && s <= LAST) || s === pr.step) return;
  const t = today();
  const dates = pr.dates.map((d, i) => i < s ? d : i === s ? (s < pr.step ? (d || (s ? t : '')) : t) : '');
  writeProg(id, {...pr, step: s, dates});
}

function setHave(id, key, on) {
  const pr = progOf(id);
  const have = pr.have.filter(k => k !== key);
  if (on) have.push(key);
  writeProg(id, {...pr, have});
}

// ---------- Dateien ----------
function getBlob(src) {
  if (!cache.has(src)) {
    cache.set(src, fetch(src)
      .then(r => r.ok ? r.blob() : Promise.reject({code: 'missing'}))
      .catch(e => { cache.delete(src); throw e; }));
  }
  return cache.get(src);
}

function shareFiles(files) {
  try { return !!(navigator.share && navigator.canShare && matchMedia('(pointer: coarse)').matches && navigator.canShare({files})); }
  catch (e) { return false; }
}

async function saveFile(f, b) {
  if (!f || !okSrc(f.src) || (b && b.classList.contains('busy'))) return;
  if (b) b.classList.add('busy');
  try {
    const blob = await getBlob(f.src);
    const name = FNAME.test(f.name || '') ? f.name : (f.src.split('/').pop() || 'Datei.pdf');
    const file = new File([blob], name, {type: blob.type || 'application/octet-stream'});
    if (shareFiles([file])) {
      await navigator.share({files: [file]});
    } else {
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 60000);
    }
  } catch (err) {
    const n = err && err.name;
    if (n === 'AbortError') return;
    toast(n === 'NotAllowedError' ? 'Bitte nochmal tippen.'
      : err && err.code === 'missing' ? 'Die Datei wurde nicht gefunden.'
      : 'Das hat nicht geklappt. Bitte nochmal tippen.');
  } finally {
    if (b) b.classList.remove('busy');
  }
}

// ---------- Ansicht ----------
function loadPdfjs() {
  if (!pdfjsP) {
    pdfjsP = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'lib/pdf.min.js';
      s.onload = () => {
        const L = window.pdfjsLib;
        if (!L) { rej(new Error('pdfjs')); return; }
        L.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
        res(L);
      };
      s.onerror = () => rej(new Error('load'));
      document.head.appendChild(s);
    }).catch(e => { pdfjsP = null; throw e; });
  }
  return pdfjsP;
}

const queue = fn => (chain = chain.then(fn).catch(() => {}));

async function renderPage(doc, fig, tk) {
  if (tk !== V.token) return;
  const page = await doc.getPage(+fig.dataset.p);
  const base = page.getViewport({scale: 1});
  const vp = page.getViewport({scale: RENDER_W / base.width});
  const c = document.createElement('canvas');
  c.width = Math.round(vp.width);
  c.height = Math.round(vp.height);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  await page.render({canvasContext: ctx, viewport: vp}).promise;
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  c.width = c.height = 0;
  page.cleanup();
  if (tk !== V.token || !blob) return;
  const u = URL.createObjectURL(blob);
  V.urls.push(u);
  const img = new Image();
  img.alt = 'Seite ' + fig.dataset.p;
  img.src = u;
  fig.querySelector('.sheet').appendChild(img);
}

async function showPdf(f, tk) {
  const [L, blob] = await Promise.all([loadPdfjs(), getBlob(f.src)]);
  const data = await blob.arrayBuffer();
  const doc = await L.getDocument({data, isEvalSupported: false, disableFontFace: true}).promise;
  if (tk !== V.token) { doc.destroy(); return; }
  V.doc = doc;
  const first = (await doc.getPage(1)).getViewport({scale: 1});
  const n = doc.numPages;
  $('#vsub').textContent = [f.ver ? 'Fassung ' + f.ver : '', f.label || 'Datei', `${n} ${n === 1 ? 'Seite' : 'Seiten'}`].filter(Boolean).join(' · ');
  const body = $('#vbody');
  body.innerHTML = Array.from({length: n}, (_, k) =>
    `<figure class="pg" data-p="${k + 1}"><div class="sheet" style="aspect-ratio:${first.width.toFixed(2)}/${first.height.toFixed(2)}"></div><figcaption>Seite ${k + 1} von ${n}</figcaption></figure>`).join('');
  V.io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    V.io.unobserve(e.target);
    queue(() => renderPage(doc, e.target, tk));
  }), {root: body, rootMargin: '150% 0px'});
  body.querySelectorAll('.pg').forEach(el => V.io.observe(el));
}

function setZoom(on) {
  const b = $('#vbody'), r = b.scrollHeight ? b.scrollTop / b.scrollHeight : 0;
  $('#viewer').classList.toggle('zoom', on);
  const z = $('#vzoom');
  z.setAttribute('aria-pressed', String(on));
  z.setAttribute('aria-label', on ? 'Verkleinern' : 'Vergrößern');
  z.innerHTML = on ? I_ZOUT : I_ZIN;
  b.scrollTop = r * b.scrollHeight;
}

async function openViewer(p, f, opener) {
  const tk = ++V.token;
  V.file = f;
  V.opener = opener;
  $('#vtitle').textContent = p.title || '';
  $('#vsub').textContent = [f.ver ? 'Fassung ' + f.ver : '', f.label, f.note].filter(Boolean).join(' · ');
  $('#vdl').innerHTML = `${I_DOWN}Herunterladen`;
  $('#viewer').hidden = false;
  document.documentElement.classList.add('lock');
  setZoom(false);
  const body = $('#vbody');
  body.innerHTML = '<p class="vmsg">Wird geöffnet …</p>';
  body.scrollTop = 0;
  $('#vclose').focus();
  try {
    if (isPdf(f)) await showPdf(f, tk);
    else body.innerHTML = `<figure class="pg"><div class="sheet"><img src="${esc(f.src)}" alt="${esc(p.title || '')}"></div></figure>`;
  } catch (e) {
    if (tk === V.token) body.innerHTML = '<p class="vmsg">Die Ansicht klappt gerade nicht.<small>Du kannst die Datei trotzdem herunterladen.</small></p>';
  }
}

function closeViewer() {
  if ($('#viewer').hidden) return;
  V.token++;
  if (V.io) V.io.disconnect();
  if (V.doc) V.doc.destroy();
  V.io = V.doc = null;
  V.urls.forEach(u => URL.revokeObjectURL(u));
  V.urls = [];
  $('#vbody').innerHTML = '';
  $('#viewer').hidden = true;
  document.documentElement.classList.remove('lock');
  if (V.opener && document.contains(V.opener)) V.opener.focus();
}

// ---------- eigenes Foto ----------
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    const out = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.86));
    if (out && out.size) return out;
  } catch (e) {}
  return file;
}

async function setPhoto(id, file) {
  const blob = await shrink(file);
  if (!IMG_TYPES.includes(blob.type)) throw {code: 'unsupported_type'};
  await photoDB.put({id, blob});
  if (photos.has(id)) URL.revokeObjectURL(photos.get(id));
  photos.set(id, URL.createObjectURL(blob));
}

async function dropPhoto(id) {
  await photoDB.del(id);
  if (photos.has(id)) URL.revokeObjectURL(photos.get(id));
  photos.delete(id);
}

// ---------- Ereignisse ----------
function fileFrom(el) {
  const d = el.dataset;
  if (d.w != null) {
    const w = wis.find(x => x.id === d.w);
    return w ? [{title: w.title}, {label: 'Erklärbild', src: w.image, name: w.name}] : null;
  }
  const p = items.find(x => x.id === d.id);
  if (!p) return null;
  let f;
  if (d.o != null) {
    const v = arr(p.older)[+d.o];
    const g = v && arr(v.files)[+d.i];
    f = g && {...g, ver: v.rev};
  } else f = arr(p.files)[+d.i];
  return f && okSrc(f.src) ? [p, f] : null;
}

document.addEventListener('pointerdown', e => {
  const a = e.target.closest('[data-act]');
  const pf = a && fileFrom(a);
  if (pf) getBlob(pf[1].src).catch(() => {});
});

document.addEventListener('click', e => {
  const c = e.target.closest('.chip');
  if (c) { filt = filt === c.dataset.f && filt !== 'alle' ? 'alle' : c.dataset.f; renderRows(); return; }
  if (e.target.closest('.reset')) { query = ''; $('#q').value = ''; filt = 'alle'; renderRows(); return; }
  const a = e.target.closest('[data-act]');
  if (a) {
    const pf = fileFrom(a);
    if (!pf) return;
    if (a.dataset.act === 'view') openViewer(pf[0], pf[1], a.matches('button') ? a : a.querySelector('button'));
    else saveFile(pf[1], a);
    return;
  }
  const s = e.target.closest('[data-swap]');
  if (s) { target = s.dataset.swap; $('#pick').click(); return; }
  const o = e.target.closest('[data-orig]');
  if (o) {
    dropPhoto(o.dataset.orig).then(() => { render(); toast('Wieder das Originalbild.'); }, () => toast('Das hat nicht geklappt.'));
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('input[data-step]')) setStep(t.dataset.pid, +t.value);
  else if (t.matches('input[data-mat]')) setHave(t.dataset.pid, t.dataset.mat, t.checked);
});

$('#pick').addEventListener('change', async () => {
  const input = $('#pick'), file = input.files && input.files[0], id = target;
  input.value = '';
  target = null;
  if (!file || !okDoc(id) || !items.some(x => x.id === id)) return;
  document.querySelectorAll('[data-swap]').forEach(x => { if (x.dataset.swap === id) { x.disabled = true; x.textContent = 'Lädt …'; } });
  try {
    await setPhoto(id, file);
    toast('Foto gespeichert, nur auf diesem Gerät.');
  } catch (err) {
    toast(err && err.code === 'unsupported_type' ? 'Dieses Bildformat geht nicht. Bitte ein JPG oder PNG wählen.' : 'Das Foto konnte nicht gespeichert werden.');
  } finally {
    render();
  }
});

$('#q').addEventListener('input', () => { query = $('#q').value; renderRows(); });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeViewer(); });
$('#vclose').addEventListener('click', closeViewer);
$('#vzoom').addEventListener('click', () => setZoom(!$('#viewer').classList.contains('zoom')));
$('#vdl').addEventListener('click', () => saveFile(V.file, $('#vdl')));
window.addEventListener('hashchange', route);
window.addEventListener('storage', e => {
  if (e.key !== LS_PROG) return;
  loadProg();
  if (!view) renderRows(); else patchProgress();
});

// ---------- Start ----------
const idle = fn => ('requestIdleCallback' in window ? requestIdleCallback(() => fn(), {timeout: 4000}) : setTimeout(fn, 1500));

async function precacheFiles() {
  if (!('caches' in window)) return;
  try {
    const c = await caches.open(FILES_CACHE);
    const urls = new Set();
    const add = s => { if (okSrc(s)) urls.add(new URL(s, location.href).href); };
    items.forEach(p => { add(p.image); arr(p.files).forEach(f => f && add(f.src)); arr(p.older).forEach(v => v && arr(v.files).forEach(f => f && add(f.src))); });
    wis.forEach(w => add(w.image));
    for (const u of urls) {
      if (await c.match(u)) continue;
      try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch (e) { break; }
    }
  } catch (e) {}
}

let lastText = '', lastFetch = 0;

function apply(text) {
  const d = JSON.parse(text);
  items = arr(d.pieces).filter(p => p && okDoc(p.id)).sort((a, b) => (toNum(b.nr) || 0) - (toNum(a.nr) || 0));
  wis = arr(d.wissen).filter(w => w && okDoc(w.id) && okSrc(w.image) && typeof w.title === 'string' && w.title)
    .sort((a, b) => (toNum(a.nr) || 0) - (toNum(b.nr) || 0));
  masse = arr(d.masse).filter(m => m && typeof m.date === 'string').sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  lastText = text;
}

async function fetchData() {
  lastFetch = Date.now();
  const r = await fetch('data.json', {cache: 'no-cache'});
  if (!r.ok) throw new Error('http ' + r.status);
  return r.text();
}

async function load() {
  const timer = setTimeout(() => {
    if (!loaded) showState('Das Archiv antwortet gerade nicht.', 'Prüf die Internetverbindung und öffne die App nochmal.');
  }, 10000);
  try {
    apply(await fetchData());
    loaded = true;
    route();
    idle(precacheFiles);
  } catch (e) {
    loaded = true;
    if (!items.length) showState('Das Archiv konnte nicht geladen werden.', 'Prüf die Internetverbindung und öffne die App nochmal.');
  } finally {
    clearTimeout(timer);
  }
}

// Kommt die App aus dem Hintergrund zurück: nachsehen, ob Claude etwas Neues eingetragen hat.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !loaded || Date.now() - lastFetch < 60000) return;
  try {
    const text = await fetchData();
    if (text === lastText) return;
    apply(text);
    route();
    idle(precacheFiles);
  } catch (e) {}
});

const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let hintOff = false;
try { hintOff = !!localStorage.getItem(LS_HINT); } catch (e) {}
if (ios && !standalone && !hintOff) $('#install').hidden = false;
$('#installx').addEventListener('click', () => {
  $('#install').hidden = true;
  try { localStorage.setItem(LS_HINT, '1'); } catch (e) {}
});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

loadProg();
Promise.race([loadPhotos(), new Promise(r => setTimeout(r, 1500))]).finally(load);
}
