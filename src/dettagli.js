/* ---------- dettagli: articolo, cantiere, documento ---------- */
function spark(s) {
  if (!s || s.length < 2) return '';
  const W = 72, H = 26, ps = s.map(x => x.p), lo = Math.min(...ps), hi = Math.max(...ps);
  const t0 = parseIso(s[0].date).getTime(), t1 = parseIso(s[s.length - 1].date).getTime();
  const X = x => t1 > t0 ? 4 + (parseIso(x.date).getTime() - t0) / (t1 - t0) * (W - 8) : W / 2;
  const Y = v => hi > lo ? 4 + (1 - (v - lo) / (hi - lo)) * (H - 8) : H / 2;
  const l = s[s.length - 1];
  return `<svg class="spark" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${s.map(x => `${X(x).toFixed(1)},${Y(x.p).toFixed(1)}`).join(' ')}"/><circle cx="${X(l).toFixed(1)}" cy="${Y(l.p).toFixed(1)}" r="3.5"/></svg>`;
}
const qDoc = (r, a) => r.uDoc && a && r.uDoc !== a.unita && r.qDoc != null ? `${fmtQ(r.qDoc, r.uDoc)} (${fmtQ(+r.qta, a.unita)})` : fmtQ(+r.qta || 0, a?.unita);
const FONTI = {fattura: 'fattura', inventario: 'merce già presente', ddt: 'scritto sul DDT'};

