/* AnyQuiz — shared: config, helpers, paper builder, transport, dot background, theme switch */
/* =====================================================================
   CONFIG
   ===================================================================== */
const CONFIG = {
  module: 'module1',
  hostPin: 'quiz2026',         // default PIN (can be changed from the dashboard key button)
  idLabel: 'Roll number / USN', // what students type to identify themselves (shown on the join page, dashboard, Excel)
  idExample: 'e.g. 21CS045',
  idPattern: /^[A-Z0-9][A-Z0-9\/-]{1,19}$/,   // letters, digits, - and / (2–20). Make stricter for your college, e.g. VTU USN: /^[1-4][A-Z]{2}\d{2}[A-Z]{2}\d{3}$/
  pinMaxTries: 3, pinLockSeconds: 30,
  maxLeaves: 3,                // student may leave the quiz window this many times; one more = quiz frozen until host unfreezes
  hostIdleMinutes: 10,         // dashboard locks back to the PIN screen after this much inactivity (0 = never)
  defaultPerStudent: 30,
  defaultSeconds: 15,
  channel: 'anyquiz-v1',
  offlineAfterMs: 12000,
  heartbeatMs: 4000,
  startCountdown: 5,            // seconds shown in the Quiz Room after the host presses Start
  dotGrid: {                    // background on the student join page + instructor login page only
    enabled: true, shape: 'circle', dotSize: 5, gap: 18, proximity: 140, strength: 0.5, bounce: 0.3,
    tension: 0.4, returnDuration: 1.4, shockRadius: 320, shockStrength: 5, swell: 0.25, stretch: 0.2,
    glow: 0.25, fade: 0.5, mouseInteraction: true, clickShock: true, intro: true,
    colors: {dark: {base: '#2a3a5a', active: '#ffffff'}, light: {base: '#c9d8f2', active: '#2563eb'}},
    colorCycle: true, cycleColors: ['#ef4444', '#eab308', '#22c55e', '#3b82f6'], cycleSeconds: 2   // red → yellow → green → blue
  }
};
/* offline demo mode: a question bank imported from a PDF is kept in this browser (server mode keeps it on the server) */
if (!window.AML_SERVER){ try { const b = JSON.parse(localStorage.getItem('anyquiz-bank')); if (b && b.questions && b.questions.length) window.QUIZ_BANKS[CONFIG.module] = b; } catch (e) {} }
const BANK = window.QUIZ_BANKS[CONFIG.module];
const QMAP = Object.fromEntries(BANK.questions.map(q => [q.id, q]));
/* per-question marks / time / image (set in the question editor); defaults = 1 mark, the dashboard's seconds */
const qMarks = q => (q && +q.m > 0) ? +q.m : 1;
const qSecs = (q, def) => (q && +q.t > 0) ? +q.t : def;
const fmtN = n => String(Math.round(n * 100) / 100);
const BANK_VAR = {t: BANK.questions.some(q => +q.t > 0), m: BANK.questions.some(q => qMarks(q) !== 1)};
const qImg = q => q && typeof q.img === 'string' && /^data:image\/(png|jpe?g|gif|webp);base64,/.test(q.img) ? '<img class="qimg" src="' + q.img + '" alt="Question image">' : '';

/* =====================================================================
   UTILITIES
   ===================================================================== */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stripHtml = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; };
