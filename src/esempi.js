/* ---------- dati di esempio: un'impresa edile con magazzino, officina e quattro cantieri ----------
   Si generano giorno per giorno, riferiti a oggi: consegne ai cantieri secondo le loro lavorazioni, calcestruzzo, ferro
   e sabbia consegnati direttamente in cantiere, riordini quando il magazzino scende sotto scorta, rientri di avanzi, un
   inventario in officina e del cemento bagnato da buttare. A fine mese ogni fornitore manda la fattura differita con i
   DDT del mese, e quelle dei mesi passati si importano davvero (con la stessa lettura delle fatture vere): una di Acciai
   Meridionali fa pagare sei barre in più. La fattura di Edilmateriali del mese più vecchio ancora aperto si prova a mano:
   la prepara «Prova con la fattura di esempio», con un DDT mai registrato, un prezzo più alto e due sacchi in più. */
const ES_GIORNI = 75;
const ES_FORN = {
  edil: {nome: 'Edilmateriali Sud S.r.l.', piva: '02814560797', telefono: '0965 312480', note: 'Rivendita edile: consegna con la gru in giornata, fattura differita a fine mese.', ddt: 1402, ft: 2141},
  acciai: {nome: 'Acciai Meridionali S.p.A.', piva: '01938270806', telefono: '0961 774102', note: 'Ferro e reti, anche direttamente in cantiere.', ddt: 860, ft: 1170},
  beton: {nome: 'Betonsud S.r.l.', piva: '03177420794', telefono: '0965 900211', note: 'Calcestruzzo preconfezionato con autobetoniera e pompa.', ddt: 3305, ft: 512},
  idro: {nome: 'Idrotermica del Sud S.r.l.', piva: '02455190801', note: '', ddt: 552, ft: 377},
  elettro: {nome: 'Elettroforniture S.r.l.', piva: '01622840793', note: '', ddt: 2205, ft: 940},
  ferr: {nome: 'Ferramenta Il Bullone', piva: '02999310807', note: 'Banco aperto il sabato mattina.', ddt: 91, ft: 158},
  legno: {nome: 'Legnami del Sud S.r.l.', piva: '01877650794', note: '', ddt: 418, ft: 233}
};
/* [chiave, nome, codice, categoria, unità, conversioni, scorta, fornitore, prezzo per unità, descrizione in fattura, unità in fattura, unità di magazzino per unità in fattura, dove sta, passo dei riordini] */
const ES_ART = [
  ['cem', 'Cemento Portland 32,5 R', 'CEM325', 'leganti', 'sacco', [['bancale', 60], ['kg', .04]], 40, 'edil', 6.2, 'CEMENTO PORTLAND 32,5R SACCHI DA 25 KG', 'NR', 1, 'mag', 60],
  ['malta', 'Malta bastarda M5', 'MAL-M5', 'leganti', 'sacco', [['bancale', 56]], 30, 'edil', 4.9, 'MALTA PREMISCELATA M5 SACCO 25 KG', 'NR', 1, 'mag', 56],
  ['colla', 'Colla per piastrelle C2TE', 'COL-C2TE', 'leganti', 'sacco', [['bancale', 48]], 12, 'edil', 9.4, 'ADESIVO CEMENTIZIO C2TE GRIGIO SACCO 25 KG', 'SC', 1, 'mag', 48],
  ['intonaco', 'Intonaco di fondo calce-cemento', 'INT-BC', 'leganti', 'sacco', [['bancale', 50]], 25, 'edil', 5.6, 'INTONACO DI FONDO CALCE-CEMENTO SACCO 30 KG', 'NR', 1, 'mag', 50],
  ['sabbia', 'Sabbia lavata 0/4', 'SAB04', 'inerti', 't', [['m3', 1.5]], 0, 'edil', 24, 'SABBIA LAVATA 0/4 SFUSA', 'TN', 1, '', 0],
  ['cls25', 'Calcestruzzo C25/30 XC2', 'C25XC2', 'cls', 'm3', [], 0, 'beton', 98, 'CALCESTRUZZO C25/30 XC2 S4 DMAX 31,5', 'MC', 1, '', 0],
  ['cls30', 'Calcestruzzo C30/37 XC3', 'C30XC3', 'cls', 'm3', [], 0, 'beton', 108, 'CALCESTRUZZO C30/37 XC3 S4 DMAX 25', 'MC', 1, '', 0],
  ['poroton', 'Blocco porizzato 30x25x19', 'BLP30', 'laterizi', 'pz', [['bancale', 60]], 240, 'edil', 1.35, 'BLOCCO LATERIZIO PORIZZATO 30X25X19', 'PZ', 1, 'mag', 240],
  ['forato', 'Mattone forato 8x25x25', 'FOR8', 'laterizi', 'pz', [['bancale', 200]], 400, 'edil', .42, 'FORATO 8X25X25', 'NR', 1, 'mag', 400],
  ['t8', 'Tondino B450C ø8', 'B450-08', 'ferro', 'kg', [['barra', 4.74]], 280, 'acciai', .92, 'BARRE B450C D.8 MM L=12 M', 'KG', 1, 'off', 4.74 * 60],
  ['t12', 'Tondino B450C ø12', 'B450-12', 'ferro', 'kg', [['barra', 10.66]], 600, 'acciai', .88, 'BARRE B450C D.12 MM L=12 M', 'KG', 1, 'off', 10.66 * 60],
  ['t16', 'Tondino B450C ø16', 'B450-16', 'ferro', 'kg', [['barra', 18.94]], 450, 'acciai', .87, 'BARRE B450C D.16 MM L=12 M', 'KG', 1, 'off', 18.94 * 40],
  ['rete', 'Rete elettrosaldata ø6 20x20 2x3 m', 'RES6-2020', 'ferro', 'pannello', [['kg', .0752]], 0, 'acciai', 13.3, 'RETE ELETTROSALDATA D.6 MAGLIA 20X20 MT 2X3', 'NR', 1, '', 0],
  ['filo', 'Filo di ferro cotto ø1,4', 'FIL14', 'ferro', 'kg', [['rotolo', 25]], 20, 'ferr', 2.1, 'FILO COTTO NERO D.1,4 ROTOLO 25 KG', 'KG', 1, 'off', 50],
  ['distanz', 'Distanziatori per ferri h 3 cm', 'DIST30', 'ferro', 'conf', [], 3, 'ferr', 16, 'DISTANZIATORI COPRIFERRO 3 CM CF 500', 'CF', 1, 'off', 6],
  ['tavola', 'Tavola abete 4 m sp. 25 mm', 'TAV4', 'legname', 'pz', [], 30, 'legno', 11.8, 'TAVOLA ABETE GREZZA MT 4 SP 25', 'NR', 1, 'mag', 60],
  ['cassero', 'Pannello cassero 3 strati 200x50', 'PAN350', 'legname', 'pz', [], 16, 'legno', 31.5, 'PANNELLO 3 STRATI GIALLO 200X50X2,7', 'NR', 1, 'mag', 40],
  ['disarm', 'Disarmante per casseri', 'DIS25', 'chimici', 'l', [['tanica', 25]], 50, 'ferr', 2.2, 'DISARMANTE EMULSIONABILE TANICA LT 25', 'NR', 25, 'mag', 100],
  ['eps', 'Pannello EPS 100 mm', 'EPS100', 'isolanti', 'm2', [['pacco', 3]], 30, 'edil', 9.4, 'LASTRA EPS 100 GRAFITE SP. 100 MM', 'MQ', 1, 'mag', 60],
  ['guaina', 'Guaina bituminosa 4 mm', 'GUA4', 'isolanti', 'rotolo', [['m2', .1]], 6, 'edil', 52, 'MEMBRANA BITUMINOSA 4 MM -10° ROTOLO 10 MQ', 'RT', 1, 'mag', 12],
  ['primer', 'Primer bituminoso', 'PRIM20', 'isolanti', 'l', [['secchio', 20]], 0, 'edil', 3.9, '', 'LT', 1, 'mag', 0],
  ['pvc110', 'Tubo PVC ø110 SN4', 'PVC110', 'idraulica', 'm', [['barra', 3]], 30, 'idro', 4.1, 'TUBO PVC SN4 D.110 BARRA 3 MT', 'MT', 1, 'mag', 60],
  ['pvc125', 'Tubo PVC ø125 SN4', 'PVC125', 'idraulica', 'm', [['barra', 3]], 18, 'idro', 5.3, 'TUBO PVC SN4 D.125 BARRA 3 MT', 'MT', 1, 'mag', 36],
  ['curva', 'Curva PVC ø110 45°', 'CUR110', 'idraulica', 'pz', [], 10, 'idro', 2.3, 'CURVA PVC D.110 45 GRADI', 'NR', 1, 'mag', 24],
  ['pozz', 'Pozzetto in cls 40x40', 'POZ40', 'idraulica', 'pz', [], 3, 'edil', 18.5, 'POZZETTO PREFABBRICATO CLS 40X40X40', 'NR', 1, 'mag', 6],
  ['corrug', 'Tubo corrugato ø25', 'COR25', 'elettrico', 'm', [['rotolo', 50]], 100, 'elettro', .38, 'TUBO CORRUGATO D.25 ROTOLO 50 MT', 'MT', 1, 'mag', 200],
  ['cavo', 'Cavo FG16OR16 3G2,5', 'FG16-3G25', 'elettrico', 'm', [['matassa', 100]], 100, 'elettro', 1.45, 'CAVO FG16OR16 0,6/1KV 3G2,5 MATASSA 100 MT', 'MT', 1, 'mag', 300],
  ['scatola', 'Scatola di derivazione 150x110', 'SCD150', 'elettrico', 'pz', [], 10, 'elettro', 3.2, 'SCATOLA DERIVAZIONE INCASSO 150X110X70', 'NR', 1, 'mag', 30],
  ['silicone', 'Silicone acetico trasparente', 'SIL-T', 'chimici', 'cartuccia', [['conf', 12]], 12, 'ferr', 3.9, 'SILICONE ACETICO TRASPARENTE 280 ML', 'NR', 1, 'mag', 24],
  ['schiuma', 'Schiuma poliuretanica 750 ml', 'SCH750', 'chimici', 'bombola', [['conf', 12]], 12, 'ferr', 6.8, 'SCHIUMA POLIURETANICA PISTOLA 750 ML', 'NR', 1, 'mag', 24],
  ['tasselli', 'Tasselli in nylon 10x60', 'TAS1060', 'ferramenta', 'conf', [], 6, 'ferr', 7.5, 'TASSELLO NYLON 10X60 CF 100 PZ', 'CF', 1, 'mag', 10],
  ['chiodi', 'Chiodi da carpenteria 70 mm', 'CHI70', 'ferramenta', 'kg', [], 15, 'ferr', 3.8, 'CHIODI TESTA PIANA 70 MM', 'KG', 1, 'mag', 25]
].map(x => ({k: x[0], nome: x[1], codice: x[2], cat: x[3], u: x[4], conv: x[5], scorta: x[6], forn: x[7], prezzo: x[8], descr: x[9], um: x[10], kf: x[11], dove: x[12], passo: x[13]}));
const ESA = Object.fromEntries(ES_ART.map(a => [a.k, a]));
// [articolo, da, a, passo, unità sul DDT]: quanto parte di solito per un cantiere
const ES_DOSI = {cem: [10, 30, 5], malta: [10, 28, 2], colla: [4, 12, 2], intonaco: [10, 30, 5], poroton: [60, 300, 60], forato: [100, 400, 50],
  t8: [4.74 * 10, 4.74 * 30, 4.74 * 5, 'barra'], t12: [10.66 * 10, 10.66 * 40, 10.66 * 5, 'barra'], t16: [18.94 * 6, 18.94 * 24, 18.94 * 2, 'barra'],
  filo: [5, 10, 5], distanz: [1, 2, 1], tavola: [10, 30, 5], cassero: [6, 16, 2], disarm: [25, 25, 25, 'tanica'], chiodi: [2, 5, 1],
  eps: [9, 30, 3], guaina: [3, 8, 1], primer: [20, 40, 20, 'secchio'], pvc110: [9, 30, 3, 'barra'], pvc125: [6, 18, 3, 'barra'], curva: [4, 12, 2], pozz: [1, 3, 1],
  corrug: [50, 100, 50], cavo: [50, 150, 50], scatola: [5, 15, 5], silicone: [4, 12, 4], schiuma: [2, 6, 2], tasselli: [1, 2, 1]};
