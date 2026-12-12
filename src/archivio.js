/* ---------- archivio locale: fuori da claude.ai i dati stanno sul dispositivo ----------
   I dati si tengono in memoria, come li vuole l'app (raccolte → documenti), e ogni modifica si salva subito:
   in IndexedDB, il database del browser, un documento alla volta; dove IndexedDB non c'è, nel localStorage
   (al massimo 5 MB, riscritto tutto a ogni modifica); in prova, da nessuna parte. */
const ARCHIVIO = {tipo: '', persistente: null, pieno: false, sincro: null, dopoScrittura: null};   // dove sta l'archivio, se il browser lo protegge, se lo spazio è finito, la sincronizzazione
const errSpazio = e => (e?.name === 'QuotaExceededError' || e?.code === 22 || e?.code === 1014) ? Object.assign(new Error('archivio pieno'), {code: 'quota_exceeded'}) : e;
function memDB(store, salva, nuovi) {
  const subs = {};
  const snap = c => {
    const docs = Object.entries(store[c] || {}).map(([id, v]) => ({id, exists: true, data: () => v, metadata: {fromCache: false, hasPendingWrites: false}}));
    return {docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: {fromCache: false, hasPendingWrites: false}};
  };
  const emit = c => setTimeout(() => (subs[c] || []).forEach(f => f(snap(c))), 0);
  const metti = (c, id, v) => { if (v === undefined) { if (store[c]) delete store[c][id]; } else (store[c] ||= {})[id] = v; };
  /* la memoria cambia subito e il salvataggio parte nello stesso momento. Se non riesce (spazio finito) si torna a quello
     che c'è davvero nell'archivio, così l'app non mostra dati che alla prossima apertura non ci sarebbero più */
  async function scrivi(ops) {
    const prima = ops.map(([c, id]) => store[c]?.[id]);
    const dopo = ops.map(([c, id, v]) => { const x = v == null ? undefined : clone(v); metti(c, id, x); return x; });
    const cols = [...new Set(ops.map(o => o[0]))];
    cols.forEach(emit);
    try { await salva(ops.map(([c, id], i) => [c, id, dopo[i] ?? null]), prima); }
    catch (e) {
      ops.forEach(([c, id], i) => { if (store[c]?.[id] === dopo[i]) metti(c, id, prima[i]); });   // se nel frattempo non l'ha già cambiato un'altra modifica
      cols.forEach(emit);
      if (e?.code === 'quota_exceeded' && !ARCHIVIO.pieno) { ARCHIVIO.pieno = true; bump(); }
      throw e;
    }
    if (ARCHIVIO.pieno) { ARCHIVIO.pieno = false; bump(); }
  }
  const cambia = cambi => { cambi.forEach(([c, id, v]) => metti(c, id, v ?? undefined)); [...new Set(cambi.map(o => o[0]))].forEach(emit); };
  // modifiche fatte in un'altra scheda dello stesso browser
  nuovi?.(cambia);
  return {
    collection(c) {
      return {
        onSnapshot(next) { (subs[c] ||= []).push(next); emit(c); return () => { subs[c] = subs[c].filter(f => f !== next); }; },
        doc(id) {
          return {
            set: async v => scrivi([[c, id, v]]),
            delete: async () => scrivi([[c, id, null]]),
            async get() { const v = store[c]?.[id]; return {id, exists: !!v, data: () => v}; }
          };
        }
      };
    },
    /* tante scritture insieme, salvate in un colpo solo */
    bulk: async ops => scrivi(ops),
    /* modifiche arrivate dagli altri dispositivi, già nell'archivio: un elemento cambiato qui nel frattempo resta com'è,
       perché la modifica fatta qui è più recente (rif: com'era in memoria prima di salvarle) */
    fuori(cambi, rif) { cambia(rif ? cambi.filter(([c, id]) => store[c]?.[id] === rif.get(c + '\u0001' + id)) : cambi); },
    rif: keys => new Map(keys.map(([c, id]) => [c + '\u0001' + id, store[c]?.[id]])),
    tutto(nuovo) { for (const c of Object.keys(store)) delete store[c]; Object.assign(store, nuovo); for (const c of COLS) emit(c); },
    leggi: (c, id) => store[c]?.[id],
    store: () => store
  };
}
/* nel localStorage (key) o solo in memoria (null). Il localStorage pieno ora si fa sentire, invece di perdere i dati in silenzio */
function localDB(key) {
  let store = {};
  if (key) { try { store = JSON.parse(lsGet(key) || '{}') || {}; } catch { store = {}; } }
  return memDB(store, async () => { if (!key) return; try { localStorage.setItem(key, JSON.stringify(store)); } catch (e) { throw errSpazio(e); } });
}

