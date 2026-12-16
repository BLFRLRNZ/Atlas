/* ---------- file scaricabili ---------- */
const MIME = {pdf: 'application/pdf', html: 'text/html', csv: 'text/csv', json: 'application/json'};
/* aperta come pagina su claude.ai (l'anteprima): i file passano dalla piattaforma, che chiede conferma */
const suClaude = () => typeof window.claude?.use === 'function';
let DLP = null;
const dlCap = () => (DLP ||= Promise.resolve().then(() => window.claude.use('downloads')).catch(() => null));
async function saveFile(filename, data) {
  filename = filename.replace(/[\\/:*?"<>|]+/g, '-');
  if (suClaude()) {
    const d = await Promise.race([dlCap(), sleep(5000).then(() => null)]);
    if (!d) { toast('In questa anteprima il file non si può scaricare: dall’app pubblicata sul vostro sito sì.', true); return; }
    try { await d.save({filename, data}); } catch (e) { if (!/declin|abort|cancel/i.test(String(e?.code || e?.name || ''))) toast('Download non riuscito.', true); }
    return;
  }
  const type = MIME[filename.split('.').pop().toLowerCase()] || 'application/octet-stream', blob = new Blob([data], {type});
  // su iPhone e iPad il PDF passa dal foglio di condivisione (Salva su File, Stampa, Mail, WhatsApp)
  if (type === MIME.pdf && notifIos() && navigator.canShare) {
    const file = new File([blob], filename, {type});
    if (navigator.canShare({files: [file]})) {
      try { await navigator.share({files: [file], title: filename.replace(/\.pdf$/i, '')}); return; }
      catch (e) { if (e?.name === 'AbortError') return; }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
const csvCell = v => { let s = String(v ?? '').replace(/ /g, ' '); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csvNum = v => v == null || !isFinite(v) ? '' : String(r6(v)).replace('.', ',');
const csv = rows => '﻿' + rows.map(r => r.map(csvCell).join(';')).join('\r\n');
function csvGiacenze() {
  const Dd = drv(), t = today(), rows = [['Articolo', 'Codice', 'Categoria', 'Luogo', 'Quantità', 'Unità', 'Ultimo prezzo', 'Valore']];
  for (const l of luoghiMerce()) for (const a of [...S.data.articoli.values()].sort(byName)) {
    const q = giac(l.id, a.id); if (Math.abs(q) < EPS) continue;
    const p = Dd.priceAt(a.id, t);
    rows.push([a.nome, a.codice || '', catNome(a.categoria), l.nome, csvNum(q), uNome(a.unita), csvNum(p), csvNum(p != null ? q * p : null)]);
  }
  return csv(rows);
}
function csvCantieri() {
  const rows = [['Cantiere', 'Commessa', 'Stato', 'Articolo', 'Arrivati', 'Rientrati', 'Usati', 'Unità', 'Valore', 'Di cui provvisorio']];
  for (const l of [...S.data.luoghi.values()].filter(x => x.tipo === 'cantiere').sort(byName)) {
    const c = consDi(l.id);
    for (const [aid, x] of [...c.art.entries()].sort((p, q) => q[1].v - p[1].v)) { const a = S.data.articoli.get(aid); rows.push([l.nome, l.commessa || '', l.stato === 'chiuso' ? 'chiuso' : 'aperto', a?.nome || 'Articolo eliminato', csvNum(x.arr), csvNum(x.rie), csvNum(x.q), uNome(a?.unita), csvNum(x.v), csvNum(x.provv)]); }
  }
  return csv(rows);
}
function backupJSON() {
  const out = {app: 'atlas', versione: 1, esportato: new Date().toISOString(), dati: {}};
  for (const c of COLS) out.dati[c] = [...S.data[c].values()].map(v => clone(v));
  return JSON.stringify(out, null, 1);
}
async function importBackup(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); } catch { toast('Il file non è un backup valido.', true); return; }
  if (!obj || !['atlas', 'cantiere-flow'].includes(obj.app) || typeof obj.dati !== 'object' || !obj.dati) { toast(`Il file non è un backup di ${APP}.`, true); return; }   // anche i backup di quando si chiamava Cantiere Flow
  const ops = [];
  for (const c of COLS) for (const v of (Array.isArray(obj.dati[c]) ? obj.dati[c] : [])) {
    if (!v || typeof v !== 'object' || typeof v.id !== 'string' || !/^[A-Za-z0-9_\-~:@+]{1,120}$/.test(v.id)) continue;
    ops.push([c, v.id, strip(v)]);
  }
  if (!ops.length) { toast('Il backup non contiene dati.', true); return; }
  const demo = sampleOps();
  if (!(await ask(demo.length ? `Stai usando i dati di esempio: li cancello e importo ${ops.length} elementi dal backup. Continuo?` : `Importo ${ops.length} elementi dal backup. Quelli con lo stesso codice verranno sostituiti, gli altri restano. Continuo?`, 'Importa', !!demo.length))) return;
  if (demo.length && !(await clearSample(true))) return;
  if (await scriviTutti(ops)) { toast(`Importati ${ops.length} elementi.`); await devSistema(); }
}
function scaricaDdt(id) { const d = S.data.documenti.get(id), pdf = ddtPdf(id); if (pdf) saveFile(`DDT interno ${String(d.numero || '').replace(/\//g, '-')} ${lNome(d.aId)}.pdf`, pdf); }

/* ---------- azioni ---------- */
const guard = () => {
  if (!S.ro) return true;
  toast(ARCHIVIO.tipo === 'errore' ? 'L’archivio di questo dispositivo non si è aperto: chiudi l’app e riaprila prima di inserire dati.'
    : S.roServizio ? (daAttivare() ? 'Per registrare serve l’attivazione del servizio: Impostazioni → Il servizio.' : `${APP} è in sola lettura: trovi i dettagli in Oggi.`) : 'Hai accesso solo in lettura.', true);
  return false;
};
const sheetOf = el => { const w = el.closest('.sheet-wrap'); return w ? stack.find(x => x.el === w) : null; };
const chiudiSe = cosa => { const o = top(); if (cosa && o?.cosa === cosa) { o.dirty = false; closeSheet(); } };
function scegli(titolo, html, scelte) {   // scelte: [[valore, etichetta, classe]]
  return new Promise(res => {
    let done = false;
    const o = openSheet({title: titolo, small: true, body: () => html, foot: () => scelte.map(([v, l, k]) => `<button type="button" class="btn ${k || ''}" data-act="scelta" data-v="${esc(v)}">${esc(l)}</button>`).join('')});
    o.resolve = v => { if (done) return; done = true; if (top() === o) closeSheet(); res(v); };
    o.onClose = () => { if (!done) { done = true; res(''); } };
  });
}
async function nonSi(msg, arch) { return (await scegli('Non si può eliminare', `<p>${esc(msg)}</p>`, arch ? [['', 'Annulla'], ['arch', 'Archivia', 'pri']] : [['', 'Ho capito', 'pri']])) === 'arch'; }
const usiArt = id => [...S.data.documenti.values()].filter(d => (d.righe || []).some(r => r.articoloId === id)).length;
const usiLuogo = id => [...S.data.documenti.values()].filter(d => [d.luogoId, d.daId, d.aId].includes(id)).length;
function apriDoc(id, modifica) {
  const d = S.data.documenti.get(id); if (!d) return;
  if (!modifica) return sheetDocumento(id);
  if (d.tipo === 'carico') formCarico(id); else if (d.tipo === 'trasferimento') formTrasferimento(id); else if (d.tipo === 'rettifica') formRettifica(id); else sheetDocumento(id);
}
function sheetQuick() {
  const voci = [...(assOn() ? [['ass-chiedi', IC.mic, 'Chiedi all’assistente', 'Dimmi cosa registrare, anche a voce: preparo il riepilogo e confermi tu']] : []),
    ['new-consegna', IC.site, 'Consegna in cantiere', 'Dal magazzino o dall’officina al cantiere, con il DDT interno'],
    ['new-carico', IC.truck, 'Carico da fornitore', 'È arrivato un DDT: in magazzino o direttamente in cantiere'],
    ['new-rientro', IC.back, 'Rientro dal cantiere', 'Gli avanzi tornano in magazzino'],
    ['new-trasf', IC.swap, 'Trasferimento', 'Fra magazzino e officina, o da un cantiere all’altro'],
    ['inventario', IC.reg, vedeSoldi() ? 'Inventario o rettifica' : 'Conta o rettifica', 'Conta quello che c’è, o segna materiale rotto o perso'],
    ...(vedeSoldi() ? [['fe-import', IC.receipt, 'Importa fatture', 'I file XML delle fatture elettroniche, controllati con i DDT']] : [])];
  openSheet({title: 'Nuova registrazione', body: () => `<div class="qgrid">${voci.map(([act, ic, t, d], i) => `<button type="button" class="qa${act === 'ass-chiedi' ? ' ass' : act === 'new-consegna' ? ' main' : ''}" data-act="qgo" data-go="${act}"><span class="ti">${ic}</span><span><b>${esc(t)}</b><br><span>${esc(d)}</span></span></button>`).join('')}</div>`});
}
const AZ = {   // per ogni tipo: il nome e le voci [azione, etichetta, icona, classe]
  art: id => { const a = S.data.articoli.get(id); return a && {nome: a.nome, voci: vedeSoldi() ? [['edit-art', 'Modifica', IC.pen], ['arch-art', a.archiviato ? 'Ripristina' : 'Archivia', IC.arch], ['del-art', 'Elimina', IC.trash, 'dan']] : [['edit-art', 'Modifica', IC.pen]]}; },
  doc: id => {   // chi è del magazzino corregge ed elimina solo i suoi documenti
    const d = S.data.documenti.get(id); if (!d) return null; const mio = mioDoc(d), v = d.tipo === 'fattura' || !mio ? [] : [['edit-doc', 'Modifica', IC.pen]];
    if (d.tipo === 'trasferimento') v.push(['pdf-ddt', 'Scarica il PDF', IC.down]); if (mio) v.push(['del-doc', 'Elimina', IC.trash, 'dan']); return {nome: docName(d), voci: v};
  },
  forn: id => { const f = S.data.fornitori.get(id); return f && vedeSoldi() && {nome: f.nome, voci: [['open-forn', 'Modifica', IC.pen], ['del-forn', 'Elimina', IC.trash, 'dan']]}; }
};
const ACT = {
  close: () => requestClose(),
  ask: b => top()?.resolve?.(b.dataset.v === '1'),
  scelta: b => top()?.resolve?.(b.dataset.v),
  save: async () => {
    const o = top(); if (!o?.onSave || o.saving) return;
    o.saving = true; $$('.sh-foot .btn', o.el).forEach(x => { x.disabled = true; });
    try { await o.onSave(o); } finally { o.saving = false; if (stack.includes(o)) $$('.sh-foot .btn', o.el).forEach(x => { x.disabled = false; }); if (stack.includes(o) && o.entry) refreshSheets(); }
  },
  seg: b => { UI[b.dataset.k] = b.dataset.v; renderMain(); },
  nav: b => { if (route() !== b.dataset.to) location.hash = b.dataset.to; },
  'da-sistemare': b => sheetDaSistemare(b.dataset.f),
  fseg: b => { const o = sheetOf(b); if (!o) return; setPath(o.st, b.dataset.k, b.dataset.v); o.dirty = true; $$(`[data-act=fseg][data-k="${b.dataset.k}"]`, o.el).forEach(x => x.setAttribute('aria-pressed', x === b)); o.onField?.(b.dataset.k, o, 'change', b); },
  dset: b => { const o = sheetOf(b); if (!o?.st) return; const k = b.dataset.k, i = $(`[data-k="${k}"]`, o.el); setPath(o.st, k, b.dataset.v); o.dirty = true; if (i) i.value = b.dataset.v; dchips(o.el, k, b.dataset.v); o.onField?.(k, o, 'change', i); },
  altri: b => { const p = UI.pag[b.dataset.k]; if (p) { p.n += PAG; renderMain(); } },
  azioni: b => apriAzioni(b.dataset.k, b.dataset.id),
  tema: b => { const t = ['dark', 'light', 'auto'].includes(b.dataset.v) ? b.dataset.v : 'dark'; lsSet('cf-tema', t === 'dark' ? '' : t); applicaTema(t); renderMain(); },
  ricarica: () => location.reload(),
  'archivio-proteggi': async () => { const p = await archivioProtetto(true); toast(p ? 'Archivio protetto: il browser non lo cancella per fare spazio.' : 'Il browser per ora non lo concede: di solito lo fa quando l’app è installata e la usi spesso. Intanto esporta ogni tanto il backup.', !p); },
  quick: () => sheetQuick(),
  qgo: b => { const a = b.dataset.go; closeSheet(); ACT[a]?.(b); },
  // nuove registrazioni
  'new-carico': () => { if (guard()) formCarico(null); },
  'new-carico-cant': b => { if (guard()) formCarico(null, {luogoId: b.dataset.id}); },
  'new-consegna': b => { if (guard()) formTrasferimento(null, {modo: 'consegna', aId: S.data.luoghi.get(b.dataset.id)?.tipo === 'cantiere' ? b.dataset.id : ''}); },
  'new-rientro': b => { if (guard()) formTrasferimento(null, {modo: 'rientro', daId: S.data.luoghi.get(b.dataset.id)?.tipo === 'cantiere' ? b.dataset.id : ''}); },
  'new-trasf': () => { if (guard()) formTrasferimento(null, {modo: 'trasferimento'}); },
  inventario: () => { if (guard()) formRettifica(null, {motivo: 'inventario'}); },
  'inv-start': () => { if (guard()) formRettifica(null, {motivo: 'iniziale'}); },
  'new-art': () => { if (guard()) formArticolo(null); },
  'new-forn': () => { if (guard()) formFornitore(null); },
  'new-cant': () => { if (guard()) formLuogo(null, {tipo: 'cantiere'}); },
  'new-luogo': () => { if (guard()) formLuogo(null, {tipo: 'magazzino'}); },
  // dettagli
  'open-art': b => sheetArticolo(b.dataset.id),
  'open-cant': b => sheetCantiere(b.dataset.id),
  'open-doc': b => sheetDocumento(b.dataset.id),
  'open-forn': b => vedeSoldi() ? formFornitore(b.dataset.id) : sheetFornitoreOp(b.dataset.id),
  'open-luogo': b => { if (guard()) formLuogo(b.dataset.id); },
  'open-dafatt': b => sheetDaFatturare(b.dataset.id),
  'edit-art': b => { if (guard()) formArticolo(b.dataset.id); },
  'edit-doc': b => { if (!guard()) return; if (!mioDoc(S.data.documenti.get(b.dataset.id))) { toast('Lo corregge chi l’ha registrato, o la direzione.', true); return; } apriDoc(b.dataset.id, true); },
  'edit-luogo': b => { if (guard()) formLuogo(b.dataset.id); },
  'chiudi-cant': b => { if (guard()) sheetChiudi(b.dataset.id); },
  'riapri-cant': async b => { if (!guard()) return; const l = S.data.luoghi.get(b.dataset.id); if (l && await put('luoghi', l.id, {...strip(l), stato: 'aperto', chiusura: ''})) toast('Cantiere riaperto'); },
  'pdf-ddt': b => scaricaDdt(b.dataset.id),
  'pdf-cant': b => { const l = S.data.luoghi.get(b.dataset.id), pdf = cantPdf(b.dataset.id); if (pdf) saveFile(`Materiali ${l.nome}.pdf`, pdf); },
  'ft-stato': async b => {
    if (!guard()) return;
    const d = S.data.documenti.get(b.dataset.id); if (!d) return;
    const v = b.dataset.v, nota = v === 'contestata' ? 'Contestata al fornitore il ' + fmtD(today()) + '.' : v === 'controllata' ? 'Controllata il ' + fmtD(today()) + '.' : '';
    if (await put('documenti', d.id, {...strip(d), esito: {...(d.esito || {}), stato: v, nota}})) toast(v === 'contestata' ? 'Segnata come contestata: resta in sospeso finché non la risolvi' : v === 'controllata' ? 'Fattura controllata' : 'Di nuovo da controllare');
  },
  // righe dei moduli
  'add-riga': b => { const o = sheetOf(b); o.st.righe.push(nuovaRiga()); o.dirty = true; paintSheet(o); const s = $$('.card.riga', o.el).pop(); s?.scrollIntoView({block: 'nearest'}); $('select', s)?.focus({preventScroll: true}); },
  'del-riga': b => { const o = sheetOf(b); o.st.righe.splice(+b.dataset.i, 1); o.dirty = true; paintSheet(o); },
  'q-meno': b => passoQ(b, -1),
  'q-piu': b => passoQ(b, 1),
  scambia: b => { const o = sheetOf(b); [o.st.daId, o.st.aId] = [o.st.aId, o.st.daId]; o.dirty = true; paintSheet(o); },
  'conv-add': b => { const o = sheetOf(b); const libere = Object.keys(UNITA).filter(u => u !== o.st.unita && !o.st.conv.some(c => c.u === u)); o.st.conv.push({u: libere.includes('bancale') ? 'bancale' : libere[0], k: ''}); o.dirty = true; paintSheet(o); $$('.convr input', o.el).pop()?.focus(); },
  'conv-via': b => { const o = sheetOf(b); o.st.conv.splice(+b.dataset.i, 1); o.dirty = true; paintSheet(o); },
  'rett-tutti': b => {
    const o = sheetOf(b); if (!o) return;
    const ids = new Set(o.st.righe.map(r => r.articoloId));
    const arts = [...S.data.articoli.values()].filter(a => !ids.has(a.id) && Math.abs(giac(o.st.luogoId, a.id)) > EPS).sort((a, c) => catOk(a.categoria).localeCompare(catOk(c.categoria)) || byName(a, c));
    o.st.righe = [...o.st.righe.filter(r => r.articoloId), ...arts.map(a => ({id: uid(), articoloId: a.id, q: fmtIn(Math.max(0, giac(o.st.luogoId, a.id))), u: a.unita, prezzo: ''}))];
    if (!o.st.righe.length) o.st.righe.push(nuovaRiga());
    o.dirty = true; paintSheet(o); toast(arts.length ? `${arts.length} articoli: correggi solo quelli che non tornano` : 'Niente in giacenza qui');
  },
  // eliminare e archiviare
  'arch-art': async b => {
    if (!guard()) return; const a = S.data.articoli.get(b.dataset.id); if (!a) return;
    if (await put('articoli', a.id, {...strip(a), archiviato: !a.archiviato})) toast(a.archiviato ? 'Articolo ripristinato' : 'Articolo archiviato: non compare più nei moduli');
  },
  'del-art': async b => {
    if (!guard()) return; const a = S.data.articoli.get(b.dataset.id); if (!a) return;
    const n = usiArt(a.id);
    if (n) { if (await nonSi(`«${a.nome}» è in ${n === 1 ? 'un documento' : n + ' documenti'}: eliminarlo cambierebbe giacenze e costi. Puoi archiviarlo: non compare più nei moduli, ma resta nei documenti.`, !a.archiviato)) ACT['arch-art'](b); return; }
    if (!(await ask(`Elimino l’articolo «${a.nome}»?`, 'Elimina articolo', true))) return;
    if (await del('articoli', a.id)) { chiudiSe('art:' + a.id); toast('Articolo eliminato'); }
  },
  'del-doc': async b => {
    if (!guard()) return; const d = S.data.documenti.get(b.dataset.id); if (!d) return;
    if (!mioDoc(d)) { toast('Lo elimina chi l’ha registrato, o la direzione.', true); return; }
    if (d.tipo === 'fattura') return eliminaFattura(d);
    if (d.tipo === 'carico' && d.fatturaId && S.data.documenti.has(d.fatturaId)) { await nonSi(`Questo DDT è nella ${docName(S.data.documenti.get(d.fatturaId)).toLowerCase()}: se va rifatto, elimina prima la fattura e poi reimportala.`); return; }
    if (!(await ask(`Elimino «${docName(d)}»? Giacenze e costi dei cantieri tornano come se non ci fosse.`, 'Elimina', true))) return;
    if (await del('documenti', d.id)) { chiudiSe('doc:' + d.id); toast('Documento eliminato'); }
  },
  'del-forn': async b => {
    if (!guard()) return; const f = S.data.fornitori.get(b.dataset.id); if (!f) return;
    const n = [...S.data.documenti.values()].filter(d => d.fornitoreId === f.id).length;
    if (n) { await nonSi(`${f.nome} ha ${n === 1 ? 'un documento' : n + ' documenti'}: non si può eliminare.`); return; }
    if (!(await ask(`Elimino il fornitore «${f.nome}»?`, 'Elimina fornitore', true))) return;
    if (await del('fornitori', f.id)) { chiudiSe('forn:' + f.id); toast('Fornitore eliminato'); }
  },
  'del-luogo': async b => {
    if (!guard()) return; const l = S.data.luoghi.get(b.dataset.id); if (!l) return;
    if (usiLuogo(l.id)) { await nonSi(`«${l.nome}» è in qualche documento: non si può eliminare.`); return; }
    if (!(await ask(`Elimino «${l.nome}»?`, 'Elimina', true))) return;
    if (await del('luoghi', l.id)) { chiudiSe('cant:' + l.id); toast('Eliminato'); }
  },
  // fatture
  'fe-import': () => { if (top()?.isFe) return; while (stack.length) closeSheet(); sheetFatture(); },
  'fe-open': b => { const e = FE.list[+b.dataset.i]; if (!e?.f) return; if (e.done && e.docId) sheetDocumento(e.docId); else sheetFattura(e); },
  'fe-esempio': () => feEsempio(),
  'fe-tutte': () => feTutte(),
  // dati
  'dl-csv': () => saveFile(`Giacenze ${today()}.csv`, csvGiacenze()),
  'dl-cant-csv': () => saveFile(`Materiali dei cantieri ${today()}.csv`, csvCantieri()),
  'dl-backup': () => saveFile(`Backup Atlas ${today()}.json`, backupJSON()),
  'load-sample': () => loadSample(),
  'reset-sample': () => { if (guard()) resetSample(); },
  register: async () => { if (!guard()) return; while (stack.length) closeSheet(); if (registered()) { if (await ask('Cancello i dati di esempio? Restano i tuoi.', 'Cancella gli esempi', true) && await clearSample()) await devSistema(); } else formRegistra(); },
  prova: () => sheetProva(),
  'primi-hide': () => { lsSet('cf-primi-passi', 'no'); renderMain(); toast('Primi passi nascosti'); },
  // il servizio: attivazione, abbonamento e avvisi (servizio.js)
  'serv-attiva': () => { while (stack.length) closeSheet(); formServizio(); },
  'serv-check': () => servRicontrolla(),
  'avviso-letto': b => avvisoLetto(b),
  ...ACT_ASS,   // l'assistente e la voce (assistente.js)
  ...ACT_ACC,   // persone e PIN (accesso.js)
  ...ACT_OP,   // la pagina di oggi di chi è del magazzino (operatore.js)
  ...ACT_SVIL   // la modalità sviluppatore (sviluppo.js)
};

/* ---------- eventi ---------- */
function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const f = ACT[b.dataset.act]; if (!f) return;
  e.preventDefault();
  if (!accPuo(b.dataset.act)) return;   // la direzione, chi è del magazzino, e nessuno prima del PIN
  if (b.closest('.az-menu')) { const o = sheetOf(b); if (o && top() === o) closeSheet(); }
  if (b.closest('.az-dietro')) swChiudi(false);
  f(b, e);
}
function onFieldEvent(e, kind) {
  const t = e.target;
  if (t.dataset && t.dataset.q !== undefined) { if (kind === 'input') { UI.q[t.dataset.q] = t.value; renderMain(); } return; }
  if (t.type === 'file') { if (kind === 'change') onFile(t); return; }
  if (t.name === 'ddtPre' && kind === 'input') { const p = $('#cfg-ddt-prev b'); if (p) p.textContent = ddtNumero(today()).replace(/^[^\d]*/, t.value.trim().slice(0, 8)); return; }
  const k = t.dataset?.k; if (!k) return;
  const o = sheetOf(t); if (!o || !o.st) return;
  const isText = t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'date'].includes(t.type));
  if ((kind === 'input') !== isText) return;
  setPath(o.st, k, t.type === 'checkbox' ? t.checked : t.value);
  o.dirty = true;
  if (t.type === 'date') dchips(o.el, k, t.value);
  o.onField?.(k, o, kind, t);
}
function onFile(t) {
  const files = [...(t.files || [])]; t.value = '';
  if (!files.length) return;
  if (t.dataset.file === 'import') { if (guard() && accPuo('dl-backup')) importBackup(files[0]); }
  else if (t.dataset.file === 'fe') { const o = sheetOf(t); if (o) feAggiungi(o, files); }
}
async function saveCfg(f) {
  if (!guard()) return;
  const fd = new FormData(f), prev = S.data.impostazioni.get('generale'), c = cfg();
  const txt = (k, max, cur) => fd.has(k) ? String(fd.get(k) || '').trim().slice(0, max) : cur;
  const gf = fd.has('giorniFattura') ? Math.round(pnum(fd.get('giorniFattura'))) : c.giorniFattura, sr = fd.has('sogliaRincaro') ? pnum(fd.get('sogliaRincaro')) : c.sogliaRincaro;
  if (!(gf >= 1 && gf <= 120)) { toast('DDT senza fattura: scrivi un numero di giorni da 1 a 120.', true); return; }
  if (!(sr >= 0 && sr <= 100)) { toast('Soglia dei prezzi: scrivi una percentuale da 0 a 100.', true); return; }
  const doc = {...(prev ? strip(prev) : {}), nome: txt('nome', 80, c.nome), ragione: txt('ragione', 120, c.ragione), indirizzo: txt('indirizzo', 140, c.indirizzo), piva: txt('piva', 20, c.piva), telefono: txt('telefono', 30, c.telefono), email: txt('email', 120, c.email),
    ddtPre: txt('ddtPre', 8, c.ddtPre), vettore: txt('vettore', 100, c.vettore), giorniFattura: gf, sogliaRincaro: sr};
  if (doc.nome && !doc.registrato && !countSample()) doc.registrato = Date.now();
  if (await put('impostazioni', 'generale', doc)) toast('Impostazioni salvate');
}
function wire() {
  swipeRighe();
  document.addEventListener('click', onClick);
  document.addEventListener('contextmenu', e => {   // col mouse, il tasto destro su una riga apre il suo menu
    const r = e.target.closest?.('.row.az'); if (!r || S.ro || e.pointerType === 'touch') return;
    e.preventDefault(); apriAzioni(r.dataset.az, r.dataset.id);
  });
  document.addEventListener('input', e => onFieldEvent(e, 'input'));
  document.addEventListener('change', e => onFieldEvent(e, 'change'));
  document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'cfgForm') saveCfg(e.target); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) { e.preventDefault(); requestClose(); } });
  window.addEventListener('hashchange', goRoute);
  // toccare la sezione in cui sei già riporta in cima, come nelle app del telefono
  $('#tabs').addEventListener('click', e => {
    const a = e.target.closest('a[data-tab]');
    if (!a || a.getAttribute('href') !== '#' + route()) return;
    e.preventDefault(); window.scrollTo({top: 0, behavior: calm() ? 'auto' : 'smooth'});
  });
  const tb = $('#topbar'); let ticking = false;
  window.addEventListener('scroll', () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { tb.classList.toggle('scrolled', window.scrollY > 36); ticking = false; }); }, {passive: true});
}
/* cambio di pagina: ogni sezione ricorda dove eri arrivato */
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollMem = {};
let curRoute = null;
function goRoute() {
  const prev = curRoute ?? route(), next = route();
  if (prev !== next) scrollMem[prev] = window.scrollY;
  while (stack.length) closeSheet();
  let done = false;
  const apply = () => { if (done) return; done = true; curRoute = next; paint(); window.scrollTo(0, prev === next ? 0 : scrollMem[next] || 0); };
  if (!document.startViewTransition || calm() || prev === next || document.visibilityState !== 'visible') { apply(); return; }
  const vt = document.startViewTransition(apply);
  vt.updateCallbackDone.catch(apply); vt.ready.catch(() => {}); vt.finished.catch(() => {});
  setTimeout(apply, 400);
}

