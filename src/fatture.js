/* ---------- fatture elettroniche: importarle e controllarle con i DDT ----------
   La fattura (di solito differita, a fine mese) cita i DDT che paga. L'app li cerca fra quelli registrati dello stesso
   fornitore e confronta, articolo per articolo, quanto è fatturato con quanto è arrivato, e il prezzo con l'ultimo pagato.
   Importandola, i DDT prendono i prezzi veri (fino a lì erano provvisori) e la fattura resta con il suo esito: torna,
   oppure da controllare con quello che non torna e quanto si pagherebbe in più. Un DDT citato che nell'app non c'è
   (consegnato in cantiere e mai registrato) si registra lì, dove dici tu; se non è arrivato, la fattura si contesta.
   Ogni fornitore ricorda come si leggono le sue righe: codice o descrizione → articolo e conversione. */
const FE_NOMERCE = /^(trasporto|trasp|spese|spesa|contributo|contrib|imball|cauzion|nolo|noleggio|bancale a rendere|pallet a rendere|consegna|sconto|arrotondamento)/;
function feU(um) {
  const u = String(um || '').trim().toUpperCase().replace(/[.\s]/g, '');
  if (!u) return '';
  if (/^(KG|KGM|KGS|KILO|KILI|CHILI|CHILOGRAMMI?)$/.test(u)) return 'kg';
  if (/^(T|TN|TON|TONN|TONNELLATE?)$/.test(u)) return 't';
  if (/^(Q|QL|QLI|QT|QUINTALI?)$/.test(u)) return QUINTALE;
  if (/^(M|MT|MTL|ML|MTR|METRI?|METROLINEARE)$/.test(u)) return 'm';   // in edilizia ML è il metro lineare
  if (/^(M2|MQ|MTQ|METRIQUADRI|METROQUADRO)$/.test(u)) return 'm2';
  if (/^(M3|MC|MTC|METRICUBI|METROCUBO)$/.test(u)) return 'm3';
  if (/^(L|LT|LTR|LITRI?)$/.test(u)) return 'l';
  if (/^(SC|SAC|SACCO|SACCHI)$/.test(u)) return 'sacco';
  if (/^(BAN|BANC|BANCALI?|PALLET|PLT|PAL|EPAL)$/.test(u)) return 'bancale';
  if (/^(RT|ROT|ROTOLI?)$/.test(u)) return 'rotolo';
  if (/^(BR|BAR|BARRE?)$/.test(u)) return 'barra';
  if (/^(CF|CONF|CONFEZIONI?|SCATOLE?|SCAT|CT|CARTONI?)$/.test(u)) return 'conf';
  if (/^(PZ|PEZZI|PEZZO|NR|N|NUM|NUMERO|PC|PCS|UN|U|CAD|CADAUNO)$/.test(u)) return 'pz';
  return '';
}
// quante unità di magazzino per un'unità della fattura; sure se l'articolo lo sa per certo
function feFatt(r, a) {
  if (!a) return {k: NaN, sure: false};
  const u = feU(r.um), parole = !UNITA[a.unita]?.[2];   // sacchi, barre, rotoli: si contano uno per uno
  if (u) { const k = fattore(a, u); if (k > 0) return {k, sure: true}; if (u === 'pz' && parole) return {k: 1, sure: false}; }
  else if (parole || a.unita === 'pz') return {k: 1, sure: false};
  return {k: NaN, sure: false};
}
const feSenzaRif = s => String(s || '').replace(/\b(LOT(TO)?|SCAD\w*|DDT|D\.D\.T\.)\b[\s:.]*[\w/.-]*/gi, ' ');
const feKey = r => r.codice ? 'c:' + feNorm(r.codice) : 'd:' + feNorm(feSenzaRif(r.descr)).slice(0, 90);
const FE_STOP = new Set(['per', 'con', 'del', 'della', 'delle', 'dei', 'allo', 'alla', 'alle', 'agli', 'nel', 'nella', 'senza', 'tipo', 'sacchi', 'sacco', 'kg']);
function feGuess(r, fid) {
  const cod = feNorm(r.codice);
  if (cod) { const c = [...S.data.articoli.values()].find(a => !a.archiviato && a.codice && feNorm(a.codice) === cod); if (c) return c; }
  const words = feNorm(r.descr).split(' ').filter(w => w.length > 2);
  let best = null, score = 0, tie = false;
  for (const a of S.data.articoli.values()) {
    if (a.archiviato) continue;
    const aw = feNorm(a.nome).split(' ').filter(w => w.length > 2 && !FE_STOP.has(w));
    if (!aw.length || !aw.every(w => words.some(x => x === w || (w.length > 4 && x.length > 4 && (x.startsWith(w.slice(0, 5)) || w.startsWith(x.slice(0, 5))))))) continue;
    const sc = aw.length * 10 + (a.fornitoreId && a.fornitoreId === fid ? 5 : 0);
    if (sc > score) { best = a; score = sc; tie = false; } else if (sc === score) tie = true;
  }
  return tie ? null : best;
}
function feFornOf(f) {
  const pv = fePiva(f.forn.piva), nm = feNome(f.forn.nome), fs = [...S.data.fornitori.values()];
  return (pv && fs.find(x => fePiva(x.piva) === pv)?.id) || (nm && fs.find(x => feNome(x.nome) === nm)?.id) || null;
}
const feGia = (f, fid) => !!fid && [...S.data.documenti.values()].some(d => d.tipo === 'fattura' && d.fornitoreId === fid && feNum1(d.numero) === feNum1(f.numero) && (!f.data || d.data === f.data));
const feIntestata = f => { const mia = fePiva(cfg().piva), sua = fePiva(f.cliente?.piva); return mia && sua ? mia === sua : null; };
// «DDT n. 1452 del 04/11/2026» scritto in una riga della fattura
function feDdtDescr(s) {
  const m = String(s || '').match(/\bD\.?\s?D\.?\s?T\.?\s*(?:N(?:R|UM|O)?\.?\s*°?\s*)?(\d[\w/-]*)\s*(?:DEL|DD|DATA|-)?\s*(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})?/i);
  return m ? {numero: m[1].replace(/[/-]$/, ''), data: m[2] ? feData(m[2]) : ''} : null;
}
const prezzoPrima = (aid, iso) => { const s = drv().prices.get(aid) || []; let v = null; for (const x of s) { if (x.date < iso) v = x; else break; } return v; };

