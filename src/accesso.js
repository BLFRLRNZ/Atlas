/* ---------- persone e accessi ----------
   Chi usa Atlas entra con il suo nome e il suo PIN di 4 cifre. La direzione vede tutto; chi è del magazzino vede quello
   che gli serve per lavorare: giacenze, cantieri e DDT, consegne, arrivi, rientri e inventari, senza prezzi, costi né
   fatture. Le persone stanno nelle impostazioni ('persone'), con il PIN cifrato e il suo sale; ogni documento nuovo ricorda
   chi l'ha registrato. Il PIN separa il lavoro, non è una cassaforte: i dati restano su questo dispositivo.
   Spento l'accesso (di partenza), tutti vedono tutto, come prima. */
const RUOLI = {
  direzione: ['Direzione', 'Vede tutto: prezzi, costi dei cantieri, fatture, impostazioni e persone.'],
  magazzino: ['Magazzino', 'Giacenze, cantieri e DDT; registra consegne, arrivi, rientri e inventari. Non vede prezzi, costi né fatture.']
};
const ACC = {chi: '', ricorda: false, sbagli: 0, fermo: 0, mosso: Date.now()};
const ACC_K = 'cf-chi', ACC_PAUSA = 10 * 60e3;   // senza «Ricordami», dopo 10 minuti fermi si torna a «Chi lavora oggi?»
IC.canc = svg('<path d="M8.5 5.5h11a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-11L3 12z"/><path d="m11.5 9.5 5 5M16.5 9.5l-5 5"/>');
const accCfg = () => S.data.impostazioni.get('persone') || null;
const persone = () => (Array.isArray(accCfg()?.lista) ? accCfg().lista : []).filter(p => p && p.id && p.nome && RUOLI[p.ruolo]);
const accessoAttivo = () => !!accCfg()?.attivo && persone().some(p => p.ruolo === 'direzione');
const io = () => accessoAttivo() ? persone().find(p => p.id === ACC.chi) || null : null;
const ruolo = () => !accessoAttivo() ? 'direzione' : io()?.ruolo || '';
const vedeSoldi = () => ruolo() === 'direzione';
const operatore = () => accessoAttivo() && ruolo() === 'magazzino';
const accessoChiuso = () => accessoAttivo() && !io();
const nomeBreve = p => String(p?.nome || '').trim().split(/\s+/)[0] || '';
const ordPersone = (a, b) => (a.ruolo === 'direzione') - (b.ruolo === 'direzione') || byName(a, b);