/* --- IndexedDB: l'archivio «cantiere-flow» (il nome di quando l'app si chiamava Cantiere Flow: resta, così i dati non si perdono). Nella tabella «dati» gli elementi, con chiave [raccolta, id] (in «_meta» i
   segni dell'archivio stesso); nella tabella «sinc», per la sincronizzazione, di ogni elemento quando è cambiato
   (t, ora dello script), su quale dispositivo (d) e se è ancora da mandare (inv: 0) --- */
const IDB_NOME = 'cantiere-flow', IDB_TAB = 'dati', IDB_SINC = 'sinc', IDB_META = '_meta', IDB_FILE = 'file';   // file: foto e PDF dei documenti HACCP, letti solo quando servono
function idbApri(versione) {
  return new Promise((ok, ko) => {
    let r;
    try { r = versione ? indexedDB.open(IDB_NOME, versione) : indexedDB.open(IDB_NOME); } catch (e) { ko(e); return; }
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains(IDB_TAB)) d.createObjectStore(IDB_TAB);
      if (!d.objectStoreNames.contains(IDB_SINC)) d.createObjectStore(IDB_SINC).createIndex('inv', 'inv');
      if (!d.objectStoreNames.contains(IDB_FILE)) d.createObjectStore(IDB_FILE);
    };
    r.onsuccess = () => {
      const db = r.result;
      ARCHIVIO.aspetta = false;
      // manca una tabella (archivio di una versione precedente, o con quel nome ma creato a metà): si aggiunge con la versione dopo
      if (![IDB_TAB, IDB_SINC, IDB_FILE].every(n => db.objectStoreNames.contains(n))) { const v = db.version + 1; db.close(); idbApri(v).then(ok, ko); return; }
      ok(db);
    };
    r.onerror = () => ko(r.error || new Error('indexedDB'));
    // l'archivio si aggiorna ma è aperto altrove (un'altra scheda, una finestra rimasta indietro): si aspetta, dicendolo
    r.onblocked = () => { ARCHIVIO.aspetta = true; try { renderMain(); } catch { /* la pagina non c'è ancora */ } };
  });
}
/* la connessione si può perdere (su iPhone succede dopo tanto tempo in sottofondo): alla prima scrittura che non va si riapre */
function idbConn(db) {
  let cur = null, apre = null;
  const segui = d => { d.onversionchange = () => { d.close(); if (cur === d) cur = null; }; d.onclose = () => { if (cur === d) cur = null; }; return (cur = d); };
  segui(db);
  return {
    db: () => cur || (apre ||= idbApri().then(segui).finally(() => { apre = null; })),
    perdi: () => { try { cur?.close(); } catch { /* già chiusa */ } cur = null; }
  };
}
const idbFine = (t, ko) => { t.onerror = t.onabort = () => ko(errSpazio(t.error || new Error('indexedDB'))); };
function idbTutto(db) {
  return new Promise((ok, ko) => {
    const t = db.transaction(IDB_TAB, 'readonly'), s = t.objectStore(IDB_TAB), kk = s.getAllKeys(), vv = s.getAll();
    t.oncomplete = () => { const out = {}; kk.result.forEach((k, i) => { (out[k[0]] ||= {})[k[1]] = vv.result[i]; }); ok(out); };
    idbFine(t, ko);
  });
}
function idbLeggi(db, keys) {   // solo alcuni documenti: quelli cambiati in un'altra scheda
  return new Promise((ok, ko) => {
    const t = db.transaction(IDB_TAB, 'readonly'), s = t.objectStore(IDB_TAB), rr = keys.map(k => s.get(k));
    t.oncomplete = () => ok(keys.map((k, i) => [k[0], k[1], rr[i].result ?? null]));
    idbFine(t, ko);
  });
}
function idbScrivi(db, ops, meta = []) {   // tutto o niente: una sola transazione, finita quando è sul disco
  return new Promise((ok, ko) => {
    let t;
    try {
      t = db.transaction(meta.length ? [IDB_TAB, IDB_SINC] : IDB_TAB, 'readwrite', {durability: 'strict'});
      const s = t.objectStore(IDB_TAB);
      for (const [c, id, v] of ops) v == null ? s.delete([c, id]) : s.put(v, [c, id]);
      // la versione nuova di un elemento viene sempre dopo quella che c'era, anche se l'orologio è tornato indietro
      if (meta.length) { const m = t.objectStore(IDB_SINC); for (const [c, id, x] of meta) { const g = m.get([c, id]); g.onsuccess = () => { const p = g.result; m.put(p && p.t >= x.t ? {...x, t: p.t + 1} : x, [c, id]); }; } }
    } catch (e) { try { t?.abort(); } catch { /* già chiusa */ } ko(errSpazio(e)); return; }
    t.oncomplete = () => ok();
    idbFine(t, ko);
  });
}

