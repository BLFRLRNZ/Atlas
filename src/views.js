/* ---------- disegno della pagina ---------- */
let raf = 0;
function bump() { S.ver++; schedule(); }
function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); }
function paint() { servApplica(true); renderChrome(); assPulsanti(); renderMain(); refreshSheets(); }   // prima, se il servizio blocca o non blocca più
const VIEWS = {oggi: vOggi, magazzino: vMagazzino, cantieri: vCantieri, documenti: vDocumenti, fornitori: vFornitori, impostazioni: vImpostazioni};
const TITOLI = {oggi: 'Oggi', magazzino: 'Magazzino', cantieri: 'Cantieri', documenti: 'Documenti', fornitori: 'Fornitori', impostazioni: 'Impostazioni'};
const TAB = {fornitori: 'documenti'};
const route = () => { const h = location.hash.slice(1).split('/')[0]; return VIEWS[h] ? h : 'oggi'; };
/* le sezioni delle Impostazioni: #impostazioni è l'indice, #impostazioni/luoghi una sezione */
const SEZ_SET = {impresa: ['L’impresa', IC.shop], persone: ['Persone e PIN', IC.user], servizio: ['Il servizio', IC.link], luoghi: ['Magazzini e officine', IC.store], ddt: ['DDT interni e avvisi', IC.doc], dati: ['Dati e backup', IC.db], aspetto: ['Aspetto', IC.tema]};
const setSez = () => { const m = /^#impostazioni\/([a-z]+)$/.exec(location.hash); return m && SEZ_SET[m[1]] && (m[1] !== 'sviluppo' || devOn()) ? m[1] : ''; };   // Sviluppatore: solo nella modalità sviluppatore (sviluppo.js)

function renderChrome() {
  const r = route(), tab = TAB[r] || r, chiuso = accessoChiuso(), op = !vedeSoldi(), me = io();
  document.body.classList.toggle('accesso', chiuso);
  document.body.classList.toggle('op', op && !chiuso);
  const dl = $('#tabs a[data-tab=documenti] span:last-child'); if (dl) dl.textContent = op ? 'DDT' : 'Documenti';
  const cb = $('#chiBtn');
  if (cb) {
    cb.hidden = !me;
    if (me) { const k = me.id + '|' + me.nome + '|' + me.ruolo; if (cb.dataset.k !== k) { cb.dataset.k = k; cb.innerHTML = `<span class="chi-av${me.ruolo === 'direzione' ? ' dir' : ''}" aria-hidden="true">${initials(me.nome)}</span><span class="chi-n">${esc(nomeBreve(me))}</span>`; }
      cb.setAttribute('aria-label', `${me.nome}, ${RUOLI[me.ruolo][0].toLowerCase()}: cambia persona o PIN`); }
  }
  $$('#tabs a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const cl = $('#cfgLink'); if (tab === 'impostazioni') cl.setAttribute('aria-current', 'page'); else cl.removeAttribute('aria-current');
  document.body.classList.toggle('benv', r === 'oggi' && S.mode !== 'loading' && showWelcome());
  // in alto il nome dell'impresa e, sotto, la partita IVA (o l'indirizzo); finché non c'è, Atlas
  const c = cfg(), nome = c.nome.trim(), sotto = !nome ? 'Magazzino materiali' : c.piva ? `P.IVA ${c.piva}` : c.indirizzo.trim() || APP;
  for (const [n, s] of [['#bizName', '#bizSub'], ['#bizName2', '#bizSub2']]) { $(n).textContent = nome || APP; $(s).textContent = sotto; }
  $('#tbTitle').textContent = chiuso ? 'Chi lavora oggi?' : r === 'impostazioni' && setSez() ? SEZ_SET[setSez()][0] : r === 'documenti' && op ? 'DDT' : TITOLI[r];
  const sy = $('#sync'); let t = '', w = false;
  if (S.mode === 'local') {
    if (ARCHIVIO.tipo === 'errore' || ARCHIVIO.tipo === 'bloccato') { t = 'Non salva'; w = true; }
    else if (ARCHIVIO.pieno) { t = 'Spazio finito'; w = true; }
    else t = 'Sul dispositivo';
  }
  const demo = S.mode !== 'loading' && countSample() > 0;
  $('#demoPill').hidden = !demo;
  sy.textContent = demo && !w ? '' : t; sy.classList.toggle('warn', w);
}
function renderMain() {
  const main = $('#main');
  const ae = document.activeElement;
  const fid = ae && main.contains(ae) && ae.id ? ae.id : null;
  const sel = fid && typeof ae.selectionStart === 'number' ? [ae.selectionStart, ae.selectionEnd] : null;
  const html = (S.mode === 'loading' || (S.got.size < COLS.length && !S.slow))
    ? `<div class="skel" role="status" aria-label="Carico i dati"><div class="sk" style="height:22px;width:40%"></div><div class="sk" style="height:42px;width:65%"></div><div class="sk" style="height:150px"></div><div class="sk" style="height:66px"></div><div class="sk" style="height:66px"></div></div>${ARCHIVIO.aspetta && S.mode === 'loading' ? `<p class="hint" id="archivio-aspetta">Aspetto che si chiuda ${APP} aperto in un’altra scheda o finestra. Se resta così, chiudi l’app e riaprila.</p>` : ''}`
    : accessoChiuso() ? vAccesso() : VIEWS[route()]();
  if (main._h === html) return;
  main.innerHTML = html; main._h = html;
  if (fid) { const el = document.getElementById(fid); if (el) { el.focus({preventScroll: true}); if (sel && el.setSelectionRange) { try { el.setSelectionRange(sel[0], sel[1]); } catch { /* campo senza selezione */ } } } }
}

/* ---------- componenti ---------- */
const empty = (t, ic = IC.info) => `<div class="empty"><span class="ei">${ic}</span><span>${esc(t)}</span></div>`;
const search = (k, ph) => `<label class="srch">${IC.search}<input type="search" id="q-${k}" data-q="${k}" value="${esc(UI.q[k])}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" autocomplete="off"></label>`;
const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, t]) => `<button type="button" data-act="seg" data-k="${k}" data-v="${esc(v)}" aria-pressed="${UI[k] === v}">${esc(t)}</button>`).join('')}</div>`;
/* elenchi che crescono col tempo: si disegnano i primi, gli altri a gruppi su richiesta */
const PAG = 40;
function pagina(k, items, sig) { if (UI.pag[k]?.sig !== sig) UI.pag[k] = {sig, n: PAG}; return items.slice(0, UI.pag[k].n); }
function altri(k, items, cosa, ic) {
  const rest = items.length - UI.pag[k].n; if (rest <= 0) return '';
  return `<button type="button" class="row" id="${k}-altri" data-act="altri" data-k="${k}">${av(ic)}<span class="m"><b>Mostra altri ${Math.min(rest, PAG)} ${cosa}</b><span>${rest === 1 ? 'Ne resta 1 più vecchio' : `Ne restano ${rest} più vecchi`}</span></span></button>`;
}
const av = (content, tone = '') => `<span class="av ${tone}" aria-hidden="true">${content}</span>`;
const initials = s => esc(String(s || '?').replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?');
/* una riga con le sue azioni: ⋮ apre il menu (Modifica, Elimina…); sul telefono la riga trascinata a sinistra le mostra */
function rigaAz(k, id, act, inner, nome) {
  if (S.ro || !AZ[k]?.(id)?.voci?.length) return `<button type="button" class="row" data-act="${act}" data-id="${esc(id)}">${inner}</button>`;
  return `<div class="row az" data-az="${k}" data-id="${esc(id)}"><span class="az-fronte"><button type="button" class="az-piu" data-act="azioni" data-k="${k}" data-id="${esc(id)}" aria-label="Azioni per ${esc(nome)}" title="Azioni">${IC.dots}</button><button type="button" class="row-main" data-act="${act}" data-id="${esc(id)}">${inner}</button></span></div>`;
}
/* ---------- archivio del dispositivo ---------- */
const archivioErrore = () => `<p class="note warn" id="archivio-errore">${IC.alert}<span>L’archivio di questo dispositivo non si è aperto, perciò ora l’app è vuota e non salva. I dati non sono persi: chiudi l’app e riaprila; se non basta, riavvia il telefono o il computer. <button type="button" class="btn sm" data-act="ricarica">Riapri</button></span></p>`;
const archivioBloccato = () => `<p class="note warn" id="archivio-bloccato">${IC.alert}<span>Questo browser non lascia salvare dati a ${APP} (succede con «Blocca tutti i cookie» o in certe finestre private): puoi provare l’app, ma quello che inserisci si perde quando la chiudi.</span></p>`;
const archivioPieno = () => `<p class="note warn" id="archivio-pieno">${IC.alert}<span>${ARCHIVIO.tipo === 'idb' ? 'Lo spazio su questo dispositivo è finito: le ultime modifiche non sono state salvate. Libera spazio e rifalle.' : 'L’archivio del browser è pieno (tiene al massimo 5 MB): esporta un backup ed elimina dati vecchi.'}</span></p>`;
function safariNota() {
  const r = rischioSafari();
  if (r === 'ios') return 'Su iPhone e iPad usa l’app dalla schermata Home: nel browser, se non la apri per 7 giorni, i dati si possono cancellare. Tocca Condividi, poi «Aggiungi alla schermata Home».';
  if (r === 'mac') return 'In Safari, se non apri l’app per 7 giorni, i dati si possono cancellare: sul computer usala con Chrome o Edge, oppure aprila almeno una volta alla settimana.';
  return '';
}
function modeNote(quiet) {
  if (S.mode !== 'local') return '';
  if (ARCHIVIO.tipo === 'errore') return archivioErrore();
  if (ARCHIVIO.tipo === 'bloccato') return archivioBloccato();
  if (ARCHIVIO.pieno) return archivioPieno();
  if (quiet) return '';
  const rs = safariNota();
  return rs ? `<p class="note warn" id="nota-safari">${IC.alert}<span>${rs}</span></p>` : '';
}
let ARCH_PESO = {ver: -1, kb: 0};
const archivioPeso = () => {
  if (ARCH_PESO.ver !== S.ver) ARCH_PESO = {ver: S.ver, kb: COLS.reduce((t, c) => t + JSON.stringify([...S.data[c].values()]).length, 0) / 1024};
  return ARCH_PESO.kb < 1000 ? `${NF.format(Math.max(1, Math.round(ARCH_PESO.kb)))} KB` : `${new Intl.NumberFormat('it-IT', {maximumFractionDigits: 1}).format(ARCH_PESO.kb / 1024)} MB`;
};
function archivioCard() {
  if (S.mode !== 'local') return '';
  const head = '<div class="setgrp" id="archivio"><h2>Archivio su questo dispositivo</h2><div class="card">', end = '</div></div>';
  if (ARCHIVIO.tipo === 'errore') return head + archivioErrore() + end;
  if (ARCHIVIO.tipo === 'bloccato') return head + archivioBloccato() + end;
  const n = COLS.reduce((t, c) => t + S.data[c].size, 0), rs = safariNota(), p = ARCHIVIO.persistente;
  const dove = ARCHIVIO.tipo === 'idb' ? 'Sta nel database del browser e ogni modifica si salva subito, anche senza rete: in cantiere funziona anche senza campo.' : 'Sta nella memoria semplice del browser (localStorage), che tiene al massimo 5 MB: esporta spesso il backup.';
  return `${head}<p>${n ? `Contiene ${NF.format(n)} ${n === 1 ? 'elemento' : 'elementi'}, circa ${archivioPeso()}.` : 'Per ora è vuoto.'} ${dove}</p>
    ${ARCHIVIO.pieno ? archivioPieno() : ''}
    ${rs ? `<p class="note warn">${IC.alert}<span>${rs}</span></p>` : ''}
    ${p === true ? `<p class="note ok" id="archivio-protetto">${IC.check}<span><b>Protetto</b>: il browser non lo cancella quando gli serve spazio.</span></p>`
      : p === false ? `<p class="muted" id="archivio-protetto">Non ancora protetto: se lo spazio sul dispositivo finisce, il browser potrebbe cancellarlo.</p><div class="acts"><button type="button" class="btn w" data-act="archivio-proteggi">Proteggi l’archivio</button></div>` : ''}
    <p class="hint" style="margin-top:10px">Ogni dispositivo ha il suo archivio: per avere gli stessi dati su un altro telefono o computer, per ora, usa il backup qui sotto.</p>${end}`;
}

/* ---------- Oggi ---------- */
const COSMOS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.6"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-24 12 12)"/></svg>';
/* il benvenuto: il marchio fra le orbite di Cosmos, poi le due strade */
function vBenvenuto() {
  return `<section id="v-oggi"><div class="welcome">
    <div class="wl-stage"><svg class="wl-orbite" viewBox="0 0 390 600" aria-hidden="true"><g transform="rotate(-16 195 300)"><ellipse cx="195" cy="300" rx="132" ry="52" stroke-opacity=".09"/><ellipse cx="195" cy="300" rx="178" ry="74" stroke-opacity=".065"/><ellipse cx="195" cy="300" rx="228" ry="98" stroke-opacity=".045"/><circle class="o1" cx="327" cy="300" r="4"/><circle class="o2" cx="41" cy="263" r="2.5"/><circle class="o3" cx="309" cy="215" r="2"/></g></svg>
      <span class="wl-logo" role="img" aria-label="Marchio di ${APP}">${LOGO}</span></div>
    <h1>${APP}</h1>
    <p class="sub">Magazzino, cantieri e documenti</p>
    ${modeNote()}
    <div class="wl-opts">
      <button type="button" class="btn pri" data-act="register">Registra la tua impresa</button>
      <button type="button" class="btn" data-act="load-sample">Prova con i dati d’esempio</button>
      <p class="wl-hint">${servOk() ? 'Per registrarla serve il codice dell’impresa, che ti dà chi ti ha installato Atlas. ' : ''}I dati restano su questo dispositivo.</p>
      <p class="wl-cosmos">${COSMOS}Parte di ${LINEA}, i gestionali di ${AZIENDA}</p>
    </div></div></section>`;
}
function demoBanner() {
  const reg = registered();
  return `<div class="demo" id="demo"><span class="ti">${IC.info}</span><span class="m"><b>Stai provando ${APP} con dati di esempio</b><span>${reg ? 'Quando vuoi, cancelli gli esempi e resti con i tuoi dati.' : 'Prova tutto liberamente: quando registri la tua impresa, gli esempi si cancellano.'}</span></span>
    <span class="demo-a w"><button type="button" class="btn sm" data-act="prova">Cosa contiene</button><button type="button" class="btn sm ${reg ? 'dan' : 'pri'}" data-act="register">${reg ? 'Cancella gli esempi' : 'Registra la tua impresa'}</button></span></div>`;
}
function primiPassi() {
  if (S.ro || !registered() || countSample() || lsGet('cf-primi-passi') === 'no') return '';
  const docs = [...S.data.documenti.values()];
  const steps = [
    [[...S.data.luoghi.values()].some(l => l.tipo === 'cantiere'), 'Aggiungi i cantieri aperti', 'Con commessa, cliente e responsabile: quello che ci arriva va sul loro conto.', 'new-cant', IC.site],
    [S.data.articoli.size > 0, 'Crea gli articoli che usi', 'Con l’unità in cui li conti e le conversioni: bancali, barre, rotoli.', 'new-art', IC.layers],
    [docs.some(d => d.tipo === 'rettifica' && d.motivo === 'iniziale'), 'Carica la merce che hai già', 'Quello che c’è oggi in magazzino e in officina, con il prezzo pagato.', 'inv-start', IC.box],
    [docs.some(d => d.tipo === 'carico'), 'Registra il primo DDT di un fornitore', 'In magazzino o direttamente in cantiere.', 'new-carico', IC.truck]
  ];
  const done = steps.filter(x => x[0]).length;
  if (done === steps.length) return '';
  return `<div class="steps"><div class="steps-h"><h2>Primi passi</h2><span class="chip">${done} di ${steps.length}</span><button type="button" class="lnk" data-act="primi-hide">Nascondi</button></div>
    <div class="list">${steps.map(([ok, t, d, act, ic], i) => `<button type="button" class="row${ok ? ' done' : ''}" data-act="${act}">${av(ok ? IC.check : ic, ok ? 'good' : i === done ? 'pri' : '')}<span class="m"><b>${esc(t)}</b><span>${esc(d)}</span></span></button>`).join('')}</div></div>`;
}
const extraFattura = d => (d.esito?.diff || []).reduce((t, x) => t + (x.importo > 0 ? x.importo : 0), 0);
function fattRow(d) {
  const df = d.esito?.diff || [], ex = extraFattura(d);
  return `<button type="button" class="row" data-act="open-doc" data-id="${esc(d.id)}">${av('FT', 'red')}<span class="m"><b>${esc(fornName(d.fornitoreId) || 'Fornitore')}</b><span>${esc(docName(d))} · ${df.length === 1 ? '1 cosa non torna' : df.length + ' cose non tornano'}</span><span class="mc">${df.slice(0, 2).map(x => `<span class="chip ${x.liv === 'red' ? 'red' : 'amb'}">${esc(x.breve || x.txt)}</span>`).join('')}</span></span>${ex > 0.005 ? `<span class="s"><span class="q">${EUR(ex)}</span><small class="muted">in più</small></span>` : ''}</button>`;
}
function negRow({lid, aid, q}) {
  const a = S.data.articoli.get(aid);
  return `<button type="button" class="row" data-act="open-art" data-id="${esc(aid)}">${av(catIc(a?.categoria), 'red')}<span class="m"><b>${esc(artNome(aid))}</b><span>${esc(lNome(lid))}: giacenza ${esc(fmtQ(q, a?.unita))}. Manca un carico, oppure è uscito più di quanto c’era: fai l’inventario.</span></span></button>`;
}
function daFattGruppi(docs) {
  const g = new Map();
  for (const d of docs) { const k = d.fornitoreId || ''; if (!g.has(k)) g.set(k, []); g.get(k).push(d); }
  return [...g.entries()].map(([fid, ds]) => ({fid, ds, old: ds.reduce((m, d) => (d.data || '') < m ? d.data || '' : m, '9999'), v: ds.reduce((t, d) => t + docValore(d).v, 0)})).sort((a, b) => a.old.localeCompare(b.old));
}
function daFattRow(x) {
  const t = today(), lim = cfg().giorniFattura, vecchio = daysBetween(x.old, t) > lim;
  return `<button type="button" class="row" data-act="open-dafatt" data-id="${esc(x.fid)}">${av(initials(fornName(x.fid)), vecchio ? 'amb' : '')}<span class="m"><b>${esc(fornName(x.fid) || 'Fornitore non indicato')}</b><span>${x.ds.length === 1 ? '1 DDT' : x.ds.length + ' DDT'} dal ${fmtD(x.old)} in attesa di fattura</span>${vecchio ? `<span class="mc"><span class="chip amb">Da più di ${lim} giorni</span></span>` : ''}</span><span class="s"><span class="q">${EUR(x.v)}</span><small class="muted">provvisori</small></span></button>`;
}
function underRow(a) {
  return `<button type="button" class="row" data-act="open-art" data-id="${esc(a.id)}">${av(catIc(a.categoria), 'amb')}<span class="m"><b>${esc(a.nome)}</b><span>In giacenza ${esc(fmtQ(giacTot(a.id), a.unita))}, scorta minima ${esc(fmtQ(+a.scortaMin, a.unita))}${a.fornitoreId && fornName(a.fornitoreId) ? ' · ' + esc(fornName(a.fornitoreId)) : ''}</span><span class="mc"><span class="chip amb">Sotto scorta</span></span></span></button>`;
}
/* l'anello del cantiere: quanto è arrivato sul previsto per i materiali (la parte provvisoria più tenue) */
function anello(l, c) {
  const b = +l.budget > 0 ? +l.budget : 0;
  if (!b) return av(l.stato === 'chiuso' ? IC.lock : IC.site);
  const p = c.tot / b, conf = Math.max(0, c.tot - c.provv) / b, arc = (cls, v) => v * 100 >= 0.5 ? `<circle class="${cls}" cx="23" cy="23" r="19" pathLength="100" stroke-dasharray="${Math.min(100, v * 100).toFixed(1)} 100" transform="rotate(-90 23 23)"/>` : '';
  return `<span class="ring${p > 1 ? ' over' : ''}${l.stato === 'chiuso' ? ' chiuso' : ''}" aria-hidden="true"><svg viewBox="0 0 46 46"><circle class="tr" cx="23" cy="23" r="19"/>${p <= 1 ? arc('pv', p) : ''}${arc('pg', p > 1 ? 1 : conf)}</svg>${Math.min(999, Math.round(p * 100))}%</span>`;
}
/* le consegne di un cantiere nelle ultime 8 settimane, da lunedì a domenica: l'ultima è questa */
function lineaSett(lid) {
  const g = drv().giorni.get(lid); if (!g) return '';
  const t = today(), lun = addDays(t, -((parseIso(t).getUTCDay() + 6) % 7));
  const ws = Array.from({length: 8}, (_, i) => { const a = addDays(lun, (i - 7) * 7), z = addDays(a, 6); let v = 0; for (const [k, x] of g) if (k >= a && k <= z) v += x; return Math.max(0, v); });
  const mx = Math.max(...ws); if (!(mx > 0.5)) return '';
  const pt = ws.map((v, i) => [i * 64 / 7, 24 - v / mx * 22]);
  return `<svg class="spk" width="64" height="26" viewBox="0 0 64 26" aria-hidden="true"><title>Consegne delle ultime 8 settimane</title><path d="${pt.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')}"/><circle cx="64" cy="${pt[7][1].toFixed(1)}" r="2.6"/></svg>`;
}
function cantRow(l) {
  const c = consDi(l.id), b = +l.budget > 0 ? +l.budget : 0;
  return `<button type="button" class="row rowc" data-act="open-cant" data-id="${esc(l.id)}">${anello(l, c)}<span class="m"><b>${esc(l.nome)}</b><span>${b ? `${EUR0(c.tot)} di ${EUR0(b)}` : `${EUR0(c.tot)} di materiali`}</span></span>${lineaSett(l.id)}</button>`;
}
/* il grafico del mese: il materiale arrivato nei cantieri giorno dopo giorno, contro il mese prima */
function grafMese() {
  const t = today(), y = +t.slice(0, 4), m = +t.slice(5, 7), g = +t.slice(8, 10), pm = m === 1 ? 12 : m - 1, py = m === 1 ? y - 1 : y;
  const giorni = (yy, mm) => new Date(Date.UTC(yy, mm, 0)).getUTCDate(), G = consegneGiorni();
  const cum = (yy, mm, n) => { let v = 0; return Array.from({length: n}, (_, i) => (v += G.get(`${yy}-${String(mm).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`) || 0)); };
  const cur = cum(y, m, g), prev = cum(py, pm, giorni(py, pm));
  return {cur, prev, tot: cur[g - 1], allo: prev[Math.min(g, prev.length) - 1], mese: MESI[m - 1], meseP: MESI[pm - 1], n: giorni(y, m)};
}
function heroOggi() {
  const x = grafMese(), vuoto = ![...x.cur, ...x.prev].some(v => Math.abs(v) > 0.5);
  const testa = `<span class="hero-l">Consegnato in cantiere a ${x.mese}</span><b class="hero-v">${EUR0(Math.abs(x.tot) < 0.5 ? 0 : x.tot)}</b>`;
  if (vuoto) return `<section class="hero" id="hero">${testa}<span class="hero-c">Qui vedi, giorno per giorno, quanto materiale arriva nei cantieri: dal magazzino e dai fornitori, meno quello che rientra.</span></section>`;
  const W = 350, step = W / (Math.max(x.n, x.prev.length) - 1), mx = Math.max(1, ...x.cur, ...x.prev);
  const Y = v => (60 - Math.max(0, v) / mx * 52.5).toFixed(2), X = i => (i * step).toFixed(2);
  const linea = a => a.map((v, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(v)}`).join(' ');
  const k = x.cur.length - 1, xo = k * step, pc = xo / W * 100;
  return `<section class="hero" id="hero">${testa}<span class="hero-c"><i aria-hidden="true"></i>${cap(x.meseP)}, allo stesso giorno: ${EUR0(x.allo)}</span>
    <div class="hero-g"><svg viewBox="0 0 350 62" aria-hidden="true"><defs><linearGradient id="area-mese" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--acc);stop-opacity:.34"/><stop offset="1" style="stop-color:var(--acc);stop-opacity:0"/></linearGradient></defs>
      <path class="hg-base" d="M0 60.5H350"/><path class="hg-prima" d="${linea(x.prev)}"/>
      ${k ? `<path class="hg-area" d="${linea(x.cur)} L${X(k)} 60 L0 60Z"/><path class="hg-ora" d="${linea(x.cur)}"/>` : ''}
      <circle class="hg-alone" cx="${X(k)}" cy="${Y(x.tot)}" r="9"/><circle class="hg-punto" cx="${X(k)}" cy="${Y(x.tot)}" r="4"/></svg>
      <div class="hero-x">${pc > 13 ? `<span style="left:0">1 ${x.mese.slice(0, 3)}</span>` : ''}<span class="oggi" style="left:${pc.toFixed(1)}%;transform:translateX(-${pc < 5 ? 0 : pc > 95 ? 100 : 50}%)">oggi</span>${pc < 82 ? '<span style="right:0">fine mese</span>' : ''}</div></div></section>`;
}
/* quello che va sistemato: fatture che non tornano, giacenze negative, DDT che aspettano la fattura da troppo */
function avvisi() {
  const Dd = drv(), t = today(), gruppi = daFattGruppi(Dd.daFatt);
  return {fatt: Dd.fattCheck, neg: Dd.negativi, gruppi, vecchi: gruppi.filter(x => daysBetween(x.old, t) > cfg().giorniFattura), under: sottoScorta()};
}
/* il nome del fornitore senza la forma societaria: «Acciai Meridionali S.p.A.» → «Acciai Meridionali» */
const breve = s => String(s || '').replace(/[\s,]+(s\.?\s?p\.?\s?a|s\.?\s?r\.?\s?l(\.?\s?s)?|s\.?\s?n\.?\s?c|s\.?\s?a\.?\s?s|s\.?\s?c\.?\s?a\.?\s?r\.?\s?l)\.?\s*$/i, '').trim();
const elenco = xs => xs.length > 3 ? `${xs.slice(0, 2).join(', ')} e ${xs.length - 2} ${xs.length - 2 === 1 ? 'altra' : 'altre'}` : new Intl.ListFormat('it', {type: 'conjunction'}).format(xs);
function avvisiOggi(k) {
  const n = k.fatt.length + k.neg.length + k.vecchi.length, u = k.under.length;
  const voci = [...k.fatt.map(d => `fattura ${breve(fornName(d.fornitoreId)) || d.numero || ''}`.trim()), ...k.neg.map(x => `giacenza di ${artNome(x.aid)}`), ...k.vecchi.map(x => `DDT ${breve(fornName(x.fid)) || 'senza fornitore'}`)];
  const rosso = n ? `<button type="button" class="alb" id="alb-sistemare" data-act="da-sistemare"><span class="ai">${IC.alert}</span><span class="m"><b>${n === 1 ? '1 cosa da sistemare' : n + ' cose da sistemare'}</b><span>${esc(cap(elenco(voci)))}</span></span></button>` : '';
  const ambra = u ? `<button type="button" class="alb amb" id="alb-scorta" data-act="da-sistemare" data-f="scorta"><span class="ai">${IC.box}</span><span class="m"><b>${u === 1 ? '1 articolo da ordinare' : u + ' articoli da ordinare'}</b><span>${esc(elenco(k.under.map(a => a.nome)))}</span></span></button>` : '';
  if (rosso || ambra) return rosso + ambra;
  const dd = k.gruppi.reduce((t, x) => t + x.ds.length, 0);
  return dd ? `<button type="button" class="alb ok" id="alb-ok" data-act="da-sistemare"><span class="ai">${IC.check}</span><span class="m"><b>Tutto in ordine</b><span>${dd === 1 ? '1 DDT aspetta la fattura' : dd + ' DDT aspettano la fattura'}, nei tempi</span></span></button>`
    : `<div class="alb ok" id="alb-ok"><span class="ai">${IC.check}</span><span class="m"><b>Tutto in ordine</b><span>Le fatture tornano con i DDT e le scorte sono a posto</span></span></div>`;
}
function sheetDaSistemare(f) {
  openSheet({live: true, tall: true, cosa: 'sistemare', title: () => f === 'scorta' ? 'Da ordinare' : 'Da sistemare', body: () => {
    const k = avvisi(), lim = cfg().giorniFattura;
    const g = (id, t, rows, nota) => rows.length ? `<section class="grp" id="g-${id}"><div class="grp-h"><b>${esc(t)}</b><span class="todo-n">${rows.length}</span></div>${nota ? `<p class="hint" style="margin:-4px 4px 8px">${esc(nota)}</p>` : ''}<div class="list">${rows.join('')}</div></section>` : '';
    const html = f === 'scorta' ? g('scorta', 'Sotto la scorta minima', k.under.map(underRow)) : [
      g('fatture', 'Fatture da controllare', k.fatt.map(fattRow)),
      g('negativi', 'Giacenze negative', k.neg.map(negRow)),
      g('ddt', 'DDT in attesa di fattura', k.gruppi.map(daFattRow), `Dopo ${lim} giorni senza fattura un DDT diventa da sistemare: si cambia in Impostazioni.`),
      g('scorta', 'Da ordinare', k.under.map(underRow))].join('');
    return html || `<div class="empty done"><span class="ei">${IC.check}</span><b>Tutto in ordine</b><span>Le fatture tornano con i DDT, nessuna giacenza è negativa e le scorte sono a posto.</span></div>`;
  }});
}
const qbtn = (act, ic, t, pri) => `<button type="button" class="qbtn${pri ? ' pri' : ''}" data-act="${act}"><span aria-hidden="true">${ic}</span>${t}</button>`;
function vOggi() {
  if (showWelcome()) return vBenvenuto();
  if (!vedeSoldi()) return vOggiOp();
  const t = today(), aperti = cantieriAperti(), sample = countSample();
  const h = new Date().getHours(), greet = h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
  const oggi = [...S.data.documenti.values()].filter(d => d.data === t && d.tipo !== 'fattura').sort((a, b) => (b.creato || 0) - (a.creato || 0));
  return `<section id="v-oggi"><div class="ph"><div><p class="kick">${esc(cap(new Date().toLocaleDateString('it-IT', {weekday: 'long', day: 'numeric', month: 'long'})))}</p><h1>${greet}</h1></div></div>
    ${servNote()}${devNota()}
    ${modeNote(sample && S.mode === 'local')}
    ${sample ? '' : primiPassi()}
    <div class="oggi-g"><div>
      ${heroOggi()}
      ${S.ro ? '' : `<div class="qacts">${qbtn('new-consegna', IC.truck, 'Consegna', true)}${qbtn('new-carico', IC.arrivo, 'Arrivo')}${qbtn('new-rientro', IC.back, 'Rientro')}${qbtn('inventario', IC.reg, 'Conta')}</div>`}
      <div class="albs">${avvisiOggi(avvisi())}</div>
      ${sample ? demoBanner() : ''}
    </div><div>
      <h2><span>Cantieri aperti</span>${aperti.length ? '<a class="lnk" href="#cantieri">Vedi tutti</a>' : ''}</h2>
      ${aperti.length ? `<div class="list flat">${aperti.map(cantRow).join('')}</div>` : empty('Nessun cantiere aperto. Quando ne aggiungi uno, qui vedi quanto materiale gli è arrivato sul previsto.', IC.site)}
      ${oggi.length ? `<h2><span>Movimenti di oggi</span><span class="todo-n">${oggi.length}</span></h2><div class="list flat">${oggi.map(docRow).join('')}</div>` : ''}
    </div></div></section>`;
}