/* --- il PIN: mai scritto in chiaro, solo la sua impronta con un sale per persona --- */
async function pinHash(sale, pin, alg = 's') {
  const t = `atlas:${sale}:${pin}`;
  if (alg === 's') {
    try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return 's' + [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
    catch { return null; }
  }
  let h = 2166136261, g = 5381;   // dove il browser non sa cifrare (una pagina aperta da file)
  for (let i = 0; i < 4000; i++) for (const ch of t + i) { const c = ch.codePointAt(0); h = Math.imul(h ^ c, 16777619) >>> 0; g = (Math.imul(g, 33) + c) >>> 0; }
  return 'f' + h.toString(16).padStart(8, '0') + g.toString(16).padStart(8, '0');
}
async function pinNuovo(pin) { const sale = uid() + uid(); return {sale, hash: (await pinHash(sale, pin, 's')) || (await pinHash(sale, pin, 'f'))}; }
const pinGiusto = async (p, pin) => !!p?.hash && (await pinHash(p.sale, pin, p.hash[0])) === p.hash;
const pinOk = s => /^\d{4}$/.test(String(s || ''));
async function salvaPersone(lista, extra = {}) {
  const c = accCfg();
  return put('impostazioni', 'persone', {...(c ? strip(c) : {}), ...extra, lista: lista.map(p => clone(p))});   // le persone tengono il loro id
}

/* --- chi è dentro: in questa scheda (sessionStorage); con «Ricordami» anche alla prossima apertura (localStorage) --- */
function accRicorda(id, ricorda) {
  ACC.chi = id || ''; ACC.ricorda = !!(id && ricorda); ACC.mosso = Date.now();
  try { if (id) sessionStorage.setItem(ACC_K, id); else sessionStorage.removeItem(ACC_K); } catch { /* non disponibile */ }
  lsSet(ACC_K, ACC.ricorda ? id : '');
}
function accBoot() {
  let id = ''; try { id = sessionStorage.getItem(ACC_K) || ''; } catch { /* non disponibile */ }
  const fisso = lsGet(ACC_K) || '';
  ACC.chi = id || fisso; ACC.ricorda = !!fisso && ACC.chi === fisso;
  for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => { ACC.mosso = Date.now(); }, {capture: true, passive: true});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') accPausa(); });
  setInterval(accPausa, 30e3);
}
function accPausa() {   // senza «Ricordami», dopo un po' che nessuno usa l'app si torna alla scelta della persona
  if (!io() || ACC.ricorda || AS.busy || VC.on || Date.now() - ACC.mosso < ACC_PAUSA) return;
  accEsci(true);
}
function accAzzera() {   // la conversazione con l'assistente è di chi la fa: cambiando persona si riparte da capo
  vcSpegni();
  AS.ctl?.abort?.();
  Object.assign(AS, {msg: [], testo: [], vista: [], prop: [], note: [], rimaste: null});
}
function accEsci(pausa) {
  const chi = io();
  accAzzera();
  while (stack.length) closeSheet();
  accRicorda('', false);
  if (route() !== 'oggi') location.hash = 'oggi';
  bump();
  if (pausa && chi) toast(`Dopo un po’ senza usarla, ${APP} chiede di nuovo chi lavora.`);
}
function accEntra(p, ricorda) {
  accAzzera();
  accRicorda(p.id, ricorda);
  if (route() !== 'oggi') location.hash = 'oggi';   // ognuno parte dalla sua pagina di oggi
  bump();
  toast(`Ciao ${nomeBreve(p)}`);
}

/* --- «Chi lavora oggi?»: i nomi, poi il PIN --- */
function vAccesso() {
  const ps = persone().sort(ordPersone);
  return `<section id="v-accesso"><div class="ph"><div><h1>Chi lavora oggi?</h1><p>Tocca il tuo nome e metti il PIN.</p></div></div>
    ${modeNote(true)}
    ${devOn() && devProva().length ? `<p class="note" id="sviluppo-pin">${IC.code}<span><b>Modalità sviluppatore</b> Dirigenza e Dipendente entrano con il PIN ${DEV_PIN}.</span></p>` : ''}
    <div class="acc-grid">${ps.map(p => `<button type="button" class="acc-p" data-act="acc-scegli" data-id="${esc(p.id)}"><span class="acc-av${p.ruolo === 'direzione' ? ' dir' : ''}" aria-hidden="true">${initials(p.nome)}</span><span class="m"><b>${esc(p.nome)}</b><span>${esc(RUOLI[p.ruolo][0])}</span></span></button>`).join('')}</div></section>`;
}
function sheetPin(id) {
  const p = persone().find(x => x.id === id); if (!p) return;
  const st = {pin: '', msg: '', ricorda: false, busy: false, n: 0};
  const o = openSheet({small: true, st, cosa: 'pin', title: () => `Ciao ${nomeBreve(p)}`, body: () => {
    const fermo = ACC.fermo > Date.now();
    return `<div class="pin-head"><p class="muted">Il tuo PIN</p><div class="pin-dots${st.n ? ' scuoti' : ''}" data-n="${st.n}" role="img" aria-label="${st.pin.length} cifre su 4">${[0, 1, 2, 3].map(i => `<i class="${i < st.pin.length ? 'on' : ''}"></i>`).join('')}</div></div>
      <p class="pin-msg" id="pin-msg" role="alert">${esc(fermo ? `Troppi tentativi: riprova tra ${Math.ceil((ACC.fermo - Date.now()) / 1000)} secondi.` : st.msg)}</p>
      <div class="pin-pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x'].map(k => !k ? '<span></span>' : k === 'x'
        ? `<button type="button" class="pin-k via" data-act="pin-k" data-v="x" aria-label="Cancella l’ultima cifra">${IC.canc}</button>`
        : `<button type="button" class="pin-k" data-act="pin-k" data-v="${k}"${fermo ? ' disabled' : ''}>${k}</button>`).join('')}</div>
      <label class="chk pin-ric"><input type="checkbox" data-k="ricorda"${st.ricorda ? ' checked' : ''}><span><b>Ricordami su questo telefono</b><small>Lascialo spento sul tablet che usano tutti</small></span></label>
      <p class="pin-dim"><button type="button" class="lnk" data-act="acc-dimenticato" data-id="${esc(p.id)}">Ho dimenticato il PIN</button></p>`;
  }, mount: o => o.el.addEventListener('keydown', e => {
    if (/^\d$/.test(e.key) && e.target.type !== 'checkbox') { e.preventDefault(); pinTasto(o, e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); pinTasto(o, 'x'); }
  })});
  o.persona = p.id; o.isPin = true;
}
async function pinTasto(o, k) {
  const st = o.st; if (!st || st.busy || ACC.fermo > Date.now()) return;
  if (k === 'x') { st.pin = st.pin.slice(0, -1); st.msg = ''; paintSheet(o); return; }
  if (st.pin.length >= 4) return;
  st.pin += k; st.msg = ''; paintSheet(o);
  if (st.pin.length < 4) return;
  st.busy = true;
  const p = persone().find(x => x.id === o.persona), ok = await pinGiusto(p, st.pin);
  st.busy = false;
  if (top() !== o) return;
  if (ok) { ACC.sbagli = 0; o.dirty = false; closeSheet(); accEntra(p, st.ricorda); return; }
  ACC.sbagli++; st.pin = ''; st.n++; buzz();
  if (ACC.sbagli >= 5) { ACC.sbagli = 0; ACC.fermo = Date.now() + 30e3; st.msg = ''; setTimeout(() => { if (top() === o) paintSheet(o); }, 30e3 + 100); }
  else st.msg = 'PIN sbagliato: riprova.';
  paintSheet(o);
}
/* PIN dimenticato: chi è del magazzino lo chiede alla direzione; la direzione lo rifà con il codice dell'impresa (quello
   del servizio) o, senza servizio, con la partita IVA. Senza né l'uno né l'altra (la prova) basta confermare. */
