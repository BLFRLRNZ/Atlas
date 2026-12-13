/* ---------- l'assistente che gestisce l'app: le azioni, con il riepilogo da confermare ----------
   Come in Barista Flow: gli strumenti che cambiano i dati non scrivono niente da soli. Preparano una proposta: il
   riepilogo da leggere e le operazioni sui dati (documenti delle raccolte da scrivere o da togliere), fatte con le
   stesse regole dei moduli dell'app (conversioni, numero del DDT interno, giacenze). La chat la mostra con «Conferma»;
   eliminare per sempre ha il suo tasto rosso e non si conferma a voce. Le proposte di una stessa risposta si preparano
   una dopo l'altra, sui dati come se le precedenti fossero già scritte (aziSimula): un articolo nuovo e la sua
   consegna tornano come si applicheranno. Al tocco si rifanno sui dati di adesso e si scrivono una dopo l'altra: se una
   è cambiata nel frattempo si torna indietro e si mostra di nuovo; altrimenti si tiene la copia di prima di ogni
   documento toccato, per «Annulla». Servizio, file (fatture, backup) e aspetto restano a mano. */
const AZI = {lavora: false};

/* --- piccoli aiuti --- */
const aziNo = (errore, extra) => ({dati: {errore, ...(extra || {})}});
const aziT = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const aziArr = x => Array.isArray(x) ? x : [];
const aziNomeOk = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const aziGiorno = (iso, t = today()) => iso === t ? 'oggi' : iso === addDays(t, -1) ? 'ieri' : `il ${fmtD(iso)}`;
function aziData(v) {   // vuota: oggi; una data scritta male non passa
  if (v == null || v === '') return today();
  if (!validIso(String(v))) throw aziNo('La data va scritta AAAA-MM-GG.');
  if (String(v) > addDays(today(), 1)) throw aziNo('La data è nel futuro: controlla il giorno.');
  return String(v);
}
// un articolo, un luogo o un fornitore detti per nome; se non si trova, l'errore per Claude con i nomi possibili
function aziTrovato(t, k, testo, crea) {
  if (t.x) return t.x;
  const e = assNo(t, k, testo);
  if (t.no === 'non trovato' && crea) e.dati.suggerimento = crea;
  throw e;
}
const aziArt = (nome, anche) => aziTrovato(trovaArt(nome, anche), 'art', nome, 'Se è un articolo nuovo, crealo con nuovo_articolo (chiedi in che unità si conta) nella stessa risposta.');
const aziForn = nome => aziTrovato(trovaForn(nome), 'forn', nome, 'Se è un fornitore nuovo, crealo con nuovo_fornitore nella stessa risposta.');
function aziLuogo(nome, cosa, opz = {}) {
  if (!String(nome || '').trim()) {
    if (opz.merce || cosa === 'da') { const ls = luoghiMerce(); if (ls.length === 1) return ls[0]; }
    throw aziNo(`Manca ${cosa === 'da' ? 'da dove parte il materiale' : cosa === 'a' ? 'dove arriva il materiale' : 'il luogo'}: chiedilo.`, {luoghi: [...luoghiMerce(), ...cantieriAperti()].map(l => l.nome)});
  }
  const l = aziTrovato(trovaLuogo(nome, opz), 'luogo', nome, opz.merce ? '' : 'Se è un cantiere nuovo, crealo con nuovo_luogo nella stessa risposta.');
  if (opz.merce && !tieneMerce(l)) throw aziNo(`${l.nome} è un cantiere: qui serve un magazzino o un’officina.`);
  return l;
}
/* un'unità detta a parole → quella dell'articolo: «sacchi», «bancale», «quintali», «mq», «chili» */
const AZI_U = {chili: 'kg', chilo: 'kg', chilogrammi: 'kg', kilo: 'kg', kili: 'kg', tonnellata: 't', tonnellate: 't', ton: 't', quintale: QUINTALE, quintali: QUINTALE, q: QUINTALE,
  metro: 'm', metri: 'm', ml: 'm', mq: 'm2', 'metri quadri': 'm2', 'metri quadrati': 'm2', m2: 'm2', mc: 'm3', 'metri cubi': 'm3', m3: 'm3', litro: 'l', litri: 'l', pezzo: 'pz', pezzi: 'pz', numero: 'pz',
  confezione: 'conf', confezioni: 'conf', scatola: 'conf', scatole: 'conf', pacchetto: 'pacco', pacchetti: 'pacco'};
function aziU(testo) {
  const q = norm(testo); if (!q) return '';
  if (AZI_U[q]) return AZI_U[q];
  for (const [k, x] of Object.entries(UNITA)) if ([k, ...x].some(n => norm(n) === q)) return k;
  return null;
}
function aziUnita(a, testo) {
  if (!String(testo || '').trim()) return a.unita;
  const u = aziU(testo);
  if (u && fattore(a, u) > 0) return u;
  throw aziNo(`${a.nome} si conta in ${uNome(a.unita)}${u ? ` e non sa quanti ${uNome(a.unita)} fa ${UNITA[u] ? 'un ' + uNome(u, 1) : 'un quintale'}` : `: «${aziT(testo, 20)}» non è un’unità che conosco`}. Chiedi la conversione e aggiungila con modifica_articolo (conversioni), oppure scrivi la quantità in ${uNome(a.unita)}.`,
    {articolo: a.nome, unita_che_conosce: unitaDi(a).map(x => uNome(x))});
}
/* le righe di un movimento: [{a, q, u, k, qb, prezzo}]; prezzo all'unità dell'articolo */
function aziRighe(xs, {prezzo = false, zero = false} = {}) {
  const out = [];
  for (const [n, r] of aziArr(xs).entries()) {
    if (!r || typeof r !== 'object') continue;
    const a = aziArt(r.articolo), u = aziUnita(a, r.unita), q = +r.quantita, k = fattore(a, u);
    if (!(q > 0) && !(zero && q === 0)) throw aziNo(`Riga ${n + 1} (${a.nome}): manca la quantità.`);
    let p = null;
    if (prezzo && r.prezzo != null && r.prezzo !== '') { p = +r.prezzo; if (!(p >= 0)) throw aziNo(`Riga ${n + 1}: prezzo non valido.`); p = r6(p / k); }
    out.push({a, q: r6(q), u, k, qb: r6(q * k), prezzo: p});
  }
  if (!out.length) throw aziNo('Manca il materiale: quali articoli e quante?');
  return out;
}
const aziRiga = x => ({id: uid(), articoloId: x.a.id, qta: x.qb, qDoc: x.q, uDoc: x.u});
const aziQ = x => `${fmtQ(x.q, x.u)} di ${x.a.nome}${x.u !== x.a.unita ? ` (${fmtQ(x.qb, x.a.unita)})` : ''}`;
const aziPrezzoTxt = x => x.prezzo != null ? `, ${EUR(x.prezzo * x.k)} ${perU(x.u)}` : '';
/* le differenze fra prima e dopo, in parole: «Scorta minima: 50 → 80 sacchi» */
function aziDiff(prima, dopo, campi) {
  const out = [];
  for (const [k, nome, f] of campi) {
    const a = f ? f(prima[k], prima) : prima[k], b = f ? f(dopo[k], dopo) : dopo[k];
    if (JSON.stringify(a ?? '') !== JSON.stringify(b ?? '')) out.push(`${nome}: ${a === '' || a == null ? '—' : a} → ${b === '' || b == null ? '—' : b}`);
  }
  return out;
}
function aziPronta(p) {
  const proposta = {titolo: p.titolo, righe: aziArr(p.righe).filter(Boolean), avvisi: aziArr(p.avvisi).filter(Boolean), ops: p.ops, elimina: !!p.elimina, pdf: p.pdf || '', apri: p.apri || null};
  const piano = t => String(t).replace(/ | /g, ' ');   // per Claude, spazi normali
  return {dati: {pronto: true, ...(proposta.elimina ? {elimina: true} : {}), riepilogo: piano([proposta.titolo, ...proposta.righe].join(' · ')).slice(0, 1500), ...(proposta.avvisi.length ? {avvisi: proposta.avvisi.map(piano)} : {})}, proposta};
}
/* i dati come se le operazioni fossero già scritte, solo in memoria e senza pause: fn li legge, poi tutto torna com'era */
function aziSimula(ops, fn) {
  if (!ops.length) return fn();
  const prima = ops.map(o => [o.col, o.id, S.data[o.col].get(o.id)]), ver = S.ver;
  try {
    for (const o of ops) { if (o.doc) S.data[o.col].set(o.id, {...clone(o.doc), id: o.id}); else S.data[o.col].delete(o.id); }
    S.ver = ver + 0.5;   // drv() rifà giacenze e consumi con questi dati, e di nuovo quando si torna indietro
    return fn();
  } finally {
    for (const [c, id, x] of prima.reverse()) { if (x) S.data[c].set(id, x); else S.data[c].delete(id); }
    S.ver = ver;
  }
}
/* un documento detto per numero, tipo, fornitore, luogo e data: il più recente che corrisponde */
function aziDocumento(i, {modificabile = false} = {}) {
  const tipo = AS_TIPI[i.tipo] || '';
  let fid = '', lid = '';
  if (i.fornitore) { const t = trovaForn(i.fornitore); if (!t.x) return assNo(t, 'forn', i.fornitore); fid = t.x.id; }
  if (i.luogo) { const t = trovaLuogo(i.luogo); if (!t.x) return assNo(t, 'luogo', i.luogo); lid = t.x.id; }
  const xs = [...S.data.documenti.values()].filter(d => (!tipo || d.tipo === tipo) && (!fid || d.fornitoreId === fid) && (!lid || luogoDi(d).includes(lid)) && (!i.data || d.data === i.data)
    && (!String(i.numero || '').trim() || numUguale(i.numero, d.numero)) && (!modificabile || d.tipo !== 'fattura'))
    .sort((x, y) => String(y.data || '').localeCompare(String(x.data || '')) || (y.creato || 0) - (x.creato || 0));
  if (!xs.length) return {dati: {errore: 'Nessun documento così: controlla numero, tipo, fornitore o data, o cercalo con cerca.'}};
  if (String(i.numero || '').trim() && xs.length > 1 && new Set(xs.map(d => d.tipo + (d.fornitoreId || ''))).size > 1) return {dati: {errore: 'Più documenti con questo numero: chiedi quale (tipo o fornitore).', candidati: xs.slice(0, 6).map(recDoc)}};
  return xs[0];
}
const aziDoc = (i, o) => { const d = aziDocumento(i, o); if (d.dati) throw d; return d; };
// la disponibilità da cui parte un movimento: la giacenza di un magazzino, o quanto è arrivato netto in un cantiere
const aziDisp = (l, aid) => tieneMerce(l) ? giac(l.id, aid) : consDi(l.id).art.get(aid)?.q || 0;
function aziOltre(l, rr, gia = new Map()) {   // gia: quello che il documento modificato aveva già tolto
  const tot = new Map(); for (const x of rr) tot.set(x.a.id, r6((tot.get(x.a.id) || 0) + x.qb));
  const out = [];
  for (const [aid, q] of tot) {
    const d = r6(aziDisp(l, aid) + (gia.get(aid) || 0)), a = S.data.articoli.get(aid);
    if (q > d + EPS) out.push(tieneMerce(l) ? `In ${l.nome} ci sono ${fmtQ(d, a.unita)} di ${a.nome}: la giacenza andrà sotto zero (di solito manca un carico).` : `Da ${l.nome} rientrano più ${a.nome} (${fmtQ(q, a.unita)}) di quanto ci è arrivato (${fmtQ(d, a.unita)}).`);
  }
  return out;
}