// i cantieri: aperti a qualche giorno dall'inizio (o prima), con quello che usano nelle loro fasi
const ES_CANT = [
  {k: 'roma', nome: 'Palazzina Via Roma 12', ind: 'Via Roma 12', n: '014', cliente: 'Condominio Via Roma 12', resp: 'Giuseppe Ferraro', da: 2, budget: 32000, p: .55,
    mix: () => ['malta', 'colla', 'intonaco', 'forato', 'cem', 'pvc110', 'curva', 'corrug', 'cavo', 'scatola', 'silicone', 'schiuma', 'tasselli', 'eps']},
  {k: 'scuola', nome: 'Scuola media G. Pascoli', ind: 'Viale della Repubblica 40', n: '017', cliente: 'Comune, Lavori pubblici', resp: 'Antonio Greco', da: 8, budget: 58000, p: .45,
    mix: () => ['t12', 't16', 't8', 'cassero', 'tavola', 'disarm', 'chiodi', 'filo', 'distanz', 'cem', 'malta']},
  {k: 'villetta', nome: 'Villetta Morabito', ind: 'Contrada Lupia, lotto 7', n: '021', cliente: 'Fam. Morabito', resp: 'Francesco Romeo', da: ES_GIORNI - 22, budget: 41000, p: .6,
    mix: g => g < 10 ? ['cassero', 'tavola', 'disarm', 'chiodi', 'filo', 'distanz', 't8'] : ['poroton', 'malta', 'cem', 'pvc110', 'pvc125', 'pozz', 'curva']},
  {k: 'capannone', nome: 'Capannone Zona Industriale', ind: 'Zona industriale, lotto 22', n: '009', cliente: 'Logistica Meridionale S.r.l.', resp: 'Domenico Russo', da: -25, a: ES_GIORNI - 10, budget: 26000, p: .5,
    mix: () => ['guaina', 'primer', 'eps', 'silicone', 'schiuma', 'tasselli', 'scatola', 'cavo', 'corrug']}
];
function esRng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// il listino del fornitore: il ferro sale del 2,5% a metà periodo, cementi e malte del 2% nelle ultime settimane (sotto la soglia: tornano)
function esPrezzo(a, iso) {
  const T = today(), S0 = addDays(T, -ES_GIORNI);
  let p = a.prezzo;
  if (a.cat === 'ferro' && iso >= addDays(S0, 45)) p *= 1.025;
  if (a.cat === 'leganti' && iso >= addDays(T, -20)) p *= 1.02;
  return Math.round(p * 10000) / 10000;
}
const esId = (t, k) => `es-${t}-${k}`;