function sheetDimenticato(id) {
  const p = persone().find(x => x.id === id); if (!p) return;
  if (p.ruolo !== 'direzione') { scegli('PIN dimenticato', '<p>Chiedilo alla direzione: lo rifà in un attimo da Impostazioni → Persone e PIN.</p>', [['', 'Ho capito', 'pri']]); return; }
  const codice = String(servCfg()?.codice || '').toUpperCase(), piva = String(cfg().piva || '').replace(/\D/g, '');
  const prova = codice ? 'codice' : piva.length >= 6 ? 'piva' : '';
  const st = {prova: '', pin: '', pin2: ''};
  openSheet({form: true, st, title: 'Rifai il PIN', body: () => `<p class="muted" style="margin-top:0">${prova === 'codice' ? `Per rifare il PIN di ${esc(p.nome)} scrivi il codice dell’impresa: quello del servizio, che comincia con AT-.` : prova === 'piva' ? `Per rifare il PIN di ${esc(p.nome)} scrivi la partita IVA dell’impresa.` : `Scegli il PIN nuovo di ${esc(p.nome)}.`}</p>
      ${prova ? `<label class="fld"><span>${prova === 'codice' ? 'Codice dell’impresa' : 'Partita IVA'}</span><input type="text" data-k="prova" value="${esc(st.prova)}" autocomplete="off" ${prova === 'codice' ? 'autocapitalize="characters" placeholder="AT-…"' : 'inputmode="numeric"'}></label>` : ''}
      ${campiPin(st, false)}<p class="err" id="ferr" role="alert"></p>`,
    foot: () => foot('Salva ed entra'),
    onSave: async o => {
      if (prova === 'codice' && st.prova.replace(/\s+/g, '').toUpperCase() !== codice) return ferr(o, 'Il codice non è quello dell’impresa.');
      if (prova === 'piva' && st.prova.replace(/\D/g, '') !== piva) return ferr(o, 'La partita IVA non è quella dell’impresa.');
      const e = errPin(st, false); if (e) return ferr(o, e);
      const x = persone().find(y => y.id === p.id); if (!x) return ferr(o, 'Questa persona non c’è più.');
      const n = await pinNuovo(st.pin);
      if (!(await salvaPersone(persone().map(y => y.id === p.id ? {...y, ...n} : y)))) return;
      o.dirty = false; while (stack.length) closeSheet();
      accEntra(x, false); toast('PIN rifatto');
    }});
}
const campiPin = (st, facoltativo) => `<div class="g2"><label class="fld"><span>${facoltativo ? 'PIN nuovo' : 'PIN'} <small class="muted">${facoltativo ? '(vuoto: resta quello)' : '4 cifre'}</small></span><input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" data-k="pin" value="${esc(st.pin)}" autocomplete="new-password"></label>
    <label class="fld"><span>Ripeti il PIN</span><input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" data-k="pin2" value="${esc(st.pin2)}" autocomplete="new-password"></label></div>`;