/* ---------- avvio ---------- */
function subscribe() {
  const timer = setTimeout(() => { if (S.fresh.size < COLS.length) { S.slow = true; bump(); } }, 10000);
  for (const c of COLS) {
    S.db.collection(c).onSnapshot(snap => {
      const m = new Map();
      for (const d of snap.docs) { const v = d.data(); if (v && typeof v === 'object') m.set(d.id, {...v, id: d.id}); }
      S.data[c] = m; S.got.add(c); S.fresh.add(c);
      if (S.fresh.size === COLS.length) { clearTimeout(timer); S.slow = false; }
      bump();
    });
  }
}
/* installabile sul telefono quando è pubblicata su un sito; funziona anche senza rete (in cantiere) */
function setupPWA() {
  if (!/^https?:$/.test(location.protocol) || suClaude()) return;   // nell'anteprima su claude.ai niente installazione
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l);
  const ic = document.createElement('link'); ic.rel = 'apple-touch-icon'; ic.href = 'icone/icon-180.png'; document.head.append(ic);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(reg => {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { reg.update().catch(() => {}); checkVersion(); } });
    }).catch(() => { /* senza lavoro offline */ });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) checkVersion(); });
  }
  setTimeout(checkVersion, 2500);
}
let versionAsked = false;
async function checkVersion() {
  const cur = $('meta[name=cantiere-versione]')?.content;
  if (versionAsked || !cur || !navigator.onLine) return;
  try {
    const r = await fetch('index.html', {cache: 'no-cache'}); if (!r.ok) return;
    const v = (await r.text()).match(/name="cantiere-versione" content="([0-9a-f]+)"/)?.[1];
    if (v && v !== cur && !versionAsked) { versionAsked = true; toast(`C’è una versione nuova di ${APP}.`, false, {label: 'Aggiorna', stay: true, fn: () => location.reload()}); }
  } catch { /* senza rete: si riprova la prossima volta */ }
}
/* − e + accanto alla quantità: un'unità alla volta, mai sotto zero */
function passoQ(b, d) {
  const o = sheetOf(b), i = +b.dataset.i, r = o?.st?.righe?.[i]; if (!r) return;
  const q = r6(Math.max(0, (pnum(r.q) > 0 ? pnum(r.q) : 0) + d));
  r.q = q > 0 ? fmtIn(q) : ''; o.dirty = true;
  const el = $(`[data-k="righe.${i}.q"]`, o.el); if (el) el.value = r.q;
  rigaAggiorna(o, `righe.${i}.q`);
}
async function init() {
  applicaTema(temaScelto());
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (temaScelto() === 'auto') applicaTema('auto'); });
  accBoot(); wire(); paint(); curRoute = route();
  S.db = await apriArchivio('cantiere-flow-v1'); S.mode = 'local'; document.body.classList.remove('nodl');
  if (ARCHIVIO.tipo === 'errore') S.ro = true;   // l'archivio non si è aperto: niente dati inseriti che andrebbero persi
  document.body.classList.toggle('ro', S.ro);
  setupPWA();
  if (suClaude()) dlCap();
  subscribe();
  paint();
  if (ARCHIVIO.tipo !== 'errore') { servBoot(); devBoot(); setTimeout(archivioProtetto, 1500); }
  sampleCarica(); capCarica();   // nell'anteprima su claude.ai: l'assistente chiede a Claude con la pagina stessa
}
init();
