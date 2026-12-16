/* ---------- l'assistente di Atlas: chiedi, cerca, fai fare, anche a voce ----------
   Come in Hestia: una chat con Claude che passa dal ponte di Cosmos (servizio attivo, l'assistente nel piano
   dell'impresa, un tetto di richieste al mese). Legge i dati con gli strumenti qui sotto, che girano sul telefono:
   Claude chiede, per esempio, «la giacenza del cemento», l'app cerca nei suoi dati e gli manda solo quello che serve;
   sotto la risposta si vedono le righe vere, da toccare. Per cambiare i dati usa gli strumenti di azioni.js (consegne,
   carichi, rientri, inventari, articoli, cantieri…): ognuno prepara un riepilogo che la persona conferma con un tocco
   o dicendo «sì» (voce.js), e poi può annullare. L'assistente non scrive mai nei dati da solo.
   Senza l'assistente nel piano c'è la chat Aiuto: solo come si usa l'app, con la guida (src/guida.md).
   Nell'anteprima su claude.ai il ponte non si raggiunge: lì l'assistente chiede a Claude con la pagina stessa (la
   capacità «sample» degli artifact), con gli stessi strumenti e le stesse conferme. */
const AS = {msg: [], testo: [], vista: [], busy: false, rimaste: null, prop: [], note: [], modo: '', ctl: null};
const AS_GIRI = 8;   // giri di strumenti per richiesta, al massimo
const GUIDA = /*GUIDA*/'';
const SAMPLE = {fn: null};
function sampleCarica() {   // la capacità arriva dopo l'avvio, e solo se la pagina l'ha dichiarata
  if (!suClaude()) return;
  Promise.resolve().then(() => window.claude.use('sample')).then(f => { SAMPLE.fn = typeof f === 'function' ? f : null; if (SAMPLE.fn) bump(); }).catch(() => {});
}
const viaAnteprima = () => suClaude() && !!SAMPLE.fn;
const assPiano = () => servOk() && attivato() && servCache()?.assistente === true;   // l'assistente nel piano dell'impresa
const assOn = () => viaAnteprima() || assPiano() || devAss();   // devAss: la modalità sviluppatore con i dati di esempio (sviluppo.js)
const assDev = () => !viaAnteprima() && !assPiano() && devAss();
const assCfg = () => assDev() ? devCfg() : servCfg();   // con il codice sviluppatore l'assistente lo chiede al ponte con quello
const aiutoOn = () => !assOn() && servOk() && attivato() && servCache()?.aiuto === true;   // senza l'assistente nel piano
const OP_NO = new Set(['prezzi', 'consumi', 'archivia', 'elimina', 'modifica_impresa', 'chiudi_cantiere', 'nuovo_luogo', 'modifica_luogo', 'modifica_fornitore']);
const assStrumenti = () => [...ASS_STRUMENTI, ...AZI_STRUMENTI].filter(t => vedeSoldi() || !OP_NO.has(t.name));
/* quello che torna dagli strumenti a chi non vede i soldi: via prezzi, valori, importi, previsti; via le fatture */
const SOLDI_K = /euro|prezz|valor|importo|imponibile|previsto|provvisori|budget|fattur|rincaro|in_piu/i;
function senzaSoldi(x) {
  if (Array.isArray(x)) return x.filter(y => !(y && typeof y === 'object' && (y.tipo === AS_TIPI_N.fattura || /^Fattura\b/.test(String(y.documento || ''))))).map(senzaSoldi);
  if (!x || typeof x !== 'object') return x;
  const o = {}; for (const [k, v] of Object.entries(x)) if (!SOLDI_K.test(k)) o[k] = senzaSoldi(v);
  return o;
}
function assModo() {   // se cambia il piano, la conversazione riparte
  const m = assOn() ? 'assistente' : 'aiuto';
  if (AS.modo !== m) Object.assign(AS, {msg: [], testo: [], vista: [], prop: [], note: [], rimaste: null, modo: m});
}