/* ---------- Magazzino ---------- */
const roundBtn = (act, ic, label, cls = '') => `<button type="button" class="btn round ${cls}" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}">${ic}</button>`;
const tabsec = (k, cur, opts, act = 'seg') => `<div class="tabsec" role="group">${opts.map(([v, t]) => `<button type="button" data-act="${act}" ${act === 'nav' ? `data-to="${v}"` : `data-k="${k}" data-v="${esc(v)}"`} aria-pressed="${cur === v}">${esc(t)}</button>`).join('')}</div>`;
/* una barra divisa in parti (tipi di materiale, cantieri) con la legenda: le prime quattro in ambra sfumata, il resto in grigio */
function barraParti(parti, resto = 'Altro', extra = 0) {
  const v = parti.filter(x => x[1] > 0.5).sort((x, y) => y[1] - x[1]), top = v.slice(0, 4), altro = v.slice(4).reduce((t, x) => t + x[1], 0) + extra;
  const seg = [...top.map(([n, x], i) => [n, x, 'c' + (i + 1)]), ...(altro > 0.5 ? [[resto, altro, 'c5']] : [])];
  if (seg.length < 2) return '';
  return `<div class="catbar" aria-hidden="true">${seg.map(([, x, c]) => `<i class="${c}" style="flex:${Math.round(x)}"></i>`).join('')}</div>
    <div class="legend">${seg.map(([n, x, c]) => `<span title="${esc(EUR0(x))}"><i class="${c}" aria-hidden="true"></i>${esc(n)}</span>`).join('')}</div>`;
}
function vMagazzino() {
  const giac = UI.magSeg !== 'articoli', ls = luoghiMerce();
  const n = [...S.data.articoli.values()].filter(a => Math.abs(giacTot(a.id)) > EPS).length;
  return `<section id="v-magazzino"><div class="ph"><div><p class="kick">${n === 1 ? '1 articolo' : n + ' articoli'} in ${ls.length === 1 ? '1 luogo' : ls.length + ' luoghi'}</p><h1>Magazzino</h1></div>
    <div class="acts">${roundBtn('inventario', IC.reg, 'Inventario', 'w')}${vedeSoldi() ? roundBtn('dl-csv', IC.down, 'Esporta le giacenze in CSV', 'dl') : ''}${roundBtn('new-art', IC.plus, 'Nuovo articolo', 'pri w')}</div></div>
    ${tabsec('magSeg', giac ? 'giacenze' : 'articoli', [['giacenze', 'Giacenze'], ['articoli', 'Articoli']])}
    ${giac ? magGiacenze() : magArticoli()}</section>`;
}
function giacRow(x, cur) {
  const a = x.a, q = x.q, neg = q < -EPS, min = +a.scortaMin > 0 ? +a.scortaMin : 0;
  const conv = altraU(a, q), parti = cur ? [] : luoghiMerce().map(l => [l, giac(l.id, a.id)]).filter(([, y]) => Math.abs(y) > EPS);
  const qt = `${fmtQ(q, a.unita)}${conv ? `, ${conv.startsWith('≈') ? 'circa ' + conv.slice(2) : 'cioè ' + conv}` : ''}`;
  const soldi = vedeSoldi(), dove = parti.map(([l, y]) => `${l.nome} ${num(y)}`).join(', ');
  const sub = !soldi ? (neg ? 'Giacenza negativa: fai l’inventario' : x.sotto ? `La scorta minima è ${num(min)}` : parti.length > 1 ? dove : conv ? (conv.startsWith('≈') ? 'circa ' + conv.slice(2) : conv) : catNome(a.categoria))
    : neg ? `${fmtQ(q, a.unita)}: giacenza negativa, fai l’inventario` : x.sotto ? `${fmtQ(q, a.unita)}, la scorta minima è ${num(min)}` : parti.length > 1 ? `${fmtQ(q, a.unita)}: ${dove}` : qt;
  const w = neg ? 100 : min ? Math.max(4, Math.min(100, q / (3 * min) * 100)) : 100;
  return rigaAz('art', a.id, 'open-art', `${av(catIc(a.categoria), neg ? 'red' : x.sotto ? 'tint' : '')}
    <span class="m"><b>${esc(a.nome)}</b><span class="${neg ? 'up' : x.sotto ? 'acc' : ''}">${esc(sub)}</span></span>
    <span class="s"><span class="q${!soldi && (neg || x.sotto) ? ' acc' : ''}">${soldi ? (x.v != null ? EUR0(x.v) : '—') : esc(fmtQ(q, a.unita))}</span><span class="lvl${neg ? ' neg' : x.sotto ? ' low' : ''}" aria-hidden="true"><i style="width:${w.toFixed(0)}%"></i></span></span>`, a.nome);
}
function magGiacenze() {
  const ls = luoghiMerce();
  if (!ls.length) return empty('Non c’è ancora un magazzino: aggiungilo in Impostazioni → Magazzini e officine.', IC.store);
  const cur = ls.some(l => l.id === UI.magLuogo) ? UI.magLuogo : '', Dd = drv(), q = norm(UI.q.mag), t = today();
  const tutte = [...S.data.articoli.values()].map(a => ({a, q: cur ? giac(cur, a.id) : giacTot(a.id)})).filter(x => Math.abs(x.q) > EPS);
  for (const x of tutte) { const p = Dd.priceAt(x.a.id, t); x.v = p != null ? x.q * p : null; x.sotto = !cur && +x.a.scortaMin > 0 && x.q > -EPS && x.q < +x.a.scortaMin - EPS; }
  const tot = tutte.reduce((s, x) => s + (x.v || 0), 0), nSotto = tutte.filter(x => x.sotto).length;
  const perCat = new Map(); for (const x of tutte) if (x.v > 0) { const k = catOk(x.a.categoria); perCat.set(k, (perCat.get(k) || 0) + x.v); }
  const altroCat = perCat.get('altro') || 0; perCat.delete('altro');
  const ord = x => x.q < -EPS ? 0 : x.sotto ? 1 : 2;
  const soldi = vedeSoldi();
  const rows = tutte.filter(x => !q || norm(`${x.a.nome} ${x.a.codice || ''} ${catNome(x.a.categoria)}`).includes(q)).sort((x, y) => ord(x) - ord(y) || (soldi ? (y.v ?? -1) - (x.v ?? -1) : 0) || byName(x.a, y.a));
  const vis = pagina('mag', rows, cur + '|' + q);
  return `${ls.length > 1 ? `<div class="bar">${seg('magLuogo', [['', 'Tutti'], ...ls.map(l => [l.id, l.nome])])}</div>` : ''}
    ${tutte.length ? `${!soldi ? (nSotto ? `<p class="op-sotto" id="sotto-scorta"><span class="chip amb">${nSotto === 1 ? '1 articolo sotto la scorta minima' : nSotto + ' articoli sotto la scorta minima'}</span></p>` : '') : `<section class="sumc" id="valore-merce"><div class="sumc-h"><span>Valore della merce</span>${nSotto ? `<span class="chip amb">${nSotto} sotto scorta</span>` : ''}</div>
      <b class="sumc-v">${EUR0(tot)}</b>${barraParti([...perCat].map(([k, v]) => [catNome(k), v]), 'Altro', altroCat)}</section>`}
    <div class="bar">${search('mag', `Cerca tra ${tutte.length === 1 ? '1 articolo' : tutte.length + ' articoli'}`)}</div>
    ${rows.length ? `<div class="list flat">${vis.map(x => giacRow(x, cur)).join('')}${altri('mag', rows, 'articoli', IC.box)}</div>` : empty('Nessun articolo in giacenza con questo nome.', IC.search)}`
    : empty('Niente in giacenza qui. La merce entra con un arrivo da fornitore, o con «Merce già presente» dall’inventario.', IC.box)}`;
}
function artRow(a) {
  const tq = giacTot(a.id), lp = lastPrice(a.id), conv = (a.conv || []).filter(x => +x.k > 0).map(x => `1 ${uNome(x.u, 1)} = ${num(+x.k)} ${uNome(a.unita, +x.k)}`).join(' · ');
  return rigaAz('art', a.id, 'open-art', `${av(catIc(a.categoria))}
    <span class="m"><b>${esc(a.nome)}</b><span>${esc([a.codice, catNome(a.categoria), `si conta in ${uLungo(a.unita)}`].filter(Boolean).join(' · '))}</span>${conv ? `<span>${esc(conv)}</span>` : ''}</span>
    <span class="s"><span class="q">${esc(fmtQ(tq, a.unita))}</span>${lp != null && vedeSoldi() ? `<small class="muted">${EUR(lp)} ${esc(perU(a.unita))}</small>` : ''}</span>`, a.nome);
}
const perU = u => UNITA[u]?.[2] ? `al ${u === 'm2' ? 'm²' : u === 'm3' ? 'm³' : UNITA[u][2]}` : `a ${UNITA[u]?.[0] || u}`;
function magArticoli() {
  const q = norm(UI.q.art), cat = CATE[UI.artCat] ? UI.artCat : '';
  const all = [...S.data.articoli.values()].filter(a => !a.archiviato);
  const usate = Object.keys(CATE).filter(k => all.some(a => catOk(a.categoria) === k));
  const arts = all.filter(a => (!cat || catOk(a.categoria) === cat) && (!q || norm(`${a.nome} ${a.codice || ''}`).includes(q))).sort(byName);
  const arch = [...S.data.articoli.values()].filter(a => a.archiviato).length;
  return `<div class="bar">${search('art', 'Cerca per nome o codice')}</div>
    ${usate.length > 1 ? `<div class="bar">${seg('artCat', [['', 'Tutti'], ...usate.map(k => [k, catNome(k)])])}</div>` : ''}
    ${arts.length ? `<div class="list flat">${arts.map(artRow).join('')}</div>` : empty(all.length ? 'Nessun articolo con questo nome.' : 'Nessun articolo. Crea il primo con «Nuovo articolo», oppure importa una fattura: gli articoli nascono anche da lì.', IC.layers)}
    ${arch ? `<p class="hint" style="margin-top:14px">${arch === 1 ? '1 articolo archiviato' : arch + ' articoli archiviati'}: non compaiono qui né nei moduli, ma restano nei documenti.</p>` : ''}`;
}

