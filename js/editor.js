/* AnyQuiz — question editor (instructor page)
   Type questions by hand, add an image, set the correct answer, marks and time for each question.
   Works on the current question bank, a blank one, a PDF import, or a saved backup (.json).            */
const Editor = (() => {
  const L = 'ABCD', MAX = 4;
  const TIMES = [0, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300];
  let qs = [], cur = 0, dirty = false;

  /* ---------- model ---------- */
  /* model: ty = mcq | tf | multi | text;  a = index (mcq, tf) or [indexes] (multi);  acc = accepted answers, one per line (text) */
  const blank = topic => ({ty: 'mcq', q: '', o: ['', '', '', ''], a: -1, acc: '', tol: 0, e: '', topic: topic || 'General', t: 0, m: 1, d: 2, img: ''});
  const fromBank = b => (b.questions || []).map(q => {
    const ty = qType(q);
    return {ty, q: q.q || '', o: ty === 'text' ? ['', '', '', ''] : (q.o || []).slice(), a: ty === 'multi' ? (Array.isArray(q.a) ? q.a.slice() : []) : typeof q.a === 'number' ? q.a : -1,
      acc: ty === 'text' ? (Array.isArray(q.a) ? q.a : [q.a || '']).join('\n') : '', tol: +q.tol || 0, e: q.e || '',
      topic: stripHtml((b.topics || {})[q.topic] || 'General'), t: +q.t || 0, m: +q.m > 0 ? +q.m : 1, d: q.d || 2, img: q.img || ''};
  });
  const accList = q => String(q.acc || '').split('\n').map(x => x.trim()).filter(Boolean);
  const problem = q => !stripHtml(q.q).trim() && !q.img ? 'Type the question'
    : q.ty === 'text' ? (!accList(q).length ? 'Type at least one accepted answer' : !(q.m > 0) ? 'Marks must be more than 0' : '')
    : q.o.length < 2 ? 'Needs at least 2 options'
    : q.o.some(o => !stripHtml(o).trim()) ? 'An option is empty'
    : q.ty === 'multi' ? (!q.a.length ? 'Tick every correct option (at least one)' : !(q.m > 0) ? 'Marks must be more than 0' : '')
    : q.a < 0 || q.a >= q.o.length ? 'Choose the correct answer'
    : !(q.m > 0) ? 'Marks must be more than 0' : '';
  const TY_SHORT = {tf: 'T/F', multi: 'Multi', text: 'Typed'};
  /* switch a question to another type, keeping what still fits */
  function setType(q, ty){
    if (ty === q.ty) return;
    if (ty === 'tf'){ q.o = ['True', 'False']; q.a = -1; }
    else if (q.ty === 'tf'){ q.o = ['', '', '', '']; q.a = -1; }
    if (ty === 'multi') q.a = Array.isArray(q.a) ? q.a : q.a >= 0 ? [q.a] : [];
    else if (ty !== 'text') q.a = Array.isArray(q.a) ? (q.a.length ? q.a[0] : -1) : q.a;
    q.ty = ty;
  }
  /* allow only <sub> <sup> <b> <i> <br>; everything else that looks like a tag is shown as text */
  const safe = s => String(s || '').replace(/<(?!\/?(sub|sup|b|i|br)\s*\/?>)/gi, '&lt;').trim();

  /* ---------- list ---------- */
  function renderList(){
    const bad = qs.filter(problem).length;
    $('#qe-count').innerHTML = '<b>' + qs.length + '</b> question' + (qs.length === 1 ? '' : 's') + (bad ? ' · <span class="badc">' + bad + ' need attention</span>' : '') +
      ' · ' + fmtN(qs.reduce((x, q) => x + (+q.m || 0), 0)) + ' marks';
    $('#qe-list').innerHTML = qs.map((q, i) => {
      const t = stripHtml(q.q).trim() || (q.img ? '(image question)' : 'New question');
      return '<button class="qe-item' + (i === cur ? ' on' : '') + (problem(q) ? ' bad' : '') + '" data-i="' + i + '"><span class="n">' + (i + 1) + '</span><span class="tx">' + esc(t.length > 70 ? t.slice(0, 68) + '…' : t) + '</span>' +
        '<span class="bd">' + (TY_SHORT[q.ty] ? '<i>' + TY_SHORT[q.ty] + '</i>' : '') + (q.img ? icon('camera') : '') + (q.t ? '<i>' + q.t + 's</i>' : '') + (q.m !== 1 ? '<i>' + fmtN(q.m) + 'm</i>' : '') + '</span></button>';
    }).join('') || '<div class="empty">No questions yet</div>';
    $('#qe-save').disabled = !qs.length || bad > 0;
    $('#qe-save-note').textContent = bad ? 'Fix the questions marked in red to save.' : '';
  }

  /* ---------- form ---------- */
  function renderForm(){
    const q = qs[cur], f = $('#qe-form');
    if (!q){ f.innerHTML = '<div class="empty">Click <b>Add question</b> to start.</div>'; renderPreview(); return; }
    const topics = [...new Set(qs.map(x => x.topic).filter(Boolean))];
    f.innerHTML =
      '<div class="qe-row4">' +
        '<div><label>Topic</label><input data-f="topic" list="qe-topics" value="' + esc(q.topic) + '" maxlength="60"><datalist id="qe-topics">' + topics.map(t => '<option value="' + esc(t) + '">').join('') + '</datalist></div>' +
        '<div><label>Time</label><select data-f="t">' + TIMES.map(t => '<option value="' + t + '"' + (q.t === t ? ' selected' : '') + '>' + (t ? (t < 60 ? t + ' seconds' : t / 60 + ' min') : 'Default (Quiz settings)') + '</option>').join('') + (q.t && !TIMES.includes(q.t) ? '<option value="' + q.t + '" selected>' + q.t + ' seconds</option>' : '') + '</select></div>' +
        '<div><label>Marks</label><input data-f="m" type="number" min="0.5" max="100" step="0.5" value="' + q.m + '"></div>' +
        '<div><label>Difficulty</label><select data-f="d">' + ['', 'Easy', 'Medium', 'Hard'].map((x, k) => k ? '<option value="' + k + '"' + (q.d === k ? ' selected' : '') + '>' + x + '</option>' : '').join('') + '</select></div>' +
      '</div>' +
      '<label>Question type</label><div class="qe-types">' + Object.entries(TYPE_NAMES).map(([k, n]) => '<button class="qe-ty' + (q.ty === k ? ' on' : '') + '" data-act="ty" data-ty="' + k + '">' + n + '</button>').join('') + '</div>' +
      '<label>Question <span class="muted">— you can use &lt;sub&gt;2&lt;/sub&gt;, &lt;sup&gt;2&lt;/sup&gt;, &lt;b&gt;bold&lt;/b&gt;</span></label>' +
      '<textarea data-f="q" rows="3" placeholder="Type the question here">' + esc(q.q) + '</textarea>' +
      '<label>Image <span class="muted">— optional: a diagram, graph, table or formula</span></label>' +
      (q.img ? '<div class="qe-img"><img src="' + q.img + '" alt=""><div><button class="btn ghost sm" data-act="imgpick">' + icon('refresh') + 'Replace</button><button class="btn ghost sm" data-act="imgdel">' + icon('close') + 'Remove</button></div></div>'
             : '<div class="qe-drop" data-act="imgpick">' + icon('camera') + '<span><b>Add an image</b> — click, drop a picture here, or paste with Ctrl+V</span></div>') +
      (q.ty === 'text'
        ? '<label>Accepted answers <span class="muted">— one per line; capitals and extra spaces are ignored</span></label>' +
          '<textarea data-f="acc" rows="3" placeholder="e.g. Bayes theorem&#10;Bayes rule">' + esc(q.acc) + '</textarea>' +
          '<div class="qe-row4"><div><label>Number tolerance <span class="muted">— for numeric answers</span></label><input data-f="tol" type="number" min="0" step="any" value="' + (q.tol || 0) + '"></div>' +
          '<div style="grid-column:span 3" class="muted tiny qe-tolnote">e.g. accepted answer 3.14 with tolerance 0.01 also accepts 3.13 – 3.15. Leave 0 for exact answers.</div></div>'
        : '<label>Options <span class="muted">— ' + (q.ty === 'multi' ? 'tick <b>every</b> correct option' : q.ty === 'tf' ? 'click the circle next to the correct answer' : 'click the circle next to the correct answer') + '</span></label>' +
          '<div class="qe-opts' + (q.ty === 'multi' ? ' multi' : '') + '">' + q.o.map((o, k) => '<div class="qe-o' + (isOn(q, k) ? ' on' : '') + '"><button class="rad" data-act="a" data-k="' + k + '" title="Mark as correct answer"></button><span class="k">' + L[k] + '</span>' +
            '<input data-f="o" data-k="' + k + '" value="' + esc(o) + '" placeholder="Option ' + L[k] + '"' + (q.ty === 'tf' ? ' readonly' : '') + '>' + (q.o.length > 2 && q.ty !== 'tf' ? '<button class="x" data-act="delo" data-k="' + k + '" title="Remove option">' + icon('close') + '</button>' : '') + '</div>').join('') +
            (q.o.length < MAX && q.ty !== 'tf' ? '<button class="btn ghost sm" data-act="addo">+ Add option</button>' : '') + '</div>') +
      '<label>Explanation <span class="muted">— optional, shown to students in the answer review</span></label>' +
      '<input data-f="e" value="' + esc(q.e) + '" placeholder="Why this answer is correct">' +
      '<div class="qe-tools"><span class="qe-prob" id="qe-prob"></span>' +
        '<button class="btn ghost sm" data-act="up" title="Move up"' + (cur ? '' : ' disabled') + '>Move up</button>' +
        '<button class="btn ghost sm" data-act="down" title="Move down"' + (cur < qs.length - 1 ? '' : ' disabled') + '>Move down</button>' +
        '<button class="btn ghost sm" data-act="dup">Duplicate</button>' +
        '<button class="btn ghost sm danger" data-act="del">' + icon('close') + 'Delete</button></div>';
    updProblem(); renderPreview();
  }
  const isOn = (q, k) => Array.isArray(q.a) ? q.a.includes(k) : k === q.a;
  function updProblem(){
    const p = qs[cur] && problem(qs[cur]), el = $('#qe-prob');
    if (el) el.innerHTML = p ? icon('alert') + esc(p) : icon('check') + 'Ready';
    if (el) el.className = 'qe-prob ' + (p ? 'bad' : 'ok');
  }
  function renderPreview(){
    const q = qs[cur], el = $('#qe-prev');
    if (!q){ el.innerHTML = ''; return; }
    el.innerHTML = '<div class="qe-pv-meta"><span class="chip">' + esc(q.topic || 'General') + '</span>' + (q.ty !== 'mcq' ? '<span class="chip ty">' + TYPE_NAMES[q.ty] + '</span>' : '') + '<span class="chip mk">' + fmtN(q.m) + (q.m === 1 ? ' mark' : ' marks') + '</span><span class="muted tiny">' + (q.t ? q.t + ' s' : 'default time') + '</span></div>' +
      '<div class="qtext"><b class="qno">Question ' + (cur + 1) + ':</b> ' + (safe(q.q) || '<span class="muted">…</span>') + '</div>' + qImg(q) +
      (q.ty === 'text' ? '<input class="tin" disabled placeholder="Students type the answer here"><div class="muted tiny" style="margin-top:6px">Accepted: ' + (esc(accList(q).join(' / ')) || '…') + (q.tol ? ' (± ' + q.tol + ')' : '') + '</div>'
        : '<div class="opts">' + q.o.map((o, k) => '<div class="opt' + (q.ty === 'multi' ? ' multi' : '') + (isOn(q, k) ? ' sel' : '') + '" data-k="' + k + '"><span class="k">' + L[k] + '</span><span>' + (safe(o) || '<span class="muted">…</span>') + '</span></div>').join('') + '</div>');
  }

  /* ---------- images: shrink big photos so the quiz stays fast ---------- */
  function readImage(file){
    return new Promise((res, rej) => {
      if (!file || !/^image\/(png|jpe?g|gif|webp)$/.test(file.type)) return rej(new Error('Use a PNG, JPG, GIF or WebP image.'));
      const fr = new FileReader();
      fr.onerror = () => rej(new Error('Could not read the image.'));
      fr.onload = () => {
        const url = fr.result;
        if (file.size <= 300 * 1024) return res(url);                     // small enough: keep as it is
        const im = new Image();
        im.onerror = () => rej(new Error('Could not open the image.'));
        im.onload = () => {
          const k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas');
          c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.85));
        };
        im.src = url;
      };
      fr.readAsDataURL(file);
    });
  }
  async function setImage(file){
    try { qs[cur].img = await readImage(file); dirty = true; renderForm(); renderList(); }
    catch (e) { msg(e.message); }
  }
  const msg = t => { $('#qe-msg').textContent = t || ''; if (t) setTimeout(() => { if ($('#qe-msg').textContent === t) $('#qe-msg').textContent = ''; }, 5000); };

  /* ---------- save / backup ---------- */
  function toBank(){
    const names = [...new Set(qs.map(q => (q.topic || 'General').trim() || 'General'))], topics = {}, keyOf = {};
    names.forEach((n, i) => { let k = n.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20) || 't'; while (topics[k]) k += i; topics[k] = n.replace(/</g, '&lt;'); keyOf[n] = k; });
    const title = ($('#qe-title').value || 'My quiz').trim().slice(0, 120);
    return {
      id: 'custom-' + Date.now().toString(36), title: title.replace(/</g, '&lt;'), subject: ($('#qe-subject').value || '').trim().slice(0, 120).replace(/</g, '&lt;'), custom: true, topics,
      questions: qs.map((q, i) => {
        const o = {id: 'Q-' + String(i + 1).padStart(3, '0'), topic: keyOf[(q.topic || 'General').trim() || 'General'], d: +q.d || 2,
          q: safe(q.q), o: q.ty === 'text' ? [] : q.o.map(safe), a: q.ty === 'text' ? accList(q) : q.ty === 'multi' ? q.a.slice().sort((x, y) => x - y) : q.a, e: safe(q.e)};
        if (q.ty !== 'mcq') o.ty = q.ty;
        if (q.ty === 'text' && +q.tol > 0) o.tol = +q.tol;
        if (q.t) o.t = +q.t; if (+q.m !== 1) o.m = +q.m; if (q.img) o.img = q.img;
        return o;
      })
    };
  }
  function download(){
    const b = toBank(), name = (stripHtml(b.title) || 'quiz').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(b, null, 1)], {type: 'application/json'}));
    a.download = name + '_questions.json'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    msg('Backup downloaded. Keep it to reuse or move these questions to another laptop.');
  }
  async function openBackup(file){
    try {
      const b = JSON.parse(await file.text());
      if (!b || !Array.isArray(b.questions) || !b.questions.length) throw new Error('This file has no questions.');
      load(fromBank(b), stripHtml(b.title || file.name), stripHtml(b.subject || '')); msg('Loaded ' + b.questions.length + ' questions from ' + file.name + '.');
    } catch (e) { msg('Could not open the backup: ' + e.message); }
  }

  /* ---------- open / close ---------- */
  function load(list, title, subject){
    qs = list.length ? list : [blank()]; cur = 0; dirty = false;
    $('#qe-title').value = title || '';
    if (subject != null) $('#qe-subject').value = subject;
    renderList(); renderForm();
  }
  function open(list, title, subject){
    $('#qed').classList.add('on');
    load(list || fromBank(BANK), title != null ? title : stripHtml(BANK.title), subject != null ? subject : stripHtml(BANK.subject || ''));
  }
  function close(){
    if (dirty && !confirm('Close the editor without saving your changes?')) return;
    $('#qed').classList.remove('on');
  }

  function init(){
    $('#hb-edit').onclick = () => open();
    $('#qe-x').onclick = close;
    $('#qe-help-btn').onclick = () => $('#qe-help').classList.toggle('on');
    $('#qe-new').onclick = () => { if (!dirty || confirm('Start a blank question set? Unsaved changes are lost.')) load([blank()], 'New quiz', ''); };
    $('#qe-dl').onclick = download;
    $('#qe-open').onchange = e => { if (e.target.files[0]) openBackup(e.target.files[0]); e.target.value = ''; };
    $('#qe-img-file').onchange = e => { if (e.target.files[0]) setImage(e.target.files[0]); e.target.value = ''; };
    $('#qe-add').onclick = () => { const t = qs[cur] ? qs[cur].topic : 'General'; qs.splice(cur + 1, 0, blank(t)); cur = Math.min(cur + 1, qs.length - 1); dirty = true; renderList(); renderForm(); $('#qe-form textarea').focus(); };
    $('#qe-list').addEventListener('click', e => { const b = e.target.closest('.qe-item'); if (!b) return; cur = +b.dataset.i; renderList(); renderForm(); });
    const form = $('#qe-form');
    form.addEventListener('input', e => {
      const q = qs[cur], el = e.target, f = el.dataset.f; if (!q || !f) return;
      if (f === 'o') q.o[+el.dataset.k] = el.value;
      else if (f === 'm') q.m = Math.max(0, parseFloat(el.value) || 0);
      else if (f === 't' || f === 'd') q[f] = +el.value;
      else if (f === 'tol') q.tol = Math.max(0, parseFloat(el.value) || 0);
      else q[f] = el.value;
      dirty = true; updProblem(); renderPreview(); renderList();
    });
    form.addEventListener('change', e => { if (e.target.dataset.f === 'topic') renderForm(); });
    form.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const q = qs[cur], k = +b.dataset.k, act = b.dataset.act;
      if (act === 'imgpick') return $('#qe-img-file').click();
      if (act === 'imgdel'){ q.img = ''; }
      if (act === 'ty'){ setType(q, b.dataset.ty); }
      if (act === 'a'){ if (q.ty === 'multi'){ const j = q.a.indexOf(k); if (j >= 0) q.a.splice(j, 1); else q.a.push(k); } else q.a = k; }
      if (act === 'addo' && q.o.length < MAX){ q.o.push(''); }
      if (act === 'delo'){ q.o.splice(k, 1);
        if (Array.isArray(q.a)) q.a = q.a.filter(x => x !== k).map(x => x > k ? x - 1 : x);
        else if (q.a === k) q.a = -1; else if (q.a > k) q.a--; }
      if (act === 'up' && cur > 0){ [qs[cur - 1], qs[cur]] = [qs[cur], qs[cur - 1]]; cur--; }
      if (act === 'down' && cur < qs.length - 1){ [qs[cur + 1], qs[cur]] = [qs[cur], qs[cur + 1]]; cur++; }
      if (act === 'dup'){ qs.splice(cur + 1, 0, JSON.parse(JSON.stringify(q))); cur++; }
      if (act === 'del'){ if (!confirm('Delete question ' + (cur + 1) + '?')) return; qs.splice(cur, 1); cur = Math.max(0, Math.min(cur, qs.length - 1)); }
      dirty = true; renderList(); renderForm();
    });
    form.addEventListener('dragover', e => { if (e.target.closest('.qe-drop')){ e.preventDefault(); e.target.closest('.qe-drop').classList.add('over'); } });
    form.addEventListener('dragleave', e => { const d = e.target.closest('.qe-drop'); if (d) d.classList.remove('over'); });
    form.addEventListener('drop', e => { const d = e.target.closest('.qe-drop'); if (!d) return; e.preventDefault(); d.classList.remove('over'); setImage(e.dataTransfer.files[0]); });
    document.addEventListener('paste', e => {
      if (!$('#qed').classList.contains('on') || !qs[cur]) return;
      const it = [...(e.clipboardData || {}).items || []].find(x => x.kind === 'file' && /^image\//.test(x.type));
      if (it){ e.preventDefault(); setImage(it.getAsFile()); }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#qed').classList.contains('on') && !$('#qe-help').classList.contains('on')) close(); else if (e.key === 'Escape') $('#qe-help').classList.remove('on'); });
    $('#qe-save').onclick = () => {
      if (qs.some(problem)) return;
      dirty = false;
      PdfImport.switchTo(toBank(), err => { dirty = true; msg(err); });
    };
  }
  return {init, open, fromBank};
})();
