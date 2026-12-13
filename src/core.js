/* ---------- stato ---------- */
const COLS = ['fornitori', 'articoli', 'luoghi', 'documenti', 'impostazioni'];
const S = {db: null, mode: 'loading', ro: false, roServizio: false, got: new Set(), fresh: new Set(), slow: false, ver: 0, errShown: false, data: Object.fromEntries(COLS.map(c => [c, new Map()]))};
const UI = {q: {mag: '', art: ''}, magSeg: 'giacenze', magLuogo: '', artCat: '', docF: 'tutti', pag: {}, chiusi: false};
const cfg = () => {
  const c = S.data.impostazioni.get('generale') || {};
  const sr = pnum(c.sogliaRincaro), gf = Math.round(pnum(c.giorniFattura));
  return {nome: c.nome || '', ragione: c.ragione || '', indirizzo: c.indirizzo || '', piva: c.piva || '', telefono: c.telefono || '', email: c.email || '',
    ddtPre: String(c.ddtPre ?? '').trim().slice(0, 8), vettore: c.vettore || '', sogliaRincaro: sr >= 0 ? sr : 3, giorniFattura: gf >= 1 && gf <= 120 ? gf : 45};
};
const countSample = () => COLS.reduce((s, c) => s + [...S.data[c].values()].filter(v => v.esempio).length, 0);
const ownCount = () => COLS.filter(c => c !== 'impostazioni').reduce((s, c) => s + [...S.data[c].values()].filter(v => !v.esempio).length, 0);
const registered = () => !!S.data.impostazioni.get('generale')?.registrato;
const allLoaded = () => S.got.size >= COLS.length;
const showWelcome = () => allLoaded() && !registered() && !countSample() && !ownCount();

/* ---------- scrittura ---------- */
/* un documento nuovo ricorda chi l'ha registrato, quando si entra con il PIN */
function chiDoc(col, id, doc) {
  if (col !== 'documenti' || S.data.documenti.has(id) || doc.chi) return;
  const p = io(); if (p) { doc.chi = p.id; doc.chiNome = p.nome; }
}
async function put(col, id, doc, quiet) {
  if (S.ro && col !== 'impostazioni') { if (!quiet) guard(); return false; }
  doc = clone(doc); delete doc.id; chiDoc(col, id, doc);
  if (col !== 'impostazioni' && !doc.esempio && !S.data[col].has(id) && countSample()) doc.esempio = true;   // durante la prova anche quello che crei è di prova
  S.data[col].set(id, {...doc, id}); bump();
  for (let t = 0; t < 2; t++) {
    try { await S.db.collection(col).doc(id).set(doc); if (col === 'impostazioni' && id === 'generale') anaPresto(); return true; }
    catch (e) {
      if (t === 0 && (e?.code === 'unavailable' || e?.code === 'resource_exhausted')) { await sleep(700); continue; }
      if (!quiet) dbErr(e);
      return false;
    }
  }
  return false;
}
async function del(col, id, quiet) {
  if (S.ro && col !== 'impostazioni') { if (!quiet) guard(); return false; }
  S.data[col].delete(id); bump();
  try { await S.db.collection(col).doc(id).delete(); return true; }
  catch (e) { if (!quiet) dbErr(e); return false; }
}
/* tante scritture insieme ([raccolta, id, documento o null]), salvate in un colpo solo dove l'archivio lo sa fare */
async function scriviTutti(ops) {
  if (!ops.length) return true;
  if (S.ro) { guard(); return false; }
  const sample = countSample() > 0;
  ops = ops.map(([c, id, v]) => { if (v == null) return [c, id, null]; const x = clone(v); delete x.id; chiDoc(c, id, x); if (c !== 'impostazioni' && sample && !x.esempio && !S.data[c].has(id)) x.esempio = true; return [c, id, x]; });
  for (const [c, id, v] of ops) { if (v == null) S.data[c].delete(id); else S.data[c].set(id, {...v, id}); }
  bump();
  try {
    if (S.db.bulk) await S.db.bulk(ops);
    else for (const [c, id, v] of ops) await (v == null ? S.db.collection(c).doc(id).delete() : S.db.collection(c).doc(id).set(v));
    return true;
  } catch (e) { dbErr(e); return false; }
}
function dbErr(e) {
  const c = e?.code;
  if (c === 'quota_exceeded') toast(ARCHIVIO.tipo === 'idb' ? 'Lo spazio sul dispositivo è finito: la modifica non è stata salvata. Libera spazio e riprova.' : "L'archivio del browser è pieno (tiene al massimo 5 MB): la modifica non è stata salvata. Esporta un backup ed elimina dati vecchi.", true);
  else toast('Salvataggio non riuscito: riprova, e se succede ancora chiudi e riapri l’app.', true);
}