function errPin(st, facoltativo) {
  if (facoltativo && !st.pin && !st.pin2) return '';
  if (!pinOk(st.pin)) return 'Il PIN è di 4 cifre.';
  if (st.pin !== st.pin2) return 'I due PIN non sono uguali.';
  return '';
}

/* --- chi è dentro, dalla testata: cambiare persona o il proprio PIN --- */
function sheetIo() {
  const p = io(); if (!p) return;
  openSheet({small: true, title: p.nome, body: () => `<p style="margin-top:0"><b>${esc(RUOLI[p.ruolo][0])}</b>. ${esc(RUOLI[p.ruolo][1])}</p>
      <p class="hint">${ACC.ricorda ? 'Su questo telefono resti dentro finché non cambi persona.' : 'Dopo 10 minuti senza usarla, l’app chiede di nuovo chi lavora.'}</p>`,
    foot: () => `<button type="button" class="btn" data-act="acc-mio-pin">Cambia il PIN</button><button type="button" class="btn pri" data-act="acc-esci">Cambia persona</button>`});
}
function formMioPin() {
  const p = io(); if (!p) return;
  const st = {vecchio: '', pin: '', pin2: ''};
  openSheet({form: true, st, title: 'Cambia il tuo PIN', body: () => `<label class="fld"><span>PIN di adesso</span><input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" data-k="vecchio" value="${esc(st.vecchio)}" autocomplete="current-password"></label>
      ${campiPin(st, false)}<p class="err" id="ferr" role="alert"></p>`,
    foot: () => foot('Cambia il PIN'),
    onSave: async o => {
      if (!(await pinGiusto(p, st.vecchio))) return ferr(o, 'Il PIN di adesso non è giusto.');
      const e = errPin(st, false); if (e) return ferr(o, e);
      const n = await pinNuovo(st.pin);
      if (!(await salvaPersone(persone().map(y => y.id === p.id ? {...y, ...n} : y)))) return;
      o.dirty = false; closeSheet(); toast('PIN cambiato');
    }});
}