/* ---------- Cantieri ---------- */
function cantRowL(l) {
  if (!vedeSoldi()) return cantRowOp(l);
  const c = consDi(l.id), b = +l.budget > 0 ? +l.budget : 0;
  return `<button type="button" class="row rowc" data-act="open-cant" data-id="${esc(l.id)}">${anello(l, c)}<span class="m"><b>${esc(l.nome)}</b><span>${esc([l.commessa, l.cliente].filter(Boolean).join(' · ') || l.indirizzo || 'Cantiere')}</span></span><span class="s"><span class="q">${EUR0(c.tot)}</span><small class="muted">${b ? 'di ' + EUR0(b) : 'di materiali'}</small></span></button>`;
}
function chiusoRow(l) {
  if (!vedeSoldi()) return cantRowOp(l);
  const c = consDi(l.id);
  return `<button type="button" class="row" data-act="open-cant" data-id="${esc(l.id)}">${av(IC.lock)}<span class="m"><b>${esc(l.nome)}</b><span>${esc([l.commessa, l.cliente].filter(Boolean).join(' · '))}${l.chiusura ? ` · chiuso il ${fmtD(l.chiusura)}` : ''}</span></span><span class="s"><span class="q">${EUR0(c.tot)}</span><small class="muted">di materiali</small></span></button>`;
}
function vCantieri() {
  const tutti = [...S.data.luoghi.values()].filter(l => l.tipo === 'cantiere');
  const aperti = cantieriAperti(), chiusi = tutti.filter(l => l.stato === 'chiuso').sort((a, b) => String(b.chiusura || '').localeCompare(String(a.chiusura || '')));
  const tot = aperti.reduce((s, l) => s + consDi(l.id).tot, 0), provv = aperti.reduce((s, l) => s + consDi(l.id).provv, 0);
  const kick = [aperti.length === 1 ? '1 aperto' : aperti.length + ' aperti', chiusi.length ? (chiusi.length === 1 ? '1 chiuso' : chiusi.length + ' chiusi') : ''].filter(Boolean).join(', ');
  return `<section id="v-cantieri"><div class="ph"><div><p class="kick">${esc(cap(kick))}</p><h1>Cantieri</h1></div>
    <div class="acts">${vedeSoldi() ? roundBtn('new-cant', IC.plus, 'Nuovo cantiere', 'pri w') : ''}</div></div>
    ${aperti.length ? `${!vedeSoldi() ? '' : `<section class="sumc" id="valore-cantieri"><div class="sumc-h"><span>Materiali arrivati nei cantieri aperti</span>${provv > 0.5 ? `<span class="chip amb" title="DDT ancora senza fattura: valgono l’ultimo prezzo pagato">${EUR0(provv)} provvisori</span>` : ''}</div>
      <b class="sumc-v">${EUR0(tot)}</b>${barraParti(aperti.map(l => [l.nome, consDi(l.id).tot]), 'Altri cantieri')}
      <p class="hint" style="margin-top:12px">Quello che arriva in cantiere, dal fornitore o dal magazzino, va sulla sua commessa. Gli avanzi rientrano e tornano in giacenza.</p></section>`}
    <div class="list flat">${aperti.map(cantRowL).join('')}</div>`
      : empty('Nessun cantiere aperto. Aggiungilo con il +: da lì ogni consegna e ogni DDT arrivato sul posto va sulla sua commessa.', IC.site)}
    ${chiusi.length ? `<h2><span>Chiusi</span><span class="todo-n">${chiusi.length}</span></h2><div class="list flat">${chiusi.map(chiusoRow).join('')}</div>` : ''}</section>`;
}