/* ---------- gli strumenti ---------- */
const AZ_RIGHE = {type: 'array', minItems: 1, description: 'Il materiale', items: {type: 'object', properties: {
  articolo: {type: 'string', description: 'Nome o codice dell’articolo'},
  quantita: {type: 'number', description: 'Quanto, nell’unità detta'},
  unita: {type: 'string', description: 'L’unità detta dalla persona: sacchi, bancali, barre, rotoli, kg, quintali, tonnellate, metri, mq, mc, pezzi, litri… Vuota: l’unità dell’articolo'},
  prezzo: {type: 'number', description: 'Solo carichi e merce già presente: prezzo senza IVA per l’unità detta'}}, required: ['articolo', 'quantita']}};
const AZ_CONV = {type: 'array', description: 'Altre unità: 1 [unita] = [quante] unità dell’articolo. Per esempio {unita: "bancale", quante: 60} per un articolo in sacchi.', items: {type: 'object', properties: {unita: {type: 'string'}, quante: {type: 'number'}}, required: ['unita', 'quante']}};
const AZ_DOC = {numero: {type: 'string', description: 'Numero del documento'}, tipo: {type: 'string', enum: ['ddt_fornitore', 'ddt_interno', 'rettifica']}, fornitore: {type: 'string'}, luogo: {type: 'string'}, data: AS_DATA};
const AZI_STRUMENTI = [
  {name: 'registra_ddt_interno', description: 'Prepara un DDT interno: consegna in cantiere (dal magazzino o dall’officina), rientro dal cantiere, trasferimento fra sedi o fra cantieri. Il numero lo dà l’app. Con il riepilogo da confermare; poi il PDF si scarica dalla chat.',
    input_schema: {type: 'object', properties: {da: {type: 'string', description: 'Da dove parte: magazzino, officina o cantiere. Vuoto: l’unico magazzino, se ce n’è uno solo'}, a: {type: 'string', description: 'Dove arriva'},
      righe: AZ_RIGHE, data: {...AS_DATA, description: 'Vuota: oggi'}, trasporto: {type: 'string', description: 'Chi trasporta, se lo dice'}, note: {type: 'string'}, numero: {type: 'string', description: 'Solo se la persona ne vuole uno diverso'}}, required: ['a', 'righe']}},
  {name: 'registra_carico', description: 'Prepara il carico di un DDT arrivato da un fornitore: dove è arrivata la merce (magazzino, officina o direttamente un cantiere, che la consuma sulla commessa), numero e data del DDT, righe e, se ci sono sul DDT, i prezzi.',
    input_schema: {type: 'object', properties: {fornitore: {type: 'string'}, dove: {type: 'string', description: 'Dove è arrivata la merce; vuoto: il magazzino principale'}, numero: {type: 'string', description: 'Numero del DDT del fornitore'},
      data: {...AS_DATA, description: 'Data del DDT; vuota: oggi'}, righe: AZ_RIGHE, note: {type: 'string'}}, required: ['fornitore', 'righe']}},
  {name: 'registra_rettifica', description: 'Prepara un inventario o una rettifica in un magazzino o in un’officina. inventario: le quantità contate, l’app registra la differenza con la giacenza. rotto e perso: le quantità da togliere. iniziale: la merce già presente quando si comincia, con il prezzo pagato.',
    input_schema: {type: 'object', properties: {motivo: {type: 'string', enum: ['inventario', 'rotto', 'perso', 'iniziale']}, dove: {type: 'string', description: 'Magazzino o officina; vuoto: l’unico, se ce n’è uno solo'},
      righe: AZ_RIGHE, data: {...AS_DATA, description: 'Vuota: oggi'}, note: {type: 'string'}}, required: ['motivo', 'righe']}},
  {name: 'nuovo_articolo', description: 'Prepara un articolo nuovo: nome, unità in cui si conta, categoria, conversioni (1 bancale = 60 sacchi), scorta minima, fornitore abituale.',
    input_schema: {type: 'object', properties: {nome: {type: 'string'}, unita: {type: 'string', description: 'In che unità si conta in magazzino: sacco, kg, t, m, m2, m3, l, pz, bancale, barra, rotolo, pannello, lastra, pacco, conf, cartuccia, bombola, tanica, secchio, matassa'},
      categoria: {type: 'string', enum: Object.keys(CATE)}, codice: {type: 'string'}, conversioni: AZ_CONV, scorta_minima: {type: 'number', description: 'Nell’unità dell’articolo'}, fornitore: {type: 'string'}, note: {type: 'string'}}, required: ['nome', 'unita']}},
  {name: 'modifica_articolo', description: 'Prepara le modifiche di un articolo: nome, codice, categoria, conversioni da aggiungere o correggere (o togliere), scorta minima, fornitore abituale, note. L’unità si cambia solo se l’articolo non è ancora nei documenti.',
    input_schema: {type: 'object', properties: {articolo: {type: 'string'}, nuovo_nome: {type: 'string'}, codice: {type: 'string'}, categoria: {type: 'string', enum: Object.keys(CATE)}, unita: {type: 'string'},
      conversioni: AZ_CONV, togli_conversioni: {type: 'array', items: {type: 'string'}}, scorta_minima: {type: 'number', description: '0 per toglierla'}, fornitore: {type: 'string', description: 'Vuoto per toglierlo'}, note: {type: 'string'}}, required: ['articolo']}},
  {name: 'nuovo_luogo', description: 'Prepara un cantiere nuovo (con commessa, cliente, responsabile, apertura e previsto per i materiali) o un magazzino o un’officina.',
    input_schema: {type: 'object', properties: {tipo: {type: 'string', enum: ['cantiere', 'magazzino', 'officina']}, nome: {type: 'string'}, indirizzo: {type: 'string'}, commessa: {type: 'string'}, cliente: {type: 'string'},
      responsabile: {type: 'string'}, apertura: {...AS_DATA, description: 'Vuota: oggi'}, previsto_euro: {type: 'number', description: 'Previsto per i materiali'}, note: {type: 'string'}}, required: ['tipo', 'nome']}},
  {name: 'modifica_luogo', description: 'Prepara le modifiche di un cantiere, un magazzino o un’officina: nome, indirizzo, commessa, cliente, responsabile, apertura, previsto, note; per un cantiere chiuso anche riaprirlo.',
    input_schema: {type: 'object', properties: {luogo: {type: 'string'}, nuovo_nome: {type: 'string'}, indirizzo: {type: 'string'}, commessa: {type: 'string'}, cliente: {type: 'string'}, responsabile: {type: 'string'},
      apertura: AS_DATA, previsto_euro: {type: 'number'}, note: {type: 'string'}, riapri: {type: 'boolean'}}, required: ['luogo']}},
  {name: 'chiudi_cantiere', description: 'Prepara la chiusura di un cantiere: gli avanzi contati rientrano con un DDT interno in un magazzino o in un’officina, la commessa si chiude con il costo vero dei materiali. Senza avanzi, si chiude e basta.',
    input_schema: {type: 'object', properties: {cantiere: {type: 'string'}, avanzi: {...AZ_RIGHE, minItems: 0, description: 'Quello che avanza e rientra'}, rientro_a: {type: 'string', description: 'Dove rientrano gli avanzi; vuoto: il magazzino principale'}, data: AS_DATA}, required: ['cantiere']}},
  {name: 'nuovo_fornitore', description: 'Prepara un fornitore nuovo.',
    input_schema: {type: 'object', properties: {nome: {type: 'string', description: 'Ragione sociale'}, partita_iva: {type: 'string'}, telefono: {type: 'string'}, email: {type: 'string'}, note: {type: 'string'}}, required: ['nome']}},
  {name: 'modifica_fornitore', description: 'Prepara le modifiche di un fornitore: nome, partita IVA, telefono, email, note.',
    input_schema: {type: 'object', properties: {fornitore: {type: 'string'}, nuovo_nome: {type: 'string'}, partita_iva: {type: 'string'}, telefono: {type: 'string'}, email: {type: 'string'}, note: {type: 'string'}}, required: ['fornitore']}},
  {name: 'modifica_documento', description: 'Prepara la correzione di un DDT (del fornitore o interno) o di una rettifica: nuove righe (sostituiscono tutte quelle di prima: ripeti anche quelle giuste), data, numero, note, trasporto. Le fatture non si modificano.',
    input_schema: {type: 'object', properties: {...AZ_DOC, nuove_righe: {...AZ_RIGHE, description: 'Tutte le righe come devono essere'}, nuova_data: AS_DATA, nuovo_numero: {type: 'string'}, note: {type: 'string'}, trasporto: {type: 'string'}}}},
  {name: 'archivia', description: 'Prepara l’archivio (o il ripristino) di un articolo, di un magazzino o di un’officina: non compare più nei moduli ma resta nei documenti. I cantieri invece si chiudono.',
    input_schema: {type: 'object', properties: {cosa: {type: 'string', enum: ['articolo', 'luogo']}, nome: {type: 'string'}, ripristina: {type: 'boolean'}}, required: ['cosa', 'nome']}},
  {name: 'elimina', description: 'Prepara l’eliminazione per sempre di un documento (non le fatture), di un articolo o di un luogo mai usati nei documenti, o di un fornitore senza documenti. Si conferma solo con il tasto rosso, mai a voce.',
    input_schema: {type: 'object', properties: {cosa: {type: 'string', enum: ['documento', 'articolo', 'luogo', 'fornitore']}, nome: {type: 'string', description: 'Per articolo, luogo e fornitore'}, ...AZ_DOC}, required: ['cosa']}},
  {name: 'modifica_impresa', description: 'Prepara le modifiche dei dati dell’impresa: nome, ragione sociale, partita IVA, sede, telefono, email, chi trasporta di solito (per i DDT interni), lettere davanti al numero dei DDT interni.',
    input_schema: {type: 'object', properties: {nome: {type: 'string'}, ragione_sociale: {type: 'string'}, partita_iva: {type: 'string'}, sede: {type: 'string'}, telefono: {type: 'string'}, email: {type: 'string'}, trasporto: {type: 'string'}, lettere_ddt: {type: 'string'}}}},
  {name: 'apri', description: 'Apre nell’app una sezione, un articolo, un cantiere o un altro luogo, un documento o un fornitore; con pdf_ddt prepara il pulsante per scaricare il PDF di un DDT interno. Non cambia i dati e non va confermato.',
    input_schema: {type: 'object', properties: {cosa: {type: 'string', enum: ['sezione', 'articolo', 'cantiere', 'luogo', 'documento', 'fornitore', 'pdf_ddt']},
      sezione: {type: 'string', enum: ['oggi', 'magazzino', 'cantieri', 'documenti', 'impostazioni']}, nome: {type: 'string'}, ...AZ_DOC}, required: ['cosa']}},
];