/* --- Impostazioni → Persone e PIN (solo la direzione) --- */
const soloDirezione = () => `<div class="setgrp">${empty('Questa parte la vede la direzione.', IC.lock)}</div>`;
function impPersone() {
  if (!vedeSoldi()) return soloDirezione();
  const ps = persone().sort(ordPersone);
  if (!accessoAttivo()) return `<div class="setgrp" id="persone"><h2>Accesso con il PIN</h2><div class="card">
      <p style="margin-top:0">Ognuno entra con il suo nome e un PIN di 4 cifre. La <b>direzione</b> vede tutto. Chi è del <b>magazzino</b> vede solo quello che gli serve per lavorare: giacenze, cantieri e DDT, consegne, arrivi, rientri e inventari, senza prezzi, costi né fatture.</p>
      <p class="hint">Il PIN separa il lavoro, non è una cassaforte: i dati restano su questo dispositivo. È pensato per il tablet o il telefono che usate in magazzino.</p>
      ${ps.length ? `<p class="muted">${ps.length === 1 ? 'C’è già una persona' : `Ci sono già ${ps.length} persone`}: riaccendendo l’accesso, ognuno rientra con il suo PIN.</p>` : ''}
      <button type="button" class="btn pri w" data-act="acc-attiva">${IC.lock}Attiva l’accesso con il PIN</button></div></div>`;
  return `<div class="setgrp" id="persone"><h2>Persone</h2><div class="list">${ps.map(p => `<button type="button" class="row" data-act="acc-persona" data-id="${esc(p.id)}">${av(initials(p.nome), p.ruolo === 'direzione' ? 'tint' : '')}<span class="m"><b>${esc(p.nome)}${p.id === ACC.chi ? ' <small class="muted">(tu)</small>' : ''}</b><span>${esc(RUOLI[p.ruolo][0])}</span></span></button>`).join('')}</div>
      <p style="margin-top:14px"><button type="button" class="btn w" data-act="acc-nuova">${IC.plus}Aggiungi una persona</button></p></div>
    <div class="setgrp"><h2>Chi vede cosa</h2><div class="card">${Object.values(RUOLI).map(([t, d]) => `<p><b>${t}</b>. ${esc(d)}</p>`).join('')}
      <p class="hint" style="margin-bottom:0">Ogni documento ricorda chi l’ha registrato. Senza «Ricordami», dopo 10 minuti senza usarla l’app chiede di nuovo chi lavora.</p></div></div>
    <div class="setgrp"><h2>Spegnere l’accesso</h2><div class="card"><p class="muted" style="margin-top:0">Senza PIN, chiunque apre l’app vede tutto. Le persone restano, per riaccenderlo.</p>
      <button type="button" class="btn dan w" data-act="acc-spegni">Spegni l’accesso con il PIN</button></div></div>`;
}
function formPersona(id, pre = {}) {
  const ps = persone(), ex = id ? ps.find(p => p.id === id) : null;
  if (id && !ex) return;
  const st = {nome: ex?.nome || '', ruolo: ex?.ruolo || (pre.primo ? 'direzione' : 'magazzino'), pin: '', pin2: ''};
  const ultimaDir = ex?.ruolo === 'direzione' && ps.filter(p => p.ruolo === 'direzione').length === 1;
  openSheet({form: true, st, title: pre.primo ? 'Prima la direzione' : ex ? 'Modifica persona' : 'Nuova persona', body: () => `
      ${pre.primo ? '<p class="muted" style="margin-top:0">Comincia da te: sei della direzione e vedrai tutto. Poi aggiungi chi lavora in magazzino.</p>' : ''}
      <label class="fld"><span>Nome e cognome</span><input type="text" data-k="nome" value="${esc(st.nome)}" placeholder="Es. Mario Rossi" maxlength="60" autocomplete="off"></label>
      ${pre.primo || ultimaDir ? '' : `<div class="fld"><span>Che cosa fa</span>${fseg('ruolo', st.ruolo, [['magazzino', 'Magazzino'], ['direzione', 'Direzione']])}<small class="hint">${esc(RUOLI[st.ruolo][1])}</small></div>`}
      ${campiPin(st, !!ex)}
      ${ultimaDir ? '<p class="hint">È l’unica persona della direzione: resta della direzione.</p>' : ''}
      <p class="err" id="ferr" role="alert"></p>`,
    foot: () => `${ex && !ultimaDir && ex.id !== ACC.chi ? `<button type="button" class="btn dan" data-act="acc-togli" data-id="${esc(ex.id)}">Togli</button>` : ''}${foot(pre.primo ? 'Attiva l’accesso' : ex ? 'Salva' : 'Aggiungi')}`,
    onField: (k, o) => { if (k === 'ruolo') paintSheet(o); },
    onSave: async o => {
      const nome = st.nome.trim().replace(/\s+/g, ' ');
      if (!nome) return ferr(o, 'Scrivi il nome.');
      if (persone().some(p => p.id !== id && norm(p.nome) === norm(nome))) return ferr(o, 'C’è già una persona con questo nome.');
      const e = errPin(st, !!ex); if (e) return ferr(o, e);
      const r = pre.primo || ultimaDir ? 'direzione' : RUOLI[st.ruolo] ? st.ruolo : 'magazzino';
      const n = st.pin ? await pinNuovo(st.pin) : {};
      const nid = ex?.id || uid();
      const lista = ex ? persone().map(p => p.id === nid ? {...p, nome, ruolo: r, ...n} : p) : [...persone(), {id: nid, nome, ruolo: r, ...n, creato: Date.now()}];
      if (!(await salvaPersone(lista, pre.primo ? {attivo: true} : {}))) return;
      o.dirty = false; closeSheet();
      if (pre.primo) { accRicorda(nid, false); bump(); toast('Accesso con il PIN attivo: ora aggiungi chi lavora in magazzino.'); }
      else toast(ex ? 'Modifiche salvate' : `${nomeBreve({nome})} aggiunto: entra con il suo nome e il PIN`);
    }});
}
async function accTogli(id) {
  const p = persone().find(x => x.id === id); if (!p) return;
  if (p.id === ACC.chi) { toast('Non puoi togliere te stesso.', true); return; }
  if (p.ruolo === 'direzione' && persone().filter(x => x.ruolo === 'direzione').length === 1) { toast('Serve almeno una persona della direzione.', true); return; }
  if (!(await ask(`Tolgo ${p.nome}? Non potrà più entrare. Quello che ha registrato resta, con il suo nome.`, 'Togli', true))) return;
  if (await salvaPersone(persone().filter(x => x.id !== id))) { while (stack.length) closeSheet(); toast(`${p.nome} tolto`); }
}
async function accAttiva() {
  if (persone().some(p => p.ruolo === 'direzione')) {
    if (!(await ask('Riaccendo l’accesso con il PIN? Poi ognuno entra con il suo nome e il suo PIN, anche tu.', 'Riaccendi'))) return;
    if (await salvaPersone(persone(), {attivo: true})) { accRicorda('', false); location.hash = 'oggi'; bump(); toast('Accesso con il PIN acceso: entra con il tuo nome.'); }
    return;
  }
  formPersona(null, {primo: true});
}
async function accSpegni() {
  if (!(await ask('Spengo l’accesso con il PIN? Chiunque apre l’app vedrà tutto, prezzi e costi compresi.', 'Spegni', true))) return;
  if (await salvaPersone(persone(), {attivo: false})) { accRicorda('', false); bump(); toast('Accesso con il PIN spento'); }
}

