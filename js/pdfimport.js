/* AnyQuiz — import a question bank from a PDF (or .txt) that already contains MCQs.
   Runs fully offline: the PDF is read in the browser with pdf.js (vendor/), nothing is uploaded anywhere
   except to this quiz's own server when LAN mode is used.

   Understood formats (mix freely):
     1. Question text …            Q1) …   Q.1 …   Question 1: …
     A) option   (a) option   a. option   [A] option   (or all options on one line: (a) x (b) y (c) z (d) w)
     Answer: B   Ans: (b)   Correct answer – b   Answer: <option text>
     Explanation: …               (optional)
     *C) option   or   option *   or   option (correct)        → marks the correct option
     Answer key section at the end:  1-B 2-C 3-A …   or one per line "1. B"
     Topic: …  /  Section: …  /  Chapter 2: …                    → groups the following questions          */
const PdfImport = (() => {
  const LETTERS = 'ABCDEF';
  const MAX_OPTS = 4;
  let model = [], fileTitle = '';

  /* ---------------- text extraction ---------------- */
  async function pdfLines(buf){
    if (!window.pdfjsLib) throw new Error('PDF reader not loaded (vendor/pdf.min.js missing).');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const doc = await pdfjsLib.getDocument({data: buf, isEvalSupported: false}).promise;
    const lines = [];
    for (let p = 1; p <= doc.numPages; p++){
      const page = await doc.getPage(p), tc = await page.getTextContent();
      const rows = [];
      tc.items.forEach(it => {
        if (!it.str || !it.str.trim() && !it.width) return;
        const y = it.transform[5], x = it.transform[4];
        let row = rows.find(r => Math.abs(r.y - y) <= Math.max(2, (it.height || 10) * 0.35));
        if (!row){ row = {y, items: []}; rows.push(row); }
        row.items.push({x, w: it.width || 0, s: it.str});
      });
      rows.sort((a, b) => b.y - a.y).forEach(r => {
        r.items.sort((a, b) => a.x - b.x);
        let s = '', end = null;
        r.items.forEach(it => {
          if (end !== null && it.x - end > 1.5 && !/\s$/.test(s) && !/^\s/.test(it.s)) s += ' ';
          s += it.s; end = it.x + it.w;
        });
        lines.push(s);
      });
      lines.push('');                                     // page break
    }
    return lines;
  }

  /* ---------------- parser ---------------- */
  const clean = s => s.replace(/ /g, ' ').replace(/[​﻿]/g, '').replace(/\s+/g, ' ').trim();
  const RX = {
    q: /^(?:Q(?:uestion)?\s*\.?\s*(?:No\.?\s*)?)?(\d{1,3})\s*[\.\):\-–]\s*(.+)$/i,
    qBare: /^Q(?:uestion)?\s*\.?\s*(\d{1,3})\s+(.+)$/i,
    opt: /^[\(\[]?([A-Fa-f])[\)\]\.:]\s*(.*)$/,
    ans: /^(?:correct\s+)?(?:answer|ans|key)\b\s*(?:is\s*)?[:\.\-–=]?\s*(.*)$/i,
    exp: /^(?:explanation|explain|reason|solution|exp|hint)\s*[:\.\-–]\s*(.*)$/i,
    topic: /^(?:topic|section|chapter|unit|module)\s*[\dIVX\.]*\s*[:\-–]\s*(.+)$/i,
    keyHead: /^(?:answer\s*key|answers|answer\s*sheet|key\s*to\s*answers|answer\s*keys)\s*[:\-–]?\s*$/i,
    junk: /^(?:page\s*\d+(?:\s*of\s*\d+)?|\d{1,3}|-+\s*\d+\s*-+)$/i,
    pair: /(\d{1,3})\s*[\.\)\-:=]?\s*[\(\[]?([A-Fa-f])[\)\]]?(?![A-Za-z])/g,
    mark: /^\*\s*|\s*(?:\*|\(\s*correct\s*\)|\[\s*correct\s*\]|✓|✔)\s*$/i
  };
  const letterIdx = s => { const m = /^[\(\[]?\s*(?:option\s*)?[\(\[]?([A-Fa-f])[\)\]\.]?(?=$|[\s,;:\-–)])/i.exec(s.trim()); return m ? LETTERS.indexOf(m[1].toUpperCase()) : -1; };
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

  /* split "(a) x (b) y (c) z" into options; returns null if fewer than 2 consecutive markers */
  function splitInline(text){
    const re = /(^|\s)[\(\[]?([A-Fa-f])[\)\]\.]\s+/g, marks = [];
    let m;
    while ((m = re.exec(text))){ marks.push({i: m.index + m[1].length, end: re.lastIndex, L: m[2].toUpperCase()}); }
    const seq = [];
    for (const mk of marks){
      const want = seq.length ? LETTERS[LETTERS.indexOf(seq[seq.length - 1].L) + 1] : null;
      if (!seq.length ? true : mk.L === want) seq.push(mk);
    }
    if (seq.length < 2 || seq[0].L !== 'A') return null;
    return {before: text.slice(0, seq[0].i).trim(), opts: seq.map((mk, k) => text.slice(mk.end, k + 1 < seq.length ? seq[k + 1].i : undefined).trim())};
  }

  function parse(rawLines){
    const lines = rawLines.map(clean);
    const out = [], key = {}, topics = {};
    let cur = null, mode = 'q', curTopic = 'General', keyMode = false, last = null;   // last: 'q' | 'opt' | 'exp'
    const topicKey = name => { const k = norm(name).slice(0, 24) || 'general'; topics[k] = topics[k] || name; return k; };
    const push = () => { if (cur) out.push(cur); cur = null; };
    const addOpt = (t) => {
      let correct = false;
      if (RX.mark.test(t)){ correct = true; t = t.replace(RX.mark, '').trim(); }
      cur.o.push(t); if (correct) cur.a = cur.o.length - 1; last = 'opt';
    };
    const setAnswer = rest => {
      if (!cur) return;
      const li = letterIdx(rest);
      if (li >= 0){
        cur.a = li;
        const after = rest.trim().replace(/^[\(\[]?\s*(?:option\s*)?[\(\[]?[A-Fa-f][\)\]\.]?\s*[-–:,]?\s*/i, '');
        if (after && !cur.o[li]?.toLowerCase().startsWith(after.toLowerCase().slice(0, 12))) cur.e = cur.e || after;
      } else if (rest) cur.ansText = rest;
      last = 'ans';
    };

    for (let line of lines){
      if (!line){ if (last === 'exp') last = 'gap'; continue; }
      if (RX.junk.test(line)) continue;
      if (RX.keyHead.test(line)){ push(); keyMode = true; continue; }
      const pairs = [...line.matchAll(RX.pair)];
      const pairOnly = pairs.length && line.replace(RX.pair, '').replace(/[\s,;|]/g, '') === '';
      if (keyMode || (pairOnly && pairs.length >= 3)){
        if (pairOnly){ pairs.forEach(p => key[+p[1]] = LETTERS.indexOf(p[2].toUpperCase())); continue; }
        if (keyMode && !RX.q.test(line)) continue;      // stray text inside the key section
        keyMode = false;
      }
      let m;
      if ((m = RX.topic.exec(line)) && !(cur && last === 'q')){ push(); curTopic = clean(m[1]); continue; }
      if ((m = RX.q.exec(line) || RX.qBare.exec(line))){
        const text = m[2].trim();
        if (/^[\(\[]?[A-Fa-f][\)\]]?$/.test(text)){ key[+m[1]] = LETTERS.indexOf(text.replace(/[\(\)\[\]]/g, '').toUpperCase()); continue; }
        if (!(cur && last === 'opt' && cur.o.length < 2)){       // "1. something" inside options is not a new question
          push();
          cur = {num: +m[1], q: text, o: [], a: -1, e: '', topic: topicKey(curTopic)}; last = 'q';
          const inl = splitInline(text);
          if (inl){ cur.q = inl.before; inl.opts.forEach(addOpt); }
          continue;
        }
      }
      if (!cur) continue;                                   // text before the first question (titles etc.)
      if ((m = RX.ans.exec(line)) && (cur.o.length >= 2 || last === 'opt')){ setAnswer(m[1]); continue; }
      if ((m = RX.exp.exec(line))){ cur.e = m[1]; last = 'exp'; continue; }
      const star = /^\*\s*[\(\[]?[A-Fa-f][\)\]\.:]/.test(line);          // "*C) option" marks the correct answer
      const optLine = star ? line.replace(/^\*\s*/, '') : line;
      if ((m = RX.opt.exec(optLine)) && (last !== 'exp')){
        const L = LETTERS.indexOf(m[1].toUpperCase());
        if (L === cur.o.length){
          const inl = splitInline(optLine);
          if (inl && inl.opts.length > 1){ inl.opts.forEach(addOpt); continue; }
          addOpt(m[2]); if (star) cur.a = cur.o.length - 1; continue;
        }
      }
      if (last === 'exp') cur.e += ' ' + line;
      else if (last === 'opt' && cur.o.length) cur.o[cur.o.length - 1] += ' ' + line;
      else if (last === 'q') cur.q += ' ' + line;
    }
    push();

    out.forEach(q => {
      if (q.a < 0 && key[q.num] != null) q.a = key[q.num];
      if (q.a < 0 && q.ansText){ const t = norm(q.ansText); q.a = q.o.findIndex(o => norm(o) === t || (t.length > 3 && norm(o).startsWith(t))); }
      q.o = q.o.map(s => s.trim()).filter((s, i) => s || i <= q.a);
      q.e = (q.e || '').trim(); delete q.ansText;
    });
    const used = new Set(out.map(q => q.topic));
    Object.keys(topics).forEach(k => { if (!used.has(k)) delete topics[k]; });
    return {questions: out, topics};
  }

  /* ---------------- review / edit UI ---------------- */
  const problem = q => !q.q.trim() ? 'Question text is empty'
    : q.o.length < 2 ? 'Needs at least 2 options'
    : q.o.length > MAX_OPTS ? 'More than ' + MAX_OPTS + ' options — remove extra ones'
    : q.o.some(o => !o.trim()) ? 'An option is empty'
    : q.a < 0 || q.a >= q.o.length ? 'Choose the correct answer' : '';

  function render(){
    const bad = model.filter(problem).length, ok = model.length - bad;
    $('#pdfm-stats').innerHTML = '<b>' + model.length + '</b> questions found · <span class="okc">' + ok + ' ready</span>' + (bad ? ' · <span class="badc">' + bad + ' need attention</span>' : '');
    $('#pdfm-use').disabled = ok < 1;
    $('#pdfm-use').textContent = bad && ok ? 'Use ' + ok + ' ready questions' : 'Use these questions';
    $('#pdfm-note').textContent = bad && ok ? 'Questions that need attention are skipped unless you fix them.' : '';
    $('#pdfm-list').innerHTML = model.map((q, i) => {
      const pr = problem(q);
      return '<div class="pq' + (pr ? ' bad' : '') + '" data-i="' + i + '">' +
        '<div class="pq-top"><b>Q' + (i + 1) + '</b>' + (pr ? '<span class="pq-warn">' + icon('alert') + esc(pr) + '</span>' : '<span class="pq-ok">' + icon('check') + 'Ready</span>') +
        '<button class="btn ghost sm" data-act="delq" title="Remove this question">' + icon('close') + 'Remove</button></div>' +
        '<textarea data-f="q" rows="2">' + esc(q.q) + '</textarea>' +
        '<div class="pq-opts">' + q.o.map((o, k) => '<label class="pq-o' + (k === q.a ? ' on' : '') + '"><input type="radio" name="a' + i + '" data-act="a" data-k="' + k + '"' + (k === q.a ? ' checked' : '') + '><span class="k">' + LETTERS[k] + '</span>' +
          '<input data-f="o" data-k="' + k + '" value="' + esc(o) + '">' + (q.o.length > 2 ? '<button class="x" data-act="delo" data-k="' + k + '" title="Remove option">' + icon('close') + '</button>' : '') + '</label>').join('') +
          (q.o.length < MAX_OPTS ? '<button class="btn ghost sm" data-act="addo">+ Add option</button>' : '') + '</div>' +
        '<input class="pq-e" data-f="e" placeholder="Explanation shown in the answer review (optional)" value="' + esc(q.e) + '">' +
        '</div>';
    }).join('') || '<div class="empty">No questions could be read from this file. Check that it uses one of the supported formats.</div>';
  }
  function refreshCard(i){                         // update status + counts without rebuilding inputs (keeps cursor)
    const card = $('#pdfm-list').querySelector('[data-i="' + i + '"]'), pr = problem(model[i]);
    card.classList.toggle('bad', !!pr);
    card.querySelector('.pq-top span').outerHTML = pr ? '<span class="pq-warn">' + icon('alert') + esc(pr) + '</span>' : '<span class="pq-ok">' + icon('check') + 'Ready</span>';
    const bad = model.filter(problem).length, ok = model.length - bad;
    $('#pdfm-stats').innerHTML = '<b>' + model.length + '</b> questions found · <span class="okc">' + ok + ' ready</span>' + (bad ? ' · <span class="badc">' + bad + ' need attention</span>' : '');
    $('#pdfm-use').disabled = ok < 1;
    $('#pdfm-use').textContent = bad && ok ? 'Use ' + ok + ' ready questions' : 'Use these questions';
  }

  async function readFile(file){
    if (!file) return;
    const err = $('#pdfm-err'); err.textContent = '';
    $('#pdfm-drop').classList.add('busy'); $('#pdfm-drop-t').textContent = 'Reading ' + file.name + '…';
    try {
      let lines;
      if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') lines = await pdfLines(new Uint8Array(await file.arrayBuffer()));
      else lines = (await file.text()).split(/\r?\n/);
      const res = parse(lines);
      model = res.questions; model.topics = res.topics;
      fileTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      $('#pdfm-title').value = fileTitle; $('#pdfm-subject').value = stripHtml(BANK.custom ? BANK.subject || '' : '');
      $('#pdfm-drop').hidden = true; $('#pdfm-res').hidden = false;
      render();
    } catch (e) {
      err.textContent = 'Could not read this file: ' + (e && e.message ? e.message : e) + (/password/i.test(String(e)) ? ' (password-protected PDFs are not supported)' : '');
    } finally {
      $('#pdfm-drop').classList.remove('busy'); $('#pdfm-drop-t').textContent = 'Drop a PDF here';
    }
  }

  /* ---------------- save + switch the quiz to the new bank ---------------- */
  const escText = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function buildBank(){
    const ready = model.filter(q => !problem(q));
    const topics = {}, used = new Set(ready.map(q => q.topic));
    Object.entries(model.topics || {}).forEach(([k, v]) => { if (used.has(k)) topics[k] = escText(v); });
    ready.forEach(q => { if (!topics[q.topic]) topics[q.topic] = 'General'; });
    const title = ($('#pdfm-title').value || fileTitle || 'Imported quiz').trim().slice(0, 120);
    return {
      id: 'custom-' + Date.now().toString(36), title: escText(title), subject: escText(($('#pdfm-subject').value || '').trim().slice(0, 120)), custom: true, topics,
      questions: ready.map((q, i) => ({id: 'P-' + String(i + 1).padStart(3, '0'), topic: q.topic, d: 2,
        q: escText(q.q.trim()), o: q.o.map(o => escText(o.trim())), a: q.a, e: escText(q.e.trim())}))
    };
  }
  async function switchTo(bank, onErr){      // bank = object, or null for the built-in module
    const fail = m => onErr ? onErr(m) : ($('#pdfm-err').textContent = m);
    const st = Host.state;
    if (st && st.students.size && !confirm('Changing the question bank starts a new session and clears the current results. Export them first if you need them.\n\nContinue?')) return;
    try {
      if (Net.server){
        const r = await fetch(bank ? '/api/bank' : '/api/bank/reset', {method: 'POST', headers: {'Content-Type': 'application/json'}, credentials: 'same-origin', body: JSON.stringify(bank || {})});
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'server refused (' + r.status + ')');
      } else {
        if (bank) localStorage.setItem('anyquiz-bank', JSON.stringify(bank)); else localStorage.removeItem('anyquiz-bank');
        Net.send({t: 'bankchanged'});
      }
    } catch (e) {
      const quota = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message));
      return fail(quota ? 'Too large to keep in this browser (images take space). Use the LAN server (start-server.bat) or smaller / fewer images.' : 'Could not save the questions: ' + (e.message || e));
    }
    try { sessionStorage.setItem('anyquiz-auto-enter', '1'); } catch (e) {}
    location.reload();
  }

  function open(on){
    $('#pdfm').classList.toggle('on', on);
    if (on){ $('#pdfm-drop').hidden = false; $('#pdfm-res').hidden = true; $('#pdfm-err').textContent = ''; $('#pdfm-file').value = ''; }
  }

  function init(){
    $('#hb-import').onclick = () => open(true);
    $('#hb-reset').onclick = () => switchTo(null);
    $('#pdfm-x').onclick = () => open(false);
    $('#pdfm-back').onclick = () => { $('#pdfm-drop').hidden = false; $('#pdfm-res').hidden = true; };
    $('#pdfm-file').onchange = e => readFile(e.target.files[0]);
    const dz = $('#pdfm-drop');
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
    dz.addEventListener('drop', e => readFile(e.dataTransfer.files[0]));
    window.addEventListener('dragover', e => { if ($('#pdfm').classList.contains('on')) e.preventDefault(); });
    window.addEventListener('drop', e => { if ($('#pdfm').classList.contains('on')) e.preventDefault(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#pdfm').classList.contains('on')) open(false); });
    const list = $('#pdfm-list');
    list.addEventListener('input', e => {
      const card = e.target.closest('.pq'); if (!card) return;
      const q = model[+card.dataset.i], f = e.target.dataset.f;
      if (f === 'q') q.q = e.target.value; else if (f === 'e') q.e = e.target.value; else if (f === 'o') q.o[+e.target.dataset.k] = e.target.value; else return;
      refreshCard(+card.dataset.i);
    });
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const i = +b.closest('.pq').dataset.i, q = model[i], k = +b.dataset.k;
      if (b.dataset.act === 'a'){ q.a = k; render(); }
      if (b.dataset.act === 'delq'){ model.splice(i, 1); render(); }
      if (b.dataset.act === 'delo'){ e.preventDefault(); q.o.splice(k, 1); if (q.a === k) q.a = -1; else if (q.a > k) q.a--; render(); }
      if (b.dataset.act === 'addo'){ q.o.push(''); render(); }
    });
    $('#pdfm-use').onclick = () => switchTo(buildBank());
    $('#pdfm-edit').onclick = () => {                     // continue in the question editor (add images, marks, time…)
      const b = buildBank(); $('#pdfm').classList.remove('on');
      Editor.open(Editor.fromBank(b), stripHtml(b.title), stripHtml(b.subject || ''));
    };
    // bank info on the dashboard
    $('#hb-title').innerHTML = BANK.title;
    const nT = Object.keys(BANK.topics || {}).length;
    $('#hb-meta').textContent = BANK.questions.length + ' questions · ' + nT + ' topic' + (nT === 1 ? '' : 's') + (BANK.custom ? ' · your questions' : ' · built-in');
    $('#hb-reset').hidden = !BANK.custom;
  }
  return {init, parse, open, switchTo};
})();
