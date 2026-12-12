/* ---------- le azioni delle righe: il menu ⋮ e, sul telefono, la riga trascinata a sinistra (da Barista Flow) ---------- */
function apriAzioni(k, id) {
  const v = AZ[k]?.(id); if (!v) return;
  swChiudi(false);
  openSheet({title: v.nome, small: true, body: () => `<div class="list plain az-menu">${v.voci.map(([act, t, ic, c]) => `<button type="button" class="row${c ? ' ' + c : ''}" data-act="${act}" data-id="${esc(id)}">${av(ic, c ? 'red' : 'tint')}<span class="m"><b>${t}</b></span></button>`).join('')}</div>`});
}
const SW = {aperta: null, zitto: null};   // la riga aperta; la riga appena trascinata, il cui clic finale non deve aprirla
function swChiudi(anim = true) {
  const r = SW.aperta; SW.aperta = null; if (!r) return;
  const f = $('.az-fronte', r); if (f) { f.style.transition = anim ? '' : 'none'; f.style.transform = ''; }
  const d = $('.az-dietro', r); if (d) { d.setAttribute('aria-hidden', 'true'); $$('button', d).forEach(x => { x.tabIndex = -1; }); }
}
function swDietro(r) {   // dietro la riga: Modifica ed Elimina, creati al primo trascinamento
  let d = $('.az-dietro', r); if (d) return d;
  const v = AZ[r.dataset.az]?.(r.dataset.id); if (!v) return null;
  const voci = [v.voci[0], v.voci.find(x => x[3] === 'dan')].filter(Boolean);
  r.insertAdjacentHTML('afterbegin', `<span class="az-dietro" aria-hidden="true">${voci.map(([act, t, ic, c]) => `<button type="button" class="az-b${c ? ' ' + c : ''}" tabindex="-1" data-act="${act}" data-id="${esc(r.dataset.id)}">${ic}<span>${t}</span></button>`).join('')}</span>`);
  return $('.az-dietro', r);
}
function swipeRighe() {
  let r = null, f = null, x0 = 0, y0 = 0, base = 0, dx = 0, modo = '', larg = 0, pid = null;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    const riga = e.target.closest?.('.row.az');
    if (SW.aperta && riga !== SW.aperta) swChiudi();
    r = null;
    if (!riga || S.ro || e.target.closest('.az-dietro')) return;
    r = riga; f = $('.az-fronte', r); x0 = e.clientX; y0 = e.clientY; dx = 0; modo = ''; pid = e.pointerId;
    base = r === SW.aperta ? -($('.az-dietro', r)?.offsetWidth || 0) : 0;
  });
  document.addEventListener('pointermove', e => {
    if (!r || e.pointerId !== pid) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!modo) {
      if (Math.hypot(mx, my) < 10) return;
      if (Math.abs(mx) < Math.abs(my) * 1.3 || (!base && mx > 0)) { r = null; return; }   // in verticale scorre la pagina; a destra non c'è niente
      const d = swDietro(r); if (!d) { r = null; return; }
      larg = d.offsetWidth; modo = 'x'; f.style.transition = 'none';
      try { r.setPointerCapture(pid); } catch { /* il dito è già uscito */ }
    }
    let x = Math.min(0, base + mx);
    if (x < -larg) x = -larg - Math.pow(-x - larg, .75);   // oltre i pulsanti, con resistenza
    dx = x; f.style.transform = `translateX(${x}px)`;
  });
  const fine = e => {
    if (!r || e.pointerId !== pid) return;
    const riga = r; r = null;
    if (modo !== 'x') return;
    SW.zitto = {r: riga, t: e.timeStamp};
    f.style.transition = '';
    if (e.type === 'pointerup' && dx < -larg * .4) {
      f.style.transform = `translateX(${-larg}px)`; SW.aperta = riga;
      const d = $('.az-dietro', riga); d.removeAttribute('aria-hidden'); $$('button', d).forEach(x => { x.tabIndex = 0; });
    } else { SW.aperta = riga; swChiudi(); }
  };
  document.addEventListener('pointerup', fine);
  document.addEventListener('pointercancel', fine);
  document.addEventListener('click', e => {
    const riga = e.target.closest?.('.row.az');
    if (!riga || e.target.closest('.az-dietro')) return;
    const z = SW.zitto; SW.zitto = null;
    if (z && z.r === riga && e.timeStamp - z.t < 300) { e.preventDefault(); e.stopPropagation(); return; }   // il clic con cui il browser chiude un trascinamento
    if (riga === SW.aperta) { e.preventDefault(); e.stopPropagation(); swChiudi(); }   // riga aperta: un tocco la richiude
  }, true);
}
function rowOut(el) {
  if (!el || !el.animate || calm()) return null;
  const h = el.offsetHeight, cs = getComputedStyle(el), full = {height: h + 'px', minHeight: h + 'px', paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, marginBottom: cs.marginBottom};
  el.style.overflow = 'hidden'; el.style.pointerEvents = 'none';
  return el.animate([{opacity: 1, transform: 'none', ...full}, {opacity: 0, transform: 'translateX(-32px)', ...full, offset: .45}, {opacity: 0, transform: 'translateX(-32px)', height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px', marginBottom: el.classList.contains('todo-g') ? '-20px' : cs.marginBottom}], {duration: 380, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards'});
}
function rowBack(a) { if (!a) return; a.cancel(); const el = a.effect?.target; if (el) { el.style.overflow = ''; el.style.pointerEvents = ''; } }
/* una vibrazione brevissima conferma le operazioni sul telefono (dove il browser la permette) */
const buzz = () => { try { navigator.vibrate?.(12); } catch { /* non disponibile */ } };
/* le scelte rapide Oggi e Ieri sotto le date dei moduli */
function dchips(root, k, v) { $$(`[data-act=dset][data-k="${k}"]`, root).forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); }