/* --- il piano: righe abbinate, DDT trovati e mancanti, quello che non torna. e.sc tiene le scelte fatte a mano --- */
function fePiano(e) {
  const f = e.f, fid = feFornOf(f), sc = e.sc ||= {righe: {}, dest: {}, collega: null};
  const ab = (fid && S.data.fornitori.get(fid)?.abbinamenti) || {};
  const righe = f.righe.map((r, i) => {
    const key = feKey(r), m = ab[key], s = sc.righe[i];
    const merce = !['SC', 'PR', 'AB', 'AC'].includes(r.tipoCP) && (f.sempl || r.qta > 0) && !FE_NOMERCE.test(feNorm(r.descr));
    let a = '', k = NaN, skip = !merce, sure = false, guess = false;
    if (s) { skip = !!s.skip; a = s.a || ''; k = +s.f; sure = true; }
    else if (m?.skip) { skip = true; sure = true; }
    else if (m && S.data.articoli.has(m.a) && merce) { a = m.a; k = +m.f; sure = true; }
    else if (merce) { const g = feGuess(r, fid); if (g) { a = g.id; guess = true; } }
    const art = S.data.articoli.get(a);
    if (art && !(k > 0)) { const x = feFatt(r, art); k = x.k; if (!x.sure) sure = false; }
    const qta = r.qta > 0 ? r.qta : f.sempl && art ? 1 : 0;
    const qb = !skip && art && k > 0 ? r6(qta * k) : 0;
    const imp = r.totale != null ? r.totale : r.prezzo != null && r.qta != null ? r.prezzo * r.qta : null;
    const pu = !skip && qb > 0 && imp != null ? imp / qb : null;   // prezzo per unità di magazzino, sconti compresi
    return {i, r, key, a, art, k, skip, sure: sure && !guess, guess, qb, pu, imp, aperta: !skip && (!art || !(k > 0))};
  });
  // i DDT citati: dai dati del documento (con le righe a cui si riferiscono) e dalle descrizioni delle righe
  const citati = f.ddt.map(x => ({numero: String(x.numero || '').trim(), data: x.data || '', linee: x.linee || []})).filter(x => x.numero);
  const daDescr = new Map(); let cur = null;
  for (const x of righe) {
    const m = feDdtDescr(x.r.descr);
    if (m && (x.skip || !(x.r.qta > 0))) { cur = citati.find(c => feNum1(c.numero) === feNum1(m.numero)) || (citati.push({...m, linee: []}), citati[citati.length - 1]); continue; }
    if (m && !x.skip) { const c = citati.find(z => feNum1(z.numero) === feNum1(m.numero)) || (citati.push({...m, linee: []}), citati[citati.length - 1]); daDescr.set(x.i, c); continue; }
    if (cur && !x.skip) daDescr.set(x.i, cur);
  }
  const docsF = fid ? [...S.data.documenti.values()].filter(d => d.tipo === 'carico' && d.fornitoreId === fid) : [];
  const anno = String(f.data || '').slice(0, 4);
  for (const c of citati) {
    c.key = `${feNum1(c.numero)}|${c.data}`;
    c.doc = docsF.find(d => feNum1(d.numero) === feNum1(c.numero) && c.data && d.data === c.data) || docsF.find(d => feNum1(d.numero) === feNum1(c.numero) && (String(d.data || '').slice(0, 4) === (c.data || f.data || '').slice(0, 4) || String(d.data || '').slice(0, 4) === anno)) || null;
    c.altra = c.doc?.fatturaId && S.data.documenti.has(c.doc.fatturaId) ? c.doc.fatturaId : '';   // già pagato da un'altra fattura
  }
  // senza DDT citati: quelli in attesa di fattura che le somigliano, o quelli scelti a mano
  const attesa = docsF.filter(d => !d.fatturaId && (!f.data || d.data <= f.data)).sort(docOrd);
  if (!citati.length && sc.collega == null) sc.collega = feProponi(righe, attesa);
  const collegati = citati.length ? [] : (sc.collega || []).map(id => S.data.documenti.get(id)).filter(Boolean);
  // ogni riga al suo DDT: per numero di riga, per descrizione, o tutte all'unico DDT citato
  const linea = new Map();
  for (const c of citati) for (const n of c.linee) { const x = righe.find(y => y.r.n === n); if (x && !x.skip) linea.set(x.i, c); }
  for (const [i, c] of daDescr) if (!linea.has(i)) linea.set(i, c);
  if (citati.length === 1) for (const x of righe) if (!x.skip && !linea.has(x.i)) linea.set(x.i, citati[0]);
  // da confrontare: le righe dei DDT trovati (o collegati) e quelle senza un DDT preciso; a parte quelle dei DDT mancanti
  const trovati = [...new Map([...citati.filter(c => c.doc).map(c => [c.doc.id, c.doc]), ...collegati.map(d => [d.id, d])]).values()];
  const merce = righe.filter(x => !x.skip && !x.aperta);
  const mancanti = citati.filter(c => !c.doc);
  const gruppi = mancanti.map(c => ({c, key: c.key, righe: merce.filter(x => linea.get(x.i) === c)}));
  // le righe senza un DDT preciso: con dei DDT trovati si confrontano con quelli, altrimenti bisogna dire dove è arrivata la merce
  const senzaDdt = merce.filter(x => !linea.has(x.i));
  if (!trovati.length && senzaDdt.length) gruppi.push({c: null, key: 'fattura', righe: senzaDdt});
  const confronto = trovati.length ? merce.filter(x => !linea.has(x.i) || linea.get(x.i)?.doc) : [];
  // quello che non torna
  const diff = [], u = aid => S.data.articoli.get(aid)?.unita;
  if (trovati.length) {
    const fatt = new Map(), cons = new Map(), val = new Map();
    for (const x of confronto) { fatt.set(x.a, r6((fatt.get(x.a) || 0) + x.qb)); if (x.pu != null) { const y = val.get(x.a) || {v: 0, q: 0}; y.v += x.pu * x.qb; y.q += x.qb; val.set(x.a, y); } }
    for (const d of trovati) for (const r of d.righe || []) cons.set(r.articoloId, r6((cons.get(r.articoloId) || 0) + (+r.qta || 0)));
    const nDdt = trovati.map(d => d.numero).filter(Boolean).join(', ');
    for (const aid of new Set([...fatt.keys(), ...cons.keys()])) {
      const fq = fatt.get(aid) || 0, cq = cons.get(aid) || 0, d = r6(fq - cq), y = val.get(aid), pu = y?.q ? y.v / y.q : drv().priceAt(aid, f.data);
      if (d > EPS) diff.push({tipo: 'qta', liv: 'red', a: aid, titolo: artNome(aid), breve: `${artNome(aid)}: fatturato in più`, txt: `Fatturati ${fmtQ(fq, u(aid))}, arrivati ${fmtQ(cq, u(aid))} con ${trovati.length === 1 ? 'il DDT' : 'i DDT'} ${nDdt}.`, importo: pu != null ? r2(d * pu) : 0});
      else if (d < -EPS && fq > EPS) diff.push({tipo: 'qta', liv: 'amb', a: aid, titolo: artNome(aid), breve: `${artNome(aid)}: fatturato meno`, txt: `Arrivati ${fmtQ(cq, u(aid))}, fatturati ${fmtQ(fq, u(aid))}: ${fmtQ(-d, u(aid))} non sono in questa fattura.`, importo: 0});
      else if (fq < EPS && cq > EPS) diff.push({tipo: 'nonfatt', liv: 'amb', a: aid, titolo: artNome(aid), breve: `${artNome(aid)} non fatturato`, txt: `Nei DDT ci sono ${fmtQ(cq, u(aid))} di ${artNome(aid)}, in fattura no: forse arriverà in un’altra.`, importo: 0});
    }
  }
  // i prezzi: più alti dell'ultima volta oltre la soglia
  const soglia = cfg().sogliaRincaro / 100, perArt = new Map();
  for (const x of merce) if (x.pu != null) { const y = perArt.get(x.a) || {v: 0, q: 0}; y.v += x.pu * x.qb; y.q += x.qb; perArt.set(x.a, y); }
  for (const [aid, y] of perArt) {
    const pv = prezzoPrima(aid, f.data); if (!pv || !(y.q > 0)) continue;
    const pu = y.v / y.q, ch = (pu - pv.p) / pv.p;
    if (ch > soglia + 1e-9) diff.push({tipo: 'prezzo', liv: 'red', a: aid, titolo: artNome(aid), breve: `${artNome(aid)} ${pct(ch)}`, txt: `Pagato ${EUR(pu)} ${perU(u(aid))}, l’ultima volta ${EUR(pv.p)} il ${fmtD(pv.date)}${pv.forn && pv.forn !== fid ? ' da ' + fornName(pv.forn) : ''} (${pct(ch)}).`, importo: r2((pu - pv.p) * y.q)});
  }
  // i DDT citati che non ci sono
  for (const g of gruppi) {
    const dest = sc.dest[g.key] || '', l = S.data.luoghi.get(dest), tot = g.righe.reduce((t, x) => t + (x.imp || 0), 0);
    const cosa = g.c ? `Il DDT n. ${g.c.numero}${g.c.data ? ' del ' + fmtD(g.c.data) : ''}` : 'La merce di questa fattura';
    if (dest === '__no') diff.push({tipo: 'ddt', liv: 'red', titolo: g.c ? `DDT n. ${g.c.numero} non arrivato` : 'Merce non arrivata', breve: g.c ? `DDT ${g.c.numero} non arrivato` : 'Merce non arrivata', txt: `${cosa} è in fattura, ma la merce non è arrivata: da contestare al fornitore.`, importo: r2(tot)});
    else if (l && g.c) diff.push({tipo: 'ddt', liv: 'amb', titolo: `DDT n. ${g.c.numero} registrato adesso`, breve: `DDT ${g.c.numero} registrato dalla fattura`, txt: `Non era nell’app: si registra adesso, arrivato in ${l.nome}. Controlla che sia arrivato davvero.`, importo: 0});
  }
  for (const c of citati) if (c.altra) diff.push({tipo: 'ddt', liv: 'red', titolo: `DDT n. ${c.numero} già fatturato`, breve: `DDT ${c.numero} già in un’altra fattura`, txt: `Il DDT n. ${c.numero} è già nella ${docName(S.data.documenti.get(c.altra)).toLowerCase()}: questa fattura lo farebbe pagare due volte.`, importo: 0});
  const aperte = righe.filter(x => x.aperta).length, daDecidere = gruppi.filter(g => g.righe.length && !sc.dest[g.key]).length;
  return {fid, righe, citati, collegati, trovati, gruppi, diff, aperte, daDecidere, ok: !aperte && !daDecidere, attesa};
}
/* fattura senza DDT citati: i DDT in attesa di fattura che ci stanno dentro, dal più vecchio */
function feProponi(righe, attesa) {
  const fatt = new Map(); for (const x of righe) if (!x.skip && x.a && x.qb > 0) fatt.set(x.a, r6((fatt.get(x.a) || 0) + x.qb));
  if (!fatt.size) return [];
  const usato = new Map(), out = [];
  for (const d of attesa) {
    const rr = d.righe || []; if (!rr.length || !rr.every(r => fatt.has(r.articoloId))) continue;
    if (rr.every(r => (usato.get(r.articoloId) || 0) + (+r.qta || 0) <= fatt.get(r.articoloId) + EPS)) { for (const r of rr) usato.set(r.articoloId, r6((usato.get(r.articoloId) || 0) + (+r.qta || 0))); out.push(d.id); }
  }
  return out;
}
function feStato(e) {
  if (e.err) return {k: 'err', txt: cap(e.err)};
  if (e.done) return {k: 'done', txt: 'Importata'};
  const f = e.f;
  if (f.tipo === 'TD04') return {k: 'skip', txt: 'Nota di credito: per ora non si importa'};
  if (!FE_TIPI.includes(f.tipo)) return {k: 'skip', txt: `Documento ${f.tipo || 'senza tipo'}: non si importa`};
  const fid = feFornOf(f);
  if (feGia(f, fid)) return {k: 'dup', txt: 'Già importata'};
  const p = fePiano(e);
  if (feIntestata(f) === false) return {k: 'check', txt: `Intestata a ${f.cliente?.nome || 'un’altra impresa'}`};
  if (p.aperte) return {k: 'check', txt: `${p.aperte === 1 ? '1 riga' : p.aperte + ' righe'} da abbinare${fid ? '' : ' · fornitore nuovo'}`};
  if (p.daDecidere) return {k: 'check', txt: p.gruppi.some(g => g.c) ? `${p.daDecidere === 1 ? '1 DDT' : p.daDecidere + ' DDT'} non registrato: dove è arrivato?` : 'Dove è arrivata la merce?'};
  if (p.diff.some(x => x.liv === 'red')) return {k: 'check', txt: 'Qualcosa non torna con i DDT'};
  if (p.righe.some(x => x.guess)) return {k: 'check', txt: 'Righe abbinate da confermare'};
  return {k: 'ready', txt: p.trovati.length ? `Torna con ${p.trovati.length === 1 ? 'il DDT' : 'i ' + p.trovati.length + ' DDT'}` : 'Pronta'};
}