/* --- sincronizzazione con gli altri dispositivi (arriverà con lo script dell'impresa): le operazioni sull'archivio --- */
const sincLocale = (c, id) => c === 'impostazioni' && id === 'posta';   // il collegamento allo script e la posta: di questo dispositivo
const sincDaMandare = (c, id, v, prima) => !sincLocale(c, id) && !v?.esempio && !(v == null && prima?.esempio);   // gli esempi restano qui
const dopoSinc = (t1, d1, t2, d2) => t1 > t2 || (t1 === t2 && String(d1) > String(d2));   // la modifica più recente; a pari ora, il dispositivo con il nome dopo
function idbTx(db, tabelle, modo, fn) {
  return new Promise((ok, ko) => {
    let t, out;
    try { t = db.transaction(tabelle, modo); out = fn(...[].concat(tabelle).map(n => t.objectStore(n))); }
    catch (e) { try { t?.abort(); } catch { /* già chiusa */ } ko(errSpazio(e)); return; }
    t.oncomplete = () => ok(typeof out === 'function' ? out() : out);
    idbFine(t, ko);
  });
}
// le modifiche fatte qui e non ancora mandate (al massimo n), con il valore che hanno adesso: [c, id, v, t, d]
const idbInAttesa = (db, n) => idbTx(db, [IDB_TAB, IDB_SINC], 'readonly', (dati, sinc) => {
  const rr = [], q = sinc.index('inv').getAllKeys(0, n);
  q.onsuccess = () => { for (const k of q.result) rr.push([k, dati.get(k), sinc.get(k)]); };
  return () => rr.map(([k, a, b]) => [k[0], k[1], a.result ?? null, b.result?.t || 0, b.result?.d || '']);
});
const idbContaAttesa = db => idbTx(db, IDB_SINC, 'readonly', sinc => { const q = sinc.index('inv').count(0); return () => q.result; });
// mandate: non più da mandare, a meno che nel frattempo non siano cambiate di nuovo
const idbInviati = (db, lista) => idbTx(db, IDB_SINC, 'readwrite', sinc => {
  for (const [c, id, , t, d] of lista) { const g = sinc.get([c, id]); g.onsuccess = () => { const m = g.result; if (m && m.inv === 0 && m.t === t && m.d === d) sinc.put({...m, inv: 1}, [c, id]); }; }
});
// modifiche degli altri dispositivi [c, id, v, t, d]: entrano quelle più recenti di quello che c'è qui; rende quelle entrate
const idbRemoti = (db, voci) => idbTx(db, [IDB_TAB, IDB_SINC], 'readwrite', (dati, sinc) => {
  const prese = [];
  for (const e of voci) {
    const [c, id, v, t, d] = e;
    if (sincLocale(c, id) || !COLS.includes(c)) continue;
    const g = sinc.get([c, id]);
    g.onsuccess = () => {
      const m = g.result;
      if (m && !dopoSinc(t, d, m.t, m.d)) return;
      if (v == null) dati.delete([c, id]); else dati.put(v, [c, id]);
      sinc.put({t, d, inv: 1}, [c, id]); prese.push(e);
    };
  }
  return () => prese;
});
// tutti i dati dell'impresa al posto di quelli di qui (restano gli elementi di questo dispositivo: tieni)
const idbSostituisci = (db, voci, tieni) => idbTx(db, [IDB_TAB, IDB_SINC], 'readwrite', (dati, sinc) => {
  for (const c of COLS) dati.delete(IDBKeyRange.bound([c], [c, []]));
  sinc.clear();
  for (const [c, id, v] of tieni) dati.put(v, [c, id]);
  for (const [c, id, v, t, d] of voci) {
    if (sincLocale(c, id) || !COLS.includes(c)) continue;
    if (v != null) dati.put(v, [c, id]);
    sinc.put({t, d, inv: 1}, [c, id]);
  }
});
// da mandare tutti insieme (la prima volta, o quando lo script è ripartito da capo), con l'ora che hanno, o 0 se non si sa
const idbSegna = (db, chiavi, disp) => idbTx(db, IDB_SINC, 'readwrite', sinc => {
  for (const [c, id] of chiavi) { const g = sinc.get([c, id]); g.onsuccess = () => sinc.put({t: g.result?.t || 0, d: disp, inv: 0}, [c, id]); }
});
// gli elementi cancellati di cui resta il segno: per rimandarli come cancellati
const idbCancellati = db => idbTx(db, [IDB_TAB, IDB_SINC], 'readonly', (dati, sinc) => {
  const out = [], q = sinc.getAllKeys();
  q.onsuccess = () => { for (const k of q.result) { const g = dati.getKey(k); g.onsuccess = () => { if (g.result === undefined) out.push(k); }; } };
  return () => out;
});
const idbMeta = (db, nome, valore) => idbScrivi(db, [[IDB_META, nome, valore]]);

