/* AnyQuiz — animated numbers (vanilla port of the React Bits "CountUp" component)
   CountUp.roll(el, text)              odometer-style: each changed digit rolls to its new value (used for the timer)
   CountUp.count(el, from, to, opts)   counts from → to with the easeOut curve (used for the final score)
   Respects "reduce motion"; text with ":" or "." keeps those characters fixed. */
const CountUp = (() => {
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const easeOut = t => 1 - Math.pow(1 - t, 3);                     // ≈ cubic-bezier(0.33, 1, 0.68, 1)
  const isD = c => c >= '0' && c <= '9';
  const strip = () => '<span class="cu-s">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => '<span>' + n + '</span>').join('') + '</span>';
  const shape = t => [...t].map(c => isD(c) ? '#' : c).join('');   // "4:59" → "#:##"

  function build(el, text){
    el.innerHTML = '<span class="cu" aria-hidden="true">' + [...text].map(c => isD(c) ? '<span class="cu-d">' + strip() + '</span>' : '<span class="cu-c">' + c + '</span>').join('') + '</span>';
    el._cuCols = [...el.querySelectorAll('.cu-d .cu-s')];
  }
  function roll(el, text){
    text = String(text);
    if (!el || el._cuText === text) return;
    const prev = el._cuText; el._cuText = text;
    el.setAttribute('aria-label', text);
    const fresh = !el._cuCols || prev == null || shape(prev) !== shape(text) || !el.contains(el._cuCols[0] || null);
    if (fresh) build(el, text);
    const digits = [...text].filter(isD);
    el._cuCols.forEach((s, i) => {
      if (fresh || reduce) s.style.transition = 'none';
      s.style.transform = 'translateY(' + (-1.2 * +digits[i]) + 'em)';
      if (fresh || reduce){ void s.offsetWidth; s.style.transition = ''; }
    });
  }
  function count(el, from, to, opt){
    opt = opt || {};
    const dur = (opt.duration == null ? 1 : opt.duration) * 1000, places = opt.decimals != null ? opt.decimals : Math.max(dp(from), dp(to));
    const fmt = v => (opt.prefix || '') + (+v.toFixed(places)).toString() + (opt.suffix || '');
    if (!el) return;
    cancelAnimationFrame(el._cuRaf);
    if (reduce || dur <= 0){ el.textContent = fmt(to); return; }
    const t0 = performance.now() + (opt.delay || 0) * 1000;
    el.textContent = fmt(from);
    const step = now => {
      const p = Math.min(1, Math.max(0, (now - t0) / dur));
      el.textContent = fmt(from + (to - from) * easeOut(p));
      if (p < 1) el._cuRaf = requestAnimationFrame(step);
    };
    el._cuRaf = requestAnimationFrame(step);
  }
  const dp = n => { const s = String(n); return s.includes('.') ? Math.min(2, s.split('.')[1].length) : 0; };
  return {roll, count};
})();
