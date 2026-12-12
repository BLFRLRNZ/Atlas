/* ---------- fogli (dettagli e moduli) ---------- */
const stack = [];
const top = () => stack[stack.length - 1];
function openSheet(o) {
  o.prevFocus = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet${o.small ? ' small' : ''}${o.form ? ' form' : ''}${o.tall ? ' tall' : ''}" role="dialog" aria-modal="true"><div class="grab" aria-hidden="true"></div><div class="sh-head"><h2></h2><span class="sh-acts"></span><button type="button" class="btn icon" data-act="close" aria-label="Chiudi">${IC.x}</button></div><div class="sh-body"></div><div class="sh-foot"></div></div>`;
  wrap.addEventListener('click', e => { if (e.target === wrap) requestClose(); });
  dragToClose(wrap);
  o.el = wrap; stack.push(o);
  $('#sheets').append(wrap);
  document.documentElement.style.overflow = 'hidden';
  holdHistory();
  paintSheet(o);
  o.mount?.(o);
  const f = o.form && matchMedia('(pointer: fine)').matches ? $('.sh-body input:not([type=file]):not([disabled]), .sh-body select:not([disabled])', wrap) : null;
  (f || $('[data-act=close]', wrap)).focus({preventScroll: true});
  return o;
}
function paintSheet(o) {
  const title = typeof o.title === 'function' ? o.title() : o.title;
  const h = $('.sh-head h2', o.el); h.textContent = title; $('.sheet', o.el).setAttribute('aria-label', title);
  const b = $('.sh-body', o.el), f = $('.sh-foot', o.el);
  const html = o.body(); if (b._h !== html) { b.innerHTML = html; b._h = html; }
  const ha = $('.sh-acts', o.el), hh = o.head ? o.head() : '';   // azioni accanto alla X: ⋮, il PDF
  if (ha._h !== hh) { ha.innerHTML = hh; ha._h = hh; }
  const ft = o.foot ? o.foot() : '';
  if (f._h !== ft) { f.innerHTML = ft; f._h = ft; }
  f.hidden = !ft.trim();
  o.after?.(o);
}
/* trascina in basso la testata per chiudere il foglio (telefono) */
function dragToClose(wrap) {
  const sheet = $('.sheet', wrap), zones = [$('.grab', wrap), $('.sh-head', wrap)];
  let y0 = null, dy = 0, t0 = 0;
  const down = e => { if (e.target.closest('button') || matchMedia('(min-width: 760px)').matches) return; y0 = e.clientY; dy = 0; t0 = Date.now(); sheet.style.transition = 'none'; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = dy ? `translateY(${dy}px)` : ''; };
  const up = () => {
    if (y0 == null) return; y0 = null;
    const fast = dy > 60 && dy / Math.max(1, Date.now() - t0) > 0.6;
    sheet.style.transition = 'transform .22s ease-out';
    // chiudendo, il foglio riparte da dove l'ha lasciato il dito; se la chiusura non avviene torna su
    if (!(dy > 140 || fast)) { sheet.style.transform = ''; return; }
    const o = stack.find(x => x.el === wrap);
    requestClose().then(() => { if (stack.includes(o)) sheet.style.transform = ''; });
  };
  for (const z of zones) { z.addEventListener('pointerdown', down); z.addEventListener('pointermove', move); z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up); }
}
function closeSheet() {
  const o = stack.pop(); if (!o) return;
  leaveSheet(o.el); o.onClose?.();
  if (!stack.length) document.documentElement.style.overflow = '';
  if (o.prevFocus && document.contains(o.prevFocus)) o.prevFocus.focus({preventScroll: true});
  releaseHistory();
}
/* il foglio chiuso esce subito dal DOM; al suo posto scende una copia inerte, così nessuna logica aspetta l'animazione */
function leaveSheet(wrap) {
  if (!wrap.isConnected || !wrap.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { wrap.remove(); return; }
  const body = $('.sh-body', wrap), y = body ? body.scrollTop : 0;
  const ghost = wrap.cloneNode(true), panel = ghost.firstElementChild;
  ghost.className = 'sheet-ghost'; ghost.inert = true; ghost.setAttribute('aria-hidden', 'true');
  panel.className = panel.className.replace(/\bsheet\b/, 'sheet-g');
  panel.removeAttribute('role'); panel.removeAttribute('aria-modal');
  for (const el of [ghost, ...ghost.querySelectorAll('[id],[data-act]')]) { el.removeAttribute('id'); el.removeAttribute('data-act'); }
  wrap.replaceWith(ghost);
  const gb = $('.sh-body', ghost); if (gb) gb.scrollTop = y;
  const wide = matchMedia('(min-width: 760px)').matches;
  const pa = panel.animate(wide ? [{opacity: 1, transform: 'none'}, {opacity: 0, transform: 'scale(.97) translateY(8px)'}] : [{}, {transform: 'translateY(105%)'}], {duration: wide ? 160 : 240, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards'});
  ghost.animate([{opacity: 1}, {opacity: 0}], {duration: wide ? 160 : 240, easing: 'ease-in', fill: 'forwards'});
  pa.finished.catch(() => {}).then(() => ghost.remove());
}
/* il tasto Indietro (del telefono o del browser) chiude il foglio in cima invece di lasciare la pagina:
   finché c'è un foglio aperto la cronologia ha una voce in più, che si consuma quando l'ultimo si chiude */
const hist = {held: false, hash: '', skip: 0, dopo: false};
function holdHistory() {
  if (hist.held) return;
  // un «indietro» chiesto da noi è ancora in corso (si è appena chiuso un foglio e se ne apre un altro): la voce si
  // aggiunge quando è finito, altrimenti il browser torna indietro da dov'era prima e il foglio dopo esce dall'app
  if (hist.skip) { hist.dopo = true; return; }
  try { history.pushState({cf: 'foglio'}, ''); hist.held = true; hist.hash = location.hash; } catch { /* cronologia non disponibile */ }
}
function releaseHistory() {
  queueMicrotask(() => {
    if (stack.length || !hist.held) return;
    hist.held = false;
    if (location.hash !== hist.hash) return; // nel frattempo si è cambiata pagina: la voce resta indietro, innocua
    hist.skip++; history.back();
  });
}
window.addEventListener('popstate', () => {
  if (hist.skip) { hist.skip--; if (!hist.skip && hist.dopo) { hist.dopo = false; if (stack.length) holdHistory(); } return; }
  if (!hist.held) return;
  hist.held = false;
  if (stack.length) { holdHistory(); requestClose(); }
});
async function requestClose() {
  const o = top(); if (!o) return;
  if (o.form && o.dirty && !(await ask('Chiudere senza salvare le modifiche?', 'Chiudi senza salvare', true))) return;
  if (top() === o) closeSheet();
}
function refreshSheets() { for (const o of stack) if (o.live) { const b = $('.sh-body', o.el), y = b.scrollTop; paintSheet(o); b.scrollTop = y; } }
function ask(msg, okLabel = 'Conferma', danger = false, noLabel = 'Annulla') {
  return new Promise(res => {
    let done = false;
    const o = openSheet({title: 'Conferma', small: true, body: () => `<p>${esc(msg)}</p>`, foot: () => `<button type="button" class="btn" data-act="ask" data-v="0">${esc(noLabel)}</button><button type="button" class="btn ${danger ? 'dan' : 'pri'}" data-act="ask" data-v="1">${esc(okLabel)}</button>`});
    o.resolve = v => { if (done) return; done = true; if (top() === o) closeSheet(); res(v); };
    o.onClose = () => { if (!done) { done = true; res(false); } };
  });
}
function toast(msg, bad, action) {
  const box = $('#toast'), t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : '');
  const sp = document.createElement('span'); sp.textContent = msg; t.append(sp);
  if (action) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = action.label;
    b.addEventListener('click', () => { t.remove(); action.fn(); });
    t.append(b);
  }
  box.append(t);
  while (box.children.length > 2) box.firstElementChild.remove();
  if (!action?.stay) setTimeout(() => t.remove(), action ? 7000 : bad ? 6500 : 2800);
}
const ferr = (o, msg) => { const e = $('#ferr', o.el); if (e) { e.textContent = msg; e.scrollIntoView({block: 'nearest'}); } else toast(msg, true); return false; };