function buildSample() {
  const T = today(), S0 = addDays(T, -ES_GIORNI), anno = S0.slice(0, 4), rnd = esRng(+T.replace(/-/g, '') % 100000 + 17);
  const feriale = iso => { const g = parseIso(iso).getUTCDay(); return g !== 0 && g !== 6; };
  const tra = (lo, hi, step) => lo + Math.floor(rnd() * (Math.floor((hi - lo) / step + 1e-9) + 1)) * step;
  const out = [], put0 = (c, id, v) => out.push([c, id, {...v, esempio: true}]);
  const t0 = Date.now() - (ES_GIORNI + 2) * 864e5, nOra = {};
  const ora = iso => parseIso(iso).getTime() + 7 * 3600e3 + (nOra[iso] = (nOra[iso] || 0) + 1) * 17 * 60e3;   // in ordine, dalle 7 del mattino
  // fornitori, con gli abbinamenti già imparati dalle fatture di prima (il primer no: arriva nuovo con la fattura di esempio)
  for (const [k, f] of Object.entries(ES_FORN)) {
    const ab = {};
    for (const a of ES_ART) if (a.forn === k && a.descr) ab['c:' + feNorm(a.codice)] = {a: esId('a', a.k), f: a.kf, d: a.descr, um: a.um};
    put0('fornitori', esId('f', k), {nome: f.nome, piva: f.piva, telefono: f.telefono || '', email: '', note: f.note, abbinamenti: ab, creato: t0});
  }
  for (const a of ES_ART) put0('articoli', esId('a', a.k), {nome: a.nome, codice: a.codice, categoria: a.cat, unita: a.u, conv: a.conv.map(([u, k]) => ({u, k})), scortaMin: a.scorta, fornitoreId: esId('f', a.forn), note: '', archiviato: false, creato: t0});
  const MAG = esId('l', 'mag'), OFF = esId('l', 'off');
  put0('luoghi', MAG, {tipo: 'magazzino', nome: 'Magazzino centrale', indirizzo: 'Via dell’Industria 14', stato: 'aperto', creato: t0});
  put0('luoghi', OFF, {tipo: 'officina', nome: 'Officina ferro', indirizzo: 'Via dell’Industria 14, capannone B', stato: 'aperto', note: 'Taglio e piegatura del ferro.', creato: t0});
  const lavorativo = iso => { while (!feriale(iso)) iso = addDays(iso, -1); return iso; };
  const cant = ES_CANT.map(c => ({...c, id: esId('l', c.k), ap: addDays(S0, c.da), ch: c.a != null ? lavorativo(addDays(S0, c.a)) : ''}));
  for (const c of cant) put0('luoghi', c.id, {tipo: 'cantiere', nome: c.nome, indirizzo: c.ind, commessa: `C-${c.ap.slice(0, 4)}-${c.n}`, cliente: c.cliente, responsabile: c.resp, apertura: c.ap, budget: c.budget, stato: c.ch ? 'chiuso' : 'aperto', ...(c.ch ? {chiusura: c.ch} : {}), note: '', creato: t0});
  // lo stato durante la simulazione
  const stk = {[MAG]: new Map(), [OFF]: new Map()}, cons = new Map(cant.map(c => [c.id, new Map()]));
  const docs = [], numDdt = {}, numDi = {}, ordini = new Map();
  const dove = a => a.dove === 'off' ? OFF : MAG;
  const g = (l, k) => stk[l].get(k) || 0, sposta = (l, k, q) => stk[l].set(k, r6(g(l, k) + q));
  const rConsumo = (cid, k, q) => { const m = cons.get(cid); m.set(k, r6((m.get(k) || 0) + q)); };
  const riga = (k, qb, u) => { const a = ESA[k], kk = u && u !== a.u ? Object.fromEntries(a.conv)[u] || 1 : 1; return {id: uid(), articoloId: esId('a', k), qta: r6(qb), qDoc: r6(qb / kk), uDoc: u && kk ? u : a.u}; };
  const carico = (iso, forn, lid, righe, note = '') => { const f = ES_FORN[forn]; numDdt[forn] = (numDdt[forn] || f.ddt) + 1 + Math.floor(rnd() * 3); docs.push(['documenti', esId('d', docs.length + 1), {tipo: 'carico', fornitoreId: esId('f', forn), numero: String(numDdt[forn]), data: iso, luogoId: lid, note, righe, creato: ora(iso)}]); };
  const di = (iso, da, a, righe, note = '') => { const y = iso.slice(0, 4); numDi[y] = (numDi[y] || 0) + 1; docs.push(['documenti', esId('d', docs.length + 1), {tipo: 'trasferimento', daId: da, aId: a, numero: `${numDi[y]}/${y}`, data: iso, trasporto: 'Mittente, con mezzo proprio', note, righe, creato: ora(iso)}]); };
  // la merce che c'era all'inizio, con il prezzo pagato
  for (const [lid, quale] of [[MAG, 'mag'], [OFF, 'off']]) {
    const rr = [];
    for (const a of ES_ART.filter(x => x.dove === quale)) {
      const q = r6(a.scorta > 0 ? Math.ceil(a.scorta * 2.2 / a.passo) * a.passo : a.k === 'primer' ? 120 : 0); if (!(q > 0)) continue;
      sposta(lid, a.k, q); const r = riga(a.k, q); delete r.qta; rr.push({...r, delta: q, prezzo: esPrezzo(a, S0)});
    }
    docs.push(['documenti', esId('d', docs.length + 1), {tipo: 'rettifica', luogoId: lid, data: S0, motivo: 'iniziale', note: 'Merce presente quando si è cominciato a usare l’app.', righe: rr, creato: ora(S0)}]);
  }
  // consegne dirette in cantiere: getti di calcestruzzo, ferro, rete, sabbia
  const dirette0 = [
    ['roma', 5, 'edil', [['sabbia', 8]]], ['roma', 33, 'edil', [['sabbia', 6]]],
    ['scuola', 12, 'acciai', [['t12', 10.66 * 120, 'barra'], ['t16', 18.94 * 60, 'barra']]], ['scuola', 16, 'beton', [['cls30', 22]]], ['scuola', 30, 'beton', [['cls30', 18]]],
    ['scuola', 41, 'acciai', [['t12', 10.66 * 60, 'barra']]], ['scuola', 47, 'beton', [['cls30', 16]]], ['scuola', 62, 'beton', [['cls30', 12]]],
    ['villetta', ES_GIORNI - 20, 'acciai', [['rete', 30], ['t12', 10.66 * 40, 'barra'], ['t16', 18.94 * 24, 'barra']]], ['villetta', ES_GIORNI - 18, 'beton', [['cls25', 26]]],
    ['villetta', ES_GIORNI - 11, 'beton', [['cls25', 14]]], ['villetta', ES_GIORNI - 9, 'edil', [['sabbia', 12]]], ['villetta', ES_GIORNI - 4, 'beton', [['cls25', 9]]]
  ];
  // un giorno di festa sposta la consegna al primo giorno lavorativo
  const dirette = dirette0.map(([c, gg, f, xs]) => { while (!feriale(addDays(S0, gg))) gg++; return [c, gg, f, xs]; }).filter(x => x[1] <= ES_GIORNI);
  const fatto = {};
  for (let gi = 0; gi <= ES_GIORNI; gi++) {
    const iso = addDays(S0, gi);
    if (!feriale(iso)) continue;
    // arrivano gli ordini fatti nei giorni prima
    for (const [k, o] of [...ordini]) if (ordini.has(k) && o.iso <= iso) {
      const a = ESA[k], lid = dove(a); ordini.delete(k);
      const stessi = [...ordini].filter(([k2, o2]) => ESA[k2].forn === a.forn && o2.iso <= addDays(iso, 1) && dove(ESA[k2]) === lid);
      for (const [k2] of stessi) ordini.delete(k2);
      const rr = [[k, o.q], ...stessi.map(([k2, o2]) => [k2, o2.q])].map(([kk, q]) => { sposta(lid, kk, q); const u = ES_DOSI[kk]?.[3]; return riga(kk, q, u === 'barra' && ESA[kk].cat === 'ferro' ? 'barra' : ESA[kk].conv.find(([uu, kv]) => kv > 1 && Math.abs(q / kv - Math.round(q / kv)) < 1e-6)?.[0] || ESA[kk].u); });
      carico(iso, a.forn, lid, rr);
    }
    for (const [ck, gg, forn, xs] of dirette) if (gg === gi) { const c = cant.find(z => z.k === ck); const rr = xs.map(([k, q, u]) => { rConsumo(c.id, k, q); return riga(k, q, u); }); carico(iso, forn, c.id, rr, ESA[xs[0][0]].cat === 'cls' ? 'Getto con pompa.' : ''); }
    // le consegne ai cantieri aperti
    for (const c of cant) {
      if (iso < c.ap || (c.ch && iso >= c.ch) || rnd() > c.p) continue;
      const mix = c.mix(daysBetween(c.ap, iso)).filter(k => ES_DOSI[k]), n = 2 + Math.floor(rnd() * 3), scelti = [];
      while (scelti.length < Math.min(n, mix.length)) { const k = mix[Math.floor(rnd() * mix.length)]; if (!scelti.includes(k)) scelti.push(k); }
      for (const lid of [MAG, OFF]) {
        const rr = [];
        for (const k of scelti.filter(k => dove(ESA[k]) === lid)) {
          const [lo, hi, st, u] = ES_DOSI[k]; let q = r6(tra(lo, hi, st));
          if (g(lid, k) < q) q = r6(Math.floor(g(lid, k) / st) * st);
          if (q < lo - 1e-6) continue;
          sposta(lid, k, -q); rConsumo(c.id, k, q); rr.push(riga(k, q, u));
        }
        if (rr.length) di(iso, lid, c.id, rr);
      }
    }
    // qualche avanzo rientra
    for (const c of cant) {
      if (iso < addDays(c.ap, 8) || (c.ch && iso >= c.ch) || rnd() > .05) continue;
      const m = cons.get(c.id), ks = [...m].filter(([k, q]) => ES_DOSI[k] && ESA[k].dove && q >= ES_DOSI[k][2] * 3).map(([k]) => k);
      if (!ks.length) continue;
      const k = ks[Math.floor(rnd() * ks.length)], st = ES_DOSI[k][2], q = r6(Math.max(st, Math.floor(m.get(k) * (.1 + rnd() * .15) / st) * st)), lid = dove(ESA[k]);
      rConsumo(c.id, k, -q); sposta(lid, k, q); di(iso, c.id, lid, [riga(k, q, ES_DOSI[k][3])], 'Avanzato in cantiere.');
    }
    // dalla scuola alla villetta: le tavole e i pannelli dei casseri
    if (!fatto.casseri && gi >= ES_GIORNI - 19) {
      fatto.casseri = true;
      const s = cant.find(z => z.k === 'scuola'), v = cant.find(z => z.k === 'villetta'), m = cons.get(s.id), rr = [];
      for (const [k, q] of [['tavola', 20], ['cassero', 10]]) { const qq = Math.min(q, Math.floor((m.get(k) || 0) / 2)); if (qq > 0) { rConsumo(s.id, k, -qq); rConsumo(v.id, k, qq); rr.push(riga(k, qq)); } }
      if (rr.length) di(iso, s.id, v.id, rr, 'Casseri per le fondazioni della villetta.');
    }
    // il capannone chiude: gli avanzi tornano in magazzino
    const cap = cant.find(z => z.k === 'capannone');
    if (iso === cap.ch) {
      const m = cons.get(cap.id), rr = [];
      for (const [k, q] of m) { const d = ES_DOSI[k]; if (!d || !ESA[k].dove || q < d[2] * 2) continue; const qq = r6(Math.floor(q * .15 / d[2]) * d[2]); if (qq > 0) { rConsumo(cap.id, k, -qq); sposta(dove(ESA[k]), k, qq); rr.push(riga(k, qq, d[3])); } }
      if (rr.length) di(iso, cap.id, MAG, rr, 'Avanzi alla chiusura del cantiere.');
    }
    // cemento bagnato da buttare, e l'inventario dell'officina
    if (!fatto.rotto && gi >= 38 && g(MAG, 'cem') >= 4) { fatto.rotto = true; sposta(MAG, 'cem', -4); docs.push(['documenti', esId('d', docs.length + 1), {tipo: 'rettifica', luogoId: MAG, data: iso, motivo: 'rotto', note: 'Sacchi bagnati: bancale rimasto scoperto sotto la pioggia.', righe: [{...riga('cem', 4), delta: -4}].map(r => (delete r.qta, r)), creato: ora(iso)}]); }
    if (!fatto.inv && gi >= ES_GIORNI - 6) {
      fatto.inv = true;
      const rr = [];
      for (const [k, d] of [['t12', -10.66], ['filo', 2], ['distanz', 0]]) { const c0 = g(OFF, k), cnt = r6(Math.max(0, c0 + d)); sposta(OFF, k, r6(cnt - c0)); rr.push({id: uid(), articoloId: esId('a', k), qDoc: cnt, uDoc: ESA[k].u, contato: cnt, delta: r6(cnt - c0)}); }
      docs.push(['documenti', esId('d', docs.length + 1), {tipo: 'rettifica', luogoId: OFF, data: iso, motivo: 'inventario', note: 'Conta di fine mese in officina: manca una barra di ø12.', righe: rr, creato: ora(iso)}]);
    }
    // sotto scorta: si ordina, arriva in uno o due giorni
    for (const a of ES_ART) {
      if (!a.dove || !(a.scorta > 0) || ordini.has(a.k)) continue;
      const lid = dove(a), q0 = g(lid, a.k);
      if (q0 >= a.scorta) continue;
      const q = r6(Math.ceil((a.scorta * 2.5 - q0) / a.passo) * a.passo);
      let arr = addDays(iso, 1 + Math.floor(rnd() * 2)); while (!feriale(arr)) arr = addDays(arr, 1);
      if (arr <= T) ordini.set(a.k, {iso: arr, q});
    }
  }
  return {ops: [...out, ...docs.map(([c, id, v]) => [c, id, {...v, esempio: true}])], cant, MAG};
}