/* --- articolo --- */
const piuAzioni = (k, id) => S.ro ? '' : `<button type="button" class="btn icon" data-act="azioni" data-k="${k}" data-id="${esc(id)}" aria-label="Altre azioni" title="Altre azioni">${IC.dots}</button>`;
function sheetArticolo(id) { openSheet({live: true, tall: true, cosa: 'art:' + id, title: () => S.data.articoli.get(id)?.nome || 'Articolo', head: () => S.data.articoli.has(id) ? piuAzioni('art', id) : '', body: () => artBody(id), foot: () => artFoot(id)}); }
function artBody(id) {
  const a = S.data.articoli.get(id); if (!a) return empty('Articolo eliminato.');
  const Dd = drv(), ls = luoghiMerce(), tq = giacTot(id), lp = lastPrice(id), ps = Dd.prices.get(id) || [], soldi = vedeSoldi();
  const conv = (a.conv || []).filter(x => +x.k > 0).map(x => `1 ${uNome(x.u, 1)} = ${num(+x.k)} ${uNome(a.unita, +x.k)}`);
  const perLuogo = ls.map(l => [l, giac(l.id, id)]).filter(([, q]) => Math.abs(q) > EPS);
  const cant = [...Dd.cons.entries()].map(([lid, c]) => [S.data.luoghi.get(lid), c.art.get(id)]).filter(([l, x]) => l && x && Math.abs(x.q) > EPS).sort((p, q) => q[1].q - p[1].q);
  const movs = [...(Dd.movArt.get(id) || [])].sort((p, q) => docOrd(q.d, p.d)).slice(0, 30);
  const codici = [...S.data.fornitori.values()].flatMap(f => Object.entries(f.abbinamenti || {}).filter(([, m]) => m.a === id).map(([k, m]) => ({f, k, m})));
  return `<div class="dh"><p class="muted">${esc([catNome(a.categoria), a.codice ? 'codice ' + a.codice : '', `si conta in ${uLungo(a.unita)}`].filter(Boolean).join(' · '))}</p></div>
    <div class="kv"><div><small>In giacenza</small><b>${esc(fmtQ(tq, a.unita))}</b></div>${soldi ? `<div><small>Ultimo prezzo pagato</small><b>${lp != null ? EUR(lp) : '—'}</b></div><div><small>Valore in giacenza</small><b>${lp != null ? EUR0(tq * Dd.priceAt(id, today())) : '—'}</b></div>` : ''}${+a.scortaMin > 0 ? `<div><small>Scorta minima</small><b class="${tq < +a.scortaMin - EPS ? 'up' : ''}">${esc(fmtQ(+a.scortaMin, a.unita))}</b></div>` : ''}</div>
    ${conv.length ? `<p class="muted">${esc(conv.join(' · '))}${altraU(a, tq) ? ` · in giacenza ${esc(altraU(a, tq))}` : ''}</p>` : ''}
    ${perLuogo.length ? `<h3>Dove si trova</h3><div class="list">${perLuogo.map(([l, q]) => `<div class="row">${av(lIc(l), q < 0 ? 'red' : '')}<span class="m"><b>${esc(l.nome)}</b>${q < 0 ? '<span>Giacenza negativa: manca un carico o va fatto l’inventario</span>' : ''}</span><span class="s"><span class="q">${esc(fmtQ(q, a.unita))}</span></span></div>`).join('')}</div>` : ''}
    ${cant.length ? `<h3>Andato nei cantieri</h3><div class="list">${cant.map(([l, x]) => `<button type="button" class="row" data-act="open-cant" data-id="${esc(l.id)}">${av(IC.site)}<span class="m"><b>${esc(l.nome)}</b><span>${x.rie > EPS ? `arrivati ${esc(fmtQ(x.arr, a.unita))}, rientrati ${esc(fmtQ(x.rie, a.unita))}` : 'consumato all’arrivo'}${l.stato === 'chiuso' ? ' · chiuso' : ''}</span></span><span class="s"><span class="q">${esc(fmtQ(x.q, a.unita))}</span>${soldi ? `<small class="muted">${EUR0(x.v)}</small>` : ''}</span></button>`).join('')}</div>` : ''}
    ${!soldi ? '' : ps.length ? `<h3>Prezzi pagati</h3><div class="list">${[...ps].reverse().slice(0, 12).map((x, i, arr) => { const pr = arr[i + 1], ch = pr && pr.p > 0 ? (x.p - pr.p) / pr.p : null; return `<button type="button" class="row" data-act="open-doc" data-id="${esc(x.docId)}">${av(IC.tag, ch > 0.005 ? 'red' : ch < -0.005 ? 'good' : '')}<span class="m"><b>${EUR(x.p)} ${esc(perU(a.unita))}</b><span>${fmtD(x.date)} · ${esc([fornName(x.forn), FONTI[x.fonte]].filter(Boolean).join(' · '))}</span></span><span class="s">${ch != null && Math.abs(ch) > 0.004 ? `<span class="chip ${ch > 0 ? 'up' : 'down'}">${pct(ch)}</span>` : ''}${i === 0 ? spark(ps.slice(-12)) : ''}</span></button>`; }).join('')}</div>` : '<p class="muted">Ancora nessun prezzo: arriva con la prima fattura importata, con la merce già presente o con un DDT che lo riporta.</p>'}
    ${codici.length ? `<h3>Come lo scrivono i fornitori</h3><div class="list">${codici.map(({f, k, m}) => `<div class="row">${av(initials(f.nome))}<span class="m"><b>${esc(f.nome)}</b><span>${esc(m.d || k.slice(2))}${m.um ? ` · ${esc(m.um)}` : ''}${+m.f > 0 && +m.f !== 1 ? ` · 1 ${esc(m.um || 'unità')} = ${num(+m.f)} ${esc(uNome(a.unita, +m.f))}` : ''}</span></span></div>`).join('')}</div>` : ''}
    <h3>Ultimi movimenti</h3>${movs.length ? `<div class="list">${movs.map(m => { const l = S.data.luoghi.get(m.lid); return `<button type="button" class="row" data-act="open-doc" data-id="${esc(m.d.id)}">${av(DOCAB[m.d.tipo] || 'DOC', m.q < 0 ? '' : 'good')}<span class="m"><b>${esc(l?.nome || 'Luogo eliminato')}</b><span>${esc(docName(m.d))}${m.d.tipo === 'carico' ? ' · ' + esc(fornName(m.d.fornitoreId)) : m.d.tipo === 'trasferimento' ? ' · ' + esc(causale(m.d).toLowerCase()) : ''}${m.d.chiNome ? ' · ' + esc(m.d.chiNome) : ''}</span></span><span class="s"><span class="q">${m.q > 0 ? '+' : '−'}${esc(fmtQ(Math.abs(m.q), a.unita))}</span></span></button>`; }).join('')}</div>` : '<p class="muted">Nessun movimento.</p>'}
    ${a.note ? `<h3>Note</h3><p style="white-space:pre-wrap">${esc(a.note)}</p>` : ''}`;
}
function artFoot(id) {
  const a = S.data.articoli.get(id); if (!a || S.ro) return '';
  return `<button type="button" class="btn pri" data-act="edit-art" data-id="${esc(id)}">${IC.pen}Modifica</button>`;
}