/* ---------- dati derivati: prezzi, giacenze, consumi dei cantieri ----------
   Tutto nasce dai documenti, in ordine di data: il DDT del fornitore carica il luogo dove è arrivata la merce, il DDT
   interno la sposta, la rettifica corregge la giacenza. Magazzini e officine tengono la merce; il cantiere no: quello che
   gli arriva è consumato e va sulla commessa, quello che rientra torna a credito. Il prezzo di una riga è il suo (dalla
   fattura, o scritto a mano); finché la fattura non arriva vale l'ultimo prezzo pagato, e quella parte resta provvisoria. */
let D = null, Dver = -1, Dday = '';
function drv() { const t = today(); if (Dver !== S.ver || Dday !== t) { D = derive(); Dver = S.ver; Dday = t; } return D; }
const docOrd = (a, b) => String(a.data || '').localeCompare(String(b.data || '')) || (a.creato || 0) - (b.creato || 0);
const haPrezzo = r => r.prezzo != null && r.prezzo !== '' && +r.prezzo >= 0;
function derive() {
  const L = S.data.luoghi;
  const docs = [...S.data.documenti.values()].sort(docOrd);
  const prices = new Map(), stock = new Map(), cons = new Map(), movArt = new Map(), negativi = [], giorni = new Map();
  const push = (m, k, v) => { let a = m.get(k); if (!a) m.set(k, a = []); a.push(v); };
  for (const d of docs) {
    const src = d.tipo === 'fattura' ? 'fattura' : d.tipo === 'rettifica' && d.motivo === 'iniziale' ? 'inventario' : d.tipo === 'carico' && !d.fatturaId ? 'ddt' : '';
    if (!src) continue;
    for (const r of d.righe || []) {
      if (!r.articoloId || r.skip || (src === 'ddt' && r.prezzoDa !== 'mano')) continue;
      const p = +r.prezzo, q = Math.abs(+(src === 'inventario' ? r.delta : r.qta) || 0);
      if (p > 0 && q > 0) push(prices, r.articoloId, {date: d.data || '', p, q, forn: d.fornitoreId || '', docId: d.id, fonte: src});
    }
  }
  const priceAt = (id, iso) => { const s = prices.get(id); if (!s?.length) return null; let v = null; for (const x of s) { if (x.date <= iso) v = x.p; else break; } return v ?? s[0].p; };
  const add = (lid, aid, q) => { let m = stock.get(lid); if (!m) stock.set(lid, m = new Map()); m.set(aid, r6((m.get(aid) || 0) + q)); };
  const cant = id => { let c = cons.get(id); if (!c) cons.set(id, c = {art: new Map(), tot: 0, provv: 0, senza: 0, docs: [], ultimo: ''}); return c; };
  const consumo = (lid, aid, q, pu, provv, d) => {
    const c = cant(lid); let x = c.art.get(aid);
    if (!x) c.art.set(aid, x = {q: 0, v: 0, provv: 0, senza: 0, arr: 0, rie: 0});
    x.q = r6(x.q + q); if (q > 0) x.arr = r6(x.arr + q); else x.rie = r6(x.rie - q);
    if (pu != null) {
      const v = q * pu; x.v += v; c.tot += v; if (provv) { x.provv += v; c.provv += v; }
      let g = giorni.get(lid); if (!g) giorni.set(lid, g = new Map()); g.set(d.data || '', (g.get(d.data || '') || 0) + v);
    }
    else { x.senza = r6(x.senza + q); c.senza++; }
    if (!c.docs.includes(d.id)) c.docs.push(d.id);
    if ((d.data || '') > c.ultimo) c.ultimo = d.data || '';
  };
  for (const d of docs) {
    if (d.tipo === 'carico') {
      const lu = L.get(d.luogoId);
      for (const r of d.righe || []) {
        const q = +r.qta || 0; if (!r.articoloId || !(q > 0)) continue;
        const own = haPrezzo(r), pu = own ? +r.prezzo : priceAt(r.articoloId, d.data);
        if (tieneMerce(lu)) add(lu.id, r.articoloId, q);
        else if (lu?.tipo === 'cantiere') consumo(lu.id, r.articoloId, q, pu, !own, d);
        push(movArt, r.articoloId, {d, r, lid: d.luogoId, q, pu, provv: !own});
      }
    } else if (d.tipo === 'trasferimento') {
      const da = L.get(d.daId), a = L.get(d.aId);
      for (const r of d.righe || []) {
        const q = +r.qta || 0; if (!r.articoloId || !(q > 0)) continue;
        const pu = priceAt(r.articoloId, d.data);
        if (tieneMerce(da)) add(da.id, r.articoloId, -q); else if (da?.tipo === 'cantiere') consumo(da.id, r.articoloId, -q, pu, false, d);
        if (tieneMerce(a)) add(a.id, r.articoloId, q); else if (a?.tipo === 'cantiere') consumo(a.id, r.articoloId, q, pu, false, d);
        push(movArt, r.articoloId, {d, r, lid: d.daId, q: -q, pu}); push(movArt, r.articoloId, {d, r, lid: d.aId, q, pu});
      }
    } else if (d.tipo === 'rettifica') {
      const lu = L.get(d.luogoId);
      for (const r of d.righe || []) {
        const q = +r.delta || 0; if (!r.articoloId || !q) continue;
        if (tieneMerce(lu)) add(lu.id, r.articoloId, q);
        push(movArt, r.articoloId, {d, r, lid: d.luogoId, q, pu: haPrezzo(r) ? +r.prezzo : priceAt(r.articoloId, d.data)});
      }
    }
  }
  for (const [lid, m] of stock) for (const [aid, q] of m) if (q < -EPS && S.data.articoli.has(aid)) negativi.push({lid, aid, q});
  const daFatt = docs.filter(d => d.tipo === 'carico' && !d.fatturaId);
  const fattCheck = docs.filter(d => d.tipo === 'fattura' && d.esito?.stato === 'da-controllare');
  return {prices, priceAt, stock, cons, movArt, negativi, daFatt, fattCheck, giorni};
}
const lastPrice = id => { const s = drv().prices.get(id); return s?.length ? s[s.length - 1].p : null; };
const giac = (lid, aid) => drv().stock.get(lid)?.get(aid) || 0;
const ORD_T = {magazzino: 0, officina: 1, cantiere: 2};
const ordLuoghi = (a, b) => ((ORD_T[a.tipo] ?? 3) - (ORD_T[b.tipo] ?? 3)) || byName(a, b);
const luoghiMerce = () => [...S.data.luoghi.values()].filter(l => tieneMerce(l) && !l.archiviato).sort(ordLuoghi);
const cantieriAperti = () => [...S.data.luoghi.values()].filter(l => l.tipo === 'cantiere' && l.stato !== 'chiuso').sort((a, b) => String(b.apertura || '').localeCompare(String(a.apertura || '')) || byName(a, b));
const giacTot = aid => luoghiMerce().reduce((t, l) => t + giac(l.id, aid), 0);
const sottoScorta = () => [...S.data.articoli.values()].filter(a => !a.archiviato && +a.scortaMin > 0 && giacTot(a.id) < +a.scortaMin - EPS).sort(byName);
const consDi = id => drv().cons.get(id) || {art: new Map(), tot: 0, provv: 0, senza: 0, docs: [], ultimo: ''};
/* il valore arrivato nei cantieri giorno per giorno (consegne dal magazzino e DDT dei fornitori in cantiere, meno i rientri) */
function consegneGiorni() {
  const out = new Map();
  for (const g of drv().giorni.values()) for (const [k, v] of g) out.set(k, (out.get(k) || 0) + v);
  return out;
}

