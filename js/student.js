/* AnyQuiz — student page: join, Quiz Room, quiz, freeze/pause, result, answer review */
/* =====================================================================
   STUDENT
   ===================================================================== */
const Student = (() => {
  let S = null, tick = null, beat = null, lockAns = false;
  const CIRC = 169.65;

  /* ---------- quiz rules: standard rules + the instructor's own rules (typed on the dashboard) ---------- */
  let QRULES = {rules: '', n: CONFIG.defaultPerStudent, sec: CONFIG.defaultSeconds, settings: null};
  try { const r = JSON.parse(localStorage.getItem('anyquiz-rules')); if (r) QRULES = Object.assign(QRULES, r); } catch (e) {}
  /* the instructor's quiz settings (Settings dialog); defaults when the host has not said otherwise */
  const SDEF = {allowSkip: true, negative: 0, passPct: 0, countdown: CONFIG.startCountdown, leaveMode: 'freeze', maxLeaves: CONFIG.maxLeaves,
    fullscreen: true, watermark: true, blockKeys: true, samePaper: false, shuffleQ: true, shuffleO: true,
    mode: 'question', examMinutes: 30, game: false, feedback: false, showRank: false, sections: false};
  const cfg = () => Object.assign({}, SDEF, (S && S.settings) || QRULES.settings || {});
  const FRAC = {0.25: '¼', 0.5: '½', 1: '1'};
  const negTxt = v => { const f = FRAC[v] || (Math.abs(v - 1 / 3) < 0.01 ? '⅓' : fmtN(v)); return BANK_VAR.m ? (v === 1 ? 'the question\'s full marks' : f + ' of the question\'s marks') : f + ' mark'; };
  function rulesHtml(n, sec){
    const c = cfg(), neg = negOf(c), mx = c.maxLeaves;
    const leave = c.leaveMode === 'freeze' ? (c.fullscreen ? 'The quiz runs in <b>full screen</b>. Leaving the window or full screen' : 'Leaving the quiz window') + ' gives a warning — after <b>' + mx + ' warning' + (mx === 1 ? '' : 's') + '</b> your quiz is <b>frozen</b> until the instructor unlocks it.'
      : c.leaveMode === 'warn' ? (c.fullscreen ? 'The quiz runs in <b>full screen</b>. ' : '') + 'Leaving the quiz window is <b>reported</b> to the instructor.'
      : c.fullscreen ? 'The quiz runs in <b>full screen</b>.' : '';
    const marks = (BANK_VAR.m ? 'Questions can carry <b>different marks</b> — shown on each question.' : '<b>+1 mark</b> for each correct answer.') +
      (neg ? ' <b>Negative marking:</b> a wrong answer loses <b>' + negTxt(neg) + '</b>. Unanswered questions get 0.' : ' No negative marks for wrong or unanswered questions.') +
      (c.passPct > 0 ? ' Pass mark: <b>' + c.passPct + '%</b>.' : '');
    const types = new Set(BANK.questions.map(qType));
    const exam = c.mode === 'exam';
    return [
      exam ? '<b>' + n + ' questions</b> in <b>' + c.examMinutes + ' minutes</b> for the whole quiz. Move between questions freely, <b>mark</b> any for review and <b>change answers</b> until you press <b>Finish quiz</b>. When the time is up the quiz is submitted automatically.' :
      BANK_VAR.t ? '<b>' + n + ' questions</b>. The time for each question is shown on the timer (usually <b>' + sec + ' seconds</b>). When the time runs out the question is left unanswered and the next one appears.'
        : '<b>' + n + ' questions</b>, <b>' + sec + ' seconds</b> each. When the time runs out the question is left unanswered and the next one appears.',
      c.samePaper ? 'Every student gets the <b>same questions</b>' + (c.shuffleQ ? ' in a <b>different order</b>.' : '.') : 'Every student gets a <b>different set' + (c.shuffleQ ? ' and order' : '') + '</b> of questions.',
      exam ? '' : 'Click an option, then <b>Submit</b> (or press <b>Enter</b>). Answers <b>cannot be changed</b> — there is no going back.' + (c.allowSkip ? '' : ' There is <b>no Skip</b> button.'),
      types.has('multi') || types.has('text') ? 'Some questions ' + [types.has('multi') ? 'have <b>more than one correct option</b> (choose all of them to get the mark)' : '', types.has('text') ? 'need a <b>typed answer</b>' : ''].filter(Boolean).join(' and some ') + '.' : '',
      c.sections ? 'Questions come <b>section by section</b> (one topic after another).' + (exam ? ' You can move freely inside a section, but once you go on to the <b>next section</b> you cannot come back.' : '') : '',
      !exam && c.game ? '<b>Game points:</b> faster correct answers earn more points, and a <b>streak</b> of correct answers gives a bonus. Your marks are counted as usual.' : '',
      !exam && (c.feedback || c.showRank) ? 'After each answer you see ' + [c.feedback ? 'whether it was <b>right</b> and the correct answer' : '', c.showRank ? 'your <b>rank</b> in the class' : ''].filter(Boolean).join(' and ') + '.' : '',
      marks, leave,
      c.blockKeys ? 'Copying, screenshots, right-click and shortcut keys are <b>blocked and reported</b>.' : '',
      'If the page closes or refreshes by mistake, open it again with the same details — you <b>continue where you left off</b>.'
    ].filter(Boolean).map(t => '<li>' + t + '</li>').join('');
  }
  const extraRules = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 12);
  function renderRules(){
    const n = S && S.settings ? S.settings.total || S.settings.perStudent : QRULES.n, sec = S && S.settings ? S.settings.seconds : QRULES.sec;
    const std = rulesHtml(n, sec), ex = extraRules(S && S.settings && S.settings.rules != null ? S.settings.rules : QRULES.rules);
    const exHtml = ex.map(t => '<li>' + esc(t) + '</li>').join('');
    $('#j-rules').innerHTML = std; $('#o-rules-std').innerHTML = std;
    $('#j-rules-extra').innerHTML = exHtml; $('#o-rules-extra').innerHTML = exHtml;
    $('#j-rules-custom').hidden = $('#o-rules-custom').hidden = !ex.length;
  }
  function setRules(r){
    if (!r) return;
    if (typeof r.rules === 'string') QRULES.rules = r.rules;
    if (r.n) QRULES.n = r.n; if (r.sec) QRULES.sec = r.sec;
    if (r.settings && typeof r.settings === 'object'){
      QRULES.settings = r.settings;
      if (S && S.mode === 'live' && !S.paper && S.settings) Object.assign(S.settings, r.settings);   // still in the Quiz Room: settings can change until Start
    }
    if (S && S.settings && typeof r.rules === 'string') S.settings.rules = r.rules;
    renderRules();
  }

  function join(practice){
    $('#j-name').value = titleCase($('#j-name').value);
    const name = $('#j-name').value, usn = $('#j-usn').value.trim().toUpperCase().replace(/\s+/g, ''), code = $('#j-code').value.trim();
    const err = $('#j-err'); err.textContent = ''; $('#j-practice').style.display = 'none';
    if (!checkAll(!practice)) return;
    if (Object.assign({}, SDEF, QRULES.settings || {}).fullscreen) fsPending = goFull();   // Join click = user gesture, so the browser allows full screen
    if (practice){
      return begin({name, usn, code: code || 'PRACTICE', mode: 'practice', settings: {perStudent: CONFIG.defaultPerStudent, seconds: CONFIG.defaultSeconds, reveal: true, total: CONFIG.defaultPerStudent}});
    }
    const nonce = Math.random();
    $('#j-btn').disabled = true; $('#j-btn').textContent = 'Connecting…';
    let done = false;
    const off = Net.on(m => {
      if (m.t !== 'joined' || m.usn !== usn || m.nonce !== nonce || done) return;
      done = true; off(); resetBtn();
      if (!m.ok) return err.textContent = m.reason;
      S = {name, usn, code, mode: 'live', settings: m.settings};
      if (m.phase === 'live') begin(S); else lobby();
    });
    Net.send({t: 'join', code, usn, name, nonce});
    setTimeout(() => { if (done) return; done = true; off(); resetBtn();
      err.textContent = 'No host found for code ' + code + '. Check the code, or ask the instructor whether the session is open.';
      if (KEYS) $('#j-practice').style.display = '';            // practice needs the answer key (offline mode only)
    }, Net.server ? 5000 : 1800);
  }
  /* "ashok  KUMAR" → "Ashok Kumar" (also after hyphen / apostrophe), applied when leaving the field */
  const titleCase = v => v.trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s'-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  /* ---------- inline field checks ---------- */
  const FIELDS = ['j-name', 'j-usn', 'j-code'];
  const HINT = {'j-name': 'As it should appear in the results', 'j-usn': 'As given by your college or school', 'j-code': 'Shown on the instructor\'s screen'};
  const RULES = {
    'j-name': v => { v = v.trim().replace(/\s+/g, ' '); if (!v) return 'Enter your full name.'; if (v.length < 3) return 'Name is too short.'; if (!/^[A-Za-z][A-Za-z .'-]*$/.test(v)) return 'Use letters only (spaces and dots allowed).'; return ''; },
    'j-usn': v => { v = v.trim().toUpperCase(); if (!v) return 'Enter your ' + idWord() + '.'; if (!CONFIG.idPattern.test(v)) return (BRANDING.idAny ? 'Use letters, numbers and . _ @ / - (max 40), ' : 'Use letters and numbers only (2–20), ') + CONFIG.idExample + '.'; return ''; },
    'j-code': v => /^\d{4}$/.test(v.trim()) ? '' : 'Enter the 4-digit code from the instructor\'s screen.'
  };
  function mark(id, force){
    const el = $('#' + id), f = el.closest('.field'), msg = RULES[id](el.value), show = force || f.dataset.touched;
    f.classList.toggle('ok', !msg);
    f.classList.toggle('bad', !!msg && !!show);
    $('#' + id + '-msg').textContent = msg && show ? msg : HINT[id];
    return !msg;
  }
  function checkAll(withCode){
    let first = null;
    FIELDS.forEach(id => { if (id === 'j-code' && !withCode) return; const f = $('#' + id).closest('.field'); f.dataset.touched = 1; f.classList.remove('bad'); void f.offsetWidth; if (!mark(id, true) && !first) first = id; });
    if (first) $('#' + first).focus();
    return !first;
  }
  function resetBtn(){ $('#j-btn').disabled = false; $('#j-btn').textContent = 'Join quiz'; }

  const AV_COLORS = ['#fcd34d', '#86efac', '#fca5a5', '#c4b5fd', '#fdba74', '#93c5fd', '#f9a8d4', '#a7f3d0'];
  const SLOTS = [[18, 34], [82, 22], [80, 70], [28, 80], [9, 58], [91, 47], [52, 94], [88, 92]];
  const initials = n => n.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const avColor = u => AV_COLORS[hashStr(u) % AV_COLORS.length];

  function lobby(){
    show('s-lobby');
    $('#l-name').textContent = S.name.split(' ')[0]; $('#l-usn').textContent = S.usn;
    $('#l-info').innerHTML = S.settings.total + ' questions · ' + (S.settings.mode === 'exam' ? (S.settings.examMinutes || 30) + ' min in total' : BANK_VAR.t ? 'timed per question' : S.settings.seconds + ' s each');
    $('#l-me').textContent = initials(S.name); $('#l-me').style.background = avColor(S.usn);
    $('#l-cta').classList.remove('go'); $('#l-cta-text').textContent = 'Waiting for the instructor to start…';
    renderRules();
    renderRoom();
    startBeat();
  }

  function renderRoom(){
    const r = S.roster || {total: 1, list: []};
    $('#l-count').textContent = Math.max(1, r.total);
    const others = r.list.filter(x => x.u !== S.usn);
    const extra = Math.max(0, r.total - 1 - others.length);
    const shown = others.length > SLOTS.length || extra > 0 ? others.slice(-(SLOTS.length - 1)) : others;
    const hidden = (r.total - 1) - shown.length;
    let html = shown.map((x, i) => '<div class="av" style="left:' + SLOTS[i][0] + '%;top:' + SLOTS[i][1] + '%;animation-delay:' + (i * 0.04) + 's"><div class="face" style="background:' + avColor(x.u) + ';animation-delay:' + (i * 0.45) + 's">' + esc(initials(x.n)) + '</div><span>' + esc(x.n.split(' ')[0]) + '</span></div>').join('');
    if (hidden > 0){ const sl = SLOTS[shown.length]; html += '<div class="av more" style="left:' + sl[0] + '%;top:' + sl[1] + '%"><div class="face">+' + hidden + '</div><span>more</span></div>'; }
    $('#l-others').innerHTML = html;
  }

  function countdown(sec){
    $('#l-cta').classList.add('go');
    const t0 = Date.now();
    const step = () => {
      if (!$('#s-lobby').classList.contains('on')) return;
      const left = sec - Math.floor((Date.now() - t0) / 1000);
      if (left <= 0) return begin(S);
      $('#l-cta-text').textContent = 'Starting quiz in ' + left + 's';
      setTimeout(step, 200);
    };
    step();
  }
  function startBeat(){ clearInterval(beat); beat = setInterval(() => S && S.mode === 'live' && Net.send({t: 'beat', code: S.code, usn: S.usn}), CONFIG.heartbeatMs); }

  let fsPending = null;
  const goFull = () => {
    try { const el = document.documentElement; if (document.fullscreenEnabled && !document.fullscreenElement && el.requestFullscreen) return el.requestFullscreen({navigationUI: 'hide'}).catch(() => {}); } catch (e) {}
    return Promise.resolve();
  };
  const needFs = () => document.fullscreenEnabled && !document.fullscreenElement;
  function startWhenFull(){
    Promise.resolve(fsPending).then(() => {
      fsPending = null;
      if (!S || S.finished) return;
      if (cfg().fullscreen && needFs()){ S.waitingFs = true; $('#o-fs').classList.add('on'); }      // ask for one click, then start
      else { S.waitingFs = false; renderQ(); }
    });
  }
  function setupQuiz(){
    show('s-quiz');
    $('#q-name').textContent = S.name; $('#q-usn').textContent = S.usn + (S.mode === 'practice' ? ' · practice mode' : '');
    $('#q-total').textContent = S.paper.length;
    $('#q-title').innerHTML = BANK.title;
    $('#q-text').textContent = ''; $('#q-opts').innerHTML = '';
    watermark();
    $('#s-quiz').classList.toggle('exam', isExam());
    $('#q-sec').classList.toggle('long', isExam());
    $('#q-stat').nextElementSibling.textContent = 'questions answered';
    $('#q-skip').hidden = !cfg().allowSkip;
    startBeat();
  }
  function begin(s){
    $('#o-rules').classList.remove('on');
    S = s; S.paper = buildPaper(S.usn, S.code, S.settings.perStudent, S.settings); S.idx = 0; S.answers = []; S.tabs = 0; S.finished = false;
    S.curIdx = -1; S.curStart = 0; S.reviewOpen = false;
    S.settings.total = S.paper.length;
    setupQuiz();
    save();
    startWhenFull();
  }

  /* ---------- USN watermark (discourages photos of the screen) ---------- */
  function watermark(){
    if (!cfg().watermark){ $('#q-wm').style.backgroundImage = 'none'; return; }
    const t = (S.name + '  ·  ' + S.usn).replace(/[<>&"']/g, '');
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='360' height='190'><text x='20' y='112' transform='rotate(-22 180 95)' font-family='Segoe UI,Arial,sans-serif' font-size='15' font-weight='700' fill='#808080' fill-opacity='0.13'>" + t + "</text></svg>";
    $('#q-wm').style.backgroundImage = 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
  }

  /* ---------- save / resume after refresh or crash ---------- */
  const RUN = 'anyquiz-run:';
  const runKey = r => RUN + r.code + ':' + r.usn;
  function save(){
    if (!S || !S.paper) return;
    const d = {name: S.name, usn: S.usn, code: S.code, mode: S.mode, settings: S.settings, paper: S.paper, answers: S.answers, idx: S.idx,
      tabs: S.tabs, frozen: !!S.frozen, curIdx: S.curIdx, curStart: S.curStart, paused: !!S.paused, pauseAt: S.pauseAt || 0,
      finished: !!S.finished, forced: !!S.forced, ex: S.ex || null, points: S.points || 0, reviewOpen: !!S.reviewOpen, marks: S.marks || null, review: S.review || null, savedAt: Date.now()};
    try { localStorage.setItem(runKey(d), JSON.stringify(d)); sessionStorage.setItem('anyquiz-run', runKey(d)); } catch (e) {}
  }
  function loadRun(k){ try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function forgetRun(r){ try { localStorage.removeItem(runKey(r)); if (sessionStorage.getItem('anyquiz-run') === runKey(r)) sessionStorage.removeItem('anyquiz-run'); } catch (e) {} }
  function pendingRuns(){
    const out = [];
    try {
      const keys = []; for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if (k && k.startsWith(RUN)) keys.push(k); }
      keys.forEach(k => { const r = loadRun(k); if (!r || Date.now() - r.savedAt > 6 * 3600e3){ localStorage.removeItem(k); return; } if (!r.finished) out.push(r); });
    } catch (e) {}
    return out.sort((a, b) => b.savedAt - a.savedAt);
  }
  let pendingRun = null;
  function offerResume(r, msg){
    pendingRun = r;
    $('#j-resume-who').textContent = r.name + ' · ' + r.usn + ' · question ' + Math.min(r.answers.length + 1, r.paper.length) + ' of ' + r.paper.length;
    $('#j-resume').hidden = false;
    if (msg) $('#j-err').textContent = msg;
  }
  function resumeRun(r){
    const err = $('#j-err');
    if (r.mode === 'practice'){ S = r; return restore(null); }
    err.textContent = 'Reconnecting to your quiz…';
    const nonce = Math.random(); let done = false;
    const off = Net.on(m => {
      if (m.t !== 'joined' || m.usn !== r.usn || m.nonce !== nonce || done) return;
      done = true; off(); err.textContent = ''; $('#j-resume').hidden = true;
      if (!m.ok){
        if (m.ended){ S = r; S.finished = false; return finish(true); }
        forgetRun(r); return err.textContent = m.reason;
      }
      S = r; S.settings = Object.assign({}, r.settings, m.settings, {total: r.paper.length});
      if (m.phase === 'lobby'){ S.paper = null; return lobby(); }
      restore(m);
    });
    Net.send({t: 'join', code: r.code, usn: r.usn, name: r.name, nonce, resume: true});
    setTimeout(() => { if (done) return; done = true; off(); err.textContent = '';
      offerResume(r, 'Could not reach the instructor\'s session ' + r.code + '. Make sure the host dashboard is open, then press Continue.'); }, Net.server ? 5000 : 1800);
  }
  function restore(m){
    S.finished = false; S.resumePending = false; S.needRender = false; S.waitingFs = false;
    S.idx = isExam() ? Math.max(0, Math.min(S.idx | 0, S.paper.length - 1)) : S.answers.length;
    if (m && m.state){ S.tabs = m.state.tabs | 0; S.frozen = !!m.state.frozen; }
    S.paused = !!(m && m.paused); if (!S.paused) S.pauseAt = 0;
    if (S.mode === 'live') S.answers.forEach(a => Net.send({t: 'ans', code: S.code, usn: S.usn, i: a.i, qid: a.qid, chosen: a.chosen, ms: a.ms}));
    if (!isExam() && S.idx >= S.paper.length) return finish(false);
    setupQuiz(); updWarnbar(); save();
    if (S.frozen){ S.needRender = true; showFrozen(); return; }
    startWhenFull();
  }

  /* ---------- pause (host) ---------- */
  function setPaused(on){
    if (!S || !S.paper || S.finished || !!S.paused === on) return;
    S.paused = on;
    if (on){ S.pauseAt = Date.now(); clearInterval(tick); if ($('#s-quiz').classList.contains('on')) $('#o-pause').classList.add('on'); }
    else {
      if (S.pauseAt && S.curStart) S.curStart += Date.now() - S.pauseAt;
      S.pauseAt = 0; $('#o-pause').classList.remove('on');
      if (!lockAns && !S.waitingFs && !S.frozen && S.curIdx === S.idx && $('#s-quiz').classList.contains('on')){ clearInterval(tick); tick = setInterval(updTimer, 100); updTimer(); }
      if (S.resumePending && !S.frozen){ S.resumePending = false; next(); }
    }
    save();
  }

  /* ---------- notices from the instructor ---------- */
  let noticeT = 0;
  function notice(text, title){
    $('#notice-title').textContent = title || 'Message from the instructor';
    $('#notice-text').textContent = text;
    const n = $('#notice'); n.classList.remove('on'); void n.offsetWidth; n.classList.add('on');
    clearTimeout(noticeT); noticeT = setTimeout(() => n.classList.remove('on'), 9000);
  }

  /* ---------- answer review (after the host ends the quiz) ---------- */
  function updReviewBtn(){
    const a = $('#r-actions');
    if (!S || !S.paper || !S.settings.reveal || S.settings.review === false){ a.innerHTML = ''; return; }
    if (S.reviewOpen && !KEYS && !S.review){ a.innerHTML = '<button class="btn ghost" disabled>' + icon('book') + 'Loading answer review…</button>'; Net.send({t: 'getresult', code: S.code, usn: S.usn}); return; }
    a.innerHTML = S.reviewOpen ? '<button class="btn" id="r-review">' + icon('book') + 'Review my answers</button>'
      : '<button class="btn ghost" disabled>' + icon('book') + 'Answer review opens when the instructor ends the quiz</button>';
  }
  let rvFilter = 'all';
  function renderReview(){
    const items = S.paper.map((p, i) => {
      const q = QMAP[p.id], a = S.answers.find(x => x.i === i), ch = a ? a.chosen : -1;
      return {i, p, q, ch, st: !hasAns(ch) ? 'skip' : isRight(q, ch) ? 'right' : 'wrong'};
    });
    const cnt = {all: items.length, right: 0, wrong: 0, skip: 0}; items.forEach(x => cnt[x.st]++);
    document.querySelectorAll('#rv-filter button').forEach(b => { b.classList.toggle('on', b.dataset.f === rvFilter); b.querySelector('i').textContent = cnt[b.dataset.f]; });
    const list = items.filter(x => rvFilter === 'all' || x.st === rvFilter);
    $('#rv-list').innerHTML = list.length ? list.map(x => '<div class="rv-item ' + x.st + '"><div class="rv-top"><b>Question ' + (x.i + 1) + '</b><span class="chip">' + BANK.topics[x.q.topic] + '</span><span class="rv-st">' +
      (x.st === 'right' ? 'Correct' : x.st === 'wrong' ? 'Wrong' : 'Unanswered') + '</span></div><div class="rv-q">' + x.q.q + (BANK_VAR.m ? ' <span class="rv-m">' + fmtN(qMarks(x.q)) + (qMarks(x.q) === 1 ? ' mark' : ' marks') + '</span>' : '') + '</div>' + qImg(x.q) + '<div class="rv-opts">' +
      rvOpts(x) +
      '</div>' + (x.q.e ? '<div class="rv-e">' + icon('bulb') + x.q.e + '</div>' : '') + '</div>').join('') : '<div class="empty">Nothing here</div>';
  }
  function rvOpts(x){
    if (qType(x.q) === 'text'){
      const acc = Array.isArray(x.q.a) ? x.q.a : [x.q.a];
      return '<div class="rv-o' + (x.st === 'right' ? ' ok' : x.st === 'wrong' ? ' no' : '') + '"><span class="k">' + icon('pencil') + '</span><span>' + (hasAns(x.ch) ? esc(x.ch) : '<span class="muted">(no answer)</span>') + '</span><em>your answer</em></div>' +
        (x.st === 'right' ? '' : '<div class="rv-o ok"><span class="k">' + icon('check') + '</span><span>' + esc(acc.join(' / ')) + '</span><em>correct</em></div>');
    }
    const good = oi => Array.isArray(x.q.a) ? x.q.a.includes(oi) : oi === x.q.a, mine = oi => Array.isArray(x.ch) ? x.ch.includes(oi) : oi === x.ch;
    return x.p.perm.map((oi, k) => '<div class="rv-o' + (good(oi) ? ' ok' : '') + (mine(oi) && !good(oi) ? ' no' : '') + '"><span class="k">' + 'ABCD'[k] + '</span><span>' + x.q.o[oi] + '</span>' +
      (mine(oi) ? '<em>your answer</em>' : good(oi) ? '<em>correct</em>' : '') + '</div>').join('');
  }
  /* correct answers + explanations arrive from the instructor only after the quiz ends */
  function mergeReview(list){ (list || []).forEach(([id, a, e]) => { if (QMAP[id]){ QMAP[id].a = a; QMAP[id].e = e; } }); }
  function openReview(){ rvFilter = 'all'; renderReview(); show('s-review'); window.scrollTo(0, 0); }

  /* ---------- showing a question (both modes) ---------- */
  const isExam = () => !!(S && S.settings && S.settings.mode === 'exam');
  const noneFor = q => qType(q) === 'multi' ? [] : qType(q) === 'text' ? '' : -1;
  const hasSel = () => !!S && (Array.isArray(S.sel) ? S.sel.length > 0 : typeof S.sel === 'string' ? S.sel.trim() !== '' : S.sel >= 0);
  function toChosen(p, q, sel){                           // what is selected on screen → answer in the bank's own option numbers
    const t = qType(q);
    if (t === 'text') return typeof sel === 'string' ? sel.trim().slice(0, 200) : '';
    if (t === 'multi') return Array.isArray(sel) ? sel.map(k => p.perm[k]).sort((a, b) => a - b) : [];
    return typeof sel === 'number' && sel >= 0 ? p.perm[sel] : -1;
  }
  function toSel(p, q, ch){                               // saved answer → what to highlight
    const t = qType(q);
    if (t === 'text') return typeof ch === 'string' ? ch : '';
    if (t === 'multi') return Array.isArray(ch) ? ch.map(i => p.perm.indexOf(i)).filter(k => k >= 0) : [];
    return typeof ch === 'number' && ch >= 0 ? p.perm.indexOf(ch) : -1;
  }
  function hintText(t){
    if (isExam()) return 'Answers are saved as you go · change them any time until you press <b>Finish quiz</b>';
    if (t === 'text') return 'Type the answer · <b>Enter</b> to submit · no going back';
    if (t === 'multi') return 'Choose <b>every</b> correct option (<b>1–4</b> / <b>A–D</b> toggle) · <b>Enter</b> to submit';
    return 'Press <b>' + (t === 'tf' ? '1–2' : '1–4') + '</b> / <b>' + (t === 'tf' ? 'A–B' : 'A–D') + '</b> to choose · <b>Enter</b> to submit · no going back';
  }
  function paintQ(){
    const p = S.paper[S.idx], q = QMAP[p.id], t = qType(q);
    $('#q-num').textContent = S.idx + 1;
    $('#q-topic').textContent = stripHtml(BANK.topics[q.topic] || '');
    document.querySelectorAll('#q-diff i').forEach((d, i) => d.classList.toggle('on', i < q.d));
    $('#q-type').hidden = t === 'mcq'; $('#q-type').textContent = t === 'multi' ? 'Select all that apply' : t === 'text' ? 'Type your answer' : t === 'tf' ? 'True or False' : '';
    $('#q-text').innerHTML = q.q;
    $('#q-img').innerHTML = qImg(q);
    $('#q-marks').textContent = BANK_VAR.m ? fmtN(qMarks(q)) + (qMarks(q) === 1 ? ' mark' : ' marks') : '';
    $('#q-opts').className = 'opts' + (t === 'text' ? ' typed' : '');
    $('#q-opts').innerHTML = t === 'text' ? '<input class="tin" id="q-input" autocomplete="off" spellcheck="false" maxlength="200" placeholder="Type your answer here">'
      : p.perm.map((oi, k) => '<button class="opt' + (t === 'multi' ? ' multi' : '') + '" data-k="' + k + '"><span class="k">' + 'ABCD'[k] + '</span><span>' + q.o[oi] + '</span></button>').join('');
    $('#q-fb').className = 'qfb'; $('#q-fb').innerHTML = '';
    $('#q-hint').innerHTML = hintText(t);
    paintSel();
    const card = document.querySelector('.qcard'); card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
    if (t === 'text') setTimeout(() => { const i = $('#q-input'); if (i && !S.paused && !S.frozen) i.focus(); }, 60);
  }
  function paintSel(){
    const s = S.sel;
    document.querySelectorAll('#q-opts .opt').forEach(b => { const k = +b.dataset.k; b.classList.toggle('sel', Array.isArray(s) ? s.includes(k) : s === k); });
    const inp = $('#q-input'), v = typeof s === 'string' ? s : '';
    if (inp && inp.value !== v) inp.value = v;
    $('#q-submit').disabled = !hasSel();
    if (isExam()) $('#q-clear').disabled = !hasSel();
  }
  function progress(n){ const pct = Math.round(n / S.paper.length * 100); $('#q-prog').style.width = pct + '%'; $('#q-pct').textContent = pct + '%'; }

  /* ---------- sections (Settings → keep each topic together) ---------- */
  const secMode = () => !!(S && S.settings && S.settings.sections);
  function secOf(i){
    if (!S._secs || S._secs.n !== S.paper.length){ const t = []; S._secs = {n: S.paper.length, of: S.paper.map(p => { const k = QMAP[p.id].topic; if (!t.includes(k)) t.push(k); return t.indexOf(k); }), names: t}; }
    return S._secs.of[i];
  }
  const secName = k => stripHtml(BANK.topics[S._secs.names[k]] || ('Section ' + (k + 1)));
  function secNotice(){
    if (!secMode() || !S.idx || secOf(S.idx) === secOf(S.idx - 1) || S.secNoted === S.idx) return;
    S.secNoted = S.idx;
    notice('Section ' + (secOf(S.idx) + 1) + ' of ' + S._secs.names.length + ': ' + secName(secOf(S.idx)), 'New section');
  }

  /* ---------- timer per question ---------- */
  function renderQ(){
    if (isExam()) return renderExam();
    const p = S.paper[S.idx], q = QMAP[p.id];
    lockAns = false;
    S.sel = noneFor(q);
    progress(S.answers.length);
    renderNav();
    paintQ();
    secNotice();
    $('#q-timeup').classList.remove('on');
    $('#q-skip').disabled = false;
    if (S.curIdx !== S.idx || !S.curStart){ S.curIdx = S.idx; S.curStart = Date.now(); }   // keep the clock on resume
    save();
    clearInterval(tick);
    if (S.paused){ S.pauseAt = S.pauseAt || Date.now(); $('#o-pause').classList.add('on'); }
    else { tick = setInterval(updTimer, 100); updTimer(); }
  }

  function updTimer(){
    if (isExam()) return updExam();
    const total = qSecs(QMAP[S.paper[S.idx].id], S.settings.seconds) * 1000, el = Date.now() - S.curStart, left = Math.max(0, total - el);
    CountUp.roll($('#q-sec'), Math.ceil(left / 1000));
    $('#q-ring').style.strokeDashoffset = CIRC * (1 - left / total);
    $('#q-timer').classList.toggle('low', left <= 5000);
    $('#q-timer').classList.toggle('mid', left > 5000 && left <= total / 2);
    if (left <= 0 && !lockAns){ $('#q-timeup').classList.add('on'); answer(S.sel, true); }   // a chosen-but-unsubmitted answer still counts
  }

  function answer(sel, timeout){
    if (lockAns || !S || S.finished || isExam()) return;
    lockAns = true; clearInterval(tick);
    const p = S.paper[S.idx], q = QMAP[p.id], ms = Math.round(Math.min(Date.now() - S.curStart, qSecs(q, S.settings.seconds) * 1000));
    const chosen = sel === -1 ? noneFor(q) : toChosen(p, q, sel), i = S.idx;
    document.querySelectorAll('#q-opts .opt').forEach(b => { b.disabled = true; });
    const inp = $('#q-input'); if (inp) inp.disabled = true;
    $('#q-skip').disabled = true; $('#q-submit').disabled = true;
    S.answers.push({i, qid: p.id, chosen, ms});
    save();
    renderNav();
    if (S.mode === 'live') Net.send({t: 'ans', code: S.code, usn: S.usn, i, qid: p.id, chosen, ms});
    if (wantAck()) return waitAck(i);
    setTimeout(next, timeout ? 900 : 380);
  }

  /* ---------- after each answer: right / wrong, points, rank (host settings) ---------- */
  const wantAck = () => S.mode === 'live' && !isExam() && (cfg().feedback || cfg().game || cfg().showRank);
  let ackT = 0;
  function waitAck(i){ S.ackWait = i; clearTimeout(ackT); ackT = setTimeout(() => { if (S.ackWait === i){ S.ackWait = -1; next(); } }, 2500); }
  const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  function showAck(m){
    if (!S || S.ackWait !== m.i) return;
    S.ackWait = -1; clearTimeout(ackT);
    const c = cfg(), p = S.paper[m.i], q = QMAP[p.id], a = S.answers.find(x => x.i === m.i), mine = a ? a.chosen : -1;
    if (m.a !== undefined){ q.a = m.a; if (m.e) q.e = m.e; }                     // also used later by the answer review
    if (typeof m.points === 'number') S.points = m.points;
    let html = '';
    if (typeof m.ok === 'boolean') html += '<b class="v">' + (m.ok ? 'Correct!' : hasAns(mine) ? 'Wrong' : 'No answer') + '</b>';
    if (c.game && m.ok) html += '<span class="pts">+' + m.pts + ' points</span>' + (m.streak > 1 ? '<span class="streak">' + icon('target') + 'Streak ' + m.streak + '</span>' : '');
    if (c.feedback && m.a !== undefined){
      const t = qType(q);
      if (t === 'text') html += '<span class="ca">Correct answer: <b>' + esc((Array.isArray(m.a) ? m.a : [m.a]).join(' / ')) + '</b></span>';
      else document.querySelectorAll('#q-opts .opt').forEach(b => {
        const oi = p.perm[+b.dataset.k], good = Array.isArray(m.a) ? m.a.includes(oi) : oi === m.a, picked = Array.isArray(mine) ? mine.includes(oi) : oi === mine;
        b.classList.toggle('right', good); b.classList.toggle('wrong', picked && !good);
      });
    }
    if (c.showRank && m.rank) html += '<span class="rank">You are <b>' + ordinal(m.rank) + '</b> of ' + m.of + '</span>';
    if (c.game) html += '<span class="tot">' + (S.points || 0) + ' points</span>';
    if (c.feedback && m.e) html += '<div class="fbe">' + icon('bulb') + '<span>' + m.e + '</span></div>';
    $('#q-fb').innerHTML = html; $('#q-fb').className = 'qfb on' + (m.ok === true ? ' ok' : m.ok === false ? ' no' : '');
    save();
    setTimeout(next, c.feedback ? (m.e ? 4000 : 2600) : 1800);
  }

  function select(k){
    if (lockAns || !S || S.finished || !S.paper) return;
    const p = S.paper[S.idx], t = qType(QMAP[p.id]);
    if (t === 'text' || k >= p.perm.length) return;
    if (t === 'multi'){ const a = Array.isArray(S.sel) ? S.sel.slice() : [], j = a.indexOf(k); if (j >= 0) a.splice(j, 1); else a.push(k); S.sel = a.sort((x, y) => x - y); }
    else S.sel = k;
    paintSel();
    if (isExam()) examRecord(true);
  }

  /* ---------- exam mode: one timer for the whole quiz, move freely, change answers until Finish ---------- */
  function renderExam(){
    const p = S.paper[S.idx], q = QMAP[p.id], a = S.answers.find(x => x.i === S.idx);
    lockAns = false;
    S.ex = S.ex || {mark: {}, seen: {}};
    S.ex.seen[S.idx] = 1; S.viewAt = Date.now();
    S.sel = a ? toSel(p, q, a.chosen) : noneFor(q);
    paintQ();
    const mk = !!S.ex.mark[S.idx];
    $('#q-mark').classList.toggle('on', mk); $('#q-mark').innerHTML = icon('pin') + (mk ? 'Marked for review' : 'Mark for review');
    const locked = secMode() && S.idx > 0 && secOf(S.idx - 1) < (S.ex.sec || 0);
    $('#q-prev').disabled = S.idx === 0 || locked;
    $('#q-next').textContent = S.idx === S.paper.length - 1 ? 'Review & finish' : secMode() && secOf(S.idx + 1) !== secOf(S.idx) ? 'Next section' : 'Next';
    secNotice();
    progress(S.answers.filter(x => hasAns(x.chosen)).length);
    renderNav();
    if (!S.curStart) S.curStart = Date.now();                // start of the whole quiz (shifted while paused)
    S.curIdx = S.idx;
    save();
    clearInterval(tick);
    if (S.paused){ S.pauseAt = S.pauseAt || Date.now(); $('#o-pause').classList.add('on'); }
    else { tick = setInterval(updExam, 250); updExam(); }
  }
  function updExam(){
    const total = Math.max(1, +S.settings.examMinutes || 30) * 60000, left = Math.max(0, total - (Date.now() - S.curStart)), s = Math.ceil(left / 1000);
    CountUp.roll($('#q-sec'), Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
    $('#q-ring').style.strokeDashoffset = CIRC * (1 - left / total);
    $('#q-timer').classList.toggle('low', left <= 60000);
    $('#q-timer').classList.toggle('mid', left > 60000 && left <= total / 4);
    if (left <= 0 && !S.finished){ clearInterval(tick); examRecord(true); $('#o-finish').classList.remove('on'); $('#q-timeup').classList.add('on'); setTimeout(() => finish(false), 900); }
  }
  /* the selection changed → save it (and tell the host; typed answers when the box is left) */
  function examRecord(send){
    if (!S || S.finished || !isExam() || !S.paper) return;
    const p = S.paper[S.idx], q = QMAP[p.id], chosen = toChosen(p, q, S.sel);
    const ix = S.answers.findIndex(x => x.i === S.idx), prev = ix >= 0 ? S.answers[ix] : null, nowT = Date.now();
    const rec = {i: S.idx, qid: p.id, chosen, ms: Math.round((prev ? prev.ms : 0) + (nowT - (S.viewAt || nowT)))};
    S.viewAt = nowT;
    const same = prev && JSON.stringify(prev.chosen) === JSON.stringify(chosen);
    if (ix >= 0) S.answers[ix] = rec; else S.answers.push(rec);
    save(); renderNav(); progress(S.answers.filter(x => hasAns(x.chosen)).length);
    if (send && S.mode === 'live' && !(same && prev.sent)){ rec.sent = true; Net.send({t: 'ans', code: S.code, usn: S.usn, i: rec.i, qid: rec.qid, chosen: rec.chosen, ms: rec.ms}); }
  }
  function goto(i, sure){
    if (!S || S.finished || !isExam() || i < 0 || i >= S.paper.length || S.frozen || S.paused) return;
    if (qType(QMAP[S.paper[S.idx].id]) === 'text') examRecord(true);
    if (secMode()){
      const cur = S.ex.sec || 0, si = secOf(i);
      if (si < cur) return;                                       // earlier sections are closed
      if (si > cur && !sure) return askSection(i);
      if (si > cur){ S.ex.sec = si; Object.keys(S.ex.mark).forEach(k => { if (secOf(+k) < si) delete S.ex.mark[k]; }); }
    }
    S.idx = i; renderExam();
  }
  /* moving on to the next section closes this one (sections + exam mode) */
  let pendGo = null;
  function askSection(i){
    const cur = S.ex.sec || 0, idx = S.paper.map((_, k) => k).filter(k => secOf(k) === cur);
    const done = idx.filter(k => { const a = S.answers.find(x => x.i === k); return a && hasAns(a.chosen); }).length;
    pendGo = i;
    $('#o-finish-title').textContent = 'Finish section ' + (cur + 1) + '?';
    $('#o-finish-msg').innerHTML = '<b>' + esc(secName(cur)) + '</b>: you answered <b>' + done + '</b> of <b>' + idx.length + '</b> questions.' +
      '<br><br>After moving on you <b>cannot come back</b> to this section.';
    $('#o-finish-ok').textContent = 'Go to section ' + (secOf(i) + 1);
    $('#o-finish').classList.add('on');
  }
  function openFinish(){
    pendGo = null; $('#o-finish-title').textContent = 'Finish the quiz?'; $('#o-finish-ok').textContent = 'Finish quiz';
    if (qType(QMAP[S.paper[S.idx].id]) === 'text') examRecord(true);
    const n = S.paper.length, done = S.answers.filter(a => hasAns(a.chosen)).length, mk = Object.keys((S.ex || {}).mark || {}).filter(k => S.ex.mark[k]).length;
    $('#o-finish-msg').innerHTML = 'You answered <b>' + done + '</b> of <b>' + n + '</b> questions.' + (n - done ? '<br><b>' + (n - done) + '</b> still unanswered.' : '') +
      (mk ? '<br><b>' + mk + '</b> marked for review.' : '') + '<br><br>After finishing you cannot change your answers.';
    $('#o-finish').classList.add('on');
  }

  const secHead = i => secMode() && (i === 0 || secOf(i) !== secOf(i - 1)) ? '<div class="qsec">Section ' + (secOf(i) + 1) + ' · ' + esc(secName(secOf(i))) + '</div>' : '';
  function renderNav(){
    const exam = isExam(), done = exam ? S.answers.filter(a => hasAns(a.chosen)).length : S.answers.length;
    $('#q-stat').textContent = done + ' / ' + S.paper.length;
    const ck = '<svg class="i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    $('#q-nav').innerHTML = S.paper.map((p, i) => {
      if (exam){
        const a = S.answers.find(x => x.i === i), ok = a && hasAns(a.chosen), mk = S.ex && S.ex.mark[i], seen = S.ex && S.ex.seen[i];
        const shut = secMode() && secOf(i) < (S.ex.sec || 0);
        const cls = (i === S.idx ? 'cur ' : '') + (ok ? 'done ' : '') + (mk ? 'flag ' : '') + (shut ? 'shut' : '');
        const note = i === S.idx ? 'Now' : mk ? 'Marked' : ok ? 'Answered' : seen ? 'Not answered' : '';
        return secHead(i) + '<button class="qn ' + cls + '" data-go="' + i + '"' + (shut ? ' disabled' : '') + '><span class="dot">' + (mk ? '!' : ok ? ck : '') + '</span>Question ' + (i + 1) + '<small>' + note + '</small></button>';
      }
      const a = S.answers[i];
      const cls = a ? (hasAns(a.chosen) ? 'done' : 'skip') : i === S.idx ? 'cur' : '';
      const mark = a ? (hasAns(a.chosen) ? ck : '–') : '';
      const note = a ? (hasAns(a.chosen) ? 'Answered' : 'Skipped') : i === S.idx ? 'Now' : '';
      return secHead(i) + '<div class="qn ' + cls + '"><span class="dot">' + mark + '</span>Question ' + (i + 1) + '<small>' + note + '</small></div>';
    }).join('');
    const cur = $('#q-nav .qn.cur'); if (cur) cur.scrollIntoView({block: 'nearest'});
  }

  function next(){
    if (S.finished) return;
    if (S.frozen || S.paused){ S.resumePending = true; return; }     // continue after unfreeze / unpause
    S.idx++;
    if (S.idx >= S.paper.length) return finish();
    renderQ();
  }

  function finish(forced){
    if (S.finished) return;
    S.finished = true; clearInterval(tick); clearInterval(beat);
    if (S.mode === 'live') Net.send({t: 'done', code: S.code, usn: S.usn});
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
    $('#o-warn').classList.remove('on'); $('#o-freeze').classList.remove('on', 'unlocked'); $('#o-fs').classList.remove('on'); $('#o-pause').classList.remove('on');
    S.frozen = false; S.waitingFs = false; S.paused = false; S.forced = !!forced;
    if (forced || S.mode === 'practice') S.reviewOpen = true;
    save();
    renderResult(forced);
  }
  function renderResult(forced){
    show('s-result');
    updReviewBtn();
    $('#r-who').textContent = S.name + ' · ' + S.usn;
    if (S.review) mergeReview(S.review);
    if (!KEYS && !S.marks && S.mode === 'live'){              // score is calculated on the instructor's laptop
      if (!S.settings.reveal){ $('#r-body').innerHTML = '<p style="margin-top:20px">Your answers have been recorded.<br><span class="muted">Your score will be shared by the instructor.</span></p>'; return; }
      $('#r-body').innerHTML = '<div class="spinner"></div><p class="muted">Getting your score from the instructor…</p>';
      Net.send({t: 'getresult', code: S.code, usn: S.usn}); return;
    }
    const rightA = a => S.marks && a.i in S.marks ? !!S.marks[a.i] : isRight(QMAP[a.qid], a.chosen);
    const total = S.paper.length, correct = S.answers.filter(rightA).length;
    const skipped = total - S.answers.filter(a => hasAns(a.chosen)).length, wrong = total - correct - skipped;
    const neg = negOf(S.settings), lost = neg ? S.answers.filter(a => hasAns(a.chosen) && !rightA(a)).reduce((x, a) => x + qMarks(QMAP[a.qid]) * neg, 0) : 0;
    const maxM = S.paper.reduce((x, p) => x + qMarks(QMAP[p.id]), 0), gotM = S.answers.filter(rightA).reduce((x, a) => x + qMarks(QMAP[a.qid]), 0) - lost;
    const passP = +S.settings.passPct || 0, passed = maxM ? gotM / maxM * 100 >= passP : false;
    $('#r-title').textContent = forced ? 'Quiz ended by instructor' : 'Quiz submitted';
    if (!S.settings.reveal){ $('#r-body').innerHTML = '<p style="margin-top:20px">Your answers have been recorded.<br><span class="muted">Your score will be shared by the instructor.</span></p>'; return; }
    const tStat = {}; S.answers.forEach(a => { const q = QMAP[a.qid]; const x = tStat[q.topic] = tStat[q.topic] || {n: 0, c: 0}; x.n++; if (rightA(a)) x.c++; });
    $('#r-body').innerHTML = '<div class="bigscore"><span id="r-num">0</span><span style="font-size:28px">/' + fmtN(maxM) + '</span></div><div class="muted">' + (BANK_VAR.m ? 'marks · ' : '') + Math.round(gotM / maxM * 100) + '%' + (lost ? ' · −' + fmtN(lost) + ' negative' : '') + '</div>' +
      (S.settings.game && S.points ? '<div class="ptsbadge">' + icon('trophy') + S.points + ' game points</div>' : '') +
      (passP > 0 ? '<div class="passbadge ' + (passed ? 'ok' : 'no') + '">' + (passed ? 'Passed' : 'Below the pass mark') + ' <span>(pass mark ' + passP + '%)</span></div>' : '') +
      '<div class="trio"><div><b style="color:var(--ok)">' + correct + '</b><span class="tiny muted">Correct</span></div><div><b style="color:var(--bad)">' + wrong + '</b><span class="tiny muted">Wrong</span></div><div><b class="muted">' + skipped + '</b><span class="tiny muted">Unanswered</span></div></div>' +
      (!Object.keys(tStat).length ? '' : '<div style="text-align:left"><label>By topic</label>' + Object.entries(tStat).map(([t, x]) => '<div class="topicrow"><span>' + BANK.topics[t] + '</span><div class="mbar"><i style="width:' + (x.c / x.n * 100) + '%"></i></div><b>' + x.c + '/' + x.n + '</b></div>').join('') + '</div>');
    CountUp.count($('#r-num'), 0, +fmtN(gotM), {duration: 1.2});
  }

  function onLeave(){
    if (!S || S.finished || S.frozen || S.waitingFs || S.paused || !$('#s-quiz').classList.contains('on') || cfg().leaveMode === 'off') return;
    if (now() - (S.lastLeave || 0) < 1500) return;   // alt-tab can fire both blur-fullscreen and hidden
    S.lastLeave = now();
    S.tabs++;
    if (S.mode === 'live') Net.send({t: 'tab', code: S.code, usn: S.usn, count: S.tabs});
    const c = cfg(), max = c.maxLeaves;
    save();
    if (c.leaveMode === 'warn'){
      $('#o-warn-msg').innerHTML = '<b>You left the quiz window' + (S.tabs > 1 ? ' (' + S.tabs + ' times)' : '') + '.</b> This has been reported to the instructor and the timer keeps running.';
      $('#o-warn').classList.add('on'); updWarnbar(); return;
    }
    if (S.tabs > max) return freeze();
    $('#o-warn-msg').innerHTML = '<b>Warning ' + S.tabs + ' of ' + max + '.</b> This has been reported to the instructor and the timer keeps running.<br>' +
      (S.tabs === max ? '<b style="color:var(--bad)">Last chance — leave once more and your quiz will be frozen.</b>' : 'After ' + max + ' warnings your quiz will be frozen.');
    $('#o-warn').classList.add('on');
    updWarnbar();
  }
  function updWarnbar(){
    const on = S.tabs > 0 && !S.frozen;
    const c = cfg();
    $('#q-warnbar').innerHTML = !on ? '' : c.leaveMode === 'warn' ? icon('alert') + 'Left the quiz window ' + S.tabs + ' time' + (S.tabs === 1 ? '' : 's') + ' — reported to the instructor'
      : icon('alert') + 'Left the quiz window ' + S.tabs + ' / ' + c.maxLeaves + ' times — one more than ' + c.maxLeaves + ' freezes your quiz';
    $('#q-warnbar').classList.toggle('on', on);
  }

  /* more than maxLeaves → freeze: answers so far stay locked, current question is closed as unanswered */
  function freeze(){
    S.frozen = true;
    $('#o-warn').classList.remove('on');
    if (isExam()) examRecord(true);
    else if (!lockAns) answer(-1, true); else clearInterval(tick);
    save();
    showFrozen();
  }
  function showFrozen(){
    const n = S.answers.filter(a => hasAns(a.chosen)).length;
    $('#o-freeze').classList.remove('unlocked');
    $('#o-freeze h3').textContent = 'Quiz frozen';
    $('#o-freeze-msg').innerHTML = 'You left the quiz window more than <b>' + cfg().maxLeaves + '</b> times.<br>Your <b>' + n + '</b> answer' + (n === 1 ? '' : 's') + ' so far are locked and saved.<br><br>Raise your hand — only the instructor can unfreeze your quiz.';
    const b = $('#o-freeze-btn');
    if (S.mode === 'practice'){ b.disabled = false; b.textContent = 'Continue (practice mode)'; }
    else { b.disabled = true; b.textContent = 'Waiting for the instructor…'; }
    $('#o-freeze').classList.add('on');
    updWarnbar();
  }
  function unfrozen(){
    if (!S || !S.frozen) return;
    S.tabs = 0;
    $('#o-freeze').classList.add('unlocked');
    $('#o-freeze h3').textContent = 'Unlocked by the instructor';
    $('#o-freeze-msg').innerHTML = 'You have <b>' + cfg().maxLeaves + '</b> chances again. The quiz continues with the next question.';
    const b = $('#o-freeze-btn'); b.disabled = false; b.textContent = 'Continue quiz';
    save();
  }
  function resume(){
    if (!S || !S.frozen) return;
    if (S.mode === 'practice') S.tabs = 0;
    S.frozen = false;
    $('#o-freeze').classList.remove('on', 'unlocked');
    try { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
    updWarnbar(); save();
    if (S.resumePending && !S.paused){ S.resumePending = false; next(); }
    else if (S.needRender){ S.needRender = false; startWhenFull(); }
  }

  function init(){
    $('#j-module').innerHTML = BANK.title; $('#j-subject').innerHTML = BANK.subject || 'Quiz';
    renderRules();
    if (Net.server) fetch('/api/rules').then(r => r.json()).then(setRules).catch(() => {});
    Net.on(m => { if (m.t === 'rules') setRules(m); });                  // instructor edited the rules
    $('#l-rules-btn').onclick = () => { renderRules(); $('#o-rules').classList.add('on'); };
    $('#o-rules-ok').onclick = () => $('#o-rules').classList.remove('on');
    $('#j-btn').onclick = () => join(false);
    $('#j-practice-btn').onclick = () => join(true);
    $('#j-code').addEventListener('input', e => e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4));
    $('#j-usn').addEventListener('input', e => { const c = e.target.selectionStart; e.target.value = e.target.value.toUpperCase().replace(BRANDING.idAny ? /[^A-Z0-9@._\/-]/g : /[^A-Z0-9\/-]/g, ''); try { e.target.setSelectionRange(c, c); } catch (x) {} });
    FIELDS.forEach((id, i) => {
      const el = $('#' + id);
      $('#' + id + '-msg').textContent = HINT[id];
      el.addEventListener('input', () => mark(id));
      el.addEventListener('blur', () => { if (id === 'j-name') el.value = titleCase(el.value); if (el.value.trim()) el.closest('.field').dataset.touched = 1; mark(id); });
      el.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        el.closest('.field').dataset.touched = 1;
        if (!mark(id, true)) return;
        if (i < FIELDS.length - 1) $('#' + FIELDS[i + 1]).focus(); else join(false);
      });
    });
    $('#q-opts').addEventListener('click', e => { const b = e.target.closest('.opt'); if (b) select(+b.dataset.k); });
    $('#q-opts').addEventListener('dblclick', e => {                    // double-click = choose + submit (single-answer questions)
      const b = e.target.closest('.opt'); if (!b || !S || isExam() || qType(QMAP[S.paper[S.idx].id]) === 'multi') return;
      select(+b.dataset.k); answer(S.sel);
    });
    $('#q-opts').addEventListener('input', e => {
      if (e.target.id !== 'q-input' || !S || lockAns) return;
      S.sel = e.target.value; $('#q-submit').disabled = !hasSel();
      if (isExam()){ $('#q-clear').disabled = !hasSel(); examRecord(false); }
    });
    $('#q-opts').addEventListener('change', e => { if (e.target.id === 'q-input' && isExam()) examRecord(true); });
    $('#q-skip').onclick = () => answer(-1);
    $('#q-submit').onclick = () => { if (hasSel()) answer(S.sel); };
    /* exam mode buttons */
    $('#q-prev').onclick = () => goto(S.idx - 1);
    $('#q-next').onclick = () => S.idx < S.paper.length - 1 ? goto(S.idx + 1) : openFinish();
    $('#q-mark').onclick = () => { if (!S || !S.ex) return; S.ex.mark[S.idx] = !S.ex.mark[S.idx]; if (!S.ex.mark[S.idx]) delete S.ex.mark[S.idx]; renderExam(); };
    $('#q-clear').onclick = () => { if (!S || !isExam()) return; S.sel = noneFor(QMAP[S.paper[S.idx].id]); paintSel(); examRecord(true); };
    $('#q-finish').onclick = () => { if (S && isExam() && !S.finished) openFinish(); };
    $('#q-nav').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) goto(+b.dataset.go); });
    $('#o-finish-back').onclick = () => { pendGo = null; $('#o-finish').classList.remove('on'); };
    $('#o-finish-ok').onclick = () => {
      $('#o-finish').classList.remove('on');
      if (!S || S.finished) return;
      if (pendGo != null){ const i = pendGo; pendGo = null; return goto(i, true); }
      clearInterval(tick); finish(false);
    };
    Net.on(m => { if (m.t === 'ack' && S && m.code === S.code && m.usn === S.usn) showAck(m); });
    document.addEventListener('keydown', e => {
      if (!$('#s-quiz').classList.contains('on') || document.querySelector('#o-warn.on, #o-freeze.on, #o-fs.on, #o-pause.on, #o-finish.on')) return;
      if (e.ctrlKey || e.metaKey || e.altKey || !S) return;
      const typing = e.target && e.target.id === 'q-input';
      if (e.key === 'Enter'){
        e.preventDefault();
        if (isExam()){ if (typing) examRecord(true); S.idx < S.paper.length - 1 ? goto(S.idx + 1) : openFinish(); }
        else if (hasSel()) answer(S.sel);
        return;
      }
      if (typing) return;
      if (isExam() && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')){ e.preventDefault(); goto(S.idx + (e.key === 'ArrowRight' ? 1 : -1)); return; }
      const k = {'1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3}[e.key.toLowerCase()];
      if (k !== undefined){ e.preventDefault(); select(k); }
    });
    $('#o-freeze-btn').onclick = resume;
    /* block copy / print / save / view-source / devtools / reload shortcuts during the quiz */
    document.addEventListener('keydown', e => {
      if (!$('#s-quiz').classList.contains('on') || !cfg().blockKeys) return;
      const k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey;
      const bad = e.key === 'F12' || e.key === 'F5' || e.key === 'F7' || e.key === 'ContextMenu' ||
        (mod && ['c', 'v', 'x', 'p', 'u', 's', 'a', 'f', 'r', 'g', 'j', 'h', 'd', 'o', 'e', 'k', 'l'].includes(k)) ||
        (mod && e.shiftKey && ['i', 'j', 'c', 'k', 'delete'].includes(k)) || (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home'));
      if (bad){ e.preventDefault(); e.stopPropagation(); }
    }, true);
    document.addEventListener('keyup', e => {
      if (e.key !== 'PrintScreen' || !S || S.finished || !$('#s-quiz').classList.contains('on') || !cfg().blockKeys) return;
      try { navigator.clipboard && navigator.clipboard.writeText('').catch(() => {}); } catch (x) {}
      notice('Screenshots are not allowed during the quiz. This has been reported.', 'Screenshot blocked');
      if (S.mode === 'live') Net.send({t: 'flag', code: S.code, usn: S.usn, kind: 'printscreen'});
    });
    ['dragstart', 'drop'].forEach(ev => document.addEventListener(ev, e => { if ($('#s-quiz').classList.contains('on')) e.preventDefault(); }));
    /* review + resume UI */
    $('#r-actions').addEventListener('click', e => { if (e.target.closest('#r-review')) openReview(); });
    $('#rv-back').onclick = () => renderResult(S.forced);
    $('#rv-filter').addEventListener('click', e => { const b = e.target.closest('button'); if (b){ rvFilter = b.dataset.f; renderReview(); } });
    $('#j-resume-btn').onclick = () => { if (!pendingRun) return; fsPending = goFull(); $('#j-resume').hidden = true; resumeRun(pendingRun); };
    $('#j-resume-x').onclick = () => { if (pendingRun) forgetRun(pendingRun); pendingRun = null; $('#j-resume').hidden = true; $('#j-err').textContent = ''; };
    $('#o-fs-btn').onclick = () => {
      goFull().then(() => { if (!S || !S.waitingFs) return; S.waitingFs = false; $('#o-fs').classList.remove('on'); renderQ(); });
    };
    $('#o-warn-btn').onclick = () => { $('#o-warn').classList.remove('on'); try { document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {} };
    document.addEventListener('visibilitychange', () => { if (document.hidden) onLeave(); });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && S && !S.finished && $('#s-quiz').classList.contains('on') && cfg().fullscreen) onLeave(); });
    ['copy', 'cut', 'contextmenu', 'selectstart'].forEach(ev => document.addEventListener(ev, e => { if ($('#s-quiz').classList.contains('on') && cfg().blockKeys && !(ev === 'selectstart' && e.target && e.target.id === 'q-input')) e.preventDefault(); }));
    window.addEventListener('beforeunload', e => { if (S && !S.finished && ($('#s-quiz').classList.contains('on') || $('#s-lobby').classList.contains('on'))){ e.preventDefault(); e.returnValue = ''; } });
    Net.on(m => {
      if (!S || S.mode !== 'live' || m.code !== S.code) return;
      if (m.t === 'start' && $('#s-lobby').classList.contains('on') && !$('#l-cta').classList.contains('go')){ S.settings = m.settings; countdown(Math.max(0, +cfg().countdown || 0)); }
      if (m.t === 'unfreeze' && m.usn === S.usn) unfrozen();
      if (m.t === 'pause') setPaused(!!m.on);
      if (m.t === 'hostbeat' && S.paper && !S.finished && typeof m.paused === 'boolean' && m.paused !== !!S.paused) setPaused(m.paused);
      if (m.t === 'notice' && m.text) notice(m.text);
      if (m.t === 'result' && m.usn === S.usn && S.paper){
        S.marks = Object.fromEntries(m.marks || []);
        if (m.review){ S.review = m.review; mergeReview(m.review); S.reviewOpen = true; }
        save();
        if ($('#s-result').classList.contains('on')) renderResult(S.forced);
        else if ($('#s-review').classList.contains('on')) renderReview();
      }
      if (m.t === 'end' && S.finished && !S.reviewOpen){ S.reviewOpen = true; save(); updReviewBtn(); }
      if (m.t === 'end' && !S.finished && S.paper) finish(true);
      if (m.t === 'end' && !S.paper){ show('s-result'); $('#r-title').textContent = 'Quiz ended'; $('#r-body').innerHTML = '<p class="muted" style="margin-top:14px">The instructor ended the session before you started.</p>'; }
      if (m.t === 'roster'){ S.roster = m; if ($('#s-lobby').classList.contains('on')) renderRoom(); }
    });
    /* instructor switched to another question bank → start fresh with the new questions */
    Net.on(m => {
      if (m.t !== 'bankchanged') return;
      try { Object.keys(localStorage).filter(k => k.startsWith('anyquiz-run:')).forEach(k => localStorage.removeItem(k)); sessionStorage.removeItem('anyquiz-run'); } catch (e) {}
      location.replace(location.pathname);
    });
    /* on load: continue this tab's quiz after a refresh, or offer an unfinished quiz found on this PC */
    if (location.hash !== '#host'){
      let k = null; try { k = sessionStorage.getItem('anyquiz-run'); } catch (e) {}
      const r = k && loadRun(k);
      if (r && r.finished){ S = r; renderResult(r.forced); }
      else if (r && r.paper){ resumeRun(r); }
      else { const pr = pendingRuns()[0]; if (pr) offerResume(pr); }
    }
  }
  return {init};
})();

/* =====================================================================
   ROUTER (student page) — old links to index.html#host go to host.html
   ===================================================================== */
function route(){
  if (location.hash === '#host'){ location.replace('host.html'); return; }
  if (!document.querySelector('#s-quiz.on, #s-lobby.on, #s-result.on, #s-review.on')) show('s-join');
}
window.addEventListener('hashchange', route);

/* ---------- boot ---------- */
Net.connect();
Student.init();
route();
BG.init();

