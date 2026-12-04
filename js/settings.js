/* AnyQuiz — Settings dialog (instructor page)
   - Questions & marks + Fair play: this session's quiz settings (locked once the quiz starts), optionally saved as defaults
   - Join page & look: saved for every screen (server: data/brand.json, demo: this browser)
   - Instructor: idle lock for this dashboard (this PC) */
const Settings = (() => {
  const SECS = [5, 8, 10, 12, 15, 20, 25, 30, 45, 60, 90, 120];
  let accent = '';
  const v = id => $('#' + id), chk = (id, on) => { v(id).checked = !!on; }, num = (id, d) => { const n = parseFloat(v(id).value); return isNaN(n) ? d : n; };

  function swatches(){
    v('st-sw').innerHTML = Object.entries(ACCENTS).map(([n, c]) => '<button type="button" class="sw" data-c="' + c + '" title="' + n + '" aria-label="' + n + '" style="--c:' + c + '"></button>').join('') +
      '<label class="sw sw-custom" title="Any colour"><input type="color" id="st-color"><span>Custom</span></label>';
    markSw();
  }
  function markSw(){
    const cur = (accent || ACCENTS.Blue).toLowerCase();
    document.querySelectorAll('#st-sw .sw[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c.toLowerCase() === cur));
    const custom = !Object.values(ACCENTS).some(c => c.toLowerCase() === cur);
    v('st-color').value = cur; v('st-color').parentElement.classList.toggle('on', custom);
  }
  /* live preview of the accent while the dialog is open */
  function previewAccent(){ const keep = BRANDING.accent; BRANDING.accent = accent; applySite(); BRANDING.accent = keep; }

  function tab(name){
    document.querySelectorAll('#st-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    document.querySelectorAll('#setm .st-pane').forEach(p => p.classList.toggle('on', p.dataset.pane === name));
  }

  function fill(){
    const H = Host.state, q = H ? H.settings : QDEF, locked = !!H && H.phase !== 'lobby';
    v('st-n').max = BANK.questions.length; v('st-n').value = q.perStudent;
    v('st-sec').innerHTML = [...new Set([...SECS, +q.seconds])].sort((a, b) => a - b).map(s => '<option value="' + s + '">' + s + ' seconds</option>').join('');
    v('st-sec').value = String(q.seconds);
    v('st-same').value = q.samePaper ? '1' : '0';
    v('st-neg').value = String([...v('st-neg').options].find(o => Math.abs(+o.value - (+q.negative || 0)) < 1e-6)?.value || '0');
    v('st-pass').value = q.passPct || 0;
    v('st-count').value = String([0, 3, 5, 10].includes(+q.countdown) ? +q.countdown : 5);
    chk('st-shufq', q.shuffleQ); chk('st-shufo', q.shuffleO); chk('st-skip', q.allowSkip); chk('st-reveal', q.reveal); chk('st-review', q.review);
    v('st-leave').value = q.leaveMode; v('st-max').value = String(q.maxLeaves);
    if (v('st-max').value !== String(q.maxLeaves)){ v('st-max').add(new Option(q.maxLeaves, q.maxLeaves)); v('st-max').value = String(q.maxLeaves); }
    v('st-mode').value = q.mode === 'exam' ? 'exam' : 'question';
    v('st-exmin').value = String(q.examMinutes); if (v('st-exmin').value !== String(q.examMinutes)){ v('st-exmin').add(new Option(q.examMinutes + ' minutes', q.examMinutes)); v('st-exmin').value = String(q.examMinutes); }
    chk('st-sect', q.sections); chk('st-game', q.game); chk('st-fb', q.feedback); chk('st-rank', q.showRank);
    const tset = new Set(q.topics || []);
    v('st-topics').innerHTML = Object.entries(BANK.topics).map(([k, name]) => { const n = BANK.questions.filter(x => x.topic === k).length;
      return '<label class="toggle"><input type="checkbox" data-topic="' + esc(k) + '"' + (!tset.size || tset.has(k) ? ' checked' : '') + '><span>' + name + ' <span class="muted">(' + n + ')</span></span></label>'; }).join('');
    v('st-mixon').value = q.mix ? '1' : '0';
    [1, 2, 3].forEach(d => { v('st-mix' + d).value = q.mix ? (q.mix[d] || 0) : ''; });
    chk('st-fs', q.fullscreen); chk('st-wm', q.watermark); chk('st-keys', q.blockKeys); chk('st-late', q.lateJoin);
    v('st-lock').hidden = !locked;
    document.querySelectorAll('#setm :is([data-pane="quiz"],[data-pane="fair"],[data-pane="topics"],[data-pane="game"]) :is(input,select,button)').forEach(el => el.disabled = locked);
    syncLeave(); syncQuiz();
    const b = BRANDING;
    v('st-idlabel').value = b.idLabel || ''; v('st-idex').value = b.idExample || ''; v('st-idlabel').placeholder = SITE_DEF.idLabel; v('st-idex').placeholder = SITE_DEF.idExample;
    chk('st-idany', b.idAny); chk('st-bg', b.bg !== false); v('st-theme').value = b.theme === 'light' || b.theme === 'dark' ? b.theme : '';
    accent = validHex(b.accent) ? b.accent : ''; markSw();
    v('st-idle').value = String([0, 5, 10, 15, 30, 60].includes(+CONFIG.hostIdleMinutes) ? +CONFIG.hostIdleMinutes : 10);
    chk('st-def', false);
    v('st-err').textContent = '';
  }
  /* keep the dialog consistent: exam mode, topic choice and difficulty counts */
  const pickedTopics = () => [...document.querySelectorAll('#st-topics input:checked')].map(i => i.dataset.topic);
  function syncQuiz(){
    const locked = !v('st-lock').hidden, exam = v('st-mode').value === 'exam';
    v('st-exmin-wrap').style.opacity = exam ? '' : '.5'; v('st-exmin').disabled = locked || !exam;
    v('st-sec').disabled = locked || exam; v('st-skip').disabled = locked || exam;
    ['st-game', 'st-fb', 'st-rank'].forEach(id => { v(id).disabled = locked || exam; });
    v('st-game-note').classList.toggle('st-warn', exam);
    const all = Object.keys(BANK.topics), tp = pickedTopics(), pool = poolOf({topics: tp.length === all.length ? [] : tp});
    v('st-topics-n').textContent = '— ' + tp.length + ' of ' + all.length + ' · ' + pool.length + ' questions';
    const mixOn = v('st-mixon').value === '1';
    v('st-mix').style.display = mixOn ? '' : 'none';
    let sum = 0;
    [1, 2, 3].forEach(d => {
      const av = pool.filter(q => qDiff(q) === d).length, el = v('st-mix' + d);
      el.max = av; el.disabled = locked || !mixOn; v('st-av' + d).textContent = av + ' available';
      if (mixOn && el.value !== '' && +el.value > av) el.value = av;
      sum += mixOn ? Math.max(0, +el.value || 0) : 0;
    });
    v('st-n').disabled = locked || mixOn;
    if (mixOn) v('st-n').value = sum || '';
    v('st-mix-sum').textContent = mixOn ? 'Each student gets ' + sum + ' questions.' + (sum ? '' : ' Enter at least one.') : 'Each student gets ' + Math.min(+v('st-n').value || 0, pool.length) + ' questions, spread over the chosen topics.';
  }
  function syncLeave(){ v('st-max').disabled = v('st-leave').value !== 'freeze' || v('st-leave').disabled; }

  function open(on, which){
    v('setm').classList.toggle('on', on);
    if (on){ fill(); tab(which || 'quiz'); }
    else applySite();                                  // drop an unsaved accent preview
  }

  function readQuiz(){
    return {
      perStudent: Math.max(1, Math.min(BANK.questions.length, Math.round(num('st-n', CONFIG.defaultPerStudent)))),
      seconds: Math.max(3, Math.round(num('st-sec', CONFIG.defaultSeconds))),
      samePaper: v('st-same').value === '1', negative: Math.max(0, Math.min(1, num('st-neg', 0))),
      passPct: Math.max(0, Math.min(100, Math.round(num('st-pass', 0)))), countdown: Math.round(num('st-count', 5)),
      shuffleQ: v('st-shufq').checked, shuffleO: v('st-shufo').checked, allowSkip: v('st-skip').checked, reveal: v('st-reveal').checked, review: v('st-review').checked,
      leaveMode: v('st-leave').value, maxLeaves: Math.max(1, Math.round(num('st-max', 3))),
      mode: v('st-mode').value === 'exam' ? 'exam' : 'question', examMinutes: Math.max(1, Math.round(num('st-exmin', 30))),
      topics: (tp => tp.length === Object.keys(BANK.topics).length ? [] : tp)(pickedTopics()),
      mix: v('st-mixon').value === '1' ? {1: Math.max(0, Math.round(num('st-mix1', 0))), 2: Math.max(0, Math.round(num('st-mix2', 0))), 3: Math.max(0, Math.round(num('st-mix3', 0)))} : null,
      sections: v('st-sect').checked, game: v('st-game').checked, feedback: v('st-fb').checked, showRank: v('st-rank').checked,
      fullscreen: v('st-fs').checked, watermark: v('st-wm').checked, blockKeys: v('st-keys').checked, lateJoin: v('st-late').checked
    };
  }
  function readSite(){
    const site = {idLabel: v('st-idlabel').value.trim(), idExample: v('st-idex').value.trim(), idAny: v('st-idany').checked, bg: v('st-bg').checked,
      theme: v('st-theme').value, accent: validHex(accent) ? accent.toLowerCase() : ''};
    return Object.assign({}, BRANDING, site);
  }
  const siteKey = b => JSON.stringify(['idLabel', 'idExample', 'idAny', 'bg', 'theme', 'accent'].map(k => k === 'bg' ? b[k] !== false : k === 'idAny' ? !!b[k] : b[k] || ''));

  async function save(){
    const btn = v('st-save'); btn.disabled = true;
    try {
      const qz = readQuiz();
      if (v('st-lock').hidden){
        if (!pickedTopics().length){ tab('topics'); v('st-err').textContent = 'Choose at least one topic.'; return; }
        if (qz.mix && !(qz.mix[1] + qz.mix[2] + qz.mix[3])){ tab('topics'); v('st-err').textContent = 'Enter how many easy, medium or hard questions each student gets.'; return; }
      }
      /* 1. site settings (only if something changed: saving pushes them to every open screen) */
      const site = readSite();
      if (siteKey(site) !== siteKey(BRANDING)){
        if (!site.idLabel) delete site.idLabel; if (!site.idExample) delete site.idExample; if (!site.theme) delete site.theme; if (!site.accent) delete site.accent;
        if (!(await Branding.save(site, v('st-err')))) return;
      }
      /* 2. this PC */
      const idle = +v('st-idle').value;
      CONFIG.hostIdleMinutes = idle; HPREF.idle = idle;
      try { localStorage.setItem('anyquiz-hostprefs', JSON.stringify(HPREF)); } catch (e) {}
      /* 3. this session's quiz settings */
      Host.applyQuiz(qz, v('st-def').checked);
      open(false);
    } finally { btn.disabled = false; }
  }

  function factory(){
    if (!confirm('Restore every setting to the original values? Your saved defaults, the join-page settings and the accent colour are reset. Questions, name & logo are kept.')) return;
    try { localStorage.removeItem('anyquiz-defaults'); } catch (e) {}
    const H = Host.state, q = Object.assign({}, QDEF);
    if (H && H.phase === 'lobby') Host.applyQuiz(q, false);
    const keep = {org: BRANDING.org, logoText: BRANDING.logoText, logoImg: BRANDING.logoImg};
    v('st-err').textContent = '';
    Branding.save(keep, v('st-err')).then(ok => { if (ok){ CONFIG.hostIdleMinutes = 10; HPREF.idle = 10; try { localStorage.setItem('anyquiz-hostprefs', JSON.stringify(HPREF)); } catch (e) {} fill(); } });
  }

  function init(){
    swatches();
    v('h-set').onclick = () => open(true);
    v('hs-more').onclick = () => open(true);
    v('st-x').onclick = v('st-cancel').onclick = () => open(false);
    v('st-save').onclick = save;
    v('st-tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) tab(b.dataset.tab); });
    v('st-sw').addEventListener('click', e => { const b = e.target.closest('.sw[data-c]'); if (b){ accent = b.dataset.c; markSw(); previewAccent(); } });
    v('st-sw').addEventListener('input', e => { if (e.target.id === 'st-color'){ accent = e.target.value; markSw(); previewAccent(); } });
    v('st-leave').onchange = syncLeave;
    v('st-mixon').addEventListener('change', () => {               // first time: split the current number of questions ~ 30 / 50 / 20
      if (v('st-mixon').value !== '1' || [1, 2, 3].some(d => v('st-mix' + d).value !== '')) return;
      const n = +v('st-n').value || CONFIG.defaultPerStudent, e = Math.round(n * 0.3), h = Math.round(n * 0.2);
      v('st-mix1').value = e; v('st-mix2').value = n - e - h; v('st-mix3').value = h;
    });
    ['st-mode', 'st-mixon', 'st-n'].forEach(id => v(id).addEventListener('change', syncQuiz));
    ['st-topics', 'st-mix'].forEach(id => v(id).addEventListener('input', syncQuiz));
    v('st-mix').addEventListener('change', syncQuiz);
    v('st-topics').addEventListener('change', syncQuiz);
    v('st-t-all').onclick = () => { document.querySelectorAll('#st-topics input').forEach(i => { i.checked = true; }); syncQuiz(); };
    v('st-t-none').onclick = () => { document.querySelectorAll('#st-topics input').forEach(i => { i.checked = false; }); syncQuiz(); };
    v('st-pin').onclick = () => { open(false); v('h-pinbtn').click(); };
    v('st-brand').onclick = () => { open(false); v('h-brand').click(); };
    v('st-qs').onclick = () => { open(false); v('hb-edit').click(); };
    v('st-factory').onclick = factory;
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && v('setm').classList.contains('on')) open(false); });
  }
  return {init, open};
})();