/* --- le istruzioni dell'app: oggi, l'impresa, i luoghi, come usare gli strumenti, la guida --- */
const assGiorno = () => parseIso(today()).toLocaleDateString('it-IT', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
function assSistema() {
  const c = cfg(), t = today();
  const mag = luoghiMerce().map(l => `${l.nome} (${LUOGHI[l.tipo][0].toLowerCase()})`).join(', ') || 'nessuno';
  const cant = cantieriAperti().map(l => l.nome + (l.commessa ? ` (commessa ${l.commessa})` : '')).join(', ') || 'nessuno';
  const p = io(), op = !vedeSoldi();
  const chi = p ? ` Parli con ${p.nome} (${RUOLI[p.ruolo][0].toLowerCase()}).${op ? ` ${p.nome.split(' ')[0]} lavora in magazzino: non vede prezzi, valori, costi dei cantieri né fatture, e tu non ne parli. Se li chiede, rispondi che li vede la direzione. Non può eliminare, archiviare, chiudere cantieri né cambiare luoghi, fornitori o dati dell’impresa; corregge solo i documenti registrati da lui.` : ''}` : '';
  return `Oggi è ${assGiorno()} (${t}).${c.nome ? ` L’impresa si chiama ${c.nome}.` : ''}${countSample() ? ' Questi sono i dati di esempio dell’app: si può provare tutto.' : ''} Magazzini e officine: ${mag}. Cantieri aperti: ${cant}.${chi}
Come lavori dentro l’app:
- Per i dati usa gli strumenti di lettura. Nelle date scrivi AAAA-MM-GG; «la settimana scorsa», «questo mese» e simili calcolali da oggi.
- Sotto la tua risposta l’app mostra le righe trovate, che si possono toccare: tu riassumi (quanti sono, i totali, cosa spicca) senza ricopiarle tutte.
- Per cambiare i dati usa gli strumenti che preparano un riepilogo (registra_…, nuovo_…, modifica_…, chiudi_cantiere, archivia, elimina). L’app lo mostra con «Conferma»: la persona lo applica con un tocco o dicendo «sì». Non chiedere tu «confermi?» a parole oltre al riepilogo.
- Consegna in cantiere: registra_ddt_interno dal magazzino o dall’officina al cantiere. Rientro: dal cantiere al magazzino. Trasferimento: fra sedi o fra cantieri. Se la persona non dice da dove parte la merce e c’è un solo magazzino, parte da lì; se i magazzini sono più d’uno, chiedi. Un DDT arrivato dal fornitore: registra_carico, nel luogo dove è arrivata la merce, anche un cantiere.
- Le quantità vanno nell’unità detta dalla persona (sacchi, bancali, barre, kg, metri…): l’app converte. Se l’articolo non conosce quell’unità, lo strumento lo dice: chiedi la conversione (per esempio quanti sacchi fa un bancale) e aggiungila con modifica_articolo nella stessa risposta del movimento.
- Più cose nella stessa richiesta: chiama più strumenti nella stessa risposta, si confermano insieme. Un articolo, un fornitore o un cantiere che non c’è ancora: crealo con nuovo_… nella stessa risposta, prima del movimento che lo usa.
- Se un nome è ambiguo o manca qualcosa che serve (la quantità, il cantiere, da dove parte), chiedilo prima. Se uno strumento risponde con un errore, spiegalo con parole semplici o chiedi quello che manca.
- Se una giacenza andrebbe sotto zero lo strumento lo segnala: dillo (di solito manca un carico); la persona può confermare lo stesso.
- Eliminare per sempre solo se la persona lo chiede, con lo strumento elimina: si conferma soltanto con il tasto rosso «Elimina per sempre», non a voce, e va detto. Per articoli e magazzini già usati proponi l’archivio.
- Non puoi attivare il servizio, importare file (fatture XML, backup) né cambiare l’aspetto: spiega dove si fa. Il PDF di un DDT interno lo prepara lo strumento apri (cosa: pdf_ddt), con il pulsante per scaricarlo.
- Le righe che cominciano con [App] sono note dell’app (cosa è stato confermato, annullato o lasciato stare), non parole della persona. Quello che le note danno per confermato è già scritto nei dati: non riproporlo.
- Le risposte spesso si ascoltano, in cantiere: frasi brevi, niente tabelle né simboli, niente titoli; elenchi solo se servono. Quantità sempre con l’unità (40 sacchi, 1.200 kg)${op ? '' : ', importi in euro senza IVA'}.

Guida dell’app:
${GUIDA}`;
}
/* la chat Aiuto: la data e la guida; le regole (solo l'app, niente dati) le mette il ponte */
const aiutoSistema = () => `Oggi è ${assGiorno()}. Rispondi breve, senza titoli; elenchi solo per i passaggi.

Guida dell’app:
${GUIDA}`;

/* --- gli strumenti di lettura: nomi, cosa fanno, cosa chiedono --- */
const AS_DATA = {type: 'string', description: 'Data AAAA-MM-GG'};
const AS_TIPI = {ddt_fornitore: 'carico', ddt_interno: 'trasferimento', rettifica: 'rettifica', fattura: 'fattura'};
const AS_TIPI_N = {carico: 'DDT del fornitore', trasferimento: 'DDT interno', rettifica: 'Inventario o rettifica', fattura: 'Fattura'};
const ASS_STRUMENTI = [
  {name: 'cerca', description: 'Cerca nei dati: articoli, luoghi (magazzini, officine, cantieri), fornitori o documenti (DDT dei fornitori, DDT interni, inventari e rettifiche, fatture). Il periodo vale per i documenti. Dice quanti sono e i dati principali; per i documenti anche il valore.',
    input_schema: {type: 'object', properties: {
      cosa: {type: 'string', enum: ['articoli', 'luoghi', 'fornitori', 'documenti']},
      testo: {type: 'string', description: 'Parole da cercare: nome, codice, commessa, cliente, numero del documento. Vuoto per tutti.'},
      tipo_luogo: {type: 'string', enum: ['magazzino', 'officina', 'cantiere'], description: 'Solo luoghi'},
      cantieri: {type: 'string', enum: ['aperti', 'chiusi', 'tutti'], description: 'Solo luoghi: di partenza tutti i magazzini e i cantieri aperti'},
      tipo_documento: {type: 'string', enum: Object.keys(AS_TIPI)},
      luogo: {type: 'string', description: 'Solo documenti: quelli che toccano questo luogo'},
      fornitore: {type: 'string', description: 'Solo documenti: di questo fornitore'},
      articolo: {type: 'string', description: 'Solo documenti: quelli con questo articolo'},
      dal: AS_DATA, al: AS_DATA,
      categoria: {type: 'string', enum: Object.keys(CATE), description: 'Solo articoli'},
      archiviati: {type: 'boolean', description: 'Solo articoli: anche quelli archiviati'}},
      required: ['cosa']}},
  {name: 'giacenze', description: 'Quanto c’è in magazzini e officine: per un articolo la giacenza totale e luogo per luogo, la scorta minima e se è sotto; per un luogo gli articoli che ci sono; senza niente tutti gli articoli. I cantieri non hanno giacenza: per un cantiere usa cantiere.',
    input_schema: {type: 'object', properties: {articolo: {type: 'string', description: 'Nome o codice dell’articolo; vuoto per tutti'}, luogo: {type: 'string', description: 'Un magazzino o un’officina; vuoto per tutti'}, solo_sotto_scorta: {type: 'boolean'}, categoria: {type: 'string', enum: Object.keys(CATE)}}}},
  {name: 'cantiere', description: 'Un cantiere: commessa, cliente, responsabile, apertura, stato, previsto per i materiali; il materiale arrivato netto (consegne e DDT dei fornitori, meno i rientri) articolo per articolo, con quantità e valore; la parte di valore ancora provvisoria (DDT senza fattura); l’ultimo movimento; quanti documenti.',
    input_schema: {type: 'object', properties: {nome: {type: 'string', description: 'Nome o commessa del cantiere'}}, required: ['nome']}},
  {name: 'documento', description: 'Un documento per intero: tipo, numero, data, fornitore o luoghi, causale, righe con articolo, quantità (anche come scritta sul DDT), prezzo e valore, fattura collegata, note. Si riconosce da numero, tipo, fornitore, luogo e data; senza numero, il più recente che corrisponde.',
    input_schema: {type: 'object', properties: {numero: {type: 'string'}, tipo: {type: 'string', enum: Object.keys(AS_TIPI)}, fornitore: {type: 'string'}, luogo: {type: 'string'}, data: AS_DATA}}},
  {name: 'movimenti', description: 'I movimenti di un articolo, dal più recente: arrivi dai fornitori, consegne, rientri, trasferimenti, inventari e rettifiche, con data, documento, luogo, quantità (+ entra, − esce) e prezzo.',
    input_schema: {type: 'object', properties: {articolo: {type: 'string'}, luogo: {type: 'string', description: 'Solo i movimenti di questo luogo'}, dal: AS_DATA, al: AS_DATA}, required: ['articolo']}},
  {name: 'prezzi', description: 'Lo storico dei prezzi pagati per un articolo, all’unità dell’articolo e senza IVA, dal più recente, con fornitore e documento (fattura, DDT con il prezzo, inventario iniziale).',
    input_schema: {type: 'object', properties: {articolo: {type: 'string'}}, required: ['articolo']}},
  {name: 'da_sistemare', description: 'Quello che va sistemato o seguito: giacenze sotto zero, fatture da controllare (non tornano con i DDT), DDT dei fornitori senza fattura da troppi giorni, articoli sotto la scorta minima.',
    input_schema: {type: 'object', properties: {}}},
  {name: 'consumi', description: 'Il valore del materiale arrivato nei cantieri in un periodo (di partenza questo mese fino a oggi): cantiere per cantiere e in totale; per questo mese anche il mese prima fino allo stesso giorno.',
    input_schema: {type: 'object', properties: {dal: AS_DATA, al: AS_DATA, cantiere: {type: 'string'}}}},
];

/* --- un nome detto a voce → la cosa giusta: uguale, poi che comincia così, poi con tutte le parole; se sono più d'una si
   chiede quale. Singolare e plurale si somigliano: «tondino» trova «Tondini ø12». --- */
function assTrova(xs, testo, nome = x => x.nome) {
  const q = norm(testo).replace(/\s+/g, ' ').trim(); if (!q) return {no: 'manca il nome'};
  const radice = w => w.length > 4 ? w.slice(0, -1) : w, pw = q.split(' ').map(radice);
  const n = x => norm(nome(x)).replace(/\s+/g, ' ').trim();
  for (const f of [x => n(x) === q, x => n(x).startsWith(q), x => pw.every(w => n(x).includes(w))]) {
    const ys = xs.filter(f);
    if (ys.length === 1) return {x: ys[0]};
    if (ys.length > 1) { const pre = ys.filter(x => n(x).startsWith(pw[0])); if (pre.length === 1) return {x: pre[0]}; return {no: 'ambiguo', candidati: ys.slice(0, 8).map(nome)}; }
  }
  const qualche = xs.filter(x => pw.some(w => w.length > 2 && n(x).includes(w)));
  return {no: 'non trovato', candidati: qualche.slice(0, 8).map(nome)};
}
// articoli: per nome o per codice; luoghi: per nome o per commessa
function trovaArt(testo, anche) {
  const xs = [...S.data.articoli.values()].filter(a => anche || !a.archiviato), q = norm(testo);
  const cod = q && xs.filter(a => a.codice && norm(a.codice) === q); if (cod?.length === 1) return {x: cod[0]};
  return assTrova(xs, testo);
}
function trovaLuogo(testo, {tipo = '', chiusi = true, merce = false} = {}) {
  const xs = [...S.data.luoghi.values()].filter(l => !l.archiviato && (!tipo || l.tipo === tipo) && (!merce || tieneMerce(l)) && (chiusi || l.stato !== 'chiuso')), q = norm(testo);
  const com = q && xs.filter(l => l.commessa && norm(l.commessa) === q); if (com?.length === 1) return {x: com[0]};
  const t = assTrova(xs, testo);
  if (t.x || t.no !== 'non trovato' || !/^(il |lo |la |l |al |nel |in |dal )?(magazzino|officina)$/.test(q)) return t;
  const solo = xs.filter(l => l.tipo === q.split(' ').pop()); return solo.length === 1 ? {x: solo[0]} : t;   // «il magazzino», se ce n'è uno
}
const trovaForn = testo => assTrova([...S.data.fornitori.values()], testo);
const AS_COSA = {art: ['Nessun articolo', 'articoli'], luogo: ['Nessun luogo', 'luoghi'], forn: ['Nessun fornitore', 'fornitori'], doc: ['Nessun documento', 'documenti']};
const assNo = (t, k, testo) => ({dati: {errore: t.no === 'ambiguo' ? `Più ${AS_COSA[k][1]} con questo nome: chiedi quale.` : t.no === 'manca il nome' ? 'Manca il nome: chiedilo.' : `${AS_COSA[k][0]} «${String(testo || '').slice(0, 60)}».`, candidati: t.candidati || []}});
const isoOk = v => validIso(v) ? v : '';
const qU = (q, u) => ({quantita: r6(q), unita: uNome(u, q)});   // per Claude: il numero e l'unità, come si dice

/* --- un elemento per Claude: quello che serve, senza id --- */
function recArt(a) {
  const tq = giacTot(a.id), sotto = +a.scortaMin > 0 && tq < +a.scortaMin - EPS, lp = lastPrice(a.id);
  return {nome: a.nome, codice: a.codice || undefined, categoria: catNome(a.categoria), si_conta_in: uNome(a.unita),
    conversioni: (a.conv || []).filter(x => +x.k > 0).map(x => `1 ${uNome(x.u, 1)} = ${num(+x.k)} ${uNome(a.unita, +x.k)}`).join(', ') || undefined,
    giacenza: qU(tq, a.unita), scorta_minima: +a.scortaMin || undefined, sotto_scorta: sotto || undefined, ultimo_prezzo: lp != null ? r2(lp) : undefined,
    fornitore_abituale: fornName(a.fornitoreId) || undefined, archiviato: a.archiviato || undefined};
}
function recLuogo(l) {
  if (l.tipo !== 'cantiere') return {nome: l.nome, tipo: LUOGHI[l.tipo][0].toLowerCase(), indirizzo: l.indirizzo || undefined, articoli_in_giacenza: [...(drv().stock.get(l.id) || new Map()).values()].filter(q => q > EPS).length};
  const c = consDi(l.id);
  return {nome: l.nome, tipo: 'cantiere', commessa: l.commessa || undefined, cliente: l.cliente || undefined, responsabile: l.responsabile || undefined, indirizzo: l.indirizzo || undefined,
    stato: l.stato === 'chiuso' ? `chiuso il ${l.chiusura || '?'}` : 'aperto', aperto_il: l.apertura || undefined, materiali_arrivati_euro: r2(c.tot), previsto_euro: +l.budget > 0 ? r2(l.budget) : undefined, ultimo_movimento: c.ultimo || undefined};
}
function recForn(f) {
  const mine = [...S.data.documenti.values()].filter(d => d.fornitoreId === f.id);
  return {nome: f.nome, partita_iva: f.piva || undefined, telefono: f.telefono || undefined, email: f.email || undefined, ddt: mine.filter(d => d.tipo === 'carico').length,
    ddt_senza_fattura: mine.filter(d => d.tipo === 'carico' && !d.fatturaId).length, fatture: mine.filter(d => d.tipo === 'fattura').length, ultimo_documento: mine.map(d => d.data).sort().pop() || undefined};
}
function recDoc(d) {
  const v = docValore(d), x = {documento: docName(d), tipo: AS_TIPI_N[d.tipo], numero: d.numero || undefined, data: d.data || undefined};
  if (d.tipo === 'carico') Object.assign(x, {fornitore: fornName(d.fornitoreId) || undefined, arrivato_a: lNome(d.luogoId), fattura: d.fatturaId ? docName(S.data.documenti.get(d.fatturaId)) : 'non ancora arrivata'});
  else if (d.tipo === 'trasferimento') Object.assign(x, {causale: causale(d), da: lNome(d.daId), a: lNome(d.aId)});
  else if (d.tipo === 'rettifica') Object.assign(x, {motivo: MOTIVI[d.motivo] || 'Rettifica', luogo: lNome(d.luogoId)});
  else Object.assign(x, {fornitore: fornName(d.fornitoreId) || undefined, ddt_pagati: (d.ddtIds || []).length, stato: (STATO_FT[d.esito?.stato] || STATO_FT.ok)[0]});
  x.righe = (d.righe || []).filter(r => !r.skip).length;
  if (d.tipo !== 'rettifica') x.valore_euro = r2(v.v);
  if (v.provv) x.valore_provvisorio = true;
  return x;
}
const luogoDi = d => [d.luogoId, d.daId, d.aId].filter(Boolean);
const numUguale = (a, b) => { const x = String(a || '').replace(/\s+/g, '').toLowerCase(), y = String(b || '').replace(/\s+/g, '').toLowerCase(); return !!x && (x === y || (feNum1(x) && feNum1(x) === feNum1(y) && /^\D*\d+\D*$/.test(x))); };

/* --- che cosa fa ogni strumento di lettura: {dati} per Claude, {righe} da mostrare --- */
const ASS_FARE = {
  cerca: i => {
    const q = norm(i.testo || ''), parole = q.split(' ').filter(Boolean), tutte = s => parole.every(w => norm(s).includes(w));
    if (i.cosa === 'articoli') {
      const xs = [...S.data.articoli.values()].filter(a => (i.archiviati || !a.archiviato) && (!CATE[i.categoria] || catOk(a.categoria) === i.categoria) && tutte(`${a.nome} ${a.codice || ''}`)).sort(byName);
      return {dati: {totale: xs.length, articoli: xs.slice(0, 40).map(recArt), ...(xs.length > 40 ? {nota: `Ne mostro 40 su ${xs.length}: restringi con le parole o la categoria.`} : {})}, righe: {k: 'art', ids: xs.map(a => a.id)}};
    }
    if (i.cosa === 'luoghi') {
      const cant = ['aperti', 'chiusi', 'tutti'].includes(i.cantieri) ? i.cantieri : 'aperti';
      const xs = [...S.data.luoghi.values()].filter(l => !l.archiviato && (!LUOGHI[i.tipo_luogo] || l.tipo === i.tipo_luogo) && (l.tipo !== 'cantiere' || cant === 'tutti' || (cant === 'chiusi') === (l.stato === 'chiuso'))
        && tutte(`${l.nome} ${l.commessa || ''} ${l.cliente || ''} ${l.indirizzo || ''}`)).sort(ordLuoghi);
      return {dati: {totale: xs.length, luoghi: xs.slice(0, 40).map(recLuogo)}, righe: {k: 'luogo', ids: xs.map(l => l.id)}};
    }
    if (i.cosa === 'fornitori') {
      const xs = [...S.data.fornitori.values()].filter(f => tutte(`${f.nome} ${f.piva || ''}`)).sort(byName);
      return {dati: {totale: xs.length, fornitori: xs.slice(0, 40).map(recForn)}, righe: {k: 'forn', ids: xs.map(f => f.id)}};
    }
    if (i.cosa !== 'documenti') return {dati: {errore: 'Cosa cercare: articoli, luoghi, fornitori o documenti.'}};
    let lid = '', fid = '', aid = '';
    if (i.luogo) { const t = trovaLuogo(i.luogo); if (!t.x) return assNo(t, 'luogo', i.luogo); lid = t.x.id; }
    if (i.fornitore) { const t = trovaForn(i.fornitore); if (!t.x) return assNo(t, 'forn', i.fornitore); fid = t.x.id; }
    if (i.articolo) { const t = trovaArt(i.articolo, true); if (!t.x) return assNo(t, 'art', i.articolo); aid = t.x.id; }
    const tipo = AS_TIPI[i.tipo_documento] || '', da = isoOk(i.dal), a = isoOk(i.al);
    const xs = [...S.data.documenti.values()].filter(d => (!tipo || d.tipo === tipo) && (!lid || luogoDi(d).includes(lid)) && (!fid || d.fornitoreId === fid) && (!aid || (d.righe || []).some(r => r.articoloId === aid))
      && (!da || (d.data || '') >= da) && (!a || (d.data || '') <= a) && (!parole.length || numUguale(i.testo, d.numero) || tutte(`${d.numero || ''} ${docName(d)} ${docSub(d)}`)))
      .sort((x, y) => String(y.data || '').localeCompare(String(x.data || '')) || (y.creato || 0) - (x.creato || 0));
    const dati = {totale: xs.length, valore_totale_euro: r2(xs.filter(d => d.tipo !== 'rettifica').reduce((t, d) => t + docValore(d).v, 0)), documenti: xs.slice(0, 40).map(recDoc)};
    if (xs.length > 40) dati.nota = `Ne mostro 40 su ${xs.length}, dal più recente: per gli altri restringi il periodo.`;
    return {dati, righe: {k: 'doc', ids: xs.map(d => d.id)}};
  },
  giacenze: i => {
    let a = null, l = null;
    if (i.articolo) { const t = trovaArt(i.articolo); if (!t.x) return assNo(t, 'art', i.articolo); a = t.x; }
    if (i.luogo) { const t = trovaLuogo(i.luogo, {merce: true}); if (!t.x) return t.no === 'non trovato' && trovaLuogo(i.luogo, {tipo: 'cantiere'}).x ? {dati: {errore: 'I cantieri non hanno giacenza: quello che arriva è consumato. Usa lo strumento cantiere.'}} : assNo(t, 'luogo', i.luogo); l = t.x; }
    if (a) {
      const per = luoghiMerce().filter(x => !l || x.id === l.id).map(x => ({luogo: x.nome, ...qU(giac(x.id, a.id), a.unita)})).filter(x => Math.abs(x.quantita) > EPS);
      const tq = l ? giac(l.id, a.id) : giacTot(a.id), alt = altraU(a, tq);
      return {dati: {articolo: a.nome, totale: {...qU(tq, a.unita), ...(alt ? {circa: alt} : {})}, per_luogo: per, scorta_minima: +a.scortaMin ? qU(+a.scortaMin, a.unita) : undefined, sotto_scorta: +a.scortaMin > 0 && giacTot(a.id) < +a.scortaMin - EPS || undefined}, righe: {k: 'art', ids: [a.id]}};
    }
    const arts = [...S.data.articoli.values()].filter(x => !x.archiviato && (!CATE[i.categoria] || catOk(x.categoria) === i.categoria)).sort(byName);
    const el = [];
    for (const x of arts) {
      const tq = l ? giac(l.id, x.id) : giacTot(x.id), sotto = +x.scortaMin > 0 && giacTot(x.id) < +x.scortaMin - EPS;
      if (i.solo_sotto_scorta ? !sotto : Math.abs(tq) < EPS) continue;
      el.push({articolo: x.nome, ...qU(tq, x.unita), sotto_scorta: sotto || undefined, scorta_minima: sotto ? r6(+x.scortaMin) : undefined});
    }
    return {dati: {luogo: l ? l.nome : 'magazzini e officine', totale_articoli: el.length, articoli: el.slice(0, 80), ...(el.length > 80 ? {nota: `Ne mostro 80 su ${el.length}: restringi con la categoria.`} : {})}, righe: {k: 'art', ids: arts.filter(x => el.some(e => e.articolo === x.nome)).map(x => x.id)}};
  },
  cantiere: i => {
    const t = trovaLuogo(i.nome, {tipo: 'cantiere'}); if (!t.x) return assNo(t, 'luogo', i.nome);
    const l = t.x, c = consDi(l.id), b = +l.budget > 0 ? +l.budget : 0;
    const mat = [...c.art.entries()].map(([aid, x]) => ({a: S.data.articoli.get(aid), x})).filter(y => y.a).sort((p, q) => q.x.v - p.x.v || byName(p.a, q.a))
      .map(({a, x}) => ({articolo: a.nome, arrivati_netti: qU(x.q, a.unita), arrivati: r6(x.arr), rientrati: x.rie ? r6(x.rie) : undefined, valore_euro: r2(x.v), provvisorio_euro: x.provv ? r2(x.provv) : undefined, senza_prezzo: x.senza ? true : undefined}));
    return {dati: {...recLuogo(l), materiali_arrivati_euro: r2(c.tot), parte_provvisoria_euro: c.provv ? r2(c.provv) : undefined, previsto_euro: b ? r2(b) : undefined, percentuale_del_previsto: b ? Math.round(c.tot / b * 100) : undefined,
      documenti: c.docs.length, materiali: mat.slice(0, 60)}, righe: {k: 'luogo', ids: [l.id]}};
  },
  documento: i => {
    const d = aziDocumento(i); if (d.dati) return d;
    const Dd = drv();
    const righe = (d.righe || []).filter(r => !r.skip).map(r => {
      const a = S.data.articoli.get(r.articoloId), q = d.tipo === 'rettifica' ? +r.delta || 0 : +r.qta || 0, pu = haPrezzo(r) ? +r.prezzo : d.tipo === 'fattura' ? null : Dd.priceAt(r.articoloId, d.data);
      if (d.tipo === 'fattura') return {descrizione: r.descrizione || a?.nome || '', articolo: a?.nome, quantita: r.qta != null ? r6(+r.qta) : undefined, unita: r.um || undefined, importo_euro: r.importo != null ? r2(r.importo) : undefined};
      return {articolo: a?.nome || 'Articolo eliminato', ...qU(q, a?.unita), come_sul_documento: r.uDoc && r.uDoc !== a?.unita && r.qDoc != null ? `${num(r.qDoc)} ${uNome(r.uDoc, r.qDoc)}` : undefined,
        contati: d.motivo === 'inventario' && r.contato != null ? r6(r.contato) : undefined, prezzo_euro: pu != null ? r2(pu) : undefined, prezzo_provvisorio: d.tipo === 'carico' && !haPrezzo(r) && pu != null ? true : undefined};
    });
    return {dati: {...recDoc(d), trasporto: d.trasporto || undefined, note: d.note || undefined, righe}, righe: {k: 'doc', ids: [d.id]}};
  },
  movimenti: i => {
    const t = trovaArt(i.articolo, true); if (!t.x) return assNo(t, 'art', i.articolo);
    const a = t.x; let lid = '';
    if (i.luogo) { const u = trovaLuogo(i.luogo); if (!u.x) return assNo(u, 'luogo', i.luogo); lid = u.x.id; }
    const da = isoOk(i.dal), al = isoOk(i.al);
    const ms = (drv().movArt.get(a.id) || []).filter(m => (!lid || m.lid === lid) && (!da || (m.d.data || '') >= da) && (!al || (m.d.data || '') <= al))
      .sort((x, y) => String(y.d.data || '').localeCompare(String(x.d.data || '')) || (y.d.creato || 0) - (x.d.creato || 0));
    return {dati: {articolo: a.nome, unita: uNome(a.unita), totale: ms.length, movimenti: ms.slice(0, 60).map(m => ({data: m.d.data, documento: docName(m.d), cosa: m.d.tipo === 'trasferimento' ? causale(m.d) : AS_TIPI_N[m.d.tipo],
      luogo: lNome(m.lid), quantita: r6(m.q), prezzo_euro: m.pu != null ? r2(m.pu) : undefined})), ...(ms.length > 60 ? {nota: `Ne mostro 60 su ${ms.length}: restringi il periodo.`} : {})},
      righe: {k: 'doc', ids: [...new Set(ms.map(m => m.d.id))]}};
  },
  prezzi: i => {
    const t = trovaArt(i.articolo, true); if (!t.x) return assNo(t, 'art', i.articolo);
    const a = t.x, ps = [...(drv().prices.get(a.id) || [])].reverse();
    const fonte = {fattura: 'fattura', ddt: 'DDT con il prezzo', inventario: 'merce già presente'};
    return {dati: {articolo: a.nome, al: perU(a.unita), ultimo_euro: ps[0] ? r2(ps[0].p) : null, prezzi: ps.slice(0, 30).map(p => ({data: p.date, prezzo_euro: r2(p.p), quantita: r6(p.q), fornitore: fornName(p.forn) || undefined, documento: docName(S.data.documenti.get(p.docId)), fonte: fonte[p.fonte]}))},
      righe: {k: 'art', ids: [a.id]}};
  },
  da_sistemare: () => {
    const Dd = drv(), t = today(), gf = cfg().giorniFattura;
    const neg = Dd.negativi.map(x => ({luogo: lNome(x.lid), articolo: artNome(x.aid), ...qU(x.q, S.data.articoli.get(x.aid)?.unita)}));
    const fatt = Dd.fattCheck.map(d => ({fattura: docName(d), fornitore: fornName(d.fornitoreId) || undefined, in_piu_euro: d.esito?.extra ? r2(d.esito.extra) : undefined}));
    const ddt = Dd.daFatt.filter(d => daysBetween(d.data, t) > gf).map(d => ({ddt: docName(d), fornitore: fornName(d.fornitoreId) || undefined, giorni: daysBetween(d.data, t)}));
    const sotto = sottoScorta().map(a => ({articolo: a.nome, giacenza: qU(giacTot(a.id), a.unita), scorta_minima: r6(+a.scortaMin)}));
    return {dati: {giacenze_sotto_zero: neg, fatture_da_controllare: fatt, ddt_senza_fattura: ddt, giorni_per_la_fattura: gf, sotto_scorta: sotto},
      righe: {k: 'doc', ids: [...Dd.fattCheck, ...Dd.daFatt.filter(d => daysBetween(d.data, t) > gf)].map(d => d.id)}};
  },
  consumi: i => {
    const t = today(), mese = t.slice(0, 8) + '01', da = isoOk(i.dal) || mese, al = isoOk(i.al) || t;
    let solo = '';
    if (i.cantiere) { const u = trovaLuogo(i.cantiere, {tipo: 'cantiere'}); if (!u.x) return assNo(u, 'luogo', i.cantiere); solo = u.x.id; }
    const somma = (a, b) => { const per = new Map(); for (const [lid, g] of drv().giorni) { if (solo && lid !== solo) continue; let v = 0; for (const [d, x] of g) if (d >= a && d <= b) v += x; if (Math.abs(v) > 0.005) per.set(lid, v); } return per; };
    const per = somma(da, al), tot = [...per.values()].reduce((x, y) => x + y, 0);
    const dati = {dal: da, al, totale_euro: r2(tot), cantieri: [...per].sort((x, y) => y[1] - x[1]).map(([lid, v]) => ({cantiere: lNome(lid), valore_euro: r2(v)}))};
    if (!i.dal && !i.al) { const pm = addDays(mese, -1).slice(0, 8) + '01', fine = addDays(pm, Math.min(daysBetween(mese, t), daysBetween(pm, mese) - 1)); dati.mese_prima_allo_stesso_giorno_euro = r2([...somma(pm, fine).values()].reduce((x, y) => x + y, 0)); }
    return {dati, righe: {k: 'luogo', ids: [...per.keys()]}};
  },
};

/* --- uno strumento chiamato: le righe da mostrare, le proposte da confermare, le azioni (aprire, scaricare) --- */
function assEsegui(nome, input, voce) {
  let r = null;
  const op = !vedeSoldi();
  if (op && OP_NO.has(nome)) return {errore: 'Questo lo fa la direzione: dillo alla persona.'};
  if (op && input && typeof input === 'object') {   // i prezzi li mette la fattura
    input = clone(input);
    for (const k of ['righe', 'nuove_righe']) if (Array.isArray(input[k])) for (const x of input[k]) if (x && typeof x === 'object') delete x.prezzo;
  }
  // le azioni si preparano sui dati come se le proposte precedenti di questa risposta fossero già scritte
  try { r = ASS_FARE[nome] ? ASS_FARE[nome](input && typeof input === 'object' ? input : {}) : aziSimula(aziInSospeso(voce), () => aziFai(nome, input)); } catch (e) { console.error(e); r = null; }
  r ||= {dati: {errore: AZI_FARE[nome] || ASS_FARE[nome] ? 'Non è riuscito: riprova o chiedi in un altro modo.' : 'Questo strumento non c’è.'}};
  if (r.righe?.ids?.length) { const k = JSON.stringify([r.righe.k, r.righe.ids]); if (!voce.righe.some(x => x.chiave === k)) voce.righe.push({...r.righe, chiave: k}); }
  if (r.proposta) voce.prop.push(AS.prop.push({...r.proposta, strumento: nome, input: clone(input || {}), stato: 'attesa'}) - 1);
  if (r.azione) voce.azioni.push(r.azione);
  if (op && r.righe?.k === 'doc') r.righe.ids = r.righe.ids.filter(id => S.data.documenti.get(id)?.tipo !== 'fattura');
  if (op && r.dati?.tipo === AS_TIPI_N.fattura) return {errore: 'Le fatture le vede la direzione.'};
  return op ? senzaSoldi(r.dati ?? {}) : r.dati ?? {};
}

/* --- la conversazione mandata al ponte: dall'ultima domanda che ci sta (non si taglia fra uno strumento e il suo risultato) --- */
function assStoria() {
  const m = AS.msg, domanda = x => x.role === 'user' && (typeof x.content === 'string' || !x.content.some(b => b.type === 'tool_result'));
  let da = Math.max(0, m.length - 30);
  while (da < m.length - 1 && !domanda(m[da])) da++;
  while (da < m.length - 1 && JSON.stringify(m.slice(da)).length > 150000) { da++; while (da < m.length - 1 && !domanda(m[da])) da++; }
  return m.slice(da);
}
const AS_PENSIERI = new Set(['thinking', 'redacted_thinking']);
function assSenzaPensieri(da) {   // il ragionamento serve nei giri di una risposta; poi si toglie, la conversazione resta leggera
  for (const x of AS.msg.slice(da)) if (x.role === 'assistant' && Array.isArray(x.content) && x.content.some(b => AS_PENSIERI.has(b.type))) x.content = x.content.filter(b => !AS_PENSIERI.has(b.type));
}
/* sì, no, annulla: con un riepilogo in attesa (o appena fatto) li fa l'app, senza chiedere a Claude */
const AS_ESITO = {fatto: 'Fatto.', cambiata: 'Nel frattempo i dati sono cambiati: controlla il riepilogo e conferma di nuovo.', errore: 'Non è riuscito: guarda il riepilogo.',
  lascia: 'Va bene, lascio stare.', annullato: 'Annullato: i dati sono tornati com’erano.'};
const AS_SI = /^(si|sì|conferma|confermo|confermato|ok|okay|va bene|vai|procedi|fallo|fai pure|d'accordo|esatto|certo|perfetto|registra|registralo|registrala)$/;
const AS_NO = /^(no|no grazie|lascia stare|lascia perdere|niente|non confermare|aspetta)$/;
const AS_ANNULLA = /^(annulla|annullalo|annullala|annulla tutto|annulla l'ultima( cosa)?|torna indietro)$/;
function assComando(testo) {
  const t = norm(testo).replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim(), p = aziInAttesa();
  if (p && AS_SI.test(t)) return async () => {
    if (!p.norm.length) return 'Per eliminarlo per sempre tocca il tasto rosso.';
    return AS_ESITO[await aziConferma(p.vi)] || AS_ESITO.errore;
  };
  if (p && (AS_NO.test(t) || AS_ANNULLA.test(t))) return async () => { aziLascia(p.vi); return AS_ESITO.lascia; };
  const vi = !p && AS_ANNULLA.test(t) ? aziUltimaFatta() : -1;
  if (vi >= 0) return async () => (await aziAnnulla(vi)) ? AS_ESITO.annullato : 'Non si può annullare: correggi a mano.';
  return null;
}

/* --- una richiesta: dal ponte (giro per giro, gli strumenti li esegue l'app) o, nell'anteprima, con «sample» --- */
async function assChiedi(testo) {
  testo = String(testo || '').trim().slice(0, 2000);
  ACC.mosso = Date.now();
  if (!testo || AS.busy || AZI.lavora) { if (VC.on && !AS.busy) vcDopo(); return; }   // a mani libere non si resta in attesa
  const aiuto = !assOn();
  if (aiuto && !aiutoOn()) { toast('L’assistente non è disponibile: serve il servizio attivo.', true); return; }
  assModo();
  if (!aiuto) {
    const cmd = assComando(testo);
    if (cmd) {
      AS.vista.push({tu: testo}); assDipingi(true);
      const r = await cmd();
      AS.vista.push({ai: r, righe: [], prop: [], azioni: []}); assDipingi(true); vcRisposta(r);
      return;
    }
    const p = aziInAttesa(); if (p) aziLascia(p.vi);   // si parla d'altro: il riepilogo in attesa resta non confermato
  }
  const note = AS.note.splice(0), parole = note.length ? `[App] ${note.join('. ')}.\n\n${testo}` : testo;
  AS.vista.push({tu: testo}); AS.busy = true; assDipingi(true);
  if (VC.on) vcStato('penso');
  const voce = {ai: '', righe: [], prop: [], azioni: []};
  let errore = '';
  try {
    if (!aiuto && viaAnteprima()) await assGiriAnteprima(parole, voce);
    else await assGiriPonte(parole, voce, aiuto);
  } catch (e) {
    for (const k of voce.prop) AS.prop[k].stato = 'scartata';
    const i = AS.vista.indexOf(voce); if (i >= 0) AS.vista.splice(i, 1);
    AS.note.unshift(...note);
    errore = assErr(e, aiuto);
    AS.vista.push({err: errore, riprova: testo});
  } finally { AS.busy = false; AS.ctl = null; assDipingi(true); }
  const ap = voce.azioni.filter(a => a.apri).pop();
  if (ap && !errore) aziApriEsegui(ap.apri);
  vcRisposta(errore || assDaLeggere(voce));
}
async function assGiriPonte(parole, voce, aiuto) {
  const c = aiuto ? servCfg() : assCfg(), prima = AS.msg.length, ultimo = AS.msg[prima - 1];
  // dopo una domanda finita senza risposta (troppi giri) l'ultimo messaggio è della persona: la domanda nuova si aggiunge lì
  if (ultimo?.role === 'user') ultimo.content = [...(typeof ultimo.content === 'string' ? [{type: 'text', text: ultimo.content}] : ultimo.content), {type: 'text', text: parole}];
  else AS.msg.push({role: 'user', content: parole});
  try {
    for (let giro = 0; giro < (aiuto ? 1 : AS_GIRI); giro++) {
      const j = await servReq(c, aiuto ? {cosa: 'assistente', modo: 'aiuto', sistema: aiutoSistema(), strumenti: [], messaggi: assStoria(), domanda: true}
        : {cosa: 'assistente', sistema: assSistema(), strumenti: assStrumenti(), messaggi: assStoria(), domanda: giro === 0}, 120000);
      if (typeof j.rimaste === 'number') AS.rimaste = j.rimaste;
      const cont = (Array.isArray(j.contenuto) ? j.contenuto : []).filter(b => b && (b.type === 'text' ? b.text : !aiuto && (b.type === 'tool_use' || AS_PENSIERI.has(b.type))));
      const vede = cont.filter(b => !AS_PENSIERI.has(b.type));
      AS.msg.push({role: 'assistant', content: vede.length ? cont : [{type: 'text', text: '…'}]});
      const usi = vede.filter(b => b.type === 'tool_use'), t = vede.filter(b => b.type === 'text').map(b => b.text).join('\n\n').trim();
      if (t) voce.ai = voce.ai ? `${voce.ai}\n\n${t}` : t;
      if ((t || usi.length) && !AS.vista.includes(voce)) AS.vista.push(voce);
      if (!usi.length) break;
      AS.msg.push({role: 'user', content: usi.map(u => ({type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(assEsegui(u.name, u.input || {}, voce)).replace(/ | /g, ' ')}))});
      assDipingi(true);
    }
  } catch (e) {
    AS.msg.length = prima; if (ultimo?.role === 'user') ultimo.content.pop();   // la richiesta non c'è stata: si può riprovare
    throw e;
  } finally { assSenzaPensieri(prima); }
}
// nell'anteprima: «sample» fa i giri da sé e chiama gli strumenti della pagina; la conversazione è solo testo
async function assGiriAnteprima(parole, voce) {
  const storia = AS.testo.slice(-16), input = [...storia, {role: 'user', content: parole}];
  input[0] = {role: 'user', content: `${assSistema()}\n\n---\n\n${input[0].content}`};   // senza memoria: le istruzioni vanno ogni volta
  const tools = assStrumenti().map(t => ({name: t.name, description: t.description, inputSchema: t.input_schema, execute: async x => assEsegui(t.name, x || {}, voce)}));
  AS.ctl = new AbortController();
  const r = await SAMPLE.fn(input, {tools, signal: AS.ctl.signal, onText: ({text}) => {   // con gli strumenti niente cache
    if (!text || /^thinking\.{0,3}$/i.test(String(text).trim())) return;
    voce.ai = String(text); if (!AS.vista.includes(voce)) AS.vista.push(voce); assDipingi(true);
  }});
  voce.ai = String(r?.text || '').trim() || voce.ai || (voce.prop.length ? '' : '…');
  if (!AS.vista.includes(voce)) AS.vista.push(voce);
  AS.testo.push({role: 'user', content: parole}, {role: 'assistant', content: voce.ai || (voce.prop.length ? 'Ho preparato il riepilogo da confermare.' : '…')});
}
/* quello che si legge a voce: la risposta, e cosa fare con il riepilogo se Claude non l'ha detto */
function assDaLeggere(v) {
  let t = String(v.ai || '').trim();
  const ps = (v.prop || []).map(i => AS.prop[i]).filter(Boolean);
  if (ps.some(p => !p.elimina && p.stato === 'attesa') && !/\?\s*$/.test(t)) t += (t ? ' ' : '') + 'Confermi?';
  if (ps.some(p => p.elimina && p.stato === 'attesa') && !/tasto rosso/i.test(t)) t += (t ? ' ' : '') + 'Per eliminarlo per sempre tocca il tasto rosso.';
  return t;
}
function assErr(e, aiuto) {
  const c = e?.code, j = e?.j || {};
  if (c === 'tetto') return `${aiuto ? 'Le domande alla chat Aiuto' : 'Le richieste all’assistente'} di questo mese sono finite${j.tetto ? ` (${j.tetto})` : ''}: ripartono il primo del mese. Per l’assistenza: Impostazioni → Aiuto.`;
  if (c === 'piano') return `L’assistente non è nel piano di questa impresa: per averlo, chiedi a chi ti ha installato ${APP}.`;
  if (c === 'limitato' || c === 'sospeso') return `${aiuto ? 'La chat Aiuto è ferma' : 'L’assistente è fermo'} per questa impresa: trovi i dettagli in Oggi.`;
  if (c === 'app' || c === 'vecchio') return `Il servizio va aggiornato per l’assistente di ${APP}: avvisa chi te l’ha installato.`;
  if (c === 'richiesta') return 'La conversazione è diventata troppo lunga: tocca «Nuova conversazione» e chiedi di nuovo.';
  if (c === 'rifiuto') return 'A questa domanda l’assistente non risponde: prova a chiederla in un altro modo.';
  if (c === 'chiave_api' || c === 'crediti') return `L’assistente non è disponibile in questo momento: avvisa chi ti ha installato ${APP}.`;
  if (c === 'occupato' || c === 'rate_limited') return 'Claude è molto occupato: riprova tra un minuto.';
  if (c === 'not_granted') return 'In questa anteprima l’assistente non ha il permesso di chiedere a Claude.';
  if (c === 'codice') return assDev() ? 'Il codice sviluppatore non vale più: prendi quello nuovo in Cosmos → Impostazioni → Sviluppatore.' : servErr(e);
  if (e?.name === 'AbortError' || c === 'aborted') return 'La risposta ci ha messo troppo: riprova.';
  if (!navigator.onLine) return 'Sei senza connessione: l’assistente ha bisogno della rete.';
  return 'L’assistente non ha risposto: riprova.';
}

/* --- la chat --- */
async function sheetAssistente(ascolta) {
  if (!assOn() && !aiutoOn()) await servCheck(true);
  if (!assOn() && !aiutoOn()) { toast(servOk() && !attivato() ? 'L’assistente si usa con il servizio attivo: Impostazioni → Il servizio.' : 'L’assistente non è disponibile in questo momento.', true); return; }
  if (top()?.isAss) { if (ascolta) vcTocco(); return; }
  assModo();
  const sc = servCache(), rim = assPiano() ? sc?.assistenteRimaste : assOn() ? null : sc?.aiutoRimaste;
  if (AS.rimaste == null && typeof rim === 'number' && !viaAnteprima()) AS.rimaste = rim;
  const o = openSheet({title: () => assOn() ? 'Assistente' : 'Aiuto', isAss: true, live: true, tall: true, body: assCorpo, foot: assPiede,
    head: () => AS.vista.length ? `<button type="button" class="lnk ass-nuova" data-act="ass-nuova"${AS.busy ? ' disabled' : ''}>Nuova</button>` : '',
    mount: assMonta, onClose: () => { vcSpegni(); }});
  const b = $('.sh-body', o.el); b.scrollTop = b.scrollHeight;
  if (ascolta && assOn()) vcTocco(); else if (matchMedia('(pointer: fine)').matches) $('#ass-q', o.el)?.focus({preventScroll: true});
}
// il piede non cambia mai (si ridisegna solo se cambia l'html): il campo tiene quello che si sta scrivendo o dettando
const assPiede = () => `<div class="ass-voce" id="ass-voce" role="status" hidden><span class="ass-onda" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="t"></span><button type="button" class="lnk" data-act="ass-basta">Basta</button></div>
  <div class="ass-in"><textarea id="ass-q" rows="1" maxlength="2000" enterkeyhint="send" placeholder="${assOn() ? 'Scrivi, o tocca il microfono e parla…' : 'Chiedi come si usa l’app…'}" aria-label="${assOn() ? 'Scrivi all’assistente' : 'Scrivi alla chat Aiuto'}"></textarea>
  ${assOn() ? `<button type="button" class="btn icon ass-mic" data-act="ass-mic" aria-pressed="false" aria-label="Parla">${IC.mic}</button>` : ''}<button type="button" class="btn icon pri ass-go" data-act="ass-invia" aria-label="Invia">${IC.send}</button></div>`;
function assMonta(o) {
  const t = $('#ass-q', o.el); if (!t) return;
  t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); assInvia(); } });
  t.addEventListener('input', () => assAltezza(t));
  vcMostra();
}
const AS_SUGG = ['Porta 20 sacchi di cemento al cantiere', 'Quanto tondino da 12 c’è in magazzino?', 'È arrivato il DDT di Edilmateriali', 'Cosa va sistemato?', 'Quanto materiale è andato nei cantieri questo mese?'];
const AS_SUGG_OP = ['Porta 20 sacchi di cemento al cantiere', 'Quanto tondino da 12 c’è in magazzino?', 'È arrivato il DDT di Edilmateriali', 'Cosa c’è sotto scorta?'];
const AIUTO_SUGG = ['Come registro una consegna in cantiere?', 'Come aggiungo un’unità a un articolo?', 'Come importo le fatture?', 'Come chiudo un cantiere?'];
function assCorpo() {
  const ass = assOn(), cosa = ass ? ['richiesta', 'richieste'] : ['domanda', 'domande'];
  const pochi = AS.rimaste != null && AS.rimaste <= 10 ? `<p class="hint">${AS.rimaste ? `Ti ${AS.rimaste === 1 ? `resta una ${cosa[0]}` : `restano ${AS.rimaste} ${cosa[1]}`} questo mese.` : `Le ${cosa[1]} di questo mese sono finite.`}</p>` : '';
  const sugg = (ass ? (vedeSoldi() ? AS_SUGG : AS_SUGG_OP) : AIUTO_SUGG).map(s => `<button type="button" class="dchip" data-act="ass-sugg" data-v="${esc(s)}">${esc(s)}</button>`).join('');
  if (!AS.vista.length) return ass ? `<div class="ass-intro"><p class="ass-big">Dimmi cosa è arrivato, cosa porti in cantiere, cosa rientra: preparo il riepilogo e confermi tu. Oppure chiedimi dei materiali.</p>
    <button type="button" class="btn pri ass-parla" data-act="ass-mic">${IC.mic}Tocca e parla</button>
    <div class="ass-sugg">${sugg}</div>
    <p class="hint">Risponde Claude, un’intelligenza artificiale: può sbagliare. Ogni modifica la confermi tu, con un tocco o dicendo «sì», e si può annullare.${viaAnteprima() ? ' Questa è l’anteprima: i dati sono quelli di questo dispositivo.' : ''}</p>
    ${vcLegge() ? `<p class="hint"><button type="button" class="lnk ass-leggi" data-act="ass-leggi">${IC.voce}<span>${VC.leggi ? 'Le risposte si leggono ad alta voce' : 'Le risposte non si leggono ad alta voce'}</span></button></p>` : ''}${pochi}</div>`
    : `<div class="ass-intro"><p class="ass-big">Chiedimi come si usa ${APP}: dove si trova una funzione, come si fa una cosa, passo per passo.</p><div class="ass-sugg">${sugg}</div>
    <p class="hint">Risponde Claude, un’intelligenza artificiale: può sbagliare, e non vede i dati dell’impresa. Per parlare con una persona: Impostazioni → Aiuto.</p>${pochi}</div>`;
  return `${ass && vcLegge() ? `<p class="ass-top"><button type="button" class="lnk ass-leggi" data-act="ass-leggi">${IC.voce}<span>${VC.leggi ? 'Lettura ad alta voce: sì' : 'Lettura ad alta voce: no'}</span></button></p>` : ''}
    <div class="ass-log" role="log" aria-live="polite">${AS.vista.map(assVoce).join('')}${AS.busy ? '<div class="ass-ai ass-busy" aria-label="Sto pensando"><span class="ass-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>' : ''}</div>${pochi}`;
}
function assVoce(v, n) {
  if (v.tu) return `<div class="ass-tu">${esc(v.tu)}</div>`;
  if (v.err) return `<div class="ass-ai ass-err"><p>${esc(v.err)}</p>${v.riprova && n === AS.vista.length - 1 ? `<p><button type="button" class="btn sm" data-act="ass-riprova" data-v="${esc(v.riprova)}">Riprova</button></p>` : ''}</div>`;
  return `<div class="ass-ai">${v.ai ? assTesto(v.ai) : ''}${(v.righe || []).map(assRighe).join('')}${aziCarte(v, n)}</div>`;
}
/* le righe trovate: le vere righe dell'app (si toccano), rilette adesso; le prime 6 */
function assRighe(r) {
  const riga = id => {
    if (r.k === 'art') { const a = S.data.articoli.get(id); return a ? artRow(a) : ''; }
    if (r.k === 'doc') { const d = S.data.documenti.get(id); return d ? docRow(d) : ''; }
    if (r.k === 'forn') { const f = S.data.fornitori.get(id); return f ? fornRow(f) : ''; }
    const l = S.data.luoghi.get(id); if (!l) return '';
    if (l.tipo === 'cantiere') return l.stato === 'chiuso' ? chiusoRow(l) : cantRowL(l);
    return `<button type="button" class="row" data-act="open-luogo" data-id="${esc(l.id)}">${av(lIc(l), 'tint')}<span class="m"><b>${esc(l.nome)}</b><span>${esc([LUOGHI[l.tipo][0], l.indirizzo].filter(Boolean).join(' · '))}</span></span></button>`;
  };
  const vis = r.ids.slice(0, 7).map(riga).filter(Boolean);
  if (!vis.length) return '';
  const altri = r.ids.length - Math.min(6, vis.length);
  return `<div class="list ass-righe">${vis.slice(0, 6).join('')}</div>${altri > 0 ? `<p class="hint">E ${altri === 1 ? 'un altro' : `altri ${altri}`}.</p>` : ''}`;
}
/* il testo di Claude: paragrafi, elenchi e grassetto, tutto il resto come testo */
function assTesto(t) {
  const out = []; let p = [], ul = null;
  const chiudiP = () => { if (p.length) { out.push(`<p>${p.join('<br>')}</p>`); p = []; } }, chiudiUl = () => { if (ul) { out.push(`<ul>${ul.join('')}</ul>`); ul = null; } };
  for (const riga of esc(String(t || '').trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n')) {
    const l = riga.replace(/^#{1,6}\s+/, ''), m = /^\s*(?:[-•*]|\d+[.)])\s+(.*)$/.exec(l);
    if (m) { chiudiP(); (ul ||= []).push(`<li>${m[1]}</li>`); }
    else if (!l.trim()) { chiudiP(); chiudiUl(); }
    else { chiudiUl(); p.push(l); }
  }
  chiudiP(); chiudiUl();
  return out.join('');
}
function assDipingi(giu) {
  const o = stack.find(x => x.isAss); if (!o) return;
  const b = $('.sh-body', o.el), y = b.scrollTop; paintSheet(o);
  b.scrollTop = giu ? b.scrollHeight : y;
}
function assAltezza(t) { t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight + 2) + 'px'; }
function assInvia() {
  const t = $('#ass-q'); if (!t || AS.busy) return;
  if (VC.ascolta) vcFerma();   // si manda quello che si è dettato fin qui
  const v = t.value.trim(); if (!v) { t.focus(); return; }
  t.value = ''; assAltezza(t); assChiedi(v);
}
// il pulsante in alto (e nella colonna sul computer): c'è quando l'assistente o la chat Aiuto si possono usare
function assPulsanti() {   // con l'assistente il microfono; con la sola chat Aiuto il fumetto (lì non si parla)
  const on = assOn() || aiutoOn(), ic = assOn() ? 'mic' : 'chat';
  for (const b of $$('[data-act=ass-apri]')) {
    b.hidden = !on; b.setAttribute('aria-label', assOn() ? 'Assistente: tocca e parla' : 'Aiuto: chiedi come si usa l’app');
    if (b.dataset.ic !== ic) { b.dataset.ic = ic; b.innerHTML = IC[ic]; }
  }
}
const ACT_ASS = {
  'ass-apri': () => sheetAssistente(true),
  'ass-chiedi': () => { closeSheet(); sheetAssistente(false); },
  'ass-invia': () => assInvia(),
  'ass-mic': () => vcTocco(),
  'ass-basta': () => vcSpegni(),
  'ass-leggi': () => { VC.leggi = !VC.leggi; lsSet('cf-voce-leggi', VC.leggi ? '1' : '0'); if (!VC.leggi) vcZitto(); assDipingi(); },
  'ass-sugg': b => assChiedi(b.dataset.v),
  'ass-riprova': b => { const i = AS.vista.findIndex(v => v.err && v.riprova === b.dataset.v); if (i >= 0) AS.vista.splice(i - 1, 2); assChiedi(b.dataset.v); },
  'ass-nuova': () => { if (AS.busy) return; vcZitto(); Object.assign(AS, {msg: [], testo: [], vista: [], prop: [], note: []}); assDipingi(); },
  'ass-conferma': async b => { const r = await aziConferma(+b.dataset.v); if (VC.on && r) vcRisposta(AS_ESITO[r] || ''); },
  'ass-lascia': b => { if (aziLascia(+b.dataset.v, b.dataset.p != null ? +b.dataset.p : null) && VC.on) vcRisposta(AS_ESITO.lascia); },
  'ass-annulla': async b => { const ok = await aziAnnulla(+b.dataset.v, b.dataset.p != null ? +b.dataset.p : null); if (VC.on) vcRisposta(ok ? AS_ESITO.annullato : 'Non si può annullare: correggi a mano.'); },
  'ass-elimina': b => aziElimina(+b.dataset.p),
  'ass-riapri': b => { const a = (AS.vista[+b.dataset.v]?.azioni || []).filter(x => x.apri).pop(); if (a) aziApriEsegui(a.apri); },
  'ass-pdf': b => { if (S.data.documenti.has(b.dataset.id)) scaricaDdt(b.dataset.id); },
};