const AZI_FARE = {
  registra_ddt_interno: i => {
    const a = aziLuogo(i.a, 'a'), rr = aziRighe(i.righe);
    let da;
    if (String(i.da || '').trim()) da = aziLuogo(i.da, 'da');
    else {   // non detto: l'unico magazzino o officina, o l'unico dove c'è tutto il materiale
      const ls = luoghiMerce().filter(l => l.id !== a.id), pieni = ls.filter(l => rr.every(x => giac(l.id, x.a.id) >= x.qb - EPS));
      da = ls.length === 1 ? ls[0] : pieni.length === 1 ? pieni[0] : null;
      if (!da) throw aziNo('Da dove parte il materiale? Chiedilo.', {magazzini_e_officine: ls.map(l => l.nome)});
    }
    if (da.id === a.id) throw aziNo('Partenza e arrivo sono lo stesso luogo.');
    if (a.tipo === 'cantiere' && a.stato === 'chiuso') throw aziNo(`Il cantiere ${a.nome} è chiuso: per mandarci materiale va riaperto (modifica_luogo con riapri).`);
    const data = aziData(i.data);
    const numero = aziT(i.numero, 30) || ddtNumero(data);
    if ([...S.data.documenti.values()].some(d => d.tipo === 'trasferimento' && String(d.numero || '').trim() === numero)) throw aziNo(`Il DDT interno n. ${numero} c’è già: lascia che il numero lo dia l’app.`);
    const doc = {tipo: 'trasferimento', daId: da.id, aId: a.id, numero, data, trasporto: aziT(i.trasporto, 100) || cfg().vettore || 'Mittente, con mezzo proprio', note: aziT(i.note, 300), righe: rr.map(aziRiga), creato: Date.now()};
    const id = uid();
    return aziPronta({titolo: `${causale(doc)}: DDT interno n. ${numero}`, righe: [`Da ${da.nome} a ${a.nome}, ${aziGiorno(data)}`, ...rr.map(aziQ), a.tipo === 'cantiere' ? `Va sulla commessa${a.commessa ? ' ' + a.commessa : ''} di ${a.nome}` : da.tipo === 'cantiere' ? `Torna a credito della commessa di ${da.nome}` : ''],
      avvisi: aziOltre(da, rr), ops: [{col: 'documenti', id, doc}], pdf: id});
  },
  registra_carico: i => {
    const f = aziForn(i.fornitore), l = String(i.dove || '').trim() ? aziLuogo(i.dove, 'dove') : S.data.luoghi.get(primoMagazzino());
    if (!l) throw aziNo('Non c’è ancora un magazzino: crealo con nuovo_luogo, o di’ in quale cantiere è arrivata la merce.');
    if (l.tipo === 'cantiere' && l.stato === 'chiuso') throw aziNo(`Il cantiere ${l.nome} è chiuso: va riaperto prima (modifica_luogo con riapri).`);
    const data = aziData(i.data), numero = aziT(i.numero, 30), rr = aziRighe(i.righe, {prezzo: true});
    if (numero && [...S.data.documenti.values()].some(d => d.tipo === 'carico' && d.fornitoreId === f.id && feNum1(d.numero) === feNum1(numero) && String(d.data || '').slice(0, 4) === data.slice(0, 4)))
      throw aziNo(`Il DDT n. ${numero} di ${f.nome} è già registrato.`);
    const doc = {tipo: 'carico', fornitoreId: f.id, numero, data, luogoId: l.id, note: aziT(i.note, 300), righe: rr.map(x => ({...aziRiga(x), prezzo: x.prezzo, prezzoDa: x.prezzo == null ? null : 'mano'})), creato: Date.now()};
    return aziPronta({titolo: `Carico da ${f.nome}${numero ? `: DDT n. ${numero}` : ''}`, righe: [`${l.tipo === 'cantiere' ? `Arrivato direttamente in cantiere, ${l.nome}: va sulla commessa` : `Arrivato in ${l.nome}`}, ${aziGiorno(data)}`, ...rr.map(x => aziQ(x) + aziPrezzoTxt(x))],
      avvisi: [numero ? '' : 'Senza il numero del DDT: se c’è, aggiungilo, serve per abbinare la fattura.'], ops: [{col: 'documenti', id: uid(), doc}]});
  },
  registra_rettifica: i => {
    const motivo = ['inventario', 'rotto', 'perso', 'iniziale'].includes(i.motivo) ? i.motivo : '';
    if (!motivo) throw aziNo('Che cosa registri: inventario, rotto, perso o iniziale (merce già presente)?');
    const l = aziLuogo(i.dove, 'dove', {merce: true}), data = aziData(i.data), rr = aziRighe(i.righe, {prezzo: motivo === 'iniziale', zero: motivo === 'inventario'});
    const righe = [], testo = [], avvisi = [];
    for (const x of rr) {
      const g = giac(l.id, x.a.id), base = {id: uid(), articoloId: x.a.id, qDoc: x.q, uDoc: x.u};
      if (motivo === 'inventario') { const d = r6(x.qb - g); righe.push({...base, contato: x.qb, delta: d}); testo.push(`${x.a.nome}: contati ${fmtQ(x.qb, x.a.unita)}, in giacenza ${fmtQ(g, x.a.unita)}${Math.abs(d) < EPS ? ': torna' : d > 0 ? `: ${fmtQ(d, x.a.unita)} in più` : `: ${fmtQ(-d, x.a.unita)} in meno`}`); }
      else if (motivo === 'iniziale') { righe.push({...base, delta: x.qb, prezzo: x.prezzo}); testo.push(aziQ(x) + aziPrezzoTxt(x)); }
      else { righe.push({...base, delta: -x.qb}); testo.push(`Tolti ${aziQ(x)}`); if (x.qb > g + EPS) avvisi.push(`In ${l.nome} ci sono ${fmtQ(g, x.a.unita)} di ${x.a.nome}: la giacenza andrà sotto zero.`); }
    }
    const doc = {tipo: 'rettifica', luogoId: l.id, data, motivo, note: aziT(i.note, 300), righe, creato: Date.now()};
    return aziPronta({titolo: `${MOTIVI[motivo]} in ${l.nome}, ${aziGiorno(data)}`, righe: testo, avvisi, ops: [{col: 'documenti', id: uid(), doc}]});
  },
  nuovo_articolo: i => {
    const nome = aziNomeOk(aziT(i.nome, 80)); if (!nome) throw aziNo('Manca il nome dell’articolo.');
    if ([...S.data.articoli.values()].some(a => norm(a.nome) === norm(nome))) throw aziNo(`Esiste già un articolo «${nome}»: usa quello, o scegli un altro nome.`);
    const unita = aziU(i.unita);
    if (!unita || !UNITA[unita]) throw aziNo('In che unità si conta in magazzino? Per esempio sacchi, kg, metri, m², pezzi, bancali, barre.');
    const conv = aziConv([], i.conversioni, unita);
    const f = String(i.fornitore || '').trim() ? aziForn(i.fornitore) : null, sm = +i.scorta_minima > 0 ? r6(+i.scorta_minima) : 0;
    const doc = {nome, codice: aziT(i.codice, 30), categoria: catOk(i.categoria), unita, conv, scortaMin: sm, fornitoreId: f?.id || '', note: aziT(i.note, 300), archiviato: false, creato: Date.now()};
    return aziPronta({titolo: `Nuovo articolo: ${nome}`, righe: [`${catNome(doc.categoria)}, si conta in ${uLungo(unita)}`, ...conv.map(c => `1 ${uNome(c.u, 1)} = ${num(c.k)} ${uNome(unita, c.k)}`), doc.codice ? `Codice ${doc.codice}` : '', sm ? `Scorta minima ${fmtQ(sm, unita)}` : '', f ? `Fornitore abituale ${f.nome}` : ''],
      ops: [{col: 'articoli', id: uid(), doc}]});
  },
  modifica_articolo: i => {
    const a = aziArt(i.articolo, true), dopo = {...strip(a)};
    if (i.nuovo_nome != null && aziT(i.nuovo_nome, 80)) {
      dopo.nome = aziNomeOk(aziT(i.nuovo_nome, 80));
      if ([...S.data.articoli.values()].some(x => x.id !== a.id && norm(x.nome) === norm(dopo.nome))) throw aziNo(`Esiste già un articolo «${dopo.nome}».`);
    }
    if (i.codice != null) dopo.codice = aziT(i.codice, 30);
    if (i.categoria != null && CATE[i.categoria]) dopo.categoria = i.categoria;
    if (i.unita != null && String(i.unita).trim()) {
      const u = aziU(i.unita); if (!u || !UNITA[u]) throw aziNo('Unità non valida.');
      if (u !== a.unita) { if (usiArt(a.id)) throw aziNo(`L’unità di ${a.nome} non si cambia: è già nei documenti. Si può aggiungere una conversione.`); dopo.unita = u; dopo.conv = aziArr(a.conv).filter(c => c.u !== u); }
    }
    const togli = new Set(aziArr(i.togli_conversioni).map(aziU).filter(Boolean));
    dopo.conv = aziConv(aziArr(dopo.conv).filter(c => !togli.has(c.u)), i.conversioni, dopo.unita);
    if (i.scorta_minima != null) { const sm = +i.scorta_minima; if (!(sm >= 0)) throw aziNo('Scorta minima non valida.'); dopo.scortaMin = r6(sm); }
    if (i.fornitore != null) dopo.fornitoreId = String(i.fornitore).trim() ? aziForn(i.fornitore).id : '';
    if (i.note != null) dopo.note = aziT(i.note, 300);
    const convT = (c, x) => aziArr(c).map(y => `1 ${uNome(y.u, 1)} = ${num(y.k)} ${uNome(x.unita, y.k)}`).join(', ');
    const diff = aziDiff(strip(a), dopo, [['nome', 'Nome'], ['codice', 'Codice'], ['categoria', 'Categoria', catNome], ['unita', 'Si conta in', uLungo], ['conv', 'Conversioni', convT],
      ['scortaMin', 'Scorta minima', (v, x) => +v ? fmtQ(+v, x.unita) : ''], ['fornitoreId', 'Fornitore abituale', fornName], ['note', 'Note']]);
    if (!diff.length) throw aziNo('Non cambia niente: cosa va modificato?');
    return aziPronta({titolo: `Modifica ${a.nome}`, righe: diff, ops: [{col: 'articoli', id: a.id, doc: dopo}]});
  },
  nuovo_luogo: i => {
    const tipo = LUOGHI[i.tipo] ? i.tipo : 'cantiere', nome = aziNomeOk(aziT(i.nome, 80));
    if (!nome) throw aziNo('Manca il nome.');
    if ([...S.data.luoghi.values()].some(l => norm(l.nome) === norm(nome))) throw aziNo(`C’è già un luogo «${nome}».`);
    const c = tipo === 'cantiere', ap = c ? aziData(i.apertura) : '', b = c && +i.previsto_euro > 0 ? r2(i.previsto_euro) : null;
    const doc = {tipo, nome, indirizzo: aziT(i.indirizzo, 140), commessa: c ? aziT(i.commessa, 40) : '', cliente: c ? aziT(i.cliente, 100) : '', responsabile: c ? aziT(i.responsabile, 80) : '', apertura: ap, budget: b, note: aziT(i.note, 300), stato: 'aperto', creato: Date.now()};
    return aziPronta({titolo: `${c ? 'Nuovo cantiere' : `Nuovo ${tipo === 'officina' ? 'luogo: officina' : 'magazzino'}`}: ${nome}`, righe: [doc.indirizzo, doc.commessa ? `Commessa ${doc.commessa}` : '', doc.cliente ? `Cliente ${doc.cliente}` : '', doc.responsabile ? `Responsabile ${doc.responsabile}` : '', c ? `Aperto ${aziGiorno(ap)}` : '', b ? `Previsto per i materiali ${EUR0(b)}` : ''],
      ops: [{col: 'luoghi', id: uid(), doc}]});
  },
  modifica_luogo: i => {
    const l = aziLuogo(i.luogo, 'luogo'), dopo = {...strip(l)}, c = l.tipo === 'cantiere';
    if (i.nuovo_nome != null && aziT(i.nuovo_nome, 80)) { dopo.nome = aziNomeOk(aziT(i.nuovo_nome, 80)); if ([...S.data.luoghi.values()].some(x => x.id !== l.id && norm(x.nome) === norm(dopo.nome))) throw aziNo(`C’è già un luogo «${dopo.nome}».`); }
    if (i.indirizzo != null) dopo.indirizzo = aziT(i.indirizzo, 140);
    if (c) {
      if (i.commessa != null) dopo.commessa = aziT(i.commessa, 40);
      if (i.cliente != null) dopo.cliente = aziT(i.cliente, 100);
      if (i.responsabile != null) dopo.responsabile = aziT(i.responsabile, 80);
      if (i.apertura != null && i.apertura !== '') dopo.apertura = aziData(i.apertura);
      if (i.previsto_euro != null) dopo.budget = +i.previsto_euro > 0 ? r2(i.previsto_euro) : null;
      if (i.riapri) { if (l.stato !== 'chiuso') throw aziNo(`${l.nome} è già aperto.`); dopo.stato = 'aperto'; dopo.chiusura = ''; }
    }
    if (i.note != null) dopo.note = aziT(i.note, 300);
    const diff = aziDiff(strip(l), dopo, [['nome', 'Nome'], ['indirizzo', 'Indirizzo'], ['commessa', 'Commessa'], ['cliente', 'Cliente'], ['responsabile', 'Responsabile'], ['apertura', 'Aperto il', fmtD],
      ['budget', 'Previsto per i materiali', v => +v ? EUR0(+v) : ''], ['stato', 'Stato'], ['note', 'Note']]);
    if (!diff.length) throw aziNo('Non cambia niente: cosa va modificato?');
    return aziPronta({titolo: i.riapri ? `Riapri ${l.nome}` : `Modifica ${l.nome}`, righe: diff, ops: [{col: 'luoghi', id: l.id, doc: dopo}]});
  },
  chiudi_cantiere: i => {
    const l = aziLuogo(i.cantiere, 'cantiere', {tipo: 'cantiere'});
    if (l.stato === 'chiuso') throw aziNo(`${l.nome} è già chiuso.`);
    const data = aziData(i.data), avanzi = aziArr(i.avanzi).length ? aziRighe(i.avanzi) : [];
    const ops = [], righe = [], avvisi = [];
    if (avanzi.length) {
      const dove = String(i.rientro_a || '').trim() ? aziLuogo(i.rientro_a, 'a', {merce: true}) : S.data.luoghi.get(primoMagazzino());
      if (!dove) throw aziNo('Dove rientrano gli avanzi? Non c’è un magazzino.');
      const numero = ddtNumero(data), id = uid();
      ops.push({col: 'documenti', id, doc: {tipo: 'trasferimento', daId: l.id, aId: dove.id, numero, data, trasporto: cfg().vettore || 'Mittente, con mezzo proprio', note: 'Avanzi alla chiusura del cantiere.', righe: avanzi.map(aziRiga), creato: Date.now()}});
      righe.push(`Gli avanzi rientrano in ${dove.nome} con il DDT interno n. ${numero}:`, ...avanzi.map(aziQ));
      avvisi.push(...aziOltre(l, avanzi));
    } else righe.push('Senza avanzi: tutto il materiale arrivato è usato.');
    ops.push({col: 'luoghi', id: l.id, doc: {...strip(l), stato: 'chiuso', chiusura: data}});
    return aziPronta({titolo: `Chiudi il cantiere ${l.nome}, ${aziGiorno(data)}`, righe, avvisi, ops});
  },
  nuovo_fornitore: i => {
    const nome = aziT(i.nome, 120); if (!nome) throw aziNo('Manca il nome del fornitore.');
    if ([...S.data.fornitori.values()].some(f => norm(f.nome) === norm(nome))) throw aziNo(`Esiste già un fornitore «${nome}».`);
    const doc = {nome, piva: aziT(i.partita_iva, 20), telefono: aziT(i.telefono, 40), email: aziT(i.email, 120), note: aziT(i.note, 300), creato: Date.now()};
    return aziPronta({titolo: `Nuovo fornitore: ${nome}`, righe: [doc.piva ? `Partita IVA ${doc.piva}` : '', doc.telefono, doc.email], ops: [{col: 'fornitori', id: uid(), doc}]});
  },
  modifica_fornitore: i => {
    const f = aziForn(i.fornitore), dopo = {...strip(f)};
    if (i.nuovo_nome != null && aziT(i.nuovo_nome, 120)) { dopo.nome = aziT(i.nuovo_nome, 120); if ([...S.data.fornitori.values()].some(x => x.id !== f.id && norm(x.nome) === norm(dopo.nome))) throw aziNo(`Esiste già un fornitore «${dopo.nome}».`); }
    for (const [k, c, n] of [['partita_iva', 'piva', 20], ['telefono', 'telefono', 40], ['email', 'email', 120], ['note', 'note', 300]]) if (i[k] != null) dopo[c] = aziT(i[k], n);
    const diff = aziDiff(strip(f), dopo, [['nome', 'Nome'], ['piva', 'Partita IVA'], ['telefono', 'Telefono'], ['email', 'Email'], ['note', 'Note']]);
    if (!diff.length) throw aziNo('Non cambia niente: cosa va modificato?');
    return aziPronta({titolo: `Modifica ${f.nome}`, righe: diff, ops: [{col: 'fornitori', id: f.id, doc: dopo}]});
  },
  modifica_documento: i => {
    const d = aziDoc(i, {modificabile: true}), dopo = {...strip(d)}, righe = [], avvisi = [];
    if (!mioDoc(d)) throw aziNo('Questo documento lo corregge chi l’ha registrato, o la direzione.');
    if (i.nuova_data != null && i.nuova_data !== '') dopo.data = aziData(i.nuova_data);
    if (i.nuovo_numero != null && aziT(i.nuovo_numero, 30)) {
      dopo.numero = aziT(i.nuovo_numero, 30);
      if (d.tipo === 'trasferimento' && [...S.data.documenti.values()].some(x => x.id !== d.id && x.tipo === 'trasferimento' && String(x.numero || '').trim() === dopo.numero)) throw aziNo(`Il DDT interno n. ${dopo.numero} c’è già.`);
    }
    if (i.note != null) dopo.note = aziT(i.note, 300);
    if (i.trasporto != null && d.tipo === 'trasferimento') dopo.trasporto = aziT(i.trasporto, 100);
    if (aziArr(i.nuove_righe).length) {
      if (d.tipo === 'carico' && d.fatturaId && S.data.documenti.has(d.fatturaId)) throw aziNo(`Questo DDT è già nella ${docName(S.data.documenti.get(d.fatturaId)).toLowerCase()}: le righe si correggono dalla fattura, nell’app.`);
      const rr = aziRighe(i.nuove_righe, {prezzo: d.tipo === 'carico' || d.motivo === 'iniziale', zero: d.motivo === 'inventario'});
      const prima = new Map(); for (const r of d.righe || []) prima.set(r.articoloId, r6((prima.get(r.articoloId) || 0) + (d.tipo === 'rettifica' ? +r.delta || 0 : +r.qta || 0)));
      if (d.tipo === 'carico' && !vedeSoldi()) dopo.righe = rr.map(x => { const v = (d.righe || []).find(r => r.articoloId === x.a.id && haPrezzo(r)); return {...aziRiga(x), prezzo: v ? v.prezzo : null, prezzoDa: v ? v.prezzoDa || 'mano' : null}; });   // chi non vede i prezzi non li perde
      else if (d.tipo === 'carico') dopo.righe = rr.map(x => ({...aziRiga(x), prezzo: x.prezzo, prezzoDa: x.prezzo == null ? null : 'mano'}));
      else if (d.tipo === 'trasferimento') { dopo.righe = rr.map(aziRiga); avvisi.push(...aziOltre(S.data.luoghi.get(d.daId), rr, prima)); }
      else dopo.righe = rr.map(x => {
        const g = r6(giac(d.luogoId, x.a.id) - (prima.get(x.a.id) || 0)), base = {id: uid(), articoloId: x.a.id, qDoc: x.q, uDoc: x.u};
        return d.motivo === 'inventario' ? {...base, contato: x.qb, delta: r6(x.qb - g)} : d.motivo === 'iniziale' ? {...base, delta: x.qb, prezzo: x.prezzo} : {...base, delta: -x.qb};
      });
      righe.push('Le righe diventano:', ...rr.map(x => aziQ(x) + aziPrezzoTxt(x)));
    }
    const diff = aziDiff(strip(d), dopo, [['data', 'Data', fmtD], ['numero', 'Numero'], ['trasporto', 'Trasporto'], ['note', 'Note']]);
    if (!diff.length && !righe.length) throw aziNo('Non cambia niente: cosa va corretto?');
    return aziPronta({titolo: `Correggi ${docName(d)}`, righe: [...diff, ...righe], avvisi, ops: [{col: 'documenti', id: d.id, doc: dopo}], pdf: d.tipo === 'trasferimento' ? d.id : ''});
  },
  archivia: i => {
    const rip = !!i.ripristina;
    if (i.cosa === 'articolo') {
      const a = aziArt(i.nome, true);
      if (!!a.archiviato === !rip) throw aziNo(`${a.nome} è già ${rip ? 'in uso' : 'archiviato'}.`);
      return aziPronta({titolo: `${rip ? 'Ripristina' : 'Archivia'} l’articolo ${a.nome}`, righe: [rip ? 'Torna nei moduli e nel magazzino' : 'Non compare più nei moduli; resta nei documenti'], ops: [{col: 'articoli', id: a.id, doc: {...strip(a), archiviato: !rip}}]});
    }
    if (i.cosa !== 'luogo') throw aziNo('Cosa archiviare: articolo o luogo (magazzino o officina).');
    const l = aziTrovato(assTrova([...S.data.luoghi.values()], i.nome), 'luogo', i.nome);
    if (l.tipo === 'cantiere') throw aziNo('I cantieri non si archiviano: si chiudono, con chiudi_cantiere.');
    if (!!l.archiviato === !rip) throw aziNo(`${l.nome} è già ${rip ? 'in uso' : 'archiviato'}.`);
    const avvisi = !rip && [...(drv().stock.get(l.id) || new Map()).values()].some(q => Math.abs(q) > EPS) ? [`In ${l.nome} c’è ancora merce: prima trasferiscila, o la giacenza resta lì nascosta.`] : [];
    return aziPronta({titolo: `${rip ? 'Ripristina' : 'Archivia'} ${l.nome}`, righe: [rip ? 'Torna nei moduli' : 'Non compare più nei moduli; resta nei documenti'], avvisi, ops: [{col: 'luoghi', id: l.id, doc: {...strip(l), archiviato: !rip}}]});
  },
  elimina: i => {
    if (i.cosa === 'documento') {
      const d = aziDoc(i);
      if (d.tipo === 'fattura') throw aziNo('Le fatture si eliminano dall’app (Documenti → la fattura → ⋮ → Elimina): i DDT abbinati tornano senza prezzi.');
      if (d.tipo === 'carico' && d.fatturaId && S.data.documenti.has(d.fatturaId)) throw aziNo(`Questo DDT è nella ${docName(S.data.documenti.get(d.fatturaId)).toLowerCase()}: se va rifatto, prima si elimina la fattura, nell’app.`);
      return aziPronta({titolo: `Elimina ${docName(d)}`, righe: [docSub(d), 'Giacenze e costi dei cantieri tornano come se non ci fosse'], elimina: true, ops: [{col: 'documenti', id: d.id, doc: null}]});
    }
    if (i.cosa === 'articolo') {
      const a = aziArt(i.nome, true), n = usiArt(a.id);
      if (n) throw aziNo(`${a.nome} è in ${n === 1 ? 'un documento' : n + ' documenti'}: non si elimina. Si può archiviare (archivia).`);
      return aziPronta({titolo: `Elimina l’articolo ${a.nome}`, righe: ['Non è in nessun documento'], elimina: true, ops: [{col: 'articoli', id: a.id, doc: null}]});
    }
    if (i.cosa === 'fornitore') {
      const f = aziForn(i.nome || i.fornitore), n = [...S.data.documenti.values()].filter(d => d.fornitoreId === f.id).length;
      if (n) throw aziNo(`${f.nome} ha ${n === 1 ? 'un documento' : n + ' documenti'}: non si elimina.`);
      return aziPronta({titolo: `Elimina il fornitore ${f.nome}`, righe: ['Non ha documenti'], elimina: true, ops: [{col: 'fornitori', id: f.id, doc: null}]});
    }
    if (i.cosa === 'luogo') {
      const l = aziTrovato(assTrova([...S.data.luoghi.values()], i.nome || i.luogo), 'luogo', i.nome || i.luogo);
      if (usiLuogo(l.id)) throw aziNo(`${l.nome} è in qualche documento: non si elimina.${l.tipo === 'cantiere' ? ' Si può chiudere.' : ' Si può archiviare.'}`);
      return aziPronta({titolo: `Elimina ${l.nome}`, righe: [`${LUOGHI[l.tipo][0]} mai usato nei documenti`], elimina: true, ops: [{col: 'luoghi', id: l.id, doc: null}]});
    }
    throw aziNo('Cosa eliminare: documento, articolo, luogo o fornitore.');
  },
  modifica_impresa: i => {
    const prima = S.data.impostazioni.get('generale'), c = cfg(), dopo = {...(prima ? strip(prima) : {})};
    for (const [k, campo, n] of [['nome', 'nome', 80], ['ragione_sociale', 'ragione', 120], ['partita_iva', 'piva', 20], ['sede', 'indirizzo', 140], ['telefono', 'telefono', 40], ['email', 'email', 120], ['trasporto', 'vettore', 100], ['lettere_ddt', 'ddtPre', 8]])
      if (i[k] != null) dopo[campo] = aziT(i[k], n);
    const base = {nome: c.nome, ragione: c.ragione, piva: c.piva, indirizzo: c.indirizzo, telefono: c.telefono, email: c.email, vettore: c.vettore, ddtPre: c.ddtPre};
    const diff = aziDiff(base, {...base, ...dopo}, [['nome', 'Nome'], ['ragione', 'Ragione sociale'], ['piva', 'Partita IVA'], ['indirizzo', 'Sede'], ['telefono', 'Telefono'], ['email', 'Email'], ['vettore', 'Trasporto di solito'], ['ddtPre', 'Lettere davanti al numero dei DDT interni']]);
    if (!diff.length) throw aziNo('Non cambia niente: cosa va modificato?');
    if (dopo.nome && !dopo.registrato && !countSample()) dopo.registrato = Date.now();
    return aziPronta({titolo: 'Dati dell’impresa', righe: diff, ops: [{col: 'impostazioni', id: 'generale', doc: dopo}]});
  },
  apri: i => {
    const a = aziApri(i);
    return a.pdf ? {dati: {pronto: true, nota: 'Il pulsante per scaricare il PDF è sotto la risposta.'}, azione: {pdf: a}} : {dati: {aperto: a.etichetta}, azione: {apri: a}};
  },
};
AZI_FARE.apri.libero = true;   // aprire si può anche in sola lettura
function aziConv(base, xs, unita) {   // conversioni: quelle di prima, con le nuove aggiunte o corrette
  const out = aziArr(base).map(c => ({u: c.u, k: +c.k}));
  for (const c of aziArr(xs)) {
    const u = aziU(c?.unita), k = +c?.quante;
    if (!u) throw aziNo(`Unità «${aziT(c?.unita, 20)}» non riconosciuta.`);
    if (u === unita || u === QUINTALE || (unita === 'kg' && u === 't') || (unita === 't' && u === 'kg')) continue;   // quelle fisse si convertono da sole
    if (!(k > 0)) throw aziNo(`Quanti ${uNome(unita)} fa 1 ${uNome(u, 1)}?`);
    const j = out.findIndex(x => x.u === u); if (j >= 0) out[j].k = r6(k); else out.push({u, k: r6(k)});
  }
  return out;
}
function aziApri(i) {
  const sez = {oggi: 'Oggi', magazzino: 'Magazzino', cantieri: 'Cantieri', documenti: 'Documenti', impostazioni: 'Impostazioni'};
  if (i.cosa === 'sezione') { if (!sez[i.sezione]) throw aziNo('Quale sezione: oggi, magazzino, cantieri, documenti o impostazioni?'); return {k: 'sez', id: i.sezione, etichetta: sez[i.sezione]}; }
  if (i.cosa === 'articolo') { const a = aziArt(i.nome, true); return {k: 'art', id: a.id, etichetta: a.nome}; }
  if (i.cosa === 'cantiere' || i.cosa === 'luogo') { const l = aziLuogo(i.nome || i.luogo, 'luogo', i.cosa === 'cantiere' ? {tipo: 'cantiere'} : {}); return {k: l.tipo === 'cantiere' ? 'cant' : 'luogo', id: l.id, etichetta: l.nome}; }
  if (i.cosa === 'fornitore') { const f = aziForn(i.nome || i.fornitore); return {k: 'forn', id: f.id, etichetta: f.nome}; }
  if (i.cosa === 'documento' || i.cosa === 'pdf_ddt') {
    const d = aziDoc(i.cosa === 'pdf_ddt' ? {...i, tipo: 'ddt_interno'} : i);
    if (i.cosa === 'pdf_ddt') return {pdf: true, id: d.id, etichetta: `PDF del ${docName(d)}`};
    return {k: 'doc', id: d.id, etichetta: docName(d)};
  }
  throw aziNo('Cosa aprire: sezione, articolo, cantiere, luogo, documento, fornitore o pdf_ddt.');
}
function aziApriEsegui(a) {
  if (!a) return;
  if (a.k === 'sez') { while (stack.length) closeSheet(); if (route() !== a.id) location.hash = a.id; return; }
  if (a.k === 'art' && S.data.articoli.has(a.id)) sheetArticolo(a.id);
  else if (a.k === 'cant' && S.data.luoghi.has(a.id)) sheetCantiere(a.id);
  else if (a.k === 'luogo' && S.data.luoghi.has(a.id)) formLuogo(a.id);
  else if (a.k === 'doc' && S.data.documenti.has(a.id)) sheetDocumento(a.id);
  else if (a.k === 'forn' && S.data.fornitori.has(a.id)) formFornitore(a.id);
}