/* --- cantiere --- */
function sheetCantiere(id) { openSheet({live: true, tall: true, cosa: 'cant:' + id, title: () => S.data.luoghi.get(id)?.nome || 'Cantiere', head: () => S.data.luoghi.has(id) && vedeSoldi() ? `<button type="button" class="btn icon dl" data-act="pdf-cant" data-id="${esc(id)}" aria-label="Riepilogo in PDF" title="Riepilogo in PDF">${IC.down}</button>` : '', body: () => cantBody(id), foot: () => cantFoot(id)}); }
/* il contagiri: un arco di 240° con le tacche (0, metà, previsto), pieno quanto il materiale arrivato sul previsto */
const ARCO = 'M 102.26 158 A 84 84 0 1 1 247.74 158';
function contagiri(p, conf) {
  const over = p > 1, tratto = (cls, v) => v * 100 >= 0.5 ? `<path class="${cls}" d="${ARCO}" pathLength="100" stroke-dasharray="${Math.min(100, v * 100).toFixed(1)} 100"/>` : '';
  return `<div class="gauge${over ? ' over' : ''}" role="img" aria-label="${Math.round(p * 100)}% del previsto per i materiali"><svg viewBox="0 0 350 172" aria-hidden="true">
    <path class="tk" d="M82.51 125.72L76.54 126.35M86.55 87.26L80.84 85.41M105.89 53.77L101.43 49.76M137.18 31.04L134.74 25.56M212.82 31.04L215.26 25.56M244.11 53.77L248.57 49.76M263.45 87.26L269.16 85.41M267.49 125.72L273.46 126.35"/>
    <path class="tk mj" d="M95.33 162L84.07 168.5M175 24L175 11M254.67 162L265.93 168.5"/>
    <path class="tr" d="${ARCO}"/>${over ? '' : tratto('pv', p)}${tratto('pg', over ? 1 : conf)}</svg>
    <div class="gauge-c" aria-hidden="true"><b>${Math.round(p * 100)}%</b><span>del previsto</span></div></div>`;
}
function cantBody(id) {
  if (!vedeSoldi()) return cantBodyOp(id);
  const l = S.data.luoghi.get(id); if (!l) return empty('Cantiere eliminato.');
  const c = consDi(id), b = +l.budget > 0 ? +l.budget : 0, p = b ? c.tot / b : 0;
  const arts = [...c.art.entries()].map(([aid, x]) => ({a: S.data.articoli.get(aid), aid, x})).filter(y => Math.abs(y.x.q) > EPS || Math.abs(y.x.v) > 0.005).sort((m, n) => n.x.v - m.x.v);
  const docs = c.docs.map(d => S.data.documenti.get(d)).filter(Boolean).sort((m, n) => docOrd(n, m));
  const perCat = new Map(); for (const y of arts) { const k = catOk(y.a?.categoria); perCat.set(k, (perCat.get(k) || 0) + y.x.v); }
  const base = [...perCat].filter(([k, v]) => k !== 'altro' && v > 0.5).sort((m, n) => n[1] - m[1]), extra = Math.max(0, perCat.get('altro') || 0);
  const nTop = base.length + (extra > 0.5 ? 1 : 0) > 4 ? 3 : base.length, resto = base.slice(nTop).reduce((t, x) => t + x[1], 0) + extra;
  const tipi = [...base.slice(0, nTop).map(([k, v]) => [catNome(k), v, '']), ...(resto > 0.5 ? [['Altro', resto, ' altro']] : [])], mx = Math.max(1, ...tipi.map(x => x[1]));
  const sopra = [l.commessa, l.stato === 'chiuso' ? `chiuso il ${fmtL(l.chiusura)}` : l.apertura ? `aperto il ${fmtL(l.apertura)}` : ''].filter(Boolean).join(', ');
  const chi = [l.cliente, l.responsabile ? 'resp. ' + l.responsabile : ''].filter(Boolean).join(', ');
  return `<div class="dh">${sopra ? `<p class="muted">${esc(cap(sopra))}</p>` : ''}${chi ? `<p>${esc(chi)}</p>` : ''}${l.indirizzo ? `<p class="muted">${esc(l.indirizzo)}</p>` : ''}</div>
    ${b ? contagiri(p, Math.max(0, c.tot - c.provv) / b) : `<div class="cant-tot"><b>${EUR0(c.tot)}</b><span>di materiali arrivati</span></div>`}
    <div class="stats3">${b ? `<span><b>${EUR0(c.tot)}</b><span>arrivati</span></span>` : `<span><b>${c.docs.length}</b><span>${c.docs.length === 1 ? 'documento' : 'documenti'}</span></span>`}<span><b class="${c.provv > 0.5 ? 'acc' : ''}">${EUR0(c.provv)}</b><span>provvisori</span></span>${b ? `<span><b class="${p > 1 ? 'up' : ''}">${EUR0(b)}</b><span>previsto</span></span>` : `<span><b>${c.ultimo ? fmtDs(c.ultimo) : '—'}</b><span>ultimo arrivo</span></span>`}</div>
    ${b && p > 1 ? `<p class="note bad">${IC.alert}<span>Oltre il previsto per i materiali di <b>${EUR0(c.tot - b)}</b>.</span></p>` : ''}
    ${c.provv > 0.5 ? `<p class="note">${IC.info}<span>${EUR0(c.provv)} vengono da DDT ancora senza fattura: valgono l’ultimo prezzo pagato finché la fattura non arriva.</span></p>` : ''}
    ${c.senza ? `<p class="note warn">${IC.alert}<span>Alcuni materiali non hanno ancora nessun prezzo: il costo vero arriva con la fattura.</span></p>` : ''}
    ${tipi.length > 1 ? `<h3>Per tipo di materiale</h3><div class="cbars">${tipi.map(([n, v, cls]) => `<div class="cbar${cls}"><span><span>${esc(n)}</span><b>${EUR0(v)}</b></span><i aria-hidden="true"><i style="width:${(v / mx * 100).toFixed(1)}%"></i></i></div>`).join('')}</div>` : ''}
    <h3>Materiali</h3>${arts.length ? `<div class="list">${arts.map(({a, aid, x}) => `<button type="button" class="row" data-act="open-art" data-id="${esc(aid)}">${av(catIc(a?.categoria), x.provv > 0.5 ? 'amb' : '')}<span class="m"><b>${esc(a?.nome || 'Articolo eliminato')}</b><span>${x.rie > EPS ? `arrivati ${esc(fmtQ(x.arr, a?.unita))}, rientrati ${esc(fmtQ(x.rie, a?.unita))}` : `${esc(altraU(a, x.q) || catNome(a?.categoria))}`}</span>${x.provv > 0.5 ? '<span class="mc"><span class="chip amb">Prezzo provvisorio</span></span>' : x.senza > EPS ? '<span class="mc"><span class="chip">Senza prezzo</span></span>' : ''}</span><span class="s"><span class="q">${esc(fmtQ(x.q, a?.unita))}</span><small class="muted">${EUR(x.v)}</small></span></button>`).join('')}</div>` : '<p class="muted">Ancora nessun materiale. Arriva con una consegna dal magazzino o con un DDT del fornitore consegnato qui.</p>'}
    <h3>Documenti</h3>${docs.length ? `<div class="list">${docs.map(docRow).join('')}</div>` : '<p class="muted">Nessun documento.</p>'}
    ${l.note ? `<h3>Note</h3><p style="white-space:pre-wrap">${esc(l.note)}</p>` : ''}
    ${S.ro ? '' : `<div class="morebar w"><button type="button" class="btn" data-act="edit-luogo" data-id="${esc(id)}">${IC.pen}Modifica</button>${l.stato === 'chiuso' ? `<button type="button" class="btn" data-act="riapri-cant" data-id="${esc(id)}">Riapri il cantiere</button>` : `<button type="button" class="btn" data-act="chiudi-cant" data-id="${esc(id)}">${IC.lock}Chiudi il cantiere</button>`}${!docs.length ? `<button type="button" class="btn dan" data-act="del-luogo" data-id="${esc(id)}">Elimina</button>` : ''}</div>`}`;
}
function cantFoot(id) {
  const l = S.data.luoghi.get(id); if (!l || S.ro || l.stato === 'chiuso') return '';
  return `<button type="button" class="btn" data-act="new-rientro" data-id="${esc(id)}" title="Rientro in magazzino">Rientro</button><button type="button" class="btn" data-act="new-carico-cant" data-id="${esc(id)}" title="Arrivo dal fornitore, direttamente in cantiere">Arrivo</button><button type="button" class="btn pri" data-act="new-consegna" data-id="${esc(id)}">Porta materiale</button>`;
}