const now = () => Date.now();
const clock = t => t ? new Date(t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'}) : '';
function hashStr(s){ let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(arr, rnd){ for (let i = arr.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
function show(id){ document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); try { BG.screen(id); } catch (e) {} }

/* question pool + difficulty mix chosen by the host (Settings → Questions & marks) */
const qDiff = q => q.d === 1 || q.d === 3 ? q.d : 2;
function poolOf(opt){
  const t = opt && Array.isArray(opt.topics) && opt.topics.length ? new Set(opt.topics) : null;
  const pool = t ? BANK.questions.filter(q => t.has(q.topic)) : BANK.questions;
  return pool.length ? pool : BANK.questions;
}
function mixOf(opt, pool){
  if (!opt || !opt.mix) return null;
  const m = {}; [1, 2, 3].forEach(d => { m[d] = Math.max(0, Math.min(Math.round(+opt.mix[d] || 0), pool.filter(q => qDiff(q) === d).length)); });
  return m[1] + m[2] + m[3] ? m : null;
}
/* number of questions every student gets with these settings */
function paperSize(opt){
  opt = opt || {}; const pool = poolOf(opt), m = mixOf(opt, pool);
  return m ? m[1] + m[2] + m[3] : Math.max(1, Math.min(+opt.perStudent || CONFIG.defaultPerStudent, pool.length));
}

/* Build a student's paper: stratified by topic (fair coverage), random order,
   random option order. Deterministic per USN + session code (+ the host's settings). */
function buildPaper(usn, code, n, opt){
  opt = opt || {};                                   // host settings: samePaper, shuffleQ, shuffleO, topics, mix
  const rnd = mulberry32(hashStr((opt.samePaper ? '*' : usn.toUpperCase()) + '|' + code + '|' + BANK.id));
  const strat = (list, k) => {                       // k questions from list, spread over its topics
    const total = list.length; k = Math.max(0, Math.min(k, total)); if (!k) return [];
    const byT = {}; list.forEach(q => (byT[q.topic] = byT[q.topic] || []).push(q));
    const quotas = Object.keys(byT).map(t => { const ex = byT[t].length * k / total; return {t, k: Math.floor(ex), r: ex - Math.floor(ex) + rnd() * 1e-6}; });
    let left = k - quotas.reduce((s, x) => s + x.k, 0);
    quotas.slice().sort((a, b) => b.r - a.r).forEach(x => { if (left > 0){ x.k++; left--; } });
    const out = [];
    quotas.forEach(x => out.push(...shuffle(byT[x.t].slice(), rnd).slice(0, x.k)));
    return out;
  };
  const pool = poolOf(opt), mix = mixOf(opt, pool);
  const picked = mix ? [1, 2, 3].flatMap(d => strat(pool.filter(q => qDiff(q) === d), mix[d])) : strat(pool, Math.max(1, Math.min(n, pool.length)));
  let order = opt.shuffleQ === false ? picked.sort((a, b) => BANK_POS[a.id] - BANK_POS[b.id]) : shuffle(picked, rnd);
  if (opt.sections){ const tk = Object.keys(BANK.topics); order = order.slice().sort((a, b) => tk.indexOf(a.topic) - tk.indexOf(b.topic)); }   // topic by topic (stable: keeps the order inside each topic)
  return order.map(q => {
    const idx = (q.o || []).map((_, i) => i), perm = shuffle(idx.slice(), rnd);
    return {id: q.id, perm: opt.shuffleO === false || qType(q) === 'tf' ? idx : perm};   // typed answers have no options
  });
}
const BANK_POS = Object.fromEntries(BANK.questions.map((q, i) => [q.id, i]));
/* marks with optional negative marking: wrong (attempted, not correct) answers lose neg × the question's marks */
const negOf = st => { const v = +(st && st.negative) || 0; return v > 0 && v <= 1 ? v : 0; };
/* question types: mcq (default) · tf (True/False) · multi (select all that apply, a = [..]) · text (typed answer, a = [accepted..], tol = number tolerance)
   a student's answer ("chosen"): option index · array of option indexes · typed text;  -1 / [] / '' = no answer */
const qType = q => q && (q.ty === 'tf' || q.ty === 'multi' || q.ty === 'text') ? q.ty : 'mcq';
const TYPE_NAMES = {mcq: 'Multiple choice', tf: 'True / False', multi: 'Select all that apply', text: 'Typed answer'};
const hasAns = ch => Array.isArray(ch) ? ch.length > 0 : typeof ch === 'string' ? ch.trim() !== '' : typeof ch === 'number' && ch >= 0;
const normTxt = v => String(v).trim().toLowerCase().replace(/\s+/g, ' ');
const asNum = v => { const t = normTxt(v).replace(/,/g, ''); return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/.test(t) ? parseFloat(t) : NaN; };
function isRight(q, ch){
  if (!q || q.a == null || !hasAns(ch)) return false;
  const t = qType(q);
  if (t === 'multi') return Array.isArray(ch) && Array.isArray(q.a) && ch.length === q.a.length && q.a.every(x => ch.includes(x));
  if (t === 'text'){
    const v = normTxt(ch), n = asNum(ch), tol = Math.max(0, +q.tol || 0);
    return (Array.isArray(q.a) ? q.a : [q.a]).some(x => normTxt(x) === v || (!isNaN(n) && !isNaN(asNum(x)) && Math.abs(n - asNum(x)) <= tol + 1e-9));
  }
  return ch === q.a;
}
/* a student's answer as plain text (Excel, review) */
function fmtAns(q, ch){
  if (!hasAns(ch)) return '';
  const t = qType(q);
  if (t === 'text') return Array.isArray(ch) ? ch.join(' / ') : String(ch);
  return (Array.isArray(ch) ? ch : [ch]).map(i => stripHtml((q.o || [])[i] || '')).join('; ');
}
/* clean an answer that arrived over the network */
function cleanChosen(q, ch){
  const t = qType(q), n = (q.o || []).length;
  if (t === 'text') return typeof ch === 'string' ? ch.slice(0, 200) : '';
  if (t === 'multi') return Array.isArray(ch) ? [...new Set(ch.filter(i => Number.isInteger(i) && i >= 0 && i < n))].sort((a, b) => a - b) : [];
  return Number.isInteger(ch) && ch >= 0 && ch < n ? ch : -1;
}

/* =====================================================================
   TRANSPORT  (swap this object for a WebSocket/HTTP client when the
   LAN server is added — the rest of the app only uses send/on)
   ===================================================================== */
/* =====================================================================
   ICONS — simple line icons (SVG), used instead of emoji so they look the same on every PC
   HTML:  <i data-icon="play"></i>     JS:  icon('play')
   ===================================================================== */
const ICONS = {
  play: '<path d="M6 4l14 8-14 8z"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  flask: '<path d="M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10"/>',
  refresh: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',
  key: '<circle cx="8" cy="15" r="4.5"/><path d="M11.2 11.8L20 3M16 7l3 3M18.5 4.5l2 2"/>',
  megaphone: '<path d="M3 10v4l13 5V5zM16 9a3 3 0 0 1 0 6M7 15l1.5 5h3l-1-4"/>',
  list: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v2h6V3M9 10h6M9 14h6M9 18h4"/>',
  pin: '<path d="M12 21v-6M8 4h8l-1.5 6 3 3v2h-11v-2l3-3z"/>',
  alert: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5h.01"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9 4l3 2.5L15 4M9 20l3-2.5 3 2.5"/>',
  unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.7-1.5"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  expand: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  chart: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  book: '<path d="M3 5a2 2 0 0 1 2-2h6v18H5a2 2 0 0 0-2 2zM21 5a2 2 0 0 0-2-2h-6v18h6a2 2 0 0 1 2 2z"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  resume: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.5-3.5z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M2.5 12h3M18.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/>'
};
function icon(n, cls){ return '<svg class="i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; }
const idWord = () => CONFIG.idLabel.replace(/\b[A-Z][a-z]+/g, w => w.toLowerCase());   // "Roll number / USN" → "roll number / USN"
/* default logo (AnyQuiz mark: a "Q" with a tick) — shown until the instructor sets letters or an image in Branding */
const LOGO_MARK = '<svg class="mark" viewBox="0 0 24 24" aria-label="AnyQuiz"><circle cx="11" cy="11" r="7.5"/><path d="M7.8 11.2l2.2 2.2 4.2-4.4M14.2 14.2L19.6 19.6"/></svg>';
const logoHtml = (img, txt) => img ? '<img src="' + img + '" alt="Logo">' : txt ? esc(txt) : LOGO_MARK;
/* instructor's own branding: institution name + logo (image or text). Server mode: data/brand.json; demo: this browser */
const BRANDING = (() => {
  if (window.AML_SERVER) return Object.assign({}, window.AML_SERVER.brand || {});
  try { return JSON.parse(localStorage.getItem('anyquiz-brand')) || {}; } catch (e) { return {}; }
})();
const validLogo = s => typeof s === 'string' && /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/.test(s);
/* site settings (host → Settings → Join page & look): ID label/format, accent colour, background, default theme */
const SITE_DEF = {idLabel: CONFIG.idLabel, idExample: CONFIG.idExample, idPattern: CONFIG.idPattern};
const ACCENTS = {Blue: '#3b82f6', Indigo: '#6366f1', Purple: '#8b5cf6', Teal: '#0d9488', Green: '#16a34a', Orange: '#ea580c', Rose: '#e11d48', Slate: '#475569'};
const validHex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
function applySite(){
  const b = BRANDING, str = (v, n) => typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : '';
  CONFIG.idLabel = str(b.idLabel, 40) || SITE_DEF.idLabel;
  CONFIG.idExample = str(b.idExample, 40) || SITE_DEF.idExample;
  CONFIG.idPattern = b.idAny ? /^[A-Z0-9][A-Z0-9@._\/-]{0,39}$/ : SITE_DEF.idPattern;
  document.querySelectorAll('[data-id-label]').forEach(el => { el.textContent = CONFIG.idLabel; });
  const u = $('#j-usn'); if (u){ u.placeholder = CONFIG.idExample; u.maxLength = b.idAny ? 40 : 20; }
  const root = document.documentElement;
  if (validHex(b.accent) && b.accent.toLowerCase() !== ACCENTS.Blue){ root.dataset.accent = '1'; root.style.setProperty('--brand', b.accent); }
  else { delete root.dataset.accent; root.style.removeProperty('--brand'); }
  try { BG.enable(b.bg !== false); } catch (e) {}                 // BG is created further down; first call happens in BG.init
  try { THEME.siteDefault(b.theme); } catch (e) {}
}
function applyBrand(b){
  if (b) { Object.keys(BRANDING).forEach(k => delete BRANDING[k]); Object.assign(BRANDING, b); }
  applySite();
  const img = validLogo(BRANDING.logoImg) ? BRANDING.logoImg : '', txt = (BRANDING.logoText || '').trim().slice(0, 4), org = (BRANDING.org || '').trim();
  document.querySelectorAll('.logo,.room-btn.brand-logo').forEach(el => {
    el.classList.toggle('has-img', !!img);
    el.innerHTML = logoHtml(img, txt);
  });
  document.querySelectorAll('[data-org]').forEach(el => { el.textContent = org; el.hidden = !org; });
  document.title = (org ? org + ' — ' : '') + stripHtml(BANK.title || 'Quiz') + (document.body.dataset.role === 'host' ? ' — Instructor' : '');
}
applyBrand();
document.querySelectorAll('[data-icon]').forEach(el => {
  if (el.tagName === 'I' && !el.className) el.outerHTML = icon(el.dataset.icon);     // bare <i data-icon> → the svg itself
  else el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));                 // containers (tiles, round badges) keep their box
});

const Net = (() => {
  const handlers = new Set();
  const emit = m => handlers.forEach(h => { try { h(m); } catch (e) { console.error(e); } });

  /* ---- LAN server mode (page opened from server.py): POST to send, Server-Sent Events to receive ---- */
  if (window.AML_SERVER){
    const role = document.body.dataset.role === 'host' ? 'host' : 'student';
    let es = null, up = false, busy = false; const q = [];
    const setUp = v => { up = v; document.body.classList.toggle('net-down', !v); if (v) flush(); };
    function flush(){
      if (busy || !up || !q.length) return;
      busy = true;
      fetch('/api/send', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(q[0]), credentials: 'same-origin'})
        .then(r => { if (r.status >= 500) throw new Error('server'); q.shift(); busy = false; flush(); })   // 4xx = rejected → drop
        .catch(() => { busy = false; setTimeout(flush, 1000); });                                          // offline → retry, keep order
    }
    return {
      available: true, server: true,
      send(msg){ if (msg.t === 'beat' && q.some(m => m.t === 'beat')) return; q.push(msg); if (q.length > 5000) q.shift(); flush(); },
      on(h){ handlers.add(h); return () => handlers.delete(h); },
      connect(since){
        if (es) return;
        es = new EventSource('/api/events?role=' + role + (since != null ? '&since=' + since : ''));
        es.onopen = () => setUp(true);
        es.onerror = () => setUp(false);            // EventSource reconnects by itself and resends Last-Event-ID
        es.onmessage = e => { try { emit(JSON.parse(e.data)); } catch (x) {} };
      },
      get online(){ return up; }
    };
  }

  /* ---- offline demo mode (double-clicked file / Live Server): tabs of one browser ---- */
  let ch = null;
  try { ch = new BroadcastChannel(CONFIG.channel); ch.onmessage = e => emit(e.data); } catch (e) {}
  return {
    available: !!ch, server: false,
    send(msg){ if (ch) ch.postMessage(msg); },
    on(h){ handlers.add(h); return () => handlers.delete(h); },
    connect(){}, online: true
  };
})();
/* answer key present in this browser? (false on students' PCs in server mode) */
const KEYS = BANK.questions.every(q => q.a !== undefined && q.a !== null);

/* =====================================================================
   DOT GRID BACKGROUND (WebGL2, bg-dotgrid.js)
   - shown only on the student join page and the instructor login page
   - never reacts while the pointer is over a box (.card), the top bar, etc.
   - look & feel: edit CONFIG.dotGrid above; sleeps when nothing moves
   ===================================================================== */
const BG = (() => {
  const D = CONFIG.dotGrid, cv = $('#bg-dots');
  const IGNORE = '.card, .hbar, .banner, .theme-toggle';
  const ON_SCREENS = ['s-join', 's-hostlogin'];
  let g = null, off = false, cur = 's-join';
  const theme = () => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  const effective = () => { const c = D.colors[theme()]; return Object.assign({}, D, {baseColor: c.base, activeColor: c.active, ignore: IGNORE}); };
  const apply = () => { if (g) g.set(effective()); };
  function screen(id){ cur = id; if (g) g.pause(off || !ON_SCREENS.includes(id)); }
  function enable(on){ off = !on; cv.style.visibility = off ? 'hidden' : ''; screen(cur); }      // host setting: dot background on / off
  function init(){
    if (!D.enabled){ cv.style.display = 'none'; return; }
    try { g = window.DotGridBG ? DotGridBG.create(cv, effective()) : null; } catch (e) { g = null; }
    if (!g || !g.ok){ cv.style.display = 'none'; g = null; }          // no WebGL2 → plain background
    new MutationObserver(apply).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
    const sc = document.querySelector('.screen.on'); enable(BRANDING.bg !== false); screen(sc ? sc.id : 's-join');
  }
  return {init, screen, enable};
})();

/* =====================================================================
   THEME (light / dark) — remembers the choice on this computer
   ===================================================================== */
const THEME = (function(){
  const KEY = 'anyquiz-theme', sw = $('#theme-switch'), root = document.documentElement;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = null, mine = null; try { mine = localStorage.getItem(KEY); } catch (e) {}
  const deviceT = () => window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  const siteT = () => BRANDING.theme === 'light' || BRANDING.theme === 'dark' ? BRANDING.theme : '';
  t = mine === 'light' || mine === 'dark' ? mine : siteT() || deviceT();
  const apply = (v, keep) => { t = v; root.dataset.theme = v; sw.checked = v === 'dark'; if (keep){ mine = v; try { localStorage.setItem(KEY, v); } catch (e) {} } };
  /* smooth switch: new theme grows as a circle from the switch (fallback: colour cross-fade) */
  function switchTo(v, from){
    if (v === t) return;
    const r = (from || $('#theme-btn')).getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (document.startViewTransition && !reduce){
      const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const vt = document.startViewTransition(() => apply(v, true));
      vt.ready.then(() => root.animate({clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + end + 'px at ' + x + 'px ' + y + 'px)']},
        {duration: 750, easing: 'cubic-bezier(.65,.05,.36,1)', pseudoElement: '::view-transition-new(root)'})).catch(() => {});
    } else {
      root.classList.add('theme-fade'); apply(v, true);
      setTimeout(() => root.classList.remove('theme-fade'), 700);
    }
  }
  apply(t);
  sw.addEventListener('change', () => { const v = sw.checked ? 'dark' : 'light'; sw.checked = t === 'dark'; switchTo(v, $('#theme-btn .ts-circle')); });
  if ($('#h-theme')) $('#h-theme').onclick = e => switchTo(t === 'dark' ? 'light' : 'dark', e.currentTarget);
  if ($('#q-theme')) $('#q-theme').onclick = e => switchTo(t === 'dark' ? 'light' : 'dark', e.currentTarget);
  return {siteDefault(){ if (!mine) apply(siteT() || deviceT()); }};      // a student's own choice always wins
})();
applySite();

/* branding changed by the instructor → update every open page at once */
Net.on(m => { if (m.t === 'brand' && m.brand && typeof m.brand === 'object') applyBrand(m.brand); });