const entro = (p, ms) => new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error('tempo scaduto')), ms); p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); ko(e); }); });
/* apre l'archivio del dispositivo. La prima volta porta in IndexedDB i dati del vecchio archivio nel localStorage,
   li rilegge per controllare che ci siano tutti e solo allora libera il localStorage. Se IndexedDB non va, resta il localStorage. */
async function apriArchivio(key) {
  const altrove = () => {
    // il browser non lascia salvare niente (per esempio Safari con «Blocca tutti i cookie»): si prova l'app in memoria
    try { localStorage.getItem(key); } catch { ARCHIVIO.tipo = 'bloccato'; return localDB(null); }
    // l'archivio era già passato in IndexedDB, che ora non si apre: il localStorage è vuoto, e partire da vuoto
    // farebbe credere che i dati non ci sono più (e perdere quello che si inserisce): meglio dirlo
    if (lsGet('cf-archivio') === 'idb' && !lsGet(key)) { ARCHIVIO.tipo = 'errore'; return localDB(null); }
    ARCHIVIO.tipo = 'ls'; return localDB(key);
  };
  let c = null;
  try { c = typeof indexedDB === 'undefined' ? null : indexedDB; } catch { c = null; }   // anche solo nominarlo può essere vietato
  if (!c) return altrove();
  const apre = idbApri().then(async d => { try { return [d, await idbTutto(d)]; } catch (e) { d.close(); throw e; } });
  let db, st;
  try { [db, st] = await entro(apre, 10000); }
  catch { apre.then(([d]) => d.close(), () => {}); return altrove(); }
  if (!st[IDB_META]?.archivio) {
    let vecchio = {};
    try { vecchio = JSON.parse(lsGet(key) || '{}') || {}; } catch { vecchio = {}; }
    const ops = Object.entries(vecchio).filter(([c, v]) => c !== IDB_META && v && typeof v === 'object')
      .flatMap(([c, v]) => Object.entries(v).filter(([, d]) => d && typeof d === 'object').map(([id, d]) => [c, id, d]));
    try {
      await idbScrivi(db, [...ops, [IDB_META, 'archivio', {versione: 1, creato: Date.now(), dalBrowser: ops.length}]]);
      st = await idbTutto(db);
      if (!st[IDB_META]?.archivio || !ops.every(([c, id]) => st[c] && id in st[c])) throw new Error('copia incompleta');
    } catch { db.close(); return altrove(); }   // qualcosa non torna: si resta nel localStorage, dove i dati ci sono ancora
  }
  // da qui il vecchio archivio non serve più, e non va riletto (lo riscriverebbe solo una versione vecchia dell'app)
  try { localStorage.removeItem(key); } catch { /* niente */ }
  lsSet('cf-archivio', 'idb');
  ARCHIVIO.tipo = 'idb';
  ARCHIVIO.sincro = st[IDB_META]?.sincro || null;
  delete st[IDB_META];
  const cx = idbConn(db), bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel('cantiere-flow-archivio') : null;
  const conn = async () => { let d = cx.db(); if (d.then) d = await d; return d; };
  const avvisa = msg => { try { bc?.postMessage(msg); } catch { /* le altre schede si aggiornano alla prossima apertura */ } };
  const m = memDB(st, async (ops, prima) => {
    // con la sincronizzazione accesa (o in pausa) ogni modifica fatta qui si segna da mandare, con l'ora dello script
    const sx = ARCHIVIO.sincro, meta = sx?.traccia ? ops.flatMap(([c, id, v], i) => sincDaMandare(c, id, v, prima[i]) ? [[c, id, {t: oraSinc(), d: sx.disp, inv: 0}]] : []) : [];
    for (let t = 0; ; t++) {
      try { await idbScrivi(await conn(), ops, meta); break; }
      catch (e) { if (t || e?.code === 'quota_exceeded') throw e; cx.perdi(); }   // connessione persa: si riapre e si riprova una volta
    }
    avvisa(ops.map(([c, id]) => [c, id]));
    if (meta.length) ARCHIVIO.dopoScrittura?.();
  });
  if (bc) bc.onmessage = async e => {
    try {
      if (e.data?.tutto) { const nuovo = await idbTutto(await conn()); ARCHIVIO.sincro = nuovo[IDB_META]?.sincro || ARCHIVIO.sincro; delete nuovo[IDB_META]; m.tutto(nuovo); return; }
      if (e.data?.sincro) { ARCHIVIO.sincro = e.data.sincro; bump(); return; }
      const kk = (Array.isArray(e.data) ? e.data : []).filter(k => Array.isArray(k) && k.length === 2 && k[0] !== IDB_META);
      if (kk.length) m.fuori(await idbLeggi(await conn(), kk));
    } catch { /* alla prossima apertura */ }
  };
  // per sincro.js: le operazioni sull'archivio, ciascuna in una transazione, e poi la memoria e le altre schede
  m.sinc = {
    inAttesa: async n => idbInAttesa(await conn(), n),
    contaAttesa: async () => idbContaAttesa(await conn()),
    inviati: async lista => idbInviati(await conn(), lista),
    async remoti(voci) {
      if (!voci.length) return [];
      const rif = m.rif(voci), prese = await idbRemoti(await conn(), voci);
      m.fuori(prese, rif); avvisa(prese.map(([c, id]) => [c, id]));
      return prese;
    },
    async sostituisci(voci) {
      const tieni = [...Object.entries(st)].flatMap(([c, v]) => Object.entries(v || {}).filter(([id]) => sincLocale(c, id)).map(([id, d]) => [c, id, d]));
      await idbSostituisci(await conn(), voci, tieni);
      const nuovo = {};
      for (const [c, id, d] of tieni) (nuovo[c] ||= {})[id] = d;
      for (const [c, id, v] of voci) if (v != null && !sincLocale(c, id) && COLS.includes(c)) (nuovo[c] ||= {})[id] = v;
      m.tutto(nuovo); avvisa({tutto: 1});
    },
    async segnaTutti(salta) {   // salta: chiavi uguali allo script, che non serve rimandare
      const chiavi = [];
      for (const [c, v] of Object.entries(st)) for (const [id, d] of Object.entries(v || {})) if (sincDaMandare(c, id, d) && !salta?.has(c + '\u0001' + id)) chiavi.push([c, id]);
      const d = await conn();
      for (const k of await idbCancellati(d)) if (!salta?.has(k[0] + '\u0001' + k[1])) chiavi.push(k);
      await idbSegna(d, chiavi, ARCHIVIO.sincro?.disp || '');
      return chiavi.length;
    },
    async salva(patch) {   // lo stato della sincronizzazione di questo dispositivo, in «_meta», per tutte le schede
      ARCHIVIO.sincro = {...(ARCHIVIO.sincro || {}), ...patch};
      await idbMeta(await conn(), 'sincro', ARCHIVIO.sincro);
      avvisa({sincro: ARCHIVIO.sincro});
      return ARCHIVIO.sincro;
    },
    async rileggi() { const t = await idbTx(await conn(), IDB_TAB, 'readonly', s => { const g = s.get([IDB_META, 'sincro']); return () => g.result; }); if (t) ARCHIVIO.sincro = t; return ARCHIVIO.sincro; }
  };
  // i file dei documenti (foto e PDF): una tabella a parte, fuori dalla memoria e dalla sincronizzazione
  const conFile = async fn => { try { return await fn(await conn()); } catch (e) { if (e?.code === 'quota_exceeded') throw e; cx.perdi(); return fn(await conn()); } };
  m.file = {
    put: (id, rec) => conFile(d => idbTx(d, IDB_FILE, 'readwrite', s => { s.put(rec, id); })),
    get: id => conFile(d => idbTx(d, IDB_FILE, 'readonly', s => { const g = s.get(id); return () => g.result || null; })),
    del: ids => conFile(d => idbTx(d, IDB_FILE, 'readwrite', s => { for (const id of [].concat(ids)) s.delete(id); })),
    chiavi: () => conFile(d => idbTx(d, IDB_FILE, 'readonly', s => { const g = s.getAllKeys(); return () => g.result || []; })),
  };
  return m;
}
const oraSinc = () => Date.now() + (+ARCHIVIO.sincro?.scarto || 0);   // l'ora dello script, così i dispositivi si confrontano con lo stesso orologio
/* chiede al browser di non cancellare l'archivio quando gli serve spazio: da sola una volta al mese, oppure dal pulsante */
async function archivioProtetto(chiedi) {
  const sto = navigator.storage;
  if (S.mode !== 'local' || ARCHIVIO.tipo === 'errore' || ARCHIVIO.tipo === 'bloccato' || !sto?.persisted) return false;
  try {
    let p = await sto.persisted();
    const mese = new Date().toISOString().slice(0, 7);
    if (!p && sto.persist && (chiedi || (registered() && lsGet('cf-protezione') !== mese))) { if (!chiedi) lsSet('cf-protezione', mese); p = await sto.persist(); }
    if (ARCHIVIO.persistente !== p) { ARCHIVIO.persistente = p; bump(); }
    return p;
  } catch { return false; }
}
/* app aperta nel browser invece che installata: su iPhone e iPad, e in Safari sul Mac, i dati di un sito
   che non si apre per 7 giorni si possono cancellare; l'app sulla schermata Home no */
const appInstallata = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const rischioSafari = () => S.mode !== 'local' || ARCHIVIO.tipo === 'errore' || ARCHIVIO.tipo === 'bloccato' || appInstallata() ? '' : notifIos() ? 'ios' : /^Apple/.test(navigator.vendor || '') && /Macintosh/.test(navigator.userAgent) ? 'mac' : '';