/* --- documento --- */
function sheetDocumento(id) { openSheet({live: true, tall: true, cosa: 'doc:' + id, title: () => { const d = S.data.documenti.get(id); return d ? docTitolo(d) : 'Documento eliminato'; }, head: () => S.data.documenti.has(id) ? piuAzioni('doc', id) : '', body: () => docBody(id), foot: () => docFoot(id)}); }
function righeTab(d) {
  if (!vedeSoldi()) return righeTabOp(d);
  const Dd = drv(), ret = d.tipo === 'rettifica';
  let tot = 0, provv = false;
  const rows = (d.righe || []).map(r => {
    const a = S.data.articoli.get(r.articoloId), q = ret ? +r.delta || 0 : +r.qta || 0, own = haPrezzo(r), pu = own ? +r.prezzo : Dd.priceAt(r.articoloId, d.data), v = pu != null ? q * pu : null;
    if (v != null) tot += v; if (!own && d.tipo === 'carico') provv = true;
    const qt = ret ? (d.motivo === 'inventario' ? `contati ${fmtQ(+r.contato || 0, a?.unita)} · ${Math.abs(q) < EPS ? 'torna' : (q > 0 ? '+' : '−') + fmtQ(Math.abs(q), a?.unita)}` : `${q > 0 ? '+' : '−'}${fmtQ(Math.abs(q), a?.unita)}`) : qDoc(r, a);
    return `<tr><td><button type="button" class="lnk" data-act="open-art" data-id="${esc(r.articoloId)}">${esc(a?.nome || 'Articolo eliminato')}</button>${d.tipo === 'carico' && !own ? '<small>prezzo provvisorio: l’ultimo pagato</small>' : r.prezzoDa === 'fattura' ? '<small>prezzo della fattura</small>' : ''}</td><td class="n">${esc(qt)}</td><td class="n">${pu != null ? EUR(pu) : '—'}</td><td class="n">${v != null ? EUR(v) : '—'}</td></tr>`;
  }).join('');
  return `<div class="tblw"><table class="tbl"><thead><tr><th>Articolo</th><th class="n">Quantità</th><th class="n">Prezzo</th><th class="n">Valore</th></tr></thead><tbody>${rows}<tr class="tot"><td colspan="3">Totale${provv ? ' provvisorio' : ''}</td><td class="n">${EUR(tot)}</td></tr></tbody></table></div>`;
}
const DIFF_IC = {qta: IC.scale, prezzo: IC.trend, ddt: IC.truck, art: IC.box, nonfatt: IC.box};
function docBody(id) {
  const d = S.data.documenti.get(id); if (!d) return empty('Documento eliminato.');
  if (d.tipo === 'fattura') return vedeSoldi() ? fattBody(d) : empty('Le fatture le vede la direzione.', IC.lock);
  const f = d.fatturaId ? S.data.documenti.get(d.fatturaId) : null;
  let head = '';
  if (d.tipo === 'carico') head = `<div class="dh"><p class="muted">${esc(fornName(d.fornitoreId) || 'Fornitore non indicato')} → ${esc(lNome(d.luogoId))}</p><p>${esc(cap(fmtL(d.data, true)))}</p>${!vedeSoldi() ? '' : f ? `<button type="button" class="chip okk" data-act="open-doc" data-id="${esc(f.id)}">Nella ${esc(docName(f).toLowerCase())}</button>` : `<span class="chip ${daysBetween(d.data, today()) > cfg().giorniFattura ? 'amb' : ''}">In attesa di fattura da ${daysBetween(d.data, today())} giorni</span>`}</div>
    ${S.data.luoghi.get(d.luogoId)?.tipo === 'cantiere' ? `<p class="note">${IC.site}<span>Consegnato direttamente in cantiere: è sulla commessa${S.data.luoghi.get(d.luogoId).commessa ? ' ' + esc(S.data.luoghi.get(d.luogoId).commessa) : ''}, senza passare dal magazzino.</span></p>` : ''}`;
  if (d.tipo === 'trasferimento') head = `<div class="dh"><p class="muted">${esc(causale(d))}, ${esc(fmtL(d.data, true))}</p><p>${esc(lNome(d.daId))} → ${esc(lNome(d.aId))}</p>${d.trasporto ? `<p class="muted">Trasporto a cura di: ${esc(d.trasporto)}</p>` : ''}</div>`;
  if (d.tipo === 'rettifica') head = `<div class="dh"><p class="muted">${esc(lNome(d.luogoId))}, ${esc(fmtL(d.data, true))}</p></div>`;
  return `${head}${d.chiNome ? `<p class="muted chi-reg">${IC.user}<span>Registrato da ${esc(d.chiNome)}</span></p>` : ''}${righeTab(d)}${d.note ? `<h3>Note</h3><p style="white-space:pre-wrap">${esc(d.note)}</p>` : ''}`;
}
/* fattura contro DDT, articolo per articolo: quanto c'è in fattura, quanto è arrivato coi DDT collegati, e la differenza in euro */
function confronto(d) {
  const ddts = (d.ddtIds || []).map(x => S.data.documenti.get(x)).filter(Boolean); if (!ddts.length) return null;
  const m = new Map(), get = id => { let x = m.get(id); if (!x) m.set(id, x = {f: 0, imp: 0, arr: 0, pDdt: null}); return x; };
  for (const r of d.righe || []) if (r.articoloId && !r.skip) { const x = get(r.articoloId); x.f += +r.qta || 0; x.imp += +r.importo || 0; }
  for (const dd of ddts) for (const r of dd.righe || []) if (r.articoloId && +r.qta > 0) { const x = get(r.articoloId); x.arr += +r.qta; if (x.pDdt == null) x.pDdt = haPrezzo(r) ? +r.prezzo : drv().priceAt(r.articoloId, dd.data); }
  const rows = [...m].map(([id, x]) => { const pu = x.f > EPS ? x.imp / x.f : x.pDdt ?? 0; return {a: S.data.articoli.get(id), f: r6(x.f), arr: r6(x.arr), imp: x.f > EPS ? x.imp : 0, vArr: x.arr * pu}; });
  return rows.length ? rows : null;
}
const N2 = new Intl.NumberFormat('it-IT', {useGrouping: true, minimumFractionDigits: 2, maximumFractionDigits: 2});
function cmpTab(rows) {
  const us = new Set(rows.map(x => x.a?.unita || '')), una = us.size === 1 ? [...us][0] : '';
  const fq = (v, int) => int ? num(v) : N2.format(v);
  const segno = (v, f) => Math.abs(v) < 0.005 ? '0' : `${v > 0 ? '+' : '−'}${f(Math.abs(v))}`;
  const cl = v => Math.abs(v) < 0.005 ? 'ok' : v > 0 ? 'bad' : 'meno';
  const imp = rows.reduce((t, x) => t + x.imp, 0), arr = rows.reduce((t, x) => t + x.vArr, 0);
  return `<span class="cmp-u">${una ? `Quantità in ${esc(uNome(una))}, importi in euro` : 'Quantità nell’unità di ogni articolo, importi in euro'}</span>
    <table class="cmp"><thead><tr><th scope="col" style="width:37%">Riga</th><th scope="col" style="width:21%">Fattura</th><th scope="col" style="width:21%">Arrivato</th><th scope="col" style="width:21%">Diff.</th></tr></thead>
    <tbody>${rows.map(x => { const int = [x.f, x.arr].every(v => Math.abs(v - Math.round(v)) < 1e-6), dq = r6(x.f - x.arr); return `<tr><th scope="row">${esc(x.a?.nome || 'Articolo eliminato')}${una ? '' : `<small>${esc(uNome(x.a?.unita))}</small>`}</th><td>${fq(x.f, int)}</td><td>${fq(x.arr, int)}</td><td class="${cl(dq)}">${segno(dq, v => fq(v, int))}</td></tr>`; }).join('')}</tbody>
    <tfoot><tr><th scope="row">Importo</th><td>${EUR(imp)}</td><td>${EUR(arr)}</td><td class="${cl(imp - arr)}">${Math.abs(imp - arr) < 0.005 ? '0' : `${imp > arr ? '+' : '−'}${EUR(Math.abs(imp - arr))}`}</td></tr></tfoot></table>`;
}
function fattBody(d) {
  const e = d.esito || {}, df = e.diff || [], st = e.stato || 'ok', s = STATO_FT[st] || STATO_FT.ok, ex = extraFattura(d);
  const ddts = (d.ddtIds || []).map(x => S.data.documenti.get(x)).filter(Boolean).sort(docOrd);
  const nondoc = (d.ddt || []).filter(x => !ddts.some(y => feNum1(y.numero) === feNum1(x.numero)));
  const rows = confronto(d), tono = st === 'da-controllare' ? '' : st === 'contestata' ? ' amb' : ' ok', aperta = df.length && st !== 'controllata';
  const grande = aperta ? (ex > 0.005 ? `<b>+${EUR(ex)}</b><span>fatturati in più</span>` : `<b>${df.length === 1 ? '1 cosa' : df.length + ' cose'}</b><span>non ${df.length === 1 ? 'torna' : 'tornano'} con i DDT</span>`)
    : `<b>${EUR(+d.imponibile || docValore(d).v)}</b><span>${st === 'controllata' ? 'controllata a mano' : 'quantità e prezzi tornano con i DDT'}</span>`;
  return `<div class="dh"><p class="muted">${esc(fornName(d.fornitoreId) || 'Fornitore')}${d.tipoFE === 'TD24' ? ' · fattura differita' : ''}</p><p>${esc(fmtL(d.data, true))}${d.totale ? `, ${EUR(+d.totale)} IVA inclusa` : ''}</p></div>
    <section class="stc${tono}" id="ft-stato"><span class="chip">${s[0]}</span>${grande}${aperta ? `<p>${esc(df[0].txt || df[0].titolo || '')}</p>` : ''}</section>
    ${df.length > 1 && aperta ? `<h3>Cosa non torna</h3><div class="trace">${df.map(x => `<div class="tr${x.liv === 'red' ? ' bad' : ' warn'}"><div class="tr-h"><b>${esc(x.titolo || x.breve || '')}</b>${x.importo ? `<span class="q">${x.importo > 0 ? '+' : '−'}${EUR(Math.abs(x.importo))}</span>` : ''}</div><div class="tr-meta"><span>${esc(x.txt)}</span></div></div>`).join('')}</div>` : ''}
    ${e.nota ? `<p class="note">${IC.info}<span>${esc(e.nota)}</span></p>` : ''}
    ${rows ? `<h3>Fattura e DDT, riga per riga</h3>${cmpTab(rows)}` : ''}
    <h3>${ddts.length === 1 ? 'DDT collegato' : 'DDT collegati'}</h3>${ddts.length ? `<div class="list">${ddts.map(docRow).join('')}</div>` : '<p class="muted">Nessun DDT registrato abbinato.</p>'}
    ${nondoc.length ? `<p class="muted">Citati in fattura ma non nell’app: ${esc(nondoc.map(x => `n. ${x.numero}${x.data ? ' del ' + fmtD(x.data) : ''}`).join(', '))}.</p>` : ''}
    <details class="fe-raw"><summary>Le righe come le scrive il fornitore</summary><div class="tblw"><table class="tbl"><thead><tr><th>Descrizione</th><th class="n">Quantità</th><th class="n">Importo</th></tr></thead><tbody>${(d.righe || []).map(r => `<tr><td>${esc(r.descr || '')}${r.skip ? '<small>non è merce</small>' : r.articoloId ? `<small>→ ${esc(artNome(r.articoloId))}${haPrezzo(r) ? ` · ${EUR(+r.prezzo)} ${esc(perU(S.data.articoli.get(r.articoloId)?.unita))}` : ''}</small>` : ''}</td><td class="n">${r.qFE != null ? `${num(+r.qFE)} ${esc(r.uFE || '')}` : '—'}</td><td class="n">${EUR(+r.importo || 0)}</td></tr>`).join('')}</tbody></table></div></details>
    ${d.file ? `<p class="hint" style="margin-top:10px">Importata dal file ${esc(d.file)}.</p>` : ''}
    ${d.note ? `<h3>Note</h3><p style="white-space:pre-wrap">${esc(d.note)}</p>` : ''}`;
}
function docFoot(id) {
  const d = S.data.documenti.get(id); if (!d || S.ro) return d?.tipo === 'trasferimento' ? `<button type="button" class="btn pri" data-act="pdf-ddt" data-id="${esc(id)}">${IC.down}Scarica il PDF</button>` : '';
  if (d.tipo === 'fattura') {
    const st = d.esito?.stato;
    if (st === 'da-controllare') return `<button type="button" class="btn" data-act="ft-stato" data-id="${esc(id)}" data-v="contestata">Contesta</button><button type="button" class="btn pri" data-act="ft-stato" data-id="${esc(id)}" data-v="controllata">Segna controllata</button>`;
    if (st === 'contestata') return `<button type="button" class="btn pri" data-act="ft-stato" data-id="${esc(id)}" data-v="controllata">${IC.check}Segna risolta</button>`;
    return (d.esito?.diff || []).length ? `<button type="button" class="btn" data-act="ft-stato" data-id="${esc(id)}" data-v="da-controllare">Da ricontrollare</button>` : '';
  }
  if (d.tipo === 'trasferimento') return `<button type="button" class="btn pri" data-act="pdf-ddt" data-id="${esc(id)}">${IC.down}Scarica il PDF</button>`;
  return mioDoc(d) ? `<button type="button" class="btn pri" data-act="edit-doc" data-id="${esc(id)}">${IC.pen}Modifica</button>` : '';
}
/* i DDT di un fornitore in attesa di fattura */
function sheetDaFatturare(fid) {
  openSheet({live: true, title: () => fornName(fid) || 'DDT in attesa di fattura', body: () => {
    const ds = drv().daFatt.filter(d => (d.fornitoreId || '') === fid).sort(docOrd);
    const v = ds.reduce((t, d) => t + docValore(d).v, 0);
    return ds.length ? `<p class="muted">${ds.length === 1 ? '1 DDT' : ds.length + ' DDT'} in attesa di fattura, ${EUR(v)} ai prezzi provvisori. Quando arriva la fattura differita, importala: si abbina da sola ai DDT che cita.</p><div class="list">${ds.map(docRow).join('')}</div>` : empty('Nessun DDT in attesa di fattura.', IC.check);
  }, foot: () => `<button type="button" class="btn pri" data-act="fe-import">${IC.down}Importa la fattura</button>`});
}
