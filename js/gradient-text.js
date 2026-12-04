/* AnyQuiz — animated gradient text for the main headings (vanilla port of the React Bits "GradientText" component, linear variant)
   Usage (HTML): <b data-gradient>Text</b>   — every [data-gradient] element is animated
   Colours follow the theme; animation sleeps when the text is off screen and respects "reduce motion". */
const GradientText = (() => {
  const PALETTE = {
    dark:  ['#5227FF', '#FF9FFC', '#B497CF'],      // the colours from the component
    light: ['#5227FF', '#C026D3', '#7C5CC4']       // deeper pink / lilac so the text stays readable on white
  };
  const OPT = {speed: 8, scale: 3, angle: 90, yoyo: true};
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = new Set();
  let raf = 0, last = 0, time = 0;

  const colors = () => PALETTE[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'];
  function gradient(){
    const list = colors(), loop = [...list, list[0]], period = 100 * OPT.scale, cycle = time / OPT.speed;
    let offset;
    if (OPT.yoyo){ const sw = cycle % 2, t = sw < 1 ? sw : 2 - sw; offset = (0.5 - Math.cos(Math.PI * t) / 2) * (period - 100); }
    else offset = (cycle % 1) * period;
    return 'repeating-linear-gradient(' + OPT.angle + 'deg, ' + loop.map((c, i) => c + ' ' + ((i / (loop.length - 1)) * period - offset).toFixed(2) + '%').join(', ') + ')';
  }
  function paint(){ const g = gradient(); items.forEach(el => { if (el.isConnected) el.style.setProperty('--gt-gradient', g); else items.delete(el); }); }
  function tick(now){
    raf = 0;
    time += Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    paint();
    if (!reduce && [...items].some(el => el._gtVisible)) raf = requestAnimationFrame(tick);
  }
  function wake(){ if (!raf && !reduce){ last = performance.now(); raf = requestAnimationFrame(tick); } }
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { es.forEach(e => { e.target._gtVisible = e.isIntersecting; }); wake(); }) : null;

  function attach(el){
    if (!el || items.has(el)) return;
    el.classList.add('gradient-text');
    el._gtVisible = !io; items.add(el);
    if (io) io.observe(el);
    paint(); wake();
  }
  function init(){
    document.querySelectorAll('[data-gradient]').forEach(attach);
    new MutationObserver(paint).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});   // new colours right away on theme switch
  }
  return {init, attach};
})();
GradientText.init();