/* la fattura elettronica (FatturaPA) di un fornitore dell'esempio: righe nell'unità del fornitore, DDT con le loro righe */
function esFatturaXml({forn, numero, data, righe, ddt}) {
  const x = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c]));
  const n2 = v => (Math.round(v * 100) / 100).toFixed(2), n4 = v => (Math.round(v * 10000) / 10000).toFixed(4);
  const c = cfg(), f = ES_FORN[forn];
  let imp = 0;
  const linee = righe.map((r, i) => { const tot = Math.round(r.qta * r.prezzo * 100) / 100; imp += tot; return `<DettaglioLinee><NumeroLinea>${i + 1}</NumeroLinea>${r.codice ? `<CodiceArticolo><CodiceTipo>INTERNO</CodiceTipo><CodiceValore>${x(r.codice)}</CodiceValore></CodiceArticolo>` : ''}<Descrizione>${x(r.descr)}</Descrizione><Quantita>${n2(r.qta)}</Quantita><UnitaMisura>${x(r.um)}</UnitaMisura><PrezzoUnitario>${n4(r.prezzo)}</PrezzoUnitario><PrezzoTotale>${n2(tot)}</PrezzoTotale><AliquotaIVA>22.00</AliquotaIVA></DettaglioLinee>`; }).join('');
  imp = Math.round(imp * 100) / 100; const iva = Math.round(imp * 22) / 100;
  return `<?xml version="1.0" encoding="UTF-8"?>
<p:FatturaElettronica versione="FPR12" xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2"><FatturaElettronicaHeader><DatiTrasmissione><IdTrasmittente><IdPaese>IT</IdPaese><IdCodice>${f.piva}</IdCodice></IdTrasmittente><ProgressivoInvio>${x(numero)}</ProgressivoInvio><FormatoTrasmissione>FPR12</FormatoTrasmissione><CodiceDestinatario>0000000</CodiceDestinatario></DatiTrasmissione>
<CedentePrestatore><DatiAnagrafici><IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>${f.piva}</IdCodice></IdFiscaleIVA><Anagrafica><Denominazione>${x(f.nome)}</Denominazione></Anagrafica><RegimeFiscale>RF01</RegimeFiscale></DatiAnagrafici><Sede><Indirizzo>Via Nazionale</Indirizzo><NumeroCivico>1</NumeroCivico><CAP>89100</CAP><Comune>Reggio Calabria</Comune><Provincia>RC</Provincia><Nazione>IT</Nazione></Sede></CedentePrestatore>
<CessionarioCommittente><DatiAnagrafici><IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>${x(fePiva(c.piva) || '04412870796')}</IdCodice></IdFiscaleIVA><Anagrafica><Denominazione>${x(c.ragione || c.nome || 'Impresa Edile Esempio S.r.l.')}</Denominazione></Anagrafica></DatiAnagrafici><Sede><Indirizzo>Via dell’Industria</Indirizzo><NumeroCivico>14</NumeroCivico><CAP>89100</CAP><Comune>Reggio Calabria</Comune><Nazione>IT</Nazione></Sede></CessionarioCommittente></FatturaElettronicaHeader>
<FatturaElettronicaBody><DatiGenerali><DatiGeneraliDocumento><TipoDocumento>TD24</TipoDocumento><Divisa>EUR</Divisa><Data>${data}</Data><Numero>${x(numero)}</Numero><ImportoTotaleDocumento>${n2(imp + iva)}</ImportoTotaleDocumento></DatiGeneraliDocumento>${ddt.map(d => `<DatiDDT><NumeroDDT>${x(d.numero)}</NumeroDDT><DataDDT>${d.data}</DataDDT>${d.linee.map(n => `<RiferimentoNumeroLinea>${n}</RiferimentoNumeroLinea>`).join('')}</DatiDDT>`).join('')}</DatiGenerali>
<DatiBeniServizi>${linee}<DatiRiepilogo><AliquotaIVA>22.00</AliquotaIVA><ImponibileImporto>${n2(imp)}</ImponibileImporto><Imposta>${n2(iva)}</Imposta><EsigibilitaIVA>I</EsigibilitaIVA></DatiRiepilogo></DatiBeniServizi></FatturaElettronicaBody></p:FatturaElettronica>`;
}
// le righe della fattura per i DDT dati, nell'unità del fornitore; tocca: per cambiare una riga (sacchi in più, prezzo più alto)
function esRigheFattura(ds, tocca) {
  const righe = [], ddt = [];
  for (const d of ds) {
    const linee = [];
    for (const r of d.righe || []) {
      const a = ES_ART.find(z => esId('a', z.k) === r.articoloId); if (!a) continue;
      const x = {codice: a.codice, descr: a.descr || a.nome.toUpperCase(), um: a.um, qta: r6((+r.qta || 0) / a.kf), prezzo: esPrezzo(a, d.data) * a.kf, k: a.k, ddt: d};
      tocca?.(x);
      righe.push(x); linee.push(righe.length);
    }
    ddt.push({numero: d.numero, data: d.data, linee});
  }
  return {righe, ddt};
}
const fineMese = ym => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)); return d.toISOString().slice(0, 10); };
/* le fatture differite dei mesi chiusi, importate con la stessa lettura delle fatture vere */
async function esFatturePassate() {
  const T = today(), mese = T.slice(0, 7), num = {}, saltaFerr = new Set();
  const per = new Map();
  for (const d of [...S.data.documenti.values()].filter(d => d.esempio && d.tipo === 'carico').sort(docOrd)) {
    const forn = Object.keys(ES_FORN).find(k => esId('f', k) === d.fornitoreId), ym = d.data.slice(0, 7);
    if (!forn || ym >= mese) continue;
    const k = forn + '|' + ym; if (!per.has(k)) per.set(k, []); per.get(k).push(d);
  }
  const mesi = [...new Set([...per.keys()].map(k => k.split('|')[1]))].sort(), ultimo = mesi[mesi.length - 1];
  // il primo DDT della ferramenta, dimenticato nella sua fattura: resta in attesa da più di un mese e mezzo
  const fe0 = [...per.entries()].filter(([k]) => k.startsWith('ferr|')).sort()[0]; if (fe0 && fe0[1].length > 1) saltaFerr.add(fe0[1][0].id);
  // la fattura che non torna: Acciai Meridionali, il mese con più DDT di ferro in officina, sei barre di ø12 in più
  const acc = [...per.entries()].filter(([k]) => k.startsWith('acciai|') && k.split('|')[1] !== ultimo).sort((a, b) => b[1].length - a[1].length)[0]?.[0] || [...per.keys()].find(k => k.startsWith('acciai|'));
  for (const [k, ds0] of [...per.entries()].sort(([a], [b]) => a.split('|')[1].localeCompare(b.split('|')[1]))) {
    const [forn, ym] = k.split('|');
    if (forn === 'edil' && ym === ultimo) continue;   // è la fattura di esempio, da importare a mano
    const ds = ds0.filter(d => !saltaFerr.has(d.id)); if (!ds.length) continue;
    let fatto = false;
    const {righe, ddt} = esRigheFattura(ds, k === acc ? x => { if (!fatto && x.k === 't12') { x.qta = r6(x.qta + 10.66 * 6); fatto = true; } } : null);
    num[forn] = (num[forn] || ES_FORN[forn].ft) + 1;
    const xml = esFatturaXml({forn, numero: String(num[forn]), data: fineMese(ym), righe, ddt});
    const prima = FE.list.length;
    await feBytes(new TextEncoder().encode(xml), `fattura-${forn}-${ym}.xml`);
    const e = FE.list[prima]; FE.list.splice(prima);
    if (e?.f) await feImporta(e, null, true);
  }
}
/* la fattura di esempio: Edilmateriali, il mese più vecchio con DDT ancora senza fattura. Due sacchi di cemento in più su
   un DDT, la colla più cara del 6%, un DDT consegnato in cantiere e mai registrato (con un primer che l'app non conosce
   ancora per codice) e il trasporto con la gru, che non è merce */
