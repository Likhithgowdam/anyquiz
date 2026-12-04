/* AnyQuiz — Branding dialog (instructor page): institution name + logo image / letters */
const Branding = (() => {
  let draft = {};

  function shrink(file){                                   // logos are small: max 256 px, PNG keeps transparency
    return new Promise((res, rej) => {
      if (!file || !/^image\/(png|jpe?g|gif|webp|svg\+xml)$/.test(file.type)) return rej(new Error('Use a PNG, JPG, GIF, WebP or SVG image.'));
      const fr = new FileReader();
      fr.onerror = () => rej(new Error('Could not read the image.'));
      fr.onload = () => {
        if (file.type === 'image/svg+xml'){ return file.size <= 150 * 1024 ? res(fr.result) : rej(new Error('SVG logo is too large (max 150 KB).')); }
        const im = new Image();
        im.onerror = () => rej(new Error('Could not open the image.'));
        im.onload = () => {
          const k = Math.min(1, 256 / Math.max(im.width, im.height)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          res(c.toDataURL('image/png'));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  function preview(){
    const img = validLogo(draft.logoImg) ? draft.logoImg : '', txt = (draft.logoText || '').trim().toUpperCase().slice(0, 4);
    $('#br-prev').innerHTML = img ? '<img src="' + img + '" alt="">' : txt ? '<b>' + esc(txt) + '</b>' : LOGO_MARK;
    const pl = $('#br-pv-logo');
    pl.classList.toggle('has-img', !!img);
    pl.innerHTML = logoHtml(img, txt);
    $('#br-pv-org').textContent = (draft.org || '').trim();
    $('#br-pv-sub').innerHTML = BANK.subject || 'Quiz'; $('#br-pv-title').innerHTML = BANK.title;
    $('#br-img-del').hidden = !img;
  }

  function open(on){
    $('#brandm').classList.toggle('on', on);
    if (!on) return;
    draft = Object.assign({}, BRANDING);
    $('#br-org').value = draft.org || ''; $('#br-text').value = draft.logoText || ''; $('#br-err').textContent = '';
    $('#br-title').innerHTML = BANK.title + (BANK.subject ? ' · ' + BANK.subject : '');
    preview();
  }

  async function save(b, errEl){
    errEl = errEl === undefined ? $('#br-err') : errEl;
    const clean = {org: (b.org || '').trim().slice(0, 80), logoText: (b.logoText || '').trim().toUpperCase().slice(0, 4), logoImg: validLogo(b.logoImg) ? b.logoImg : ''};
    ['idLabel', 'idExample', 'idAny', 'accent', 'bg', 'theme'].forEach(k => { if (b[k] !== undefined && b[k] !== '' && b[k] !== null) clean[k] = b[k]; });   // site settings live in the same file
    try {
      if (Net.server){
        const r = await fetch('/api/brand', {method: 'POST', headers: {'Content-Type': 'application/json'}, credentials: 'same-origin', body: JSON.stringify(clean)});
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'server refused (' + r.status + ')');
      } else {
        localStorage.setItem('anyquiz-brand', JSON.stringify(clean));
        Net.send({t: 'brand', brand: clean});
      }
    } catch (e) { if (errEl) errEl.textContent = 'Could not save: ' + (e.message || e); return false; }
    applyBrand(clean);
    return true;
  }

  function init(){
    $('#h-brand').onclick = () => open(true);
    $('#br-x').onclick = $('#br-cancel').onclick = () => open(false);
    $('#br-org').oninput = e => { draft.org = e.target.value; preview(); };
    $('#br-text').oninput = e => { draft.logoText = e.target.value; preview(); };
    $('#br-file').onchange = async e => {
      const f = e.target.files[0]; e.target.value = '';
      try { draft.logoImg = await shrink(f); $('#br-err').textContent = ''; preview(); } catch (x) { $('#br-err').textContent = x.message; }
    };
    $('#br-img-del').onclick = () => { draft.logoImg = ''; preview(); };
    $('#br-reset').onclick = () => { draft.org = draft.logoText = draft.logoImg = ''; $('#br-org').value = ''; $('#br-text').value = ''; preview(); };
    $('#br-save').onclick = async () => { if (await save(draft)) open(false); };
    $('#br-edit').onclick = () => { open(false); $('#hb-edit').click(); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#brandm').classList.contains('on')) open(false); });
  }
  return {init, save};
})();