/* --- lo strumento chiamato: gli errori detti a Claude, mai un'eccezione --- */
function aziFai(nome, input) {
  const h = AZI_FARE[nome]; if (!h) return null;
  if (S.ro && !h.libero) return {dati: {errore: S.roServizio ? (daAttivare() ? 'L’app è in sola lettura finché non si attiva il servizio: dillo alla persona (Impostazioni → Il servizio).' : 'L’app è in sola lettura: il servizio è sospeso. Dillo alla persona: i dettagli sono in Oggi.') : 'L’app è in sola lettura: non si può cambiare niente.'}};
  try { return h(input && typeof input === 'object' ? input : {}); }
  catch (e) { if (e?.dati) return e; console.error(e); return {dati: {errore: 'Non è riuscito: riprova o chiedi in un altro modo.'}}; }
}

/* ---------- le proposte nella chat: Conferma, Lascia stare, Annulla, Elimina per sempre ---------- */
const aziFirma = p => JSON.stringify([p.titolo, p.righe, p.avvisi]);
const aziIds = (v, elim) => aziArr(v?.prop).filter(i => AS.prop[i] && !!AS.prop[i].elimina === !!elim);
/* le operazioni delle proposte ancora da confermare di una risposta: quelle che le proposte dopo devono già vedere */
const aziInSospeso = v => aziIds(v).map(i => AS.prop[i]).filter(p => p.stato === 'attesa').flatMap(p => p.ops);
async function aziApplica(ops) {   // una dopo l'altra, con la copia di prima; se una non riesce, si torna indietro
  const undo = [];
  for (const o of ops) {
    const prima = S.data[o.col].get(o.id);
    const ok = o.doc ? await put(o.col, o.id, o.doc, true) : await del(o.col, o.id, true);
    if (!ok) { await aziRipristina(undo); return null; }
    const dopo = S.data[o.col].get(o.id);
    undo.push({col: o.col, id: o.id, prima: prima ? strip(prima) : null, dopo: dopo ? strip(dopo) : null});
  }
  return undo;
}
async function aziRipristina(undo) {
  let ok = true;
  for (const u of [...undo].reverse()) ok = (u.prima ? await put(u.col, u.id, u.prima, true) : await del(u.col, u.id, true)) && ok;
  return ok;
}
/* si può annullare se nessuno ha toccato quello che si è scritto, e se quello che si è creato non è già usato altrove */
function aziSiAnnulla(undo) {
  const ultima = new Map(), prima = new Map();
  for (const u of undo) { const k = `${u.col}:${u.id}`; ultima.set(k, u); if (!prima.has(k)) prima.set(k, u); }
  const via = new Set([...prima].filter(([, u]) => !u.prima).map(([k]) => k));
  const docFuori = ok => [...S.data.documenti.values()].some(d => !via.has(`documenti:${d.id}`) && ok(d));
  for (const [k, u] of ultima) {
    const ora = S.data[u.col].get(u.id);
    if (u.dopo ? !ora || JSON.stringify(strip(ora)) !== JSON.stringify(u.dopo) : ora) return 'nel frattempo questi dati sono stati cambiati';
    if (!via.has(k) || !u.dopo) continue;
    if (u.col === 'articoli' && docFuori(d => aziArr(d.righe).some(r => r.articoloId === u.id))) return 'l’articolo è già in un altro documento';
    if (u.col === 'fornitori' && docFuori(d => d.fornitoreId === u.id)) return 'il fornitore ha già altri documenti';
    if (u.col === 'luoghi' && docFuori(d => luogoDi(d).includes(u.id))) return 'il luogo è già in altri documenti';
    if (u.col === 'documenti' && u.dopo.tipo === 'carico' && S.data.documenti.get(u.id)?.fatturaId) return 'il DDT è già in una fattura';
  }
  return '';
}
/* Conferma: le proposte (non eliminazioni) di una risposta, tutte o niente. Ognuna si rifà sui dati di adesso, con le
   precedenti già scritte, e si scrive; se una è cambiata o non riesce, si torna indietro. Torna 'fatto', 'cambiata' o '' */