function feEsempioXml() {
  const fid = esId('f', 'edil'), att = [...S.data.documenti.values()].filter(d => d.tipo === 'carico' && d.fornitoreId === fid && !d.fatturaId).sort(docOrd);
  if (!att.length) return null;
  const ym = att[0].data.slice(0, 7), ds = att.filter(d => d.data.slice(0, 7) === ym);
  let piu = false, caro = false;
  const {righe, ddt} = esRigheFattura(ds, x => {
    if (!piu && ESA[x.k]?.u === 'sacco') { x.qta = r6(x.qta + 2); piu = true; }   // due sacchi in più sul primo DDT con dei sacchi
    if (x.k === 'colla' || (x.k === 'malta' && !ds.some(d => (d.righe || []).some(r => r.articoloId === esId('a', 'colla'))))) { x.prezzo = Math.round(x.prezzo * 1.06 * 10000) / 10000; caro = true; }
  });
  const usati = new Set([...S.data.documenti.values()].filter(d => d.fornitoreId === fid).map(d => feNum1(d.numero)));
  let n = Math.max(...[...usati].map(Number).filter(Boolean), ES_FORN.edil.ddt) + 7; while (usati.has(String(n))) n++;
  const giorno = ds[Math.floor(ds.length / 2)].data, linee = [];
  for (const [k, q, descr, um, cod] of [['malta', 20], ['cem', 10], ['primer', 40, 'PRIMER BITUMINOSO A SOLVENTE LATTA LT 20', 'LT', 'PRIM-B20']]) {
    const a = ESA[k]; righe.push({codice: cod || a.codice, descr: descr || a.descr, um: um || a.um, qta: q, prezzo: esPrezzo(a, giorno) * (um ? 1 : a.kf), k}); linee.push(righe.length);
  }
  ddt.push({numero: String(n), data: giorno, linee});
  righe.push({codice: '', descr: 'TRASPORTO CON AUTOGRU', um: 'NR', qta: 1, prezzo: 45}); ddt[0].linee.push(righe.length);
  return {xml: esFatturaXml({forn: 'edil', numero: String(ES_FORN.edil.ft + 40), data: fineMese(ym), righe, ddt}), caro};
}
const FE_ES_FILE = 'fattura-esempio-edilmateriali.xml';
const feEsempioUsata = () => [...S.data.documenti.values()].some(d => d.tipo === 'fattura' && d.file === FE_ES_FILE) || !feEsempioXml();
async function feEsempio() {
  const x = feEsempioXml(); if (!x) { toast('Non ci sono più DDT di Edilmateriali in attesa di fattura.', true); return; }
  const prima = FE.list.length;
  await feBytes(new TextEncoder().encode(x.xml), FE_ES_FILE);
  const e = FE.list[prima] || FE.list.find(z => z.file === FE_ES_FILE && !z.done);
  refreshSheets();
  if (e?.f) sheetFattura(e);
}