/* --- i file: XML, P7M, zip (anche zip di zip) --- */
async function feBytes(b, name, conto = {file: 0, byte: 0}, prof = 0) {
  if (feIsZip(b) || feHaZip(b)) {
    if (prof >= FE_ZIP.profondo) return;
    let xs; try { xs = await feUnzip(b, conto); } catch { FE.list.push({key: 'err:' + name, file: name, err: 'zip non leggibile'}); return; }
    for (const x of xs) { if (x.err) { FE.list.push({key: 'err:' + name + '/' + x.name, file: x.name, err: x.err}); continue; } await feBytes(x.bytes, x.name, conto, prof + 1); }
    return;
  }
  const xml = feXmlBytes(b);
  if (!xml) { if (/\.(xml|p7m)$/i.test(name)) FE.list.push({key: 'err:' + name, file: name, err: 'non è una fattura elettronica leggibile'}); else FE.altri.push(name); return; }
  const p = feParse(feText(xml), name);
  if (p.ignore) return;
  if (p.err) { FE.list.push({key: 'err:' + name, file: name, err: p.err}); return; }
  for (const f of p.fatture) { const key = `${fePiva(f.forn.piva) || feNome(f.forn.nome)}|${f.numero}|${f.data}`; if (!FE.list.some(e => e.key === key)) FE.list.push({key, file: name, f}); }
}
async function feAggiungi(o, files) {
  o.leggo = true; paintSheet(o);
  try { for (const file of files) await feBytes(new Uint8Array(await file.arrayBuffer()), file.name); }
  catch { toast('Non sono riuscito a leggere uno dei file.', true); }
  o.leggo = false; paintSheet(o);
  const nuove = FE.list.filter(e => e.f && !e.done && feStato(e).k !== 'dup');
  if (nuove.length === 1 && files.length === 1) sheetFattura(nuove[0]);
}
const feIc = k => ({ready: ['FT', 'good'], check: ['FT', 'amb'], done: [IC.check, 'good'], dup: ['FT', ''], skip: ['—', ''], err: [IC.alert, 'red']})[k] || ['FT', ''];
function sheetFatture() {
  openSheet({tall: true, live: true, title: 'Importa fatture', body: () => {
    const o = stack.find(x => x.isFe), pronte = FE.list.filter(e => e.f && !e.done && feStato(e).k === 'ready');
    return `<p class="muted">Scegli i file XML delle fatture elettroniche: anche firmati (.p7m) o in uno zip, come li scarichi dal cassetto fiscale o te li manda il commercialista. Ogni fattura si abbina ai DDT che cita, e vedi subito se paghi solo quello che è arrivato.</p>
      <div class="acts" style="margin:0 0 16px"><label class="btn pri w">${IC.down}${FE.list.length ? 'Aggiungi altri file' : 'Scegli i file'}<input type="file" multiple accept=".xml,.p7m,.zip,application/xml,text/xml,application/zip,application/pkcs7-mime" data-file="fe"></label>
      ${countSample() && !feEsempioUsata() ? `<button type="button" class="btn w" data-act="fe-esempio">Prova con la fattura di esempio</button>` : ''}
      ${pronte.length > 1 ? `<button type="button" class="btn w" data-act="fe-tutte">Importa le ${pronte.length} pronte</button>` : ''}</div>
      ${o?.leggo ? `<p class="note">${IC.clock}<span>Leggo i file…</span></p>` : ''}
      ${FE.list.length ? `<div class="list">${FE.list.map((e, i) => { const s = feStato(e), [ic, tone] = feIc(s.k); return `<button type="button" class="row" data-act="fe-open" data-i="${i}" ${e.err || s.k === 'skip' ? 'disabled' : ''}>${av(ic, tone)}<span class="m"><b>${esc(e.f ? e.f.forn.nome || 'Fornitore' : e.file)}</b><span>${e.f ? `Fattura n. ${esc(e.f.numero)} del ${fmtD(e.f.data)} · ${e.f.righe.length === 1 ? '1 riga' : e.f.righe.length + ' righe'}` : esc(e.file)}</span><span class="mc"><span class="chip fe-chip ${s.k === 'ready' || s.k === 'done' ? 'okk' : s.k === 'check' ? 'amb' : s.k === 'err' ? 'red' : ''}">${esc(s.txt)}</span></span></span>${e.f?.imponibile ? `<span class="s"><span class="q">${EUR(e.f.imponibile)}</span></span>` : ''}</button>`; }).join('')}</div>` : ''}
      ${FE.altri.length ? `<p class="hint" style="margin-top:10px">${FE.altri.length === 1 ? '1 file non è una fattura' : FE.altri.length + ' file non sono fatture'} e non è stato letto: ${esc(FE.altri.slice(0, 5).join(', '))}${FE.altri.length > 5 ? '…' : ''}.</p>` : ''}`;
  }, foot: () => '<button type="button" class="btn" data-act="close">Chiudi</button>', isFe: true});
}

