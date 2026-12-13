/* ---------- il servizio: Atlas attivato con il codice dell'impresa ----------
   Come Barista Flow, Atlas si attiva con l'indirizzo del servizio e il codice dell'impresa (AT-…) che dà chi l'ha
   installato: li crea Cosmos, la console delle app di Cosmos Technology, e li riconosce il suo «ponte» (uno script di
   Google). Con questi l'app chiede al ponte, all'avvio, ogni dieci minuti in cui resta aperta e quando torna in primo
   piano, come sta l'abbonamento e gli avvisi di chi gestisce il servizio; gli manda anche i dati dell'impresa (nome,
   partita IVA, contatti) per la sua anagrafica dei clienti. I dati del magazzino non escono mai dal dispositivo.
   L'ultima risposta resta in questo browser: senza rete vale quella. Finita la prova con i dati di esempio serve
   l'attivazione: senza, Atlas resta in sola lettura (si vede tutto e si esporta, non si registra niente di nuovo).
   Con il canone in ritardo c'è un promemoria in Oggi, poi un avviso rosso (limitato: l'app funziona); sospeso, l'app va
   in sola lettura. Vale solo dove il ponte si raggiunge, cioè l'app pubblicata sul sito: nell'anteprima su claude.ai no. */
const PRODOTTO = 'atlas';
const SERV = {busy: false, last: 0, timer: 0};
const servOk = () => S.mode === 'local' && !suClaude();
const servCfg = () => S.data.impostazioni.get('servizio') || null;
const attivato = () => { const c = servCfg(); return !!(c && c.url && c.codice); };
const daAttivare = () => servOk() && !attivato() && allLoaded() && !countSample() && (registered() || ownCount() > 0);
const servCache = () => { try { const x = JSON.parse(lsGet('cf-servizio') || 'null'); return x && typeof x === 'object' && x.servizio ? x : null; } catch { return null; } };
const servStato = () => (servOk() && servCache()?.servizio.stato) || 'attivo';
// un avviso chiuso con la X resta chiuso finché chi gestisce il servizio non ne cambia il testo: corretto, ricompare
const avvisoFirma = a => { let h = 2166136261; for (const ch of a.testo) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return `${a.id}:${h.toString(36)}`; };
const avvisiLetti = () => { try { const x = JSON.parse(lsGet('cf-avvisi-letti') || '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };
const servData = iso => {   // 1° dicembre, 31 gennaio 2027
  if (!validIso(iso)) return '';
  const d = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  return d.toLocaleDateString('it-IT', iso.slice(0, 4) === today().slice(0, 4) ? {day: 'numeric', month: 'long'} : {day: 'numeric', month: 'long', year: 'numeric'}).replace(/^1 /, '1° ');
};
const servQuando = t => {   // oggi alle 9:05, ieri alle 18:30, il 3 dicembre
  const d = new Date(t), ora = d.toLocaleTimeString('it-IT', {hour: '2-digit', minute: '2-digit'}), g = isoOf(d), oggi = today();
  if (g === oggi) return `oggi alle ${ora}`;
  const ieri = new Date(); ieri.setDate(ieri.getDate() - 1);
  return g === isoOf(ieri) ? `ieri alle ${ora}` : `il ${servData(g)}`;
};

/* --- le richieste al ponte: GET o POST con un testo JSON, richieste «semplici» che lo script di Google accetta da un altro sito --- */
async function servReq(c, body, ms = 30000) {   // ms: l'assistente, che ragiona e usa gli strumenti, ha più tempo
  const u = new URL(c.url);
  if (!body) { u.searchParams.set('codice', c.codice); u.searchParams.set('app', appVersione()); u.searchParams.set('prodotto', PRODOTTO); }   // con la versione: chi gestisce il servizio vede chi va aggiornato
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  let txt;
  try {
    const r = await fetch(u.href, body ? {method: 'POST', body: JSON.stringify({...body, codice: c.codice, prodotto: PRODOTTO}), signal: ctl.signal, cache: 'no-store'} : {signal: ctl.signal, cache: 'no-store'});
    if (!r.ok) throw Object.assign(new Error('http'), {code: 'risposta'});
    txt = await r.text();
  } finally { clearTimeout(t); }
  let j; try { j = JSON.parse(txt); } catch { throw Object.assign(new Error('json'), {code: 'risposta'}); }
  if (!j || j.ok !== true) throw Object.assign(new Error('ponte'), {code: String(j?.errore || 'risposta'), j});
  if (!body && j.prodotto !== PRODOTTO) throw Object.assign(new Error('ponte'), {code: 'vecchio', j});   // un ponte di prima di Atlas (versione 16 o meno)
  return j;
}
function servErr(e) {
  const c = e?.code, j = e?.j || {};
  if (c === 'codice') return 'Il codice dell’impresa non è riconosciuto: controllalo, o chiedilo a chi ti ha installato Atlas.';
  if (c === 'app') return `Questo codice è di un’altra app${j.app ? ` (${j.app})` : ''}: per Atlas serve il codice dell’impresa, che comincia con AT-.`;
  if (c === 'vecchio') return 'Il servizio non conosce ancora Atlas: chi te l’ha installato deve aggiornarlo.';
  if (e?.name === 'AbortError') return 'Il servizio ci ha messo troppo a rispondere: riprova.';
  if (!navigator.onLine) return 'Sei senza connessione: per il servizio serve la rete.';
  return 'Il servizio non risponde: controlla l’indirizzo (finisce con /exec) e riprova.';
}

/* --- la risposta del ponte --- */
function servSalva(j) {   // null: il ponte non conosce più questo codice
  if (!j) { if (servStato() === 'attivo') lsSet('cf-servizio', ''); }   // via i promemoria; una sospensione resta finché non c'è un codice valido
  else {
    const s = j.servizio && typeof j.servizio === 'object' ? j.servizio : {stato: 'attivo', fase: 'libero'};
    const p = s.prossimo && validIso(s.prossimo.data) ? {fase: String(s.prossimo.fase || ''), data: s.prossimo.data} : null;
    lsSet('cf-servizio', JSON.stringify({
      servizio: {stato: ['attivo', 'limitato', 'sospeso'].includes(s.stato) ? s.stato : 'attivo', fase: String(s.fase || ''), coperto: validIso(s.coperto) ? s.coperto : '',
        entro: validIso(s.entro) ? s.entro : '', giorni: +s.giorni || 0, prossimo: p, sola: validIso(s.sola) ? s.sola : '', primo: !!s.primo, gratis: !!s.gratis, manuale: !!s.manuale},
      avvisi: (Array.isArray(j.avvisi) ? j.avvisi : []).slice(0, 5).map(a => ({id: String(a?.id || '').slice(0, 40), testo: String(a?.testo || '').slice(0, 280), importante: !!a?.importante})).filter(a => a.id && a.testo),
      contatto: String(j.contatto || '').slice(0, 140), impresa: String(j.cliente || j.bar || '').slice(0, 80), versione: +j.versione || 0, t: Date.now(),
      // l'assistente nel piano (dal ponte 18), o la chat Aiuto, con le richieste rimaste nel mese
      assistente: j.assistente === true, aiuto: j.aiuto === true, assistenteRimaste: +j.assistenteRimaste >= 0 ? +j.assistenteRimaste : null, aiutoRimaste: +j.aiutoRimaste >= 0 ? +j.aiutoRimaste : null}));
  }
  servApplica();
}
// 'ok', 'codice' (codice cambiato o impresa tolta dal servizio), 'rete' (vale l'ultima risposta) o null (niente da chiedere, o già in corso)
async function servCheck(force, eta = 10 * 60e3) {   // senza force solo se l'ultima domanda ha più di eta
  const c = servCfg();
  if (!servOk() || !c?.url || !c?.codice) return null;
  if (!navigator.onLine) return 'rete';
  if (SERV.busy || (!force && Date.now() - SERV.last < eta)) return null;
  SERV.busy = true; SERV.last = Date.now(); bump();   // «Controllo…» sui pulsanti
  try { servSalva(await servReq(c)); anaInvia(); return 'ok'; }
  catch (e) {
    if (e?.code === 'codice' || e?.code === 'app') { servSalva(null); return 'codice'; }
    return 'rete';
  } finally { SERV.busy = false; bump(); }
}
function servApplica(quieto) {   // sospeso o da attivare: sola lettura
  const blocca = servStato() === 'sospeso' || daAttivare();
  if (blocca && !S.ro) { S.ro = true; S.roServizio = true; }
  else if (!blocca && S.roServizio) { S.ro = false; S.roServizio = false; }
  document.body.classList.toggle('ro', S.ro);
  if (!quieto) bump();   // da paint() si controlla soltanto: si sta già ridisegnando
}
function servBoot() {   // all'avvio vale subito l'ultima risposta; appena l'archivio è caricato si chiede al ponte
  servApplica();
  let n = 0;
  const t = setInterval(() => { if (allLoaded() || ++n > 80) { clearInterval(t); servCheck(true); } }, 250);
  // ogni dieci minuti: il giro è di cinque, e la prima domanda è partita un attimo dopo l'avvio
  SERV.timer = setInterval(() => { if (document.visibilityState === 'visible') servCheck(false, 9 * 60e3); }, 5 * 60e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') servCheck(false, 2 * 60e3); });
}
async function servRicontrolla() {
  const r = await servCheck(true);
  if (r === 'rete') toast(navigator.onLine ? 'Il servizio non risponde: riprova tra poco.' : 'Sei senza connessione: per controllare l’abbonamento serve la rete.', true);
  else if (r === 'codice') toast(servErr({code: 'codice'}), true);
  else if (r === 'ok') { const m = servMessaggio(); toast(m ? m.t + '.' : 'Abbonamento in regola.', !!m && m.tono === 'bad'); }
}

/* --- l'attivazione: indirizzo e codice scritti dall'impresa, controllati e provati con il ponte. Torna {rec, j} oppure {errore} --- */
async function servAttiva(url0, codice0) {
  const url = String(url0 || '').trim(), codice = String(codice0 || '').replace(/\s+/g, '').toUpperCase();
  if (!/^https:\/\/\S+$/i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/\S*$/i.test(url)) return {errore: 'Scrivi l’indirizzo del servizio: comincia con https:// e di solito finisce con /exec.'};
  try { new URL(url); } catch { return {errore: 'Questo indirizzo non è valido.'}; }
  if (!/^[A-Z0-9-]{6,40}$/.test(codice)) return {errore: 'Scrivi il codice dell’impresa, per esempio AT-7KQ3-M9XT.'};
  let j;
  try { j = await servReq({url, codice}); } catch (e) { return {errore: servErr(e)}; }
  return {j, rec: {url, codice, impresa: String(j.cliente || j.bar || '').slice(0, 80), attivato: Date.now()}};
}
const campiServizio = st => `<label class="fld"><span>Indirizzo del servizio</span><input type="url" data-k="url" value="${esc(st.url)}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <label class="fld"><span>Codice dell’impresa</span><input type="text" data-k="codice" value="${esc(st.codice)}" placeholder="Es. AT-7KQ3-M9XT" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <p class="hint" style="margin:-6px 0 14px">Indirizzo e codice te li dà chi ti ha installato ${APP}. Il codice vale solo per la tua impresa: non condividerlo.</p>`;
function formServizio() {
  if (!servOk()) return;
  if (S.ro && !S.roServizio) { guard(); return; }   // l'archivio non si è aperto: prima quello. Sospeso o da attivare, il codice si può sempre mettere
  const c = servCfg() || {}, st = {url: c.url || '', codice: c.codice || ''};
  openSheet({form: true, st, title: c.url ? 'Cambia il codice' : 'Attiva il servizio',
    body: () => `<p class="muted" style="margin-top:0">Con il servizio attivo ${APP} riceve lo stato dell’abbonamento e gli avvisi di chi lo gestisce, e gli manda i dati dell’impresa (nome, partita IVA, contatti) per la sua anagrafica. Magazzino, cantieri e documenti restano su questo dispositivo.</p>
      ${campiServizio(st)}
      <p class="err" id="ferr" role="alert"></p>`,
    foot: () => foot(c.url ? 'Prova e salva' : 'Attiva'),
    onSave: async o => {
      const a = await servAttiva(st.url, st.codice);
      if (a.errore) return ferr(o, a.errore);
      if (!(await put('impostazioni', 'servizio', a.rec))) return;
      o.dirty = false; closeSheet(); servSalva(a.j); anaInvia();
      if (servStato() === 'sospeso') toast('Attivato, ma per questa impresa il servizio è sospeso: trovi i dettagli in Oggi.', true);
      else toast(`Servizio attivo${a.rec.impresa ? ': ' + a.rec.impresa : ''}.`);
    }});
}

/* L'anagrafica dell'impresa va al ponte, per l'anagrafica dei clienti di chi gestisce il servizio: così non riscrive a mano
   quello che l'impresa ha già scritto. Parte quando i dati dell'impresa cambiano e a ogni controllo del servizio se non
   sono ancora arrivati; in questo browser resta l'impronta dell'ultima mandata, con indirizzo e codice: un codice nuovo
   li rimanda. Solo a impresa registrata. */
const ANA = {busy: false, timer: 0};
const anaDati = () => { const c = cfg(); return {nome: c.nome, ragione: c.ragione, piva: c.piva, telefono: c.telefono, email: c.email, indirizzo: c.indirizzo}; };
function anaPresto() { clearTimeout(ANA.timer); ANA.timer = setTimeout(anaInvia, 1500); }
async function anaInvia() {
  const c = servCfg();
  if (ANA.busy || !servOk() || !c?.url || !c?.codice || !registered() || (+servCache()?.versione || 0) < 17 || !navigator.onLine) return;
  const d = anaDati(), imp = JSON.stringify([c.url, c.codice, d]);
  if (lsGet('cf-anagrafica') === imp) return;
  ANA.busy = true;
  try { await servReq(c, {cosa: 'anagrafica', dati: d}); lsSet('cf-anagrafica', imp); }
  catch { /* si riprova al prossimo controllo del servizio */ }
  finally { ANA.busy = false; }
}

/* --- quello che l'impresa legge --- */
function servMessaggio() {
  const c = servCache();
  if (!c || !servOk()) return null;
  const s = c.servizio, d = servData, chi = c.contatto ? `${s.manuale ? 'Per informazioni' : 'Per rinnovare'}: ${c.contatto}.` : `Senti chi ti ha installato ${APP}.`;
  const sola = s.sola ? ` Dal ${d(s.sola)} l’app va in sola lettura.` : '';
  const dovuto = s.gratis ? `La prova gratuita è finita il ${d(s.coperto)}.` : `${s.primo ? 'Il primo canone' : 'Il rinnovo'} andava pagato entro il ${d(s.entro)}.`;
  if (s.stato === 'sospeso') return {tono: 'bad', ancora: true, t: `${APP} è in sola lettura`,
    d: `${s.manuale ? 'Il servizio è sospeso.' : 'L’abbonamento è scaduto.'} Puoi vedere ed esportare i tuoi dati, ma non registrarne di nuovi. ${chi}`};
  if (s.stato === 'limitato') return s.manuale ? {tono: 'bad', ancora: true, t: 'Servizio limitato', d: `Per ora l’app funziona come sempre. ${chi}`}
    : {tono: 'bad', ancora: true, t: s.gratis ? 'Prova gratuita finita' : 'Abbonamento scaduto', d: `${dovuto}${sola} ${chi}`};
  if (s.manuale) return null;   // attivo per scelta di chi gestisce il servizio
  if (s.fase === 'ritardo') return {tono: 'warn', ancora: true, t: s.gratis ? 'Prova gratuita finita' : 'Abbonamento da rinnovare', d: `${dovuto}${sola} ${chi}`};
  if (s.fase === 'scadenza') return {tono: 'warn', t: s.gratis ? 'Prova gratuita in scadenza' : s.primo ? 'Primo canone' : 'Abbonamento in scadenza',
    d: `${s.gratis ? (s.giorni === 0 ? 'La prova gratuita è finita ieri: il primo canone va pagato oggi.' : `La prova gratuita finisce il ${d(s.coperto)}.`)
      : s.primo ? (s.giorni === 0 ? 'Va pagato oggi.' : `Va pagato entro il ${d(s.entro)}.`)
      : s.giorni === 0 ? 'Il rinnovo va pagato oggi.' : `L’abbonamento è pagato fino al ${d(s.coperto)}.`} ${chi}`};
  return null;
}
// l'invito ad attivare il servizio: in cima a Oggi e alle Impostazioni
function attivaBox() {
  if (!daAttivare()) return '';
  return `<div class="note bad attiva" id="attiva-servizio" role="status">${IC.alert}<span><b>Attiva il servizio per continuare</b> Per registrare carichi, consegne e documenti serve l’attivazione, con l’indirizzo del servizio e il codice dell’impresa che ti dà chi ti ha installato ${APP}. Intanto puoi vedere ed esportare i tuoi dati.
    <button type="button" class="btn sm pri" data-act="serv-attiva">Attiva il servizio</button></span></div>`;
}
// in cima a Oggi: lo stato dell'abbonamento e gli avvisi di chi gestisce il servizio
function servNote() {
  if (daAttivare()) return attivaBox();
  const m = servMessaggio(), c = servCache(), letti = avvisiLetti();
  const av = (c && servOk() ? c.avvisi : []).filter(a => !letti.includes(avvisoFirma(a)));
  return (m ? `<div class="note serv ${m.tono}" id="serv-nota" role="status">${m.tono === 'bad' ? IC.alert : IC.clock}<span><b>${esc(m.t)}</b> ${esc(m.d)}${m.ancora
      ? ` <button type="button" class="lnk" data-act="serv-check" ${SERV.busy ? 'disabled' : ''}>${SERV.busy ? 'Controllo…' : 'Controlla di nuovo'}</button>` : ''}</span></div>` : '') +
    av.map(a => `<div class="note avviso${a.importante ? ' bad' : ''}">${a.importante ? IC.alert : IC.info}<span>${esc(a.testo)}</span><button type="button" class="x" data-act="avviso-letto" data-id="${esc(avvisoFirma(a))}" aria-label="Ho letto, togli l’avviso">${IC.x}</button></div>`).join('');
}
function avvisoLetto(b) {
  const id = b.dataset.id, l = avvisiLetti().filter(x => x !== id);
  l.push(id); lsSet('cf-avvisi-letti', JSON.stringify(l.slice(-50)));
  bump();
}
// una riga sull'abbonamento, in Impostazioni → Il servizio
function servRiga() {
  const c = servCache(); if (!c || !servOk()) return '';
  const s = c.servizio, m = servMessaggio(), quando = c.t ? ` Controllato ${servQuando(c.t)}.` : '';
  if (m) return `<p class="note serv ${m.tono}">${m.tono === 'bad' ? IC.alert : IC.clock}<span><b>${esc(m.t)}</b> ${esc(m.d)}${esc(quando)}</span></p>`;
  if (s.fase === 'regola' && s.coperto) return `<p class="muted">${s.gratis ? 'Prova gratuita' : 'Abbonamento in regola'} fino al ${esc(servData(s.coperto))}.${esc(quando)}</p>`;
  return quando ? `<p class="muted">${esc(quando.trim())}</p>` : '';
}
// il riassunto nell'indice delle Impostazioni
function servRiassunto() {
  if (!servOk()) return 'Si attiva dall’app pubblicata sul sito';
  if (!attivato()) return daAttivare() ? `Da attivare: ${APP} è in sola lettura` : countSample() ? 'Si attiva quando registri l’impresa' : 'Non attivo';
  const m = servMessaggio(), s = servCache()?.servizio;
  return m ? m.t : s?.fase === 'regola' && s.coperto ? `Attivo · in regola fino al ${servData(s.coperto)}` : 'Attivo';
}
const servAllarme = () => daAttivare() || servStato() !== 'attivo';
/* Impostazioni → Il servizio */
function impServizio() {
  const head = '<div class="setgrp" id="servizio"><h2>Attivazione</h2><div class="card">', end = '</div></div>';
  const cosa = `${APP} si attiva con l’indirizzo del servizio e il codice dell’impresa che ti dà chi te l’ha installato: arrivano qui lo stato dell’abbonamento e, in Oggi, gli avvisi di chi gestisce il servizio.`;
  if (!servOk()) return `${head}<p class="muted" style="margin:0">${cosa} Si attiva dall’app pubblicata sul vostro sito: da questa anteprima la pagina non può collegarsi.</p>${end}`;
  const c = servCfg();
  if (!c?.url) return `${head}<p style="margin-top:0">${cosa}</p>
    ${daAttivare() ? `<p class="note bad">${IC.alert}<span>Senza attivazione ${APP} resta in sola lettura: si vede tutto e si esporta, ma non si registra niente di nuovo.</span></p>` : countSample() ? '<p class="hint">Durante la prova con i dati di esempio non serve: si attiva quando registri l’impresa.</p>' : ''}
    <button type="button" class="btn pri" data-act="serv-attiva">${IC.check}Attiva il servizio</button>${end}`;
  return `${head}<p style="margin-top:0"><b>Attivo</b>${c.impresa ? ` per <b>${esc(c.impresa)}</b>` : ''}, con il codice <b class="codice">${esc(c.codice)}</b>.</p>
    ${servRiga()}
    <div class="acts"><button type="button" class="btn" data-act="serv-check" ${SERV.busy ? 'disabled' : ''}>${SERV.busy ? 'Controllo…' : 'Controlla adesso'}</button><button type="button" class="btn" data-act="serv-attiva">Cambia codice</button></div>
    <p class="hint" style="margin:12px 0 0">Nome, ragione sociale, partita IVA, sede e contatti dell’impresa arrivano anche a chi gestisce il servizio, per la sua anagrafica dei clienti.</p>${end}`;
}
/* Aiuto, in fondo alle Impostazioni: il contatto scritto da chi gestisce il servizio, da chiamare o a cui scrivere */
function aiutoBox() {
  const ct = String((servOk() && servCache()?.contatto) || '').trim(); if (!ct) return '';
  const tel = (ct.match(/\+?\d[\d .\/-]{5,}\d/) || [''])[0], mail = (ct.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [''])[0], c = cfg(), ver = appVersione();
  const scrivi = a => `mailto:${a}?subject=${encodeURIComponent(`${APP}: aiuto${c.nome ? ' per ' + c.nome : ''}`)}&body=${encodeURIComponent(`\n\n—\n${c.nome ? 'Impresa: ' + c.nome + '\n' : ''}${ver ? 'Versione dell’app: ' + ver : ''}`)}`;
  const riga = (href, ic, t, s) => href ? `<a class="row" href="${esc(href)}">${av(ic, 'tint')}<span class="m"><b>${t}</b><span>${esc(s)}</span></span></a>` : `<div class="row">${av(ic, 'tint')}<span class="m"><b>${t}</b><span>${esc(s)}</span></span></div>`;
  const resto = ct.split(/\s*[·|;,]\s*/).filter(x => x && x !== mail).join(' · ') || ct;
  return `<div class="setgrp" id="aiuto"><h2>Aiuto</h2><div class="list">${riga(tel ? `tel:${tel.replace(/[^\d+]/g, '')}` : '', IC.phone, tel ? 'Chiama l’assistenza' : 'Assistenza', resto)}${mail ? riga(scrivi(mail), IC.mail, 'Scrivi all’assistenza', mail) : ''}</div></div>`;
}