/* ---------- Documenti e fornitori ---------- */
function docSub(d) {
  if (d.tipo === 'carico') return `${fornName(d.fornitoreId) || 'Fornitore non indicato'} → ${lNome(d.luogoId)}`;
  if (d.tipo === 'trasferimento') return `${lNome(d.daId)} → ${lNome(d.aId)}`;
  if (d.tipo === 'fattura') { const n = (d.ddtIds || []).length; return `${fornName(d.fornitoreId) || 'Fornitore'}${n ? ` · ${n === 1 ? '1 DDT' : n + ' DDT'}` : ''}`; }
  return lNome(d.luogoId);
}
const STATO_FT = {'da-controllare': ['Da controllare', 'red'], contestata: ['Contestata al fornitore', 'amb'], ok: ['Torna con i DDT', 'okk'], controllata: ['Controllata', 'okk']};
/* nelle righe dei documenti il chip c'è solo quando dice qualcosa: la fattura e il suo stato, il DDT che aspetta la fattura da troppo */
function docChips(d) {
  if (d.tipo === 'carico') { const g = daysBetween(d.data, today()); return !d.fatturaId && g > cfg().giorniFattura ? `<span class="chip amb">Senza fattura da ${g} giorni</span>` : ''; }
  if (d.tipo === 'fattura') { const s = STATO_FT[d.esito?.stato] || STATO_FT.ok; return `<span class="chip ${s[1]}">${s[0]}</span>`; }
  return '';
}
const docTitolo = d => d.tipo === 'carico' ? `DDT ${d.numero || 'senza numero'}` : d.tipo === 'trasferimento' ? `DDT interno ${d.numero || ''}` : d.tipo === 'fattura' ? `Fattura ${d.numero || ''}` : MOTIVI[d.motivo] || 'Rettifica';
function docRow(d) {
  if (!vedeSoldi()) return docRowOp(d);
  const v = docValore(d), n = (d.righe || []).filter(r => !r.skip).length;
  return rigaAz('doc', d.id, 'open-doc', `${av(DOCAB[d.tipo] || 'DOC', d.tipo === 'fattura' && d.esito?.stato === 'da-controllare' ? 'red' : '')}<span class="m"><b>${esc(docTitolo(d))}</b><span>${fmtDs(d.data)} · ${esc(docSub(d))}</span><span class="mc">${docChips(d)}</span></span><span class="s"><span class="q">${v.senza && !v.v ? '—' : EUR(v.v)}</span>${v.provv ? '<small class="muted">provvisorio</small>' : n > 1 ? `<small class="muted">${n} righe</small>` : ''}</span>`, docName(d));
}
const docNav = cur => tabsec('', cur, [['documenti', vedeSoldi() ? 'Documenti' : 'DDT'], ['fornitori', 'Fornitori']], 'nav');
function vDocumenti() {
  if (!vedeSoldi()) return vDocumentiOp();
  const F = ['carico', 'trasferimento', 'fattura', 'rettifica'].includes(UI.docF) ? UI.docF : 'tutti';
  const docs = [...S.data.documenti.values()].filter(d => F === 'tutti' || d.tipo === F).sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')) || (b.creato || 0) - (a.creato || 0));
  const rows = pagina('doc', docs, F).map(docRow).join('') + altri('doc', docs, 'documenti', IC.receipt);
  const n = S.data.documenti.size;
  return `<section id="v-documenti"><div class="ph"><div><p class="kick">${n === 1 ? '1 documento' : NF.format(n) + ' documenti'}</p><h1>Documenti</h1></div>
    <div class="acts w"><button type="button" class="btn pri pill" data-act="fe-import">${IC.receipt}Importa fatture</button></div></div>
    ${docNav('documenti')}
    <div class="bar">${seg('docF', [['tutti', 'Tutti'], ['carico', 'DDT fornitori'], ['trasferimento', 'DDT interni'], ['fattura', 'Fatture'], ['rettifica', 'Inventari']])}</div>
    ${docs.length ? `<div class="list flat">${rows}</div>` : empty(F === 'tutti' ? 'Nessun documento. Registra il primo carico da un fornitore, oppure importa le fatture elettroniche.' : 'Nessun documento di questo tipo.', IC.receipt)}</section>`;
}
function fornRow(f) {
  if (!vedeSoldi()) return `<button type="button" class="row" data-act="open-forn" data-id="${esc(f.id)}">${av(initials(f.nome))}<span class="m"><b>${esc(f.nome)}</b><span>${esc(f.telefono || 'Telefono non indicato')}</span></span></button>`;
  const mine = [...S.data.documenti.values()].filter(d => d.fornitoreId === f.id), ddt = mine.filter(d => d.tipo === 'carico'), ft = mine.filter(d => d.tipo === 'fattura');
  const attesa = ddt.filter(d => !d.fatturaId).length, last = mine.map(d => d.data).sort().pop();
  return rigaAz('forn', f.id, 'open-forn', `${av(initials(f.nome))}<span class="m"><b>${esc(f.nome)}</b><span>${ddt.length === 1 ? '1 DDT' : ddt.length + ' DDT'} · ${ft.length === 1 ? '1 fattura' : ft.length + ' fatture'}${last ? ' · ultimo ' + fmtD(last) : ''}</span>${attesa ? `<span class="mc"><span class="chip">${attesa === 1 ? '1 DDT in attesa di fattura' : attesa + ' DDT in attesa di fattura'}</span></span>` : ''}</span>`, f.nome);
}
function vFornitori() {
  const rows = [...S.data.fornitori.values()].sort(byName).map(fornRow).join('');
  const n = S.data.fornitori.size;
  return `<section id="v-fornitori"><div class="ph"><div><p class="kick">${n === 1 ? '1 fornitore' : n + ' fornitori'}</p><h1>Fornitori</h1></div>
    <div class="acts">${vedeSoldi() ? roundBtn('new-forn', IC.plus, 'Nuovo fornitore', 'pri w') : ''}</div></div>
    ${docNav('fornitori')}
    ${vedeSoldi() ? '<p class="finding">Ogni fornitore ricorda come si leggono le sue fatture: codici e unità dei suoi articoli.</p>' : ''}
    ${rows ? `<div class="list flat">${rows}</div>` : empty('Nessun fornitore. Aggiungilo con «Nuovo fornitore», oppure importa una sua fattura: nasce da lì.', IC.truck)}</section>`;
}