/* ---------- nomi ---------- */
const MOTIVI = {iniziale: 'Merce già presente', inventario: 'Inventario', rotto: 'Rotto o scartato', perso: 'Perso', altro: 'Rettifica'};
const DOCAB = {carico: 'DDT', trasferimento: 'DI', fattura: 'FT', rettifica: 'RT'};
function docName(d) {
  if (!d) return 'Documento eliminato';
  const n = d.numero ? ' n. ' + d.numero : '';
  if (d.tipo === 'carico') return `DDT${n} del ${fmtD(d.data)}`;
  if (d.tipo === 'trasferimento') return `DDT interno${n} del ${fmtD(d.data)}`;
  if (d.tipo === 'fattura') return `Fattura${n} del ${fmtD(d.data)}`;
  return `${MOTIVI[d.motivo] || 'Rettifica'} del ${fmtD(d.data)}`;
}
const lNome = id => S.data.luoghi.get(id)?.nome || 'Luogo eliminato';
const fornName = id => S.data.fornitori.get(id)?.nome || '';
const artNome = id => S.data.articoli.get(id)?.nome || 'Articolo eliminato';
function causale(d) {
  const da = S.data.luoghi.get(d.daId), a = S.data.luoghi.get(d.aId);
  if (da?.tipo === 'cantiere' && a?.tipo === 'cantiere') return 'Trasferimento fra cantieri';
  if (da?.tipo === 'cantiere') return 'Rientro dal cantiere';
  if (a?.tipo === 'cantiere') return 'Consegna in cantiere';
  return 'Trasferimento fra sedi';
}
/* il valore delle righe di un documento: il prezzo della riga, altrimenti l'ultimo pagato alla data */
function docValore(d) {
  if (d.tipo === 'fattura') return {v: +d.imponibile || (d.righe || []).reduce((t, r) => t + (r.skip ? 0 : +r.importo || 0), 0), provv: false, senza: 0};
  const Dd = drv(); let v = 0, provv = false, senza = 0;
  for (const r of d.righe || []) {
    if (!r.articoloId) continue;
    const q = d.tipo === 'rettifica' ? +r.delta || 0 : +r.qta || 0, own = haPrezzo(r), pu = own ? +r.prezzo : Dd.priceAt(r.articoloId, d.data);
    if (pu == null) { senza++; continue; }
    v += q * pu; if (!own && d.tipo === 'carico') provv = true;
  }
  return {v, provv, senza};
}
/* numero del prossimo DDT interno: 12/2026, con le lettere davanti se l'impresa le usa (DI12/2026) */
const reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function ddtNumero(iso, salta) {
  const y = String(validIso(iso) ? iso : today()).slice(0, 4), pre = cfg().ddtPre;
  const re = new RegExp('^' + reEsc(pre) + '(\\d+)/' + y + '$');
  let n = 0;
  for (const d of S.data.documenti.values()) if (d.tipo === 'trasferimento' && d.id !== salta) { const m = re.exec(String(d.numero || '').trim()); if (m) n = Math.max(n, +m[1]); }
  return `${pre}${n + 1}/${y}`;
}