async function aziConferma(vi) {
  const ids = aziIds(AS.vista[vi]).filter(i => ['attesa', 'errore'].includes(AS.prop[i].stato));
  if (!ids.length || AZI.lavora || !guard()) return '';
  AZI.lavora = true;
  const fatti = [], indietro = async () => { for (const f of [...fatti].reverse()) await aziRipristina(f.u); };
  const tutte = stato => { for (const i of ids) Object.assign(AS.prop[i], stato); assDipingi(); };
  try {
    for (const i of ids) {
      const p = AS.prop[i], x = aziFai(p.strumento, p.input);
      if (!x?.proposta) { await indietro(); tutte({stato: 'errore', errore: `Non si può più fare: ${x?.dati?.errore || 'i dati sono cambiati'}`}); return ''; }
      if (aziFirma(x.proposta) !== aziFirma(p)) { await indietro(); Object.assign(p, x.proposta, {cambiata: true}); tutte({stato: 'attesa', errore: ''}); return 'cambiata'; }
      const u = await aziApplica(x.proposta.ops);
      if (!u) { await indietro(); tutte({stato: 'errore', errore: 'Non si è salvato: riprova.'}); return ''; }
      fatti.push({i, prop: x.proposta, u});
    }
    for (const f of fatti) Object.assign(AS.prop[f.i], f.prop, {stato: 'fatta', undo: f.u, errore: '', cambiata: false});
    AS.note.push(`confermato e fatto: ${ids.map(i => AS.prop[i].titolo).join('; ')}`);
    buzz(); assDipingi(); return 'fatto';
  } finally { AZI.lavora = false; }
}
/* Elimina per sempre: una proposta alla volta, solo dal tasto rosso */
async function aziElimina(pi) {
  const p = AS.prop[pi];
  if (!p?.elimina || !['attesa', 'errore'].includes(p.stato) || AZI.lavora || !guard()) return '';
  AZI.lavora = true;
  try {
    const x = aziFai(p.strumento, p.input);
    if (!x?.proposta) { Object.assign(p, {stato: 'errore', errore: `Non si può più eliminare: ${x?.dati?.errore || 'i dati sono cambiati'}`}); assDipingi(); return ''; }
    if (aziFirma(x.proposta) !== aziFirma(p)) { Object.assign(p, x.proposta, {stato: 'attesa', cambiata: true, errore: ''}); assDipingi(); return 'cambiata'; }
    const u = await aziApplica(x.proposta.ops);
    if (!u) { Object.assign(p, {stato: 'errore', errore: 'Non si è eliminato: riprova.'}); assDipingi(); return ''; }
    Object.assign(p, x.proposta, {stato: 'fatta', undo: u, errore: '', cambiata: false});
    AS.note.push(`eliminato per sempre: ${p.titolo}`);
    buzz(); assDipingi(); return 'fatto';
  } finally { AZI.lavora = false; }
}
function aziLascia(vi, pi) {   // senza pi: tutte quelle in attesa della risposta
  const ids = pi != null ? [pi] : aziArr(AS.vista[vi]?.prop);
  const via = ids.filter(i => ['attesa', 'errore'].includes(AS.prop[i]?.stato));
  if (!via.length) return false;
  for (const i of via) Object.assign(AS.prop[i], {stato: 'scartata', errore: ''});
  AS.note.push(`non confermato: ${via.map(i => AS.prop[i].titolo).join('; ')}`);
  assDipingi(); return true;
}
/* Annulla: le proposte fatte di una risposta (o l'eliminazione pi), all'indietro */
async function aziAnnulla(vi, pi) {
  const ids = (pi != null ? [pi] : aziIds(AS.vista[vi])).filter(i => AS.prop[i]?.stato === 'fatta' && AS.prop[i].undo);
  if (!ids.length || AZI.lavora || !guard()) return false;
  const no = aziSiAnnulla(ids.flatMap(i => AS.prop[i].undo));
  if (no) { toast(`Non si può annullare: ${no}. Correggi a mano.`, true); return false; }
  AZI.lavora = true;
  try {
    let ok = true;
    for (const i of [...ids].reverse()) ok = (await aziRipristina(AS.prop[i].undo)) && ok;
    if (!ok) { toast('Annullare non è riuscito del tutto: controlla i dati.', true); return false; }
    for (const i of ids) Object.assign(AS.prop[i], {stato: 'annullata', undo: null});
    AS.note.push(`annullato (i dati sono tornati com’erano): ${ids.map(i => AS.prop[i].titolo).join('; ')}`);
    assDipingi(); return true;
  } finally { AZI.lavora = false; }
}
/* le proposte ancora da confermare: nell'ultima risposta che ne ha */
function aziInAttesa() {
  for (let vi = AS.vista.length - 1; vi >= 0; vi--) {
    const v = AS.vista[vi]; if (!v?.prop?.length) continue;
    const ns = aziIds(v).filter(i => ['attesa', 'errore'].includes(AS.prop[i].stato)), elim = aziIds(v, true).filter(i => ['attesa', 'errore'].includes(AS.prop[i].stato));
    if (ns.length || elim.length) return {vi, norm: ns, elim};
  }
  return null;
}
function aziUltimaFatta() {   // l'ultima risposta con proposte fatte che si possono annullare
  for (let vi = AS.vista.length - 1; vi >= 0; vi--) {
    const v = AS.vista[vi]; if (!v?.prop?.length) continue;
    if (aziArr(v.prop).some(i => AS.prop[i]?.stato === 'fatta' && AS.prop[i].undo)) return vi;
  }
  return -1;
}