/* ---------- caricare, cancellare, registrare ---------- */
async function loadSample() {
  if (S.ro || !guard()) return;
  const {ops} = buildSample();
  toast('Preparo l’impresa di esempio…');
  if (!(await scriviTutti(ops))) return;
  await esFatturePassate();
  location.hash = '#oggi'; renderMain();
  toast('Ecco l’impresa di esempio: prova pure tutto.');
}
const sampleOps = () => COLS.flatMap(c => [...S.data[c].values()].filter(v => v.esempio).map(v => [c, v.id, null]));
async function clearSample(quiet) {
  const ops = sampleOps(); FE.list = []; FE.altri = [];
  if (ops.length && !(await scriviTutti(ops))) return false;
  if (!quiet) toast('Dati di esempio cancellati');
  return true;
}
async function resetSample() {
  if (!(await ask('Rimetto gli esempi come all’inizio, riferiti a oggi? Quello che hai provato si cancella.', 'Riporta a oggi'))) return;
  if (!(await clearSample(true))) return;
  await loadSample();
}
function formRegistra() {
  // dopo la prova serve l'attivazione del servizio: chi registra l'impresa la fa qui, insieme (vedi servizio.js)
  const c = cfg(), serve = servOk() && !attivato(), sv = servCfg() || {};
  const st = {nome: c.nome, ragione: c.ragione, piva: c.piva, indirizzo: c.indirizzo, magNome: 'Magazzino', magInd: '', url: sv.url || '', codice: sv.codice || ''};
  const n = countSample();
  openSheet({form: true, st, title: 'Registra la tua impresa',
    body: () => `${n ? `<p class="note warn">${IC.alert}<span>Registrando, i dati di esempio e le prove che hai fatto vengono cancellati.</span></p>` : ''}
      ${serve ? `<h3 style="margin-top:0">Il servizio</h3>
      <p class="muted" style="margin-top:-4px">Per registrare l’impresa serve l’attivazione del servizio.</p>
      ${campiServizio(st)}<h3>L’impresa</h3>` : ''}
      <label class="fld"><span>Nome dell’impresa</span><input type="text" data-k="nome" value="${esc(st.nome)}" placeholder="Es. Edilizia Rossi" autocomplete="organization"></label>
      <label class="fld"><span>Ragione sociale <small class="muted">(facoltativa)</small></span><input type="text" data-k="ragione" value="${esc(st.ragione)}" placeholder="Es. Edilizia Rossi s.r.l."></label>
      <div class="g2"><label class="fld"><span>Partita IVA</span><input type="text" data-k="piva" value="${esc(st.piva)}" inputmode="numeric"></label>
      <label class="fld"><span>Sede</span><input type="text" data-k="indirizzo" value="${esc(st.indirizzo)}" placeholder="Via, numero, comune"></label></div>
      <p class="hint" style="margin:-6px 0 14px">La partita IVA serve anche a riconoscere le fatture intestate a voi.${serve || attivato() ? ' Nome, partita IVA e sede arrivano anche a chi gestisce il servizio, per la sua anagrafica dei clienti.' : ''}</p>
      <h3>Il magazzino</h3>
      <div class="g2"><label class="fld"><span>Nome</span><input type="text" data-k="magNome" value="${esc(st.magNome)}"></label>
      <label class="fld"><span>Indirizzo <small class="muted">(se diverso dalla sede)</small></span><input type="text" data-k="magInd" value="${esc(st.magInd)}"></label></div>
      <p class="hint" style="margin:-6px 0 14px">Officine e altri magazzini si aggiungono dopo, da Impostazioni; i cantieri da Cantieri.</p>
      <p class="err" id="ferr" role="alert"></p>`,
    foot: () => foot(serve ? 'Attiva e registra' : 'Registra'),
    onSave: async o => {
      const nome = st.nome.trim(); if (!nome) return ferr(o, 'Scrivi il nome dell’impresa.');
      if (serve && !attivato()) {   // prima il servizio: se il ponte non riconosce il codice, non si registra niente
        const a = await servAttiva(st.url, st.codice);
        if (a.errore) return ferr(o, a.errore);
        if (!(await put('impostazioni', 'servizio', a.rec))) return;
        servSalva(a.j);
      }
      if (n && !(await clearSample(true))) return;
      const prev = S.data.impostazioni.get('generale');
      const ops = [['impostazioni', 'generale', {...(prev ? strip(prev) : {}), nome, ragione: st.ragione.trim(), piva: st.piva.trim(), indirizzo: st.indirizzo.trim(), registrato: Date.now()}]];
      if (!luoghiMerce().length) ops.push(['luoghi', uid(), {tipo: 'magazzino', nome: st.magNome.trim() || 'Magazzino', indirizzo: st.magInd.trim() || st.indirizzo.trim(), stato: 'aperto', creato: Date.now()}]);
      if (!(await scriviTutti(ops))) return;
      anaPresto();   // i dati dell'impresa a chi gestisce il servizio
      await devSistema();   // finita la prova: via le persone di prova della modalità sviluppatore
      o.dirty = false; closeSheet(); location.hash = '#oggi';
      toast(`Benvenuti, ${nome}: cominciamo dai primi passi.`);
    }});
}
function sheetProva() {
  const n = countSample();
  openSheet({title: 'I dati di esempio', small: true, body: () => `<p>Un’impresa edile di esempio, con ${n} elementi: il magazzino centrale, l’officina del ferro, quattro cantieri (uno chiuso), sette fornitori e trentadue articoli.</p>
    <p>Due mesi e mezzo di consegne ai cantieri, getti di calcestruzzo e ferro arrivati direttamente sul posto, rientri, riordini, un inventario e le fatture differite dei mesi chiusi: una di Acciai Meridionali fa pagare sei barre in più.</p>
    <p><b>Prova:</b> in Documenti → Importa fatture c’è la fattura di esempio di Edilmateriali, con un DDT mai registrato, un prezzo più alto e due sacchi in più.</p>`,
    foot: () => `<button type="button" class="btn" data-act="close">Chiudi</button>${S.ro ? '' : `<button type="button" class="btn ${registered() ? 'dan' : 'pri'}" data-act="register">${registered() ? 'Cancella gli esempi' : 'Registra la tua impresa'}</button>`}`});
}