/* ---------- Impostazioni ---------- */
const TEMI = [['dark', 'Grafite'], ['light', 'Chiaro'], ['auto', 'Come il telefono']];
const TEMA_BG = {light: '#f2f3f5', dark: '#0e1114'};   // come --bg in style.css: il colore della barra del browser e del telefono
/* scuro (grafite) di serie; chiaro o come il telefono se scelti in Impostazioni */
const temaScelto = () => { const t = lsGet('cf-tema'); return t === 'light' || t === 'auto' ? t : 'dark'; };
function applicaTema(t) {
  document.documentElement.dataset.theme = t;
  const scuro = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  $$('meta[name=theme-color]').forEach(m => { m.content = TEMA_BG[scuro ? 'dark' : 'light']; });
}
function temaCard() {
  const t = temaScelto();
  const nota = t === 'dark' ? 'Grafite: scuro, riposa la vista e risparmia batteria.' : t === 'light' ? 'Sempre chiaro: si legge meglio sotto il sole del cantiere.' : 'Chiaro o scuro come il telefono o il computer.';
  return `<div class="setgrp"><h2>Aspetto</h2><div class="card"><div class="fld"><span>Tema</span><div class="seg seg-w" role="group" aria-label="Tema">${TEMI.map(([v, l]) => `<button type="button" data-act="tema" data-v="${v}" aria-pressed="${t === v}">${l}</button>`).join('')}</div></div>
    <p class="hint" style="margin:-4px 0 0">${esc(nota)} Vale solo su questo dispositivo.</p></div></div>`;
}
function impRiassunto(k) {
  const c = cfg();
  if (k === 'impresa') return registered() ? [c.nome, c.piva ? 'P.IVA ' + c.piva : ''].filter(Boolean).join(' · ') : countSample() ? 'In prova con i dati di esempio: da registrare' : 'Da registrare';
  if (k === 'luoghi') { const ls = luoghiMerce(); return ls.length ? ls.map(l => l.nome).join(' · ') : 'Nessun magazzino'; }
  if (k === 'ddt') return `Prossimo DDT interno: n. ${ddtNumero(today())} · avviso dopo ${c.giorniFattura} giorni senza fattura`;
  if (k === 'dati') { const n = COLS.reduce((t, x) => t + S.data[x].size, 0); return `${n ? `${NF.format(n)} ${n === 1 ? 'elemento' : 'elementi'} su questo dispositivo` : 'Archivio vuoto'} · backup`; }
  if (k === 'aspetto') return (TEMI.find(t => t[0] === temaScelto()) || TEMI[0])[1];
  if (k === 'servizio') return servRiassunto();
  if (k === 'sviluppo') return devRiassunto();
  if (k === 'persone') { const n = persone().length; return accessoAttivo() ? `${n === 1 ? '1 persona' : n + ' persone'} · si entra con il PIN` : 'Accesso libero, senza PIN'; }
  return '';
}
const SEZ_VISTE = {impresa: impImpresa, persone: impPersone, servizio: impServizio, luoghi: impLuoghi, ddt: impDdt, dati: impDati, aspetto: () => temaCard()};
function vImpostazioni() {
  const z = setSez();
  if (!vedeSoldi()) return impOperatore(z);
  if (z) return `<section id="v-impostazioni" data-sez="${z}"><div class="ph"><div><a class="indietro" href="#impostazioni">${IC.left}<span>Impostazioni</span></a><h1>${SEZ_SET[z][0]}</h1></div></div>
    ${SEZ_VISTE[z]()}</section>`;
  const righe = Object.entries(SEZ_SET).filter(([k]) => k !== 'sviluppo' || devOn()).map(([k, [t, ic]]) => `<a class="row" href="#impostazioni/${k}" data-sez="${k}">${av(ic, k === 'servizio' && servAllarme() ? 'red' : 'tint')}<span class="m"><b>${t}</b><span>${esc(impRiassunto(k))}</span></span></a>`).join('');
  const ver = appVersione();
  return `<section id="v-impostazioni"><div class="ph"><div><h1>Impostazioni</h1><p>I dati sono salvati su questo dispositivo: esporta ogni tanto un backup.</p></div></div>
    ${attivaBox()}
    <nav class="list setidx" aria-label="Sezioni delle impostazioni">${righe}</nav>
    ${aiutoBox()}
    <div class="setgrp"><p class="about"><span class="logo">${LOGO}</span><span><b>${APP}</b>${ver ? ` · <button type="button" class="ver-tap" data-act="svil-tocco">versione ${esc(ver)}</button>` : ''}<br>Magazzino, cantieri e documenti. Parte di ${LINEA}, i gestionali di ${AZIENDA}.</span></p></div></section>`;
}
function impImpresa() {
  const c = cfg(), dis = S.ro ? 'disabled' : '';
  if (countSample() && !registered()) return `<div class="setgrp"><h2>L’impresa</h2><div class="card regbox"><p>Non hai ancora registrato l’impresa. Con la registrazione nome, indirizzo e partita IVA compaiono nell’app e sui DDT interni, e i dati di esempio vengono cancellati.</p><button type="button" class="btn pri w" data-act="register">Registra la tua impresa</button></div></div>`;
  return `<form id="cfgForm"><div class="setgrp"><h2>L’impresa</h2><div class="card">
      <label class="fld"><span>Nome</span><input type="text" id="cfg-nome" name="nome" value="${esc(c.nome)}" placeholder="Es. Edilizia Rossi" ${dis}></label>
      <label class="fld"><span>Ragione sociale</span><input type="text" id="cfg-rag" name="ragione" value="${esc(c.ragione)}" placeholder="Es. Edilizia Rossi s.r.l." ${dis}></label>
      <label class="fld"><span>Sede</span><input type="text" id="cfg-ind" name="indirizzo" value="${esc(c.indirizzo)}" placeholder="Via, numero, CAP, comune" ${dis}></label>
      <div class="g2"><label class="fld"><span>Partita IVA</span><input type="text" id="cfg-piva" name="piva" value="${esc(c.piva)}" inputmode="numeric" ${dis}></label>
        <label class="fld"><span>Telefono</span><input type="tel" id="cfg-tel" name="telefono" value="${esc(c.telefono)}" ${dis}></label></div>
      <label class="fld"><span>Email</span><input type="email" id="cfg-email" name="email" value="${esc(c.email)}" autocapitalize="off" ${dis}></label>
      <p class="hint" style="margin:-4px 0 0">Nome, sede e partita IVA compaiono in alto nell’app e come mittente sui DDT interni.</p></div></div>
    ${S.ro ? '' : '<button type="submit" class="btn pri w">Salva impostazioni</button>'}</form>`;
}
const nArt = lid => [...(drv().stock.get(lid) || new Map()).values()].filter(q => Math.abs(q) > EPS).length;
function impLuoghi() {
  const ls = [...S.data.luoghi.values()].filter(l => tieneMerce(l)).sort(ordLuoghi);
  return `<p class="muted setlead">Magazzini e officine tengono la merce: la giacenza si conta lì. I cantieri si aggiungono da Cantieri.</p>
    <div class="list">${ls.map(l => `<button type="button" class="row" data-act="open-luogo" data-id="${esc(l.id)}">${av(lIc(l), 'tint')}<span class="m"><b>${esc(l.nome)}</b><span>${esc([LUOGHI[l.tipo][0], l.indirizzo].filter(Boolean).join(' · '))}</span></span><span class="s"><span class="q">${nArt(l.id)}</span><small class="muted">${nArt(l.id) === 1 ? 'articolo' : 'articoli'}</small></span></button>`).join('') || `<div class="row"><span class="m"><b>Nessun magazzino</b><span>Aggiungi il primo qui sotto.</span></span></div>`}</div>
    ${S.ro ? '' : `<p style="margin-top:14px"><button type="button" class="btn w" data-act="new-luogo">${IC.plus}Nuovo magazzino o officina</button></p>`}`;
}
function impDdt() {
  const c = cfg(), dis = S.ro ? 'disabled' : '';
  return `<form id="cfgForm"><div class="setgrp"><h2>DDT interni</h2><div class="card">
      <div class="g2"><label class="fld"><span>Lettere davanti al numero</span><input type="text" id="cfg-pre" name="ddtPre" value="${esc(c.ddtPre)}" placeholder="Nessuna" maxlength="8" autocomplete="off" ${dis}></label>
      <div class="fld"><span>Prossimo numero</span><p class="lotcode" id="cfg-ddt-prev" style="margin:6px 0 0"><b>${esc(ddtNumero(today()))}</b></p></div></div>
      <label class="fld"><span>Trasporto a cura di</span><input type="text" id="cfg-vet" name="vettore" value="${esc(c.vettore)}" placeholder="Es. Mittente, con mezzo proprio" ${dis}></label>
      <p class="hint" style="margin:-4px 0 0">La numerazione riparte da 1 ogni anno e va avanti dal numero più alto già usato. Il trasporto si scrive già compilato su ogni DDT interno, e si può cambiare DDT per DDT.</p></div></div>
    <div class="setgrp"><h2>Avvisi</h2><div class="card">
      <div class="g2"><label class="fld"><span>DDT senza fattura: avviso dopo (giorni)</span><input type="text" id="cfg-gf" name="giorniFattura" inputmode="numeric" value="${esc(c.giorniFattura)}" ${dis}></label>
      <label class="fld"><span>Prezzi più alti dell’ultima volta: avviso oltre (%)</span><input type="text" id="cfg-sr" name="sogliaRincaro" inputmode="decimal" value="${esc(fmtIn(c.sogliaRincaro))}" ${dis}></label></div>
      <p class="hint" style="margin:-4px 0 0">Le fatture differite arrivano di solito entro il mese dopo: un DDT ancora senza fattura dopo questi giorni compare in «Oggi». Importando una fattura, un prezzo più alto di questa percentuale rispetto all’ultimo acquisto la manda tra quelle da controllare.</p></div></div>
    ${S.ro ? '' : '<button type="submit" class="btn pri w">Salva impostazioni</button>'}</form>`;
}
function impDati() {
  const n = countSample(), reg = registered();
  const prova = n ? `<div class="setgrp"><h2>Prova con i dati di esempio</h2><div class="card"><p>Stai usando ${n} elementi di esempio: un’impresa con magazzino, officina e quattro cantieri, due mesi e mezzo di movimenti e fatture. ${reg ? 'Quando vuoi, cancellali per lavorare solo con i tuoi dati.' : 'Quando registri la tua impresa vengono cancellati.'}</p>
      ${S.ro ? '' : `<div class="acts">${reg ? '<button type="button" class="btn dan w" data-act="register">Cancella gli esempi</button>' : ''}<button type="button" class="btn w" data-act="reset-sample">Riporta gli esempi a oggi</button></div>`}</div></div>` : '';
  return `${prova}
    ${archivioCard()}
    <div class="setgrp"><h2>Backup ed esportazioni</h2><div class="card"><p class="muted">Il backup contiene tutto: articoli, luoghi, fornitori e documenti. Serve anche per portare i dati su un altro dispositivo.</p>
      <div class="acts"><button type="button" class="btn dl" data-act="dl-backup">${IC.down}Esporta backup</button><label class="btn w">Importa backup<input type="file" accept="application/json,.json" data-file="import"></label><button type="button" class="btn dl" data-act="dl-csv">${IC.down}Giacenze in CSV</button><button type="button" class="btn dl" data-act="dl-cant-csv">${IC.down}Costi dei cantieri in CSV</button></div></div></div>
    ${!n && !ownCount() && !S.ro ? `<div class="setgrp"><h2>Dati di esempio</h2><div class="card"><p>L’archivio è vuoto: puoi riempirlo con un’impresa di esempio per provare tutte le funzioni.</p><button type="button" class="btn w" data-act="load-sample">Carica i dati di esempio</button></div></div>` : ''}`;
}
const appVersione = () => document.querySelector('meta[name="cantiere-versione"]')?.content || '';