/* --- le carte nella chat --- */
const AZI_TESTA = {attesa: 'Da confermare', fatta: 'Fatto', annullata: 'Annullato: i dati sono tornati com’erano', scartata: 'Non confermato', errore: 'Non è riuscito'};
const aziCarta = p => `<div class="ass-prop-x"><b>${esc(p.titolo)}</b>${p.righe.length ? `<ul>${p.righe.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}${p.avvisi.map(a => `<p class="note warn">${IC.alert}<span>${esc(a)}</span></p>`).join('')}</div>`;
function aziCarte(v, vi) {
  // finché Claude scrive ancora la risposta i pulsanti sono spenti: le proposte di una risposta si confermano tutte insieme
  let h = '';
  const ns = aziIds(v), spento = AS.busy ? ' disabled' : '';
  if (ns.length) {
    const ps = ns.map(i => AS.prop[i]), st = ps[0].stato, cambiata = ps.some(p => p.cambiata), err = ps.find(p => p.errore)?.errore;
    const testa = st === 'attesa' && cambiata ? 'I dati sono cambiati nel frattempo: controlla e conferma' : AZI_TESTA[st];
    const pdf = st === 'fatta' ? ps.map(p => p.pdf).filter(id => id && S.data.documenti.has(id)) : [];
    const az = st === 'attesa' || st === 'errore'
      ? `<button type="button" class="btn pri" data-act="ass-conferma" data-v="${vi}"${spento}>${IC.check}Conferma</button><button type="button" class="btn" data-act="ass-lascia" data-v="${vi}"${spento}>Lascia stare</button>`
      : st === 'fatta' ? `${pdf.map(id => `<button type="button" class="btn" data-act="ass-pdf" data-id="${esc(id)}">${IC.down}Scarica il PDF</button>`).join('')}${ps.every(p => p.undo) ? `<button type="button" class="btn" data-act="ass-annulla" data-v="${vi}">Annulla</button>` : ''}` : '';
    h += `<div class="ass-prop s-${st}" role="group" aria-label="${esc(testa)}"><p class="ass-prop-h">${st === 'fatta' ? IC.check : ''}<span>${esc(testa)}</span></p>${ps.map(aziCarta).join('')}${err ? `<p class="err">${esc(err)}</p>` : ''}${az ? `<div class="ass-prop-az">${az}</div>` : ''}</div>`;
  }
  for (const i of aziIds(v, true)) {
    const p = AS.prop[i], st = p.stato;
    const testa = st === 'attesa' ? (p.cambiata ? 'I dati sono cambiati: controlla prima di eliminare' : 'Eliminare per sempre?') : st === 'fatta' ? 'Eliminato' : st === 'annullata' ? 'Ripristinato: non è più eliminato' : AZI_TESTA[st];
    const az = st === 'attesa' || st === 'errore' ? `<button type="button" class="btn dan" data-act="ass-elimina" data-p="${i}"${spento}>${IC.trash}Elimina per sempre</button><button type="button" class="btn" data-act="ass-lascia" data-v="${vi}" data-p="${i}"${spento}>Lascia stare</button>`
      : st === 'fatta' && p.undo ? `<button type="button" class="btn" data-act="ass-annulla" data-v="${vi}" data-p="${i}">Annulla</button>` : '';
    h += `<div class="ass-prop del s-${st}" role="group" aria-label="${esc(testa)}"><p class="ass-prop-h">${st === 'attesa' || st === 'errore' ? IC.trash : st === 'fatta' ? IC.check : ''}<span>${esc(testa)}</span></p>${aziCarta(p)}${p.errore ? `<p class="err">${esc(p.errore)}</p>` : ''}${az ? `<div class="ass-prop-az">${az}</div>` : ''}</div>`;
  }
  for (const a of aziArr(v.azioni)) {
    if (a.pdf && S.data.documenti.has(a.pdf.id)) h += `<div class="ass-mod">${IC.down}<span>${esc(a.pdf.etichetta)}</span><button type="button" class="btn sm pri" data-act="ass-pdf" data-id="${esc(a.pdf.id)}">Scarica</button></div>`;
    else if (a.apri) h += `<div class="ass-mod">${IC.info}<span>Aperto: ${esc(a.apri.etichetta)}</span><button type="button" class="btn sm" data-act="ass-riapri" data-v="${vi}">Riapri</button></div>`;
  }
  return h;
}