/* --- una fattura: abbinamenti, DDT, controllo, importazione --- */
const feNomeArt = s => cap(String(feSenzaRif(s)).replace(/\s+/g, ' ').trim().toLowerCase()).slice(0, 80);
function feRigaHTML(x, p) {
  const r = x.r, a = x.art, um = r.um || '', fu = feU(um), mostraK = a && (!(x.k > 0) || !x.sure || (fu ? fu !== a.unita : x.k !== 1));
  const stato = x.skip ? '<span class="chip">Non è merce</span>' : x.aperta ? '<span class="chip amb">Da abbinare</span>' : x.guess ? '<span class="chip amb">Proposta: controlla</span>' : x.sure ? '<span class="chip okk">Riconosciuta</span>' : '<span class="chip amb">Da confermare</span>';
  return `<div class="card riga fe-r"><div class="card-h"><b>${esc(r.descr || 'Riga ' + r.n)}</b>${stato}</div>
    <p class="muted" style="margin:-4px 0 10px">${r.qta != null ? `${num(r.qta)} ${esc(um || '')}` : ''}${r.prezzo != null ? ` × ${EUR(r.prezzo)}` : ''}${r.totale != null ? ` = ${EUR(r.totale)}` : ''}${r.codice ? ` · codice ${esc(r.codice)}` : ''}</p>
    <label class="fld"><span>Articolo</span><select data-k="a${x.i}"><option value="">Scegli l’articolo…</option>${artOpts(x.skip ? '__skip' : x.a, {forn: p.fid})}<option value="__new">+ Nuovo articolo…</option><option value="__skip"${x.skip ? ' selected' : ''}>Non è merce (trasporto, spese…)</option></select></label>
    ${mostraK ? `<div class="convr"><span>1 ${esc(um || 'unità')}</span><span>=</span><input type="text" inputmode="decimal" data-k="k${x.i}" value="${x.k > 0 ? esc(fmtIn(x.k)) : ''}" placeholder="Quante" aria-label="Quante ${esc(uNome(a.unita))}" autocomplete="off"><span class="muted">${esc(uNome(a.unita))}</span></div><p class="hint" style="margin:0 0 4px">${x.k > 0 ? `In tutto ${esc(fmtQ(x.qb, a.unita))}${x.pu != null ? `, ${EUR(x.pu)} ${esc(perU(a.unita))}` : ''}.` : 'Quante unità di magazzino fa un’unità della fattura.'}</p>` : !x.skip && a && x.pu != null ? `<p class="hint" style="margin:0">${esc(fmtQ(x.qb, a.unita))}, ${EUR(x.pu)} ${esc(perU(a.unita))}</p>` : ''}</div>`;
}
function feCtlHTML(p) {
  const rossi = p.diff.filter(x => x.liv === 'red'), extra = p.diff.reduce((t, x) => t + (x.importo > 0 && x.liv === 'red' ? x.importo : 0), 0);
  if (p.aperte) return `<p class="note">${IC.info}<span>Abbina le righe qui sotto: poi l’app confronta la fattura con i DDT.</span></p>`;
  return `${p.daDecidere ? `<p class="note warn">${IC.alert}<span>${p.gruppi.some(g => g.c && g.righe.length) ? `${p.daDecidere === 1 ? 'Un DDT citato non è registrato' : p.daDecidere + ' DDT citati non sono registrati'}: più sotto scegli dove è arrivata la merce, oppure che non è arrivata.` : 'Più sotto scegli dove è arrivata la merce di questa fattura.'}</span></p>` : ''}${!p.diff.length ? (p.daDecidere ? '' : `<p class="note ok">${IC.check}<span><b>Torna</b>: ${p.trovati.length ? 'quantità e prezzi corrispondono ai DDT registrati' : 'prezzi in linea con gli ultimi pagati'}.</span></p>`)
    : `${rossi.length ? `<p class="note bad">${IC.alert}<span>${rossi.length === 1 ? 'Una cosa non torna' : rossi.length + ' cose non tornano'}${extra > 0.005 ? `: pagheresti ${EUR(extra)} in più` : ''}. Importandola, la fattura resta da controllare.</span></p>` : ''}
      <div class="trace">${p.diff.map(x => `<div class="tr${x.liv === 'red' ? ' bad' : ' warn'}"><div class="tr-h"><b>${esc(x.titolo)}</b>${x.importo ? `<span class="q">${x.importo > 0 ? '+' : '−'}${EUR(Math.abs(x.importo))}</span>` : ''}</div><div class="tr-meta"><span>${esc(x.txt)}</span></div></div>`).join('')}</div>`}`;
}
function feDdtHTML(p, e) {
  const opts = cur => `<option value="">Dove è arrivata?</option>${luogoOpts(cur)}<option value="__no"${cur === '__no' ? ' selected' : ''}>Non è arrivata: da contestare</option>`;
  const gr = p.gruppi.filter(g => g.righe.length || g.c);
  const parti = [];
  if (p.citati.length) parti.push(`<div class="list">${p.citati.map(c => c.doc
    ? `<button type="button" class="row" data-act="open-doc" data-id="${esc(c.doc.id)}">${av(IC.check, c.altra ? 'red' : 'good')}<span class="m"><b>DDT n. ${esc(c.numero)}${c.data ? ' del ' + fmtD(c.data) : ''}</b><span>${esc(lNome(c.doc.luogoId))} · ${(c.doc.righe || []).length === 1 ? '1 riga' : (c.doc.righe || []).length + ' righe'}${c.altra ? ' · già in un’altra fattura' : ''}</span></span></button>`
    : `<div class="row">${av(IC.alert, 'amb')}<span class="m"><b>DDT n. ${esc(c.numero)}${c.data ? ' del ' + fmtD(c.data) : ''}</b><span>Non è nell’app${(gr.find(g => g.c === c)?.righe.length) ? '' : ': nessuna riga della fattura lo cita'}</span></span></div>`).join('')}</div>`);
  else if (p.attesa.length) parti.push(`<p class="muted">La fattura non cita DDT. Spunta quelli che paga, fra i DDT di ${esc(fornName(p.fid))} in attesa di fattura:</p><div class="list plain">${p.attesa.map(d => `<label class="chk rio"><input type="checkbox" data-k="col_${esc(d.id)}" ${(e.sc.collega || []).includes(d.id) ? 'checked' : ''}><span><b>${esc(docName(d))}</b><small>${esc(lNome(d.luogoId))} · ${(d.righe || []).map(r => `${artNome(r.articoloId)} ${fmtQ(+r.qta, S.data.articoli.get(r.articoloId)?.unita)}`).join(', ')}</small></span></label>`).join('')}</div>`);
  for (const g of gr) if (g.righe.length) parti.push(`<label class="fld" style="margin-top:12px"><span>${g.c ? `Il DDT n. ${esc(g.c.numero)} non è registrato: dove è arrivata la merce?` : 'Nessun DDT per questa merce: dove è arrivata?'}</span><select data-k="dest_${esc(g.key)}">${opts(e.sc.dest[g.key] || '')}</select><small class="hint">${g.righe.map(x => `${x.art?.nome || x.r.descr} ${fmtQ(x.qb, x.art?.unita)}`).join(', ')}</small></label>`);
  return parti.join('') || '<p class="muted">Nessun DDT.</p>';
}
function sheetFattura(e) {
  const st = {};
  openSheet({form: true, tall: true, live: true, st, entry: e, title: () => `Fattura n. ${e.f.numero} del ${fmtD(e.f.data)}`,
    body: () => {
      const f = e.f, p = fePiano(e), fid = p.fid, mia = feIntestata(f);
      if (e.done) return `<p class="note ok">${IC.check}<span><b>Importata.</b> La trovi in Documenti.</span></p>${e.docId ? `<p><button type="button" class="btn" data-act="open-doc" data-id="${esc(e.docId)}">Apri la fattura importata</button></p>` : ''}`;
      if (feGia(f, fid)) return `<p class="note">${IC.info}<span>Questa fattura è già stata importata.</span></p>`;
      return `<div class="dh"><p class="muted">${esc(f.forn.nome || 'Fornitore')}${f.tipo === 'TD24' ? ' · fattura differita' : ''}${f.forn.piva ? ' · P.IVA ' + esc(fePiva(f.forn.piva)) : ''}</p>${fid ? '' : '<span class="chip amb">Fornitore nuovo: nasce importando</span>'}</div>
        <div class="kv"><div><small>Imponibile</small><b>${EUR(f.imponibile ?? f.righe.reduce((t, r) => t + (r.totale || 0), 0))}</b></div>${f.totale ? `<div><small>Totale con IVA</small><b>${EUR(f.totale)}</b></div>` : ''}</div>
        ${mia === false ? `<p class="note warn">${IC.alert}<span>È intestata a ${esc(f.cliente?.nome || 'un’altra impresa')} (P.IVA ${esc(fePiva(f.cliente?.piva))}), non alla vostra: controlla prima di importarla.</span></p>` : ''}
        <h3>Controllo con i DDT</h3><div id="fe-ctl">${feCtlHTML(p)}</div>
        <h3>DDT</h3>${feDdtHTML(p, e)}
        <h3>Righe</h3>${p.righe.map(x => feRigaHTML(x, p)).join('')}
        <p class="err" id="ferr" role="alert"></p>`;
    },
    foot: () => { if (e.done || feGia(e.f, feFornOf(e.f))) return '<button type="button" class="btn" data-act="close">Chiudi</button>'; const p = fePiano(e); return `<button type="button" class="btn" data-act="close">Annulla</button><button type="button" class="btn pri" data-act="save" ${p.ok ? '' : 'disabled'}>${p.diff.some(x => x.liv === 'red') ? 'Importa da controllare' : 'Importa'}</button>`; },
    onField: (k, o, kind, el) => {
      const sc = e.sc ||= {righe: {}, dest: {}, collega: null}, p = fePiano(e);
      let m;
      if ((m = /^a(\d+)$/.exec(k))) {
        const i = +m[1], x = p.righe[i], v = st[k];
        if (v === '__skip') sc.righe[i] = {skip: true};
        else if (v === '__new') {
          formArticolo(null, nid => { const a = S.data.articoli.get(nid); sc.righe[i] = {a: nid, f: feFatt(x.r, a).k}; paintSheet(o); }, {nome: feNomeArt(x.r.descr), codice: x.r.codice, unita: feU(x.r.um) && UNITA[feU(x.r.um)] ? feU(x.r.um) : 'pz', fornitoreId: p.fid || ''});
          el.value = x.skip ? '__skip' : x.a; return;
        }
        else if (v) { const a = S.data.articoli.get(v); sc.righe[i] = {a: v, f: feFatt(x.r, a).k}; }
        else delete sc.righe[i];
        paintSheet(o); return;
      }
      if ((m = /^k(\d+)$/.exec(k))) { const i = +m[1], x = p.righe[i], kk = pnum(st[k]); sc.righe[i] = {a: x.a, f: kk > 0 ? kk : NaN}; feRidisegna(o); return; }
      if ((m = /^dest_(.+)$/.exec(k))) { sc.dest[m[1]] = st[k]; paintSheet(o); return; }
      if ((m = /^col_(.+)$/.exec(k))) { const ids = new Set(sc.collega || []); if (st[k]) ids.add(m[1]); else ids.delete(m[1]); sc.collega = [...ids]; paintSheet(o); }
    },
    onSave: async o => { if (await feImporta(e, o)) { o.dirty = false; closeSheet(); refreshSheets(); } }});
}
// mentre si scrive una conversione: si aggiornano il controllo e il pulsante, senza perdere il campo
function feRidisegna(o) {
  const p = fePiano(o.entry), c = $('#fe-ctl', o.el); if (c) c.innerHTML = feCtlHTML(p);
  const b = $('.sh-foot [data-act=save]', o.el); if (b) b.disabled = !p.ok;
}
async function feImporta(e, o, quiet) {
  const p = fePiano(e), f = e.f;
  if (!p.ok) { if (o) ferr(o, p.aperte ? 'Abbina tutte le righe di merce (o segnale come «Non è merce»).' : 'Dì dove è arrivata la merce dei DDT non registrati.'); return false; }
  if (feGia(f, p.fid)) return false;
  const ops = [], ftId = uid(), now = Date.now();
  let fid = p.fid;
  const F = fid ? strip(S.data.fornitori.get(fid)) : {nome: (f.forn.nome || 'Fornitore').slice(0, 80), piva: fePiva(f.forn.piva) || f.forn.cf || '', telefono: f.forn.telefono || '', email: f.forn.email || '', note: f.forn.sede ? `Sede: ${f.forn.sede}` : '', creato: now};
  if (!fid) fid = uid();
  const ab = {...(F.abbinamenti || {})};
  for (const x of p.righe) ab[x.key] = x.skip ? {skip: true} : {a: x.a, f: r6(x.k), d: String(x.r.descr || '').slice(0, 80), um: x.r.um || ''};
  ops.push(['fornitori', fid, {...F, abbinamenti: ab}]);
  // il prezzo vero di ogni articolo (media pesata delle righe) va nei DDT che la fattura paga
  const pm = new Map();
  for (const x of p.righe) if (!x.skip && x.pu != null && x.qb > 0) { const y = pm.get(x.a) || {v: 0, q: 0}; y.v += x.pu * x.qb; y.q += x.qb; pm.set(x.a, y); }
  const prezzo = aid => { const y = pm.get(aid); return y && y.q > 0 ? r6(y.v / y.q) : null; };
  const ddtIds = [];
  for (const d of p.trovati) {
    if (d.fatturaId && S.data.documenti.has(d.fatturaId)) continue;   // già pagato da un'altra fattura: resta com'è
    ddtIds.push(d.id);
    ops.push(['documenti', d.id, {...strip(d), fatturaId: ftId, righe: (d.righe || []).map(r => { const pz = prezzo(r.articoloId); return pz != null ? {...r, prezzo: pz, prezzoDa: 'fattura'} : r; })}]);
  }
  // la merce dei DDT che nell'app non c'erano: si registra dove è arrivata
  for (const g of p.gruppi) {
    const dest = e.sc.dest[g.key];
    if (!g.righe.length || !S.data.luoghi.has(dest)) continue;
    const id = uid(); ddtIds.push(id);
    ops.push(['documenti', id, {tipo: 'carico', fornitoreId: fid, numero: g.c?.numero || '', data: g.c?.data || f.data, luogoId: dest, fatturaId: ftId, daFattura: ftId,
      righe: g.righe.map(x => { const fu = feU(x.r.um), u = fu && UNITA[fu] && Math.abs(fattore(x.art, fu) - x.k) < EPS ? fu : x.art.unita; return {id: uid(), articoloId: x.a, qta: x.qb, qDoc: u === x.art.unita ? x.qb : r6(x.r.qta), uDoc: u, prezzo: x.pu != null ? r6(x.pu) : null, prezzoDa: 'fattura'}; }),
      note: g.c ? `Registrato importando la fattura n. ${f.numero}: il DDT non era nell’app.` : `Merce della fattura n. ${f.numero}, senza DDT.`, creato: now}]);
  }
  const diff = p.diff.map(x => ({tipo: x.tipo, liv: x.liv, a: x.a || '', titolo: x.titolo, breve: x.breve, txt: x.txt, importo: x.importo || 0}));
  const rosso = diff.some(x => x.liv === 'red');
  ops.push(['documenti', ftId, {tipo: 'fattura', fornitoreId: fid, numero: f.numero, data: f.data, tipoFE: f.tipo, totale: f.totale ?? null, imponibile: f.imponibile ?? null, file: f.file || '',
    ddt: p.citati.map(c => ({numero: c.numero, data: c.data})), ddtIds,
    righe: p.righe.map(x => ({id: uid(), n: x.r.n, descr: String(x.r.descr || '').slice(0, 300), codice: x.r.codice || '', qFE: x.r.qta, uFE: x.r.um || '', importo: x.imp != null ? r2(x.imp) : null, ...(x.skip ? {skip: true} : {articoloId: x.a, qta: x.qb, prezzo: x.pu != null ? r6(x.pu) : null})})),
    esito: {diff, stato: rosso ? 'da-controllare' : 'ok'}, creato: now}]);
  // gli articoli senza fornitore abituale prendono questo
  for (const aid of new Set(p.righe.filter(x => !x.skip).map(x => x.a))) { const a = S.data.articoli.get(aid); if (a && !a.fornitoreId) ops.push(['articoli', aid, {...strip(a), fornitoreId: fid}]); }
  if (!(await scriviTutti(ops))) return false;
  e.done = true; e.docId = ftId;
  if (quiet) return true;
  buzz();
  const nt = p.trovati.filter(d => ddtIds.includes(d.id)).length, nuovi = ddtIds.length - nt;
  toast(rosso ? `Fattura importata: da controllare, ${diff.filter(x => x.liv === 'red').length === 1 ? 'una cosa non torna' : 'alcune cose non tornano'}`
    : nt ? `Fattura importata: torna con ${nt === 1 ? 'il DDT' : nt + ' DDT'}${nuovi ? `, e ${nuovi === 1 ? 'un DDT registrato' : nuovi + ' DDT registrati'} adesso` : ''}`
    : nuovi ? 'Fattura importata: la merce è registrata dove è arrivata' : 'Fattura importata', rosso);
  return true;
}
async function feTutte() {
  const xs = FE.list.filter(e => e.f && !e.done && feStato(e).k === 'ready');
  let n = 0; for (const e of xs) if (await feImporta(e)) n++;
  refreshSheets();
  if (n) toast(n === 1 ? '1 fattura importata' : `${n} fatture importate`);
}
/* eliminare una fattura: i DDT tornano in attesa, con i prezzi provvisori; quelli nati dalla fattura se ne vanno con lei */
function elFattura(d) {
  const nati = [...S.data.documenti.values()].filter(x => x.daFattura === d.id), pagati = [...S.data.documenti.values()].filter(x => x.fatturaId === d.id && x.daFattura !== d.id);
  return {nati, pagati, msg: `Elimino la fattura? ${pagati.length ? `${pagati.length === 1 ? 'Il DDT che paga torna' : `I ${pagati.length} DDT che paga tornano`} in attesa di fattura, con i prezzi provvisori.` : ''}${nati.length ? ` ${nati.length === 1 ? 'Il DDT registrato importandola viene eliminato' : `I ${nati.length} DDT registrati importandola vengono eliminati`}.` : ''}`.trim()};
}
async function eliminaFattura(d) {
  const x = elFattura(d);
  if (!(await ask(x.msg, 'Elimina fattura', true))) return;
  const ops = [...x.nati.map(n => ['documenti', n.id, null]), ...x.pagati.map(p => ['documenti', p.id, {...strip(p), fatturaId: '', righe: (p.righe || []).map(r => r.prezzoDa === 'fattura' ? {...r, prezzo: null, prezzoDa: null} : r)}]), ['documenti', d.id, null]];
  if (await scriviTutti(ops)) { chiudiSe('doc:' + d.id); toast('Fattura eliminata'); for (const e of FE.list) if (e.docId === d.id) { e.done = false; e.docId = ''; } }
}