/* --- cosa può fare chi: le azioni della direzione, e niente prima di aver detto chi sei --- */
const SOLO_DIR = new Set(['fe-import', 'fe-open', 'fe-esempio', 'fe-tutte', 'ft-stato', 'open-dafatt', 'da-sistemare', 'dl-csv', 'dl-cant-csv', 'dl-backup',
  'load-sample', 'reset-sample', 'register', 'serv-attiva', 'serv-check', 'new-cant', 'new-luogo', 'open-luogo', 'edit-luogo', 'chiudi-cant', 'riapri-cant',
  'del-luogo', 'del-art', 'arch-art', 'del-forn', 'pdf-cant', 'inv-start', 'archivio-proteggi', 'acc-attiva', 'acc-spegni', 'acc-nuova', 'acc-persona', 'acc-togli',
  'svil-tocco', 'svil-collega', 'svil-scollega', 'svil-persone', 'svil-togli-persone', 'svil-esci']);
const ACC_SEMPRE = new Set(['close', 'ask', 'scelta', 'pin-k', 'tema', 'ricarica', 'acc-scegli', 'acc-dimenticato', 'save']);
function accPuo(act) {
  if (accessoChiuso()) return ACC_SEMPRE.has(act);
  if (SOLO_DIR.has(act) && !vedeSoldi()) { toast('Questo lo fa la direzione.', true); return false; }
  return true;
}
// i documenti che chi è del magazzino può correggere o eliminare: quelli suoi, non ancora in una fattura
const mioDoc = d => !!d && (vedeSoldi() || (d.chi === ACC.chi && d.tipo !== 'fattura' && !d.fatturaId));
const ACT_ACC = {
  'acc-scegli': b => sheetPin(b.dataset.id),
  'pin-k': b => { const o = sheetOf(b); if (o?.isPin) pinTasto(o, b.dataset.v); },
  'acc-dimenticato': b => sheetDimenticato(b.dataset.id),
  'acc-io': () => sheetIo(),
  'acc-esci': () => accEsci(false),
  'acc-mio-pin': () => { closeSheet(); formMioPin(); },
  'acc-attiva': () => accAttiva(),
  'acc-spegni': () => accSpegni(),
  'acc-nuova': () => formPersona(null),
  'acc-persona': b => formPersona(b.dataset.id),
  'acc-togli': b => accTogli(b.dataset.id)
};
