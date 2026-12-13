/* ---------- moduli ---------- */
const opt = (v, t, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`;
const fseg = (k, cur, opts) => `<div class="seg" role="group">${opts.map(([v, t]) => `<button type="button" data-act="fseg" data-k="${k}" data-v="${esc(v)}" aria-pressed="${cur === v}">${esc(t)}</button>`).join('')}</div>`;
const strip = o => { const c = clone(o) || {}; delete c.id; return c; };
const foot = label => `<button type="button" class="btn" data-act="close">Annulla</button><button type="button" class="btn pri" data-act="save">${esc(label)}</button>`;
function repaintKeep(o, el) { const k = el?.dataset?.k; paintSheet(o); if (k) $(`[data-k="${k}"]`, o.el)?.focus({preventScroll: true}); }
function setPath(o, path, v) { const ks = path.split('.'); let x = o; for (let i = 0; i < ks.length - 1; i++) { x = x[ks[i]]; if (x == null) return; } x[ks[ks.length - 1]] = v; }
/* una data con le scelte rapide Oggi e Ieri */
function dateFld(k, label, v) {
  const t = today(), y = addDays(t, -1);
  return `<div class="fld-d"><label class="fld"><span>${esc(label)}</span><input type="date" data-k="${k}" value="${esc(v)}"></label><span class="dchips">${[[t, 'Oggi'], [y, 'Ieri']].map(([d, n]) => `<button type="button" class="dchip" data-act="dset" data-k="${k}" data-v="${d}" aria-pressed="${v === d}" aria-label="${esc(label)}: ${n.toLowerCase()}">${n}</button>`).join('')}</span></div>`;
}
/* i fornitori usati di recente stanno in cima */
function fornOpts(cur) {
  const all = [...S.data.fornitori.values()].sort(byName), last = new Map();
  for (const d of S.data.documenti.values()) if (d.fornitoreId && validIso(d.data) && (last.get(d.fornitoreId) || '') < d.data) last.set(d.fornitoreId, d.data);
  const rec = all.filter(f => last.has(f.id)).sort((a, b) => last.get(b.id).localeCompare(last.get(a.id))).slice(0, 4);
  if (all.length <= 5 || rec.length < 2) return all.map(f => opt(f.id, f.nome, cur)).join('');
  return `<optgroup label="Usati di recente">${rec.map(f => opt(f.id, f.nome, cur)).join('')}</optgroup><optgroup label="Tutti i fornitori">${all.map(f => opt(f.id, f.nome, cur)).join('')}</optgroup>`;
}
/* i luoghi: magazzini e officine, poi i cantieri aperti (e quello già scelto, anche se chiuso) */
function luogoOpts(cur, {merce = true, cant = true, salta = ''} = {}) {
  const ls = [...S.data.luoghi.values()].filter(l => l.id !== salta && ((merce && tieneMerce(l) && !l.archiviato) || (cant && l.tipo === 'cantiere' && (l.stato !== 'chiuso' || l.id === cur)) || l.id === cur)).sort(ordLuoghi);
  const m = ls.filter(l => l.tipo !== 'cantiere'), c = ls.filter(l => l.tipo === 'cantiere');
  const g = (t, xs) => xs.length ? `<optgroup label="${t}">${xs.map(l => opt(l.id, l.nome + (l.tipo === 'cantiere' && l.commessa ? ` · ${l.commessa}` : '') + (l.stato === 'chiuso' ? ' (chiuso)' : ''), cur)).join('')}</optgroup>` : '';
  return g('Magazzini e officine', m) + g('Cantieri', c);
}
const primoMagazzino = () => luoghiMerce().find(l => l.tipo === 'magazzino')?.id || luoghiMerce()[0]?.id || '';
/* gli articoli: con la giacenza nel luogo da cui parte la merce (o quello arrivato nel cantiere) in cima */
function artOpts(cur, ctx = {}) {
  const arts = [...S.data.articoli.values()].filter(a => !a.archiviato || a.id === cur).sort(byName);
  let top = [], label = '';
  if (ctx.da && tieneMerce(S.data.luoghi.get(ctx.da))) { top = arts.filter(a => giac(ctx.da, a.id) > EPS); label = `In giacenza a ${lNome(ctx.da)}`; }
  else if (ctx.da) { const c = consDi(ctx.da); top = arts.filter(a => (c.art.get(a.id)?.q || 0) > EPS); label = 'Arrivati in questo cantiere'; }
  else if (ctx.forn) { const n = new Map(); for (const d of S.data.documenti.values()) if (d.tipo === 'carico' && d.fornitoreId === ctx.forn) for (const r of d.righe || []) n.set(r.articoloId, (n.get(r.articoloId) || 0) + 1); top = arts.filter(a => n.has(a.id)).sort((a, b) => n.get(b.id) - n.get(a.id)).slice(0, 10); label = `Di solito da ${fornName(ctx.forn)}`; }
  const qta = a => ctx.da ? (tieneMerce(S.data.luoghi.get(ctx.da)) ? giac(ctx.da, a.id) : consDi(ctx.da).art.get(a.id)?.q || 0) : null;
  const nome = a => qta(a) != null && Math.abs(qta(a)) > EPS ? `${a.nome} — ${fmtQ(qta(a), a.unita)}` : a.nome;
  const ids = new Set(top.map(a => a.id));
  const resto = Object.keys(CATE).map(c => { const xs = arts.filter(a => catOk(a.categoria) === c && !ids.has(a.id)); return xs.length ? `<optgroup label="${esc(catNome(c))}">${xs.map(a => opt(a.id, nome(a), cur)).join('')}</optgroup>` : ''; }).join('');
  return (top.length ? `<optgroup label="${esc(label)}">${top.map(a => opt(a.id, nome(a), cur)).join('')}</optgroup>` : '') + resto;
}

/* ---------- le righe dei movimenti: articolo, quantità nell'unità che si vuole, eventualmente prezzo ---------- */
const nuovaRiga = () => ({id: uid(), articoloId: '', q: '', u: '', prezzo: ''});
// la riga come la intende il magazzino: quantità nell'unità dell'articolo
function rigaBase(r) {
  const a = S.data.articoli.get(r.articoloId); if (!a) return {err: 'articolo'};
  const q = pnum(r.q), u = r.u || a.unita, k = fattore(a, u);
  if (!(q > 0)) return {a, err: 'qta'};
  if (!(k > 0)) return {a, err: 'unita'};
  return {a, q, u, k, qb: r6(q * k)};
}
function righeHTML(st, ctx) {
  return st.righe.map((r, i) => {
    const a = S.data.articoli.get(r.articoloId), us = a ? unitaDi(a) : [], u = us.includes(r.u) ? r.u : a?.unita || '';
    return `<div class="card riga"><div class="card-h"><b>${ctx.titolo ? esc(ctx.titolo(r, i)) : `Riga ${i + 1}`}</b>${st.righe.length > 1 && !ctx.fisse ? `<button type="button" class="btn sm" data-act="del-riga" data-i="${i}">Togli</button>` : ''}</div>
      ${ctx.fisse ? '' : `<label class="fld"><span>Articolo</span><select data-k="righe.${i}.articoloId"><option value="">Scegli l’articolo…</option>${artOpts(r.articoloId, ctx.opts || {})}<option value="__new">+ Nuovo articolo…</option></select></label>`}
      <div class="fld"><span id="lq-${esc(r.id)}">${esc(ctx.labelQ || 'Quantità')}</span><div class="stp" role="group" aria-labelledby="lq-${esc(r.id)}"><button type="button" class="btn icon" data-act="q-meno" data-i="${i}" aria-label="Uno in meno" ${a ? '' : 'disabled'}>${IC.minus}</button><input type="text" inputmode="decimal" data-k="righe.${i}.q" value="${esc(r.q)}" placeholder="0" autocomplete="off" aria-labelledby="lq-${esc(r.id)}" ${a ? '' : 'disabled'}><button type="button" class="btn icon" data-act="q-piu" data-i="${i}" aria-label="Uno in più" ${a ? '' : 'disabled'}>${IC.plus}</button>
      <select data-k="righe.${i}.u" aria-label="Unità" ${a ? '' : 'disabled'}>${(us.length ? us : ['']).map(x => opt(x, x ? uLungo(x) : '—', u)).join('')}</select></div></div>
      ${ctx.prezzo ? `<label class="fld pz"><span>Prezzo senza IVA, € ${esc(a ? perU(u) : 'all’unità')} <small class="muted">(facoltativo)</small></span><input type="text" inputmode="decimal" data-k="righe.${i}.prezzo" value="${esc(r.prezzo)}" placeholder="${esc(ctx.prezzoPh || 'Arriva con la fattura')}" autocomplete="off" ${a ? '' : 'disabled'}></label>` : ''}
      <p class="hint riga-h" id="rh-${esc(r.id)}" aria-live="polite">${esc(ctx.hint ? ctx.hint(r) : '')}</p></div>`;
  }).join('');
}
// quantità e conversione mentre si scrive: «= 1.440 kg · in magazzino 120 sacchi»
function convTxt(r) {
  const x = rigaBase(r); if (!x.a || x.err) return '';
  return x.u !== x.a.unita ? `= ${fmtQ(x.qb, x.a.unita)}` : '';
}
function rigaAggiorna(o, k) {
  const m = /^righe\.(\d+)\.(q|u|prezzo|articoloId)$/.exec(k); if (!m) return false;
  const r = o.st.righe[+m[1]]; if (!r) return true;
  if (m[2] === 'articoloId') {
    if (r.articoloId === '__new') {
      r.articoloId = '';
      formArticolo(null, nid => { r.articoloId = nid; r.u = S.data.articoli.get(nid)?.unita || ''; paintSheet(o); });
      paintSheet(o); return true;
    }
    r.u = S.data.articoli.get(r.articoloId)?.unita || ''; paintSheet(o); return true;
  }
  if (m[2] === 'u') { paintSheet(o); return true; }   // cambia anche l'etichetta del prezzo
  const h = $(`#rh-${CSS.escape(r.id)}`, o.el); if (h) h.textContent = o.ctx?.hint ? o.ctx.hint(r) : '';
  if (o.foot) { const f = $('.sh-foot', o.el), ft = o.foot(); if (f && f._h !== ft) { const ae = document.activeElement; f.innerHTML = ft; f._h = ft; f.hidden = !ft.trim(); if (ae && !document.contains(ae)) $(`[data-k="${k}"]`, o.el)?.focus({preventScroll: true}); } }
  return true;
}
// controlla le righe compilate: [{r, a, q, u, k, qb, prezzo}] oppure un messaggio d'errore
function righeValide(st, {prezzo = false, zero = false} = {}) {
  const out = [];
  for (const [i, r] of st.righe.entries()) {
    if (!r.articoloId && !String(r.q).trim()) continue;
    const x = rigaBase(r), n = `Riga ${i + 1}`;
    if (x.err === 'articolo') return `${n}: scegli l’articolo.`;
    if (x.err === 'qta' && !(zero && pnum(r.q) === 0)) return `${n}: scrivi la quantità (un numero, per esempio 12).`;
    if (x.err === 'unita') return `${n}: l’articolo non sa quanto fa un ${uNome(r.u, 1)}. Aggiungi la conversione nell’articolo.`;
    let p = null;
    if (prezzo && String(r.prezzo ?? '').trim()) { p = pnum(r.prezzo); if (!(p >= 0)) return `${n}: prezzo non valido.`; p = r6(p / (x.k || 1)); }
    out.push({...x, u: x.u || r.u || x.a.unita, q: x.q ?? 0, qb: x.qb ?? 0, k: x.k ?? (fattore(x.a, r.u || x.a.unita) || 1), r, prezzo: p});
  }
  return out;
}
const rigaSalvata = x => ({id: x.r.id || uid(), articoloId: x.a.id, qta: x.qb, qDoc: r6(x.q), uDoc: x.u});
/* quante righe valide e quanto valgono all'ultimo prezzo pagato: il riepilogo in fondo al DDT interno */
function totRighe(st, iso) {
  let n = 0, v = 0, senza = 0;
  for (const r of st.righe) { const x = rigaBase(r); if (x.err || !x.a) continue; n++; const p = drv().priceAt(x.a.id, validIso(iso) ? iso : today()); if (p == null) senza++; else v += x.qb * p; }
  return n ? {n, v, senza} : null;
}

/* ---------- articolo ---------- */
function formArticolo(id, onSaved, pre = {}) {
  const ex = id ? S.data.articoli.get(id) : null;
  const st = ex ? {nome: ex.nome || '', codice: ex.codice || '', categoria: catOk(ex.categoria), unita: uOk(ex.unita) || 'pz', conv: (ex.conv || []).map(x => ({u: x.u, k: fmtIn(+x.k)})), scortaMin: +ex.scortaMin > 0 ? fmtIn(+ex.scortaMin) : '', fornitoreId: ex.fornitoreId || '', note: ex.note || ''}
    : {nome: pre.nome || '', codice: pre.codice || '', categoria: catOk(pre.categoria || 'altro'), unita: uOk(pre.unita) || 'pz', conv: [], scortaMin: '', fornitoreId: pre.fornitoreId || '', note: ''};
  const usato = !!ex && (drv().movArt.has(id) || [...S.data.documenti.values()].some(d => (d.righe || []).some(r => r.articoloId === id)));
  const convHTML = () => st.conv.map((c, i) => `<div class="convr"><span>1</span><select data-k="conv.${i}.u" aria-label="Unità">${Object.keys(UNITA).filter(u => u !== st.unita).map(u => opt(u, uNome(u, 1), c.u)).join('')}</select><span>=</span><input type="text" inputmode="decimal" data-k="conv.${i}.k" value="${esc(c.k)}" placeholder="Quante" aria-label="Quante ${esc(uNome(st.unita))}" autocomplete="off"><span class="muted">${esc(uNome(st.unita))}</span><button type="button" class="btn icon" data-act="conv-via" data-i="${i}" aria-label="Togli la conversione">${IC.x}</button></div>`).join('');
  const aiuto = () => st.categoria === 'ferro' && st.unita === 'kg' ? 'Il tondino pesa 0,00617 × ø² kg al metro: ø8 0,395 kg/m, ø12 0,888 kg/m, ø16 1,578 kg/m. Una barra di ø12 da 12 m fa 10,66 kg.'
    : st.categoria === 'leganti' && st.unita === 'sacco' ? 'Per esempio 1 bancale = 60 sacchi, oppure 1 kg = 0,04 sacchi (sacchi da 25 kg), se le fatture arrivano a peso.'
    : st.unita === 'm' ? 'Per esempio 1 barra = 3 metri per i tubi, 1 rotolo = 50 metri per il corrugato.' : 'Per esempio 1 bancale = 60 pezzi, 1 confezione = 100 pezzi.';
  openSheet({form: true, st, title: ex ? 'Modifica articolo' : 'Nuovo articolo',
    body: () => `<label class="fld"><span>Nome</span><input type="text" data-k="nome" value="${esc(st.nome)}" placeholder="Es. Cemento Portland 32,5 R" autocomplete="off"></label>
      <div class="g2"><label class="fld"><span>Codice <small class="muted">(facoltativo)</small></span><input type="text" data-k="codice" value="${esc(st.codice)}" placeholder="Es. CEM325" autocomplete="off"></label>
      <label class="fld"><span>Categoria</span><select data-k="categoria">${Object.keys(CATE).map(c => opt(c, catNome(c), st.categoria)).join('')}</select></label></div>
      <label class="fld"><span>Si conta in</span><select data-k="unita" ${usato ? 'disabled' : ''}>${Object.keys(UNITA).map(u => opt(u, uLungo(u), st.unita)).join('')}</select><small class="hint">${usato ? 'L’unità non si cambia: l’articolo è già nei documenti.' : 'L’unità della giacenza: come lo contate in magazzino.'}</small></label>
      <div class="fld"><span>Altre unità in cui arriva o si scrive</span>${convHTML()}<p style="margin:2px 0 0"><button type="button" class="btn sm" data-act="conv-add">${IC.plus}Aggiungi un’unità</button></p><small class="hint">${esc(aiuto())} Kg, tonnellate e quintali si convertono da soli.</small></div>
      <div class="g2"><label class="fld"><span>Scorta minima, in ${esc(uNome(st.unita))}</span><input type="text" inputmode="decimal" data-k="scortaMin" value="${esc(st.scortaMin)}" placeholder="Nessuna" autocomplete="off"></label>
      <label class="fld"><span>Fornitore abituale</span><select data-k="fornitoreId"><option value="">Nessuno</option>${fornOpts(st.fornitoreId)}</select></label></div>
      <p class="hint" style="margin:-6px 0 14px">Con la scorta minima, «Oggi» avvisa quando magazzino e officine insieme scendono sotto.</p>
      <label class="fld"><span>Note</span><textarea data-k="note" rows="2">${esc(st.note)}</textarea></label>
      <p class="err" id="ferr" role="alert"></p>`,
    foot: () => foot(ex ? 'Salva modifiche' : 'Crea articolo'),
    onField: (k, o, kind, el) => { if (k === 'unita' || k === 'categoria') { st.conv = st.conv.filter(c => c.u !== st.unita); repaintKeep(o, el); } },
    onSave: async o => {
      const nome = st.nome.trim();
      if (!nome) return ferr(o, 'Scrivi il nome dell’articolo.');
      if ([...S.data.articoli.values()].some(a => a.id !== id && norm(a.nome) === norm(nome))) return ferr(o, 'Esiste già un articolo con questo nome.');
      const conv = [];
      for (const c of st.conv) {
        if (!c.u && !String(c.k).trim()) continue;
        const k = pnum(c.k);
        if (!UNITA[c.u] || c.u === st.unita) return ferr(o, 'Scegli un’altra unità per la conversione.');
        if (!(k > 0)) return ferr(o, `Quante ${uNome(st.unita)} fa 1 ${uNome(c.u, 1)}? Scrivi un numero.`);
        if (conv.some(x => x.u === c.u)) return ferr(o, `La conversione per ${uNome(c.u)} c’è già.`);
        conv.push({u: c.u, k: r6(k)});
      }
      let sm = 0;
      if (String(st.scortaMin).trim()) { sm = pnum(st.scortaMin); if (!(sm >= 0)) return ferr(o, 'Scorta minima non valida.'); }
      const doc = {...(ex ? strip(ex) : {}), nome, codice: st.codice.trim(), categoria: st.categoria, unita: usato ? ex.unita : st.unita, conv, scortaMin: r6(sm), fornitoreId: st.fornitoreId, note: st.note.trim(), archiviato: !!ex?.archiviato, creato: ex?.creato || Date.now()};
      const nid = id || uid();
      if (!(await put('articoli', nid, doc))) return;
      o.dirty = false; closeSheet();
      toast(ex ? 'Articolo aggiornato' : `Articolo «${nome}» creato`);
      onSaved?.(nid);
    }});
}

/* ---------- fornitore ---------- */
function formFornitore(id, onSaved) {
  const ex = id ? S.data.fornitori.get(id) : null;
  const st = {nome: ex?.nome || '', piva: ex?.piva || '', telefono: ex?.telefono || '', email: ex?.email || '', note: ex?.note || ''};
  const docs = ex ? [...S.data.documenti.values()].filter(d => d.fornitoreId === id).sort((a, b) => String(b.data).localeCompare(String(a.data))) : [];
  const nab = Object.keys(ex?.abbinamenti || {}).length;
  openSheet({form: true, st, cosa: ex ? 'forn:' + id : '', title: ex ? ex.nome || 'Fornitore' : 'Nuovo fornitore',
    body: () => `<label class="fld"><span>Ragione sociale</span><input type="text" data-k="nome" value="${esc(st.nome)}" placeholder="Es. Edilmateriali Sud s.r.l." autocomplete="off" ${S.ro ? 'disabled' : ''}></label>
      <div class="g2"><label class="fld"><span>Partita IVA</span><input type="text" data-k="piva" value="${esc(st.piva)}" inputmode="numeric" autocomplete="off" ${S.ro ? 'disabled' : ''}></label>
      <label class="fld"><span>Telefono</span><input type="text" data-k="telefono" value="${esc(st.telefono)}" inputmode="tel" autocomplete="off" ${S.ro ? 'disabled' : ''}></label></div>
      <label class="fld"><span>Email</span><input type="text" data-k="email" value="${esc(st.email)}" inputmode="email" autocomplete="off" ${S.ro ? 'disabled' : ''}></label>
      <label class="fld"><span>Note</span><textarea data-k="note" rows="2" placeholder="Es. consegna in cantiere il martedì e il venerdì" ${S.ro ? 'disabled' : ''}>${esc(st.note)}</textarea></label>
      ${nab ? `<p class="hint" style="margin:-4px 0 14px">Dalle sue fatture l’app ha imparato a riconoscere ${nab === 1 ? '1 riga' : nab + ' righe'}: codici, descrizioni e unità dei suoi articoli.</p>` : ''}
      ${docs.length ? `<h3>Documenti di questo fornitore</h3><div class="list">${docs.slice(0, 30).map(d => `<button type="button" class="row" data-act="open-doc" data-id="${esc(d.id)}">${av(DOCAB[d.tipo] || 'DOC')}<span class="m"><b>${esc(docName(d))}</b><span>${esc(docSub(d))}</span><span class="mc">${docChips(d)}</span></span><span class="s"><span class="q">${EUR(docValore(d).v)}</span></span></button>`).join('')}</div>` : ''}
      ${ex && !docs.length && !S.ro ? `<div class="morebar w"><button type="button" class="btn dan" data-act="del-forn" data-id="${esc(id)}">Elimina fornitore</button></div>` : ''}
      <p class="err" id="ferr" role="alert"></p>`,
    foot: () => S.ro ? '' : foot(ex ? 'Salva modifiche' : 'Crea fornitore'),
    onSave: async o => {
      const nome = st.nome.trim();
      if (!nome) return ferr(o, 'Scrivi il nome del fornitore.');
      if ([...S.data.fornitori.values()].some(f => f.id !== id && norm(f.nome) === norm(nome))) return ferr(o, 'Esiste già un fornitore con questo nome.');
      const doc = {...(ex ? strip(ex) : {}), nome, piva: st.piva.trim(), telefono: st.telefono.trim(), email: st.email.trim(), note: st.note.trim(), creato: ex?.creato || Date.now()};
      const nid = id || uid();
      if (await put('fornitori', nid, doc)) { o.dirty = false; closeSheet(); toast(ex ? 'Fornitore aggiornato' : `Fornitore «${nome}» creato`); onSaved?.(nid); }
    }});
}

/* ---------- luogo: cantiere, magazzino o officina ---------- */
function formLuogo(id, pre = {}) {
  const ex = id ? S.data.luoghi.get(id) : null;
  const st = {tipo: ex?.tipo || (LUOGHI[pre.tipo] ? pre.tipo : 'cantiere'), nome: ex?.nome || '', indirizzo: ex?.indirizzo || '', commessa: ex?.commessa || '', cliente: ex?.cliente || '', responsabile: ex?.responsabile || '', telefono: ex?.telefono || '', apertura: ex?.apertura || today(), budget: +ex?.budget > 0 ? fmtIn(+ex.budget) : '', note: ex?.note || ''};
  const usato = !!ex && [...S.data.documenti.values()].some(d => [d.luogoId, d.daId, d.aId].includes(id));
  const titolo = () => ex ? `Modifica ${LUOGHI[st.tipo][0].toLowerCase()}` : st.tipo === 'cantiere' ? 'Nuovo cantiere' : 'Nuovo magazzino o officina';
  openSheet({form: true, st, title: titolo,
    body: () => `${!usato ? `<div class="fld"><span>Che cos’è</span>${fseg('tipo', st.tipo, [['cantiere', 'Cantiere'], ['magazzino', 'Magazzino'], ['officina', 'Officina']])}</div>` : ''}
      <label class="fld"><span>Nome</span><input type="text" data-k="nome" value="${esc(st.nome)}" placeholder="${st.tipo === 'cantiere' ? 'Es. Palazzina Via Roma 12' : st.tipo === 'officina' ? 'Es. Officina carpenteria' : 'Es. Magazzino centrale'}" autocomplete="off"></label>
      <label class="fld"><span>Indirizzo</span><input type="text" data-k="indirizzo" value="${esc(st.indirizzo)}" placeholder="Via, numero, comune" autocomplete="off"></label>
      ${st.tipo === 'cantiere' ? `<div class="g2"><label class="fld"><span>Commessa</span><input type="text" data-k="commessa" value="${esc(st.commessa)}" placeholder="Es. C-2026-014" autocomplete="off"></label>
      <label class="fld"><span>Cliente</span><input type="text" data-k="cliente" value="${esc(st.cliente)}" placeholder="Es. Condominio Via Roma" autocomplete="off"></label></div>
      <div class="g2"><label class="fld"><span>Responsabile</span><input type="text" data-k="responsabile" value="${esc(st.responsabile)}" placeholder="Il capocantiere" autocomplete="off"></label>
      <label class="fld"><span>Aperto il</span><input type="date" data-k="apertura" value="${esc(st.apertura)}"></label></div>
      <label class="fld"><span>Telefono del responsabile <small class="muted">(facoltativo)</small></span><input type="tel" data-k="telefono" value="${esc(st.telefono)}" placeholder="Per chiamarlo dal cantiere o dal furgone" autocomplete="off"></label>
      <label class="fld"><span>Previsto per i materiali, € <small class="muted">(facoltativo)</small></span><input type="text" inputmode="decimal" data-k="budget" value="${esc(st.budget)}" placeholder="Dal computo o dal preventivo" autocomplete="off"><small class="hint">Per vedere a che punto è la spesa dei materiali rispetto al previsto.</small></label>` : ''}
      <label class="fld"><span>Note</span><textarea data-k="note" rows="2">${esc(st.note)}</textarea></label>
      <p class="err" id="ferr" role="alert"></p>`,
    foot: () => foot(ex ? 'Salva modifiche' : st.tipo === 'cantiere' ? 'Crea cantiere' : 'Crea'),
    onField: (k, o) => { if (k === 'tipo') paintSheet(o); },
    onSave: async o => {
      const nome = st.nome.trim();
      if (!nome) return ferr(o, 'Scrivi il nome.');
      if ([...S.data.luoghi.values()].some(l => l.id !== id && norm(l.nome) === norm(nome))) return ferr(o, 'C’è già un luogo con questo nome.');
      let budget = null;
      if (st.tipo === 'cantiere' && String(st.budget).trim()) { budget = pnum(st.budget); if (!(budget >= 0)) return ferr(o, 'Importo previsto non valido.'); }
      if (st.tipo === 'cantiere' && st.apertura && !validIso(st.apertura)) return ferr(o, 'Data di apertura non valida.');
      const c = st.tipo === 'cantiere';
      const doc = {...(ex ? strip(ex) : {}), tipo: st.tipo, nome, indirizzo: st.indirizzo.trim(), commessa: c ? st.commessa.trim() : '', cliente: c ? st.cliente.trim() : '', responsabile: c ? st.responsabile.trim() : '', telefono: c ? st.telefono.trim().slice(0, 30) : '', apertura: c ? st.apertura : '', budget: c ? budget : null, note: st.note.trim(), stato: ex?.stato || 'aperto', creato: ex?.creato || Date.now()};
      const nid = id || uid();
      if (!(await put('luoghi', nid, doc))) return;
      o.dirty = false; closeSheet();
      toast(ex ? 'Modifiche salvate' : `${LUOGHI[st.tipo][0]} «${nome}» creato`);
      pre.onSaved?.(nid);
    }});
}

/* ---------- carico da fornitore: il DDT arrivato, in magazzino, in officina o direttamente in cantiere ---------- */
function formCarico(id, pre = {}) {
  const ex = id ? S.data.documenti.get(id) : null;
  const st = ex ? {fornitoreId: ex.fornitoreId || '', numero: ex.numero || '', data: ex.data || today(), luogoId: ex.luogoId || '', note: ex.note || '',
      righe: (ex.righe || []).map(r => { const a = S.data.articoli.get(r.articoloId), u = r.uDoc && a && fattore(a, r.uDoc) > 0 ? r.uDoc : a?.unita || '', k = a ? fattore(a, u) : 1; return {id: r.id, articoloId: r.articoloId, q: fmtIn(r.uDoc === u && r.qDoc != null ? r.qDoc : r6((+r.qta || 0) / (k || 1))), u, prezzo: haPrezzo(r) ? fmtIn(r6(+r.prezzo * (k || 1))) : '', prezzo0: haPrezzo(r) ? fmtIn(r6(+r.prezzo * (k || 1))) : '', prezzoDa: r.prezzoDa || ''}; })}
    : {fornitoreId: pre.fornitoreId || '', numero: '', data: today(), luogoId: pre.luogoId || primoMagazzino(), note: '', righe: [nuovaRiga()]};
  if (!st.righe.length) st.righe.push(nuovaRiga());
  const lu = () => S.data.luoghi.get(st.luogoId);
  const soldi = vedeSoldi();
  const ctx = {prezzo: soldi, opts: {}, hint: r => { const x = rigaBase(r); if (!x.a || x.err) return ''; const l = lu(); return [convTxt(r), tieneMerce(l) ? `in ${l.nome} ce ne sono ${fmtQ(giac(l.id, x.a.id), x.a.unita)}` : ''].filter(Boolean).join(' · '); }};
  openSheet({form: true, st, ctx, title: ex ? 'Modifica DDT' : 'Carico da fornitore',
    body: () => { ctx.opts = {forn: st.fornitoreId}; const l = lu(); return `${ex?.fatturaId ? `<p class="note">${IC.info}<span>Questo DDT è già nella ${esc(docName(S.data.documenti.get(ex.fatturaId)))}: i prezzi vengono da lì.</span></p>` : ''}
      <label class="fld"><span>Fornitore</span><select data-k="fornitoreId"><option value="">Scegli il fornitore…</option>${fornOpts(st.fornitoreId)}<option value="__new">+ Nuovo fornitore…</option></select></label>
      <div class="g2"><label class="fld"><span>Numero del DDT</span><input type="text" data-k="numero" value="${esc(st.numero)}" placeholder="Es. 1452" autocomplete="off"></label>
      ${dateFld('data', 'Data del DDT', st.data)}</div>
      <label class="fld"><span>Dove è arrivata la merce</span><select data-k="luogoId"><option value="">Scegli…</option>${luogoOpts(st.luogoId)}</select>
        <small class="hint">${!l ? 'Il magazzino, l’officina, oppure il cantiere se il fornitore ha consegnato direttamente lì.' : l.tipo === 'cantiere' ? `Consegnata in cantiere: va sulla commessa${l.commessa ? ' ' + esc(l.commessa) : ''}, senza passare dalla giacenza.` : `Entra nella giacenza di ${esc(l.nome)}.`}</small></label>
      <h3>Righe del DDT</h3><p class="hint" style="margin:-4px 0 10px">Quantità e unità come sono scritte sul DDT (sacchi, bancali, barre…): l’app le converte. ${soldi ? 'Il prezzo arriva con la fattura; se è sul DDT puoi scriverlo già.' : 'Il prezzo lo mette la fattura.'}</p>
      ${righeHTML(st, ctx)}
      <p><button type="button" class="btn" data-act="add-riga">${IC.plus}Aggiungi riga</button></p>
      <label class="fld"><span>Note</span><textarea data-k="note" rows="2" placeholder="Es. scaricato con la gru del fornitore">${esc(st.note)}</textarea></label>
      <p class="err" id="ferr" role="alert"></p>`; },
    foot: () => foot(ex ? 'Salva modifiche' : 'Registra il carico'),
    onField: (k, o, kind, el) => {
      if (rigaAggiorna(o, k)) return;
      if (k === 'fornitoreId' && st.fornitoreId === '__new') { st.fornitoreId = ''; el.value = ''; formFornitore(null, nid => { st.fornitoreId = nid; paintSheet(o); }); return; }
      if (k === 'fornitoreId' || k === 'luogoId') repaintKeep(o, el);
    },
    onSave: async o => {
      if (!S.data.fornitori.has(st.fornitoreId)) return ferr(o, 'Scegli il fornitore.');
      if (!validIso(st.data)) return ferr(o, 'Indica la data del DDT.');
      if (!S.data.luoghi.has(st.luogoId)) return ferr(o, 'Scegli dove è arrivata la merce.');
      const rr = righeValide(st, {prezzo: soldi});
      if (typeof rr === 'string') return ferr(o, rr);
      if (!rr.length) return ferr(o, 'Aggiungi almeno una riga.');
      const num = st.numero.trim();
      if (num && [...S.data.documenti.values()].some(d => d.id !== id && d.tipo === 'carico' && d.fornitoreId === st.fornitoreId && feNum1(d.numero) === feNum1(num) && String(d.data || '').slice(0, 4) === st.data.slice(0, 4))) return ferr(o, `Il DDT n. ${num} di ${fornName(st.fornitoreId)} è già registrato.`);
      const righe = rr.map(x => {
        if (!soldi) { const v = (ex?.righe || []).find(r => r.id === x.r.id && r.articoloId === x.a.id); return {...rigaSalvata(x), prezzo: v && haPrezzo(v) ? v.prezzo : null, prezzoDa: v && haPrezzo(v) ? v.prezzoDa || 'mano' : null}; }
        const r0 = st.righe.find(r => r.id === x.r.id), stesso = r0?.prezzoDa === 'fattura' && String(r0.prezzo) === String(r0.prezzo0);
        return {...rigaSalvata(x), prezzo: x.prezzo, prezzoDa: x.prezzo == null ? null : stesso ? 'fattura' : 'mano'};
      });
      const doc = {...(ex ? strip(ex) : {}), tipo: 'carico', fornitoreId: st.fornitoreId, numero: num, data: st.data, luogoId: st.luogoId, note: st.note.trim(), righe, creato: ex?.creato || Date.now()};
      const nid = id || uid();
      if (!(await put('documenti', nid, doc))) return;
      o.dirty = false; closeSheet(); buzz();
      const l = S.data.luoghi.get(st.luogoId);
      toast(ex ? 'DDT aggiornato' : `Carico registrato: ${righe.length === 1 ? '1 riga' : righe.length + ' righe'} ${l?.tipo === 'cantiere' ? 'sulla commessa di ' : 'in '}${l?.nome || ''}`);
    }});
}

/* ---------- DDT interno: consegna in cantiere, rientro, trasferimento fra sedi o fra cantieri ---------- */
const MODI_DI = {consegna: 'Consegna in cantiere', rientro: 'Rientro dal cantiere', trasferimento: 'Trasferimento'};
function formTrasferimento(id, pre = {}) {
  const ex = id ? S.data.documenti.get(id) : null;
  const modo = MODI_DI[pre.modo] ? pre.modo : 'trasferimento', apert = cantieriAperti();
  const st = ex ? {daId: ex.daId, aId: ex.aId, data: ex.data, numero: ex.numero || '', trasporto: ex.trasporto || '', note: ex.note || '',
      righe: (ex.righe || []).map(r => { const a = S.data.articoli.get(r.articoloId), u = r.uDoc && a && fattore(a, r.uDoc) > 0 ? r.uDoc : a?.unita || ''; return {id: r.id, articoloId: r.articoloId, q: fmtIn(r.uDoc === u && r.qDoc != null ? r.qDoc : +r.qta), u}; })}
    : {daId: pre.daId || (modo === 'rientro' ? (apert.length === 1 ? apert[0].id : '') : primoMagazzino()), aId: pre.aId || (modo === 'rientro' ? primoMagazzino() : modo === 'consegna' && apert.length === 1 ? apert[0].id : ''), data: today(), numero: '', numAuto: true, trasporto: cfg().vettore || 'Mittente, con mezzo proprio', note: '', righe: pre.righe?.length ? pre.righe : [nuovaRiga()]};
  if (!st.righe.length) st.righe.push(nuovaRiga());
  if (!ex && !st.numero) st.numero = ddtNumero(st.data);
  const da = () => S.data.luoghi.get(st.daId);
  const disp = aid => { const l = da(); if (!l) return null; return tieneMerce(l) ? giac(l.id, aid) : consDi(l.id).art.get(aid)?.q || 0; };
  const ctx = {opts: {}, hint: r => {
    const x = rigaBase(r); if (!x.a) return ''; const l = da(), d0 = disp(x.a.id);
    const gia = ex ? (ex.righe || []).filter(y => y.articoloId === x.a.id).reduce((t, y) => t + (+y.qta || 0), 0) : 0;   // modificando, la quantità di prima è già uscita
    const dd = d0 == null ? null : r6(d0 + gia);
    const parte = !l ? '' : tieneMerce(l) ? `in ${l.nome} ce ne sono ${fmtQ(dd, x.a.unita)}` : `arrivati netti in questo cantiere: ${fmtQ(dd, x.a.unita)}`;
    const oltre = !x.err && dd != null && x.qb > dd + EPS ? (tieneMerce(l) ? ' · la giacenza andrebbe sotto zero' : ' · più di quanto è arrivato') : '';
    return [x.err ? '' : convTxt(r), parte].filter(Boolean).join(' · ') + oltre;
  }};
  const titolo = () => ex ? 'Modifica DDT interno' : MODI_DI[modo];
  openSheet({form: true, st, ctx, title: titolo,
    body: () => { ctx.opts = {da: st.daId}; const l1 = da(), l2 = S.data.luoghi.get(st.aId); return `<div class="route"><i class="via" aria-hidden="true"></i>
        <label class="da"><span>Da</span><select data-k="daId"><option value="">Scegli da dove parte…</option>${luogoOpts(st.daId, {salta: st.aId})}</select></label>
        <label class="a"><span>A</span><select data-k="aId"><option value="">Scegli dove arriva…</option>${luogoOpts(st.aId, {salta: st.daId})}</select></label>
        <button type="button" class="btn icon scambia" data-act="scambia" aria-label="Scambia partenza e arrivo" title="Scambia partenza e arrivo">${IC.swapv}</button></div>
      ${l1 && l2 ? `<p class="route-n">${esc(causale({daId: st.daId, aId: st.aId}))}${l2.tipo === 'cantiere' ? `: va sulla commessa${l2.commessa ? ' ' + esc(l2.commessa) : ''} di ${esc(l2.nome)}` : ''}${l1.tipo === 'cantiere' ? `: torna a credito della commessa di ${esc(l1.nome)}` : ''}.</p>` : ''}
      <div class="g2"><label class="fld"><span>Numero del DDT interno</span><input type="text" data-k="numero" value="${esc(st.numero)}" autocomplete="off"></label>
      ${dateFld('data', 'Data', st.data)}</div>
      <h3>Materiale</h3>
      ${righeHTML(st, ctx)}
      <p><button type="button" class="btn" data-act="add-riga">${IC.plus}Aggiungi riga</button></p>
      <label class="fld"><span>Trasporto a cura di</span><input type="text" data-k="trasporto" value="${esc(st.trasporto)}" autocomplete="off" placeholder="Es. Mittente, furgone AB 123 CD"></label>
      <label class="fld"><span>Note</span><textarea data-k="note" rows="2">${esc(st.note)}</textarea></label>
      <p class="err" id="ferr" role="alert"></p>`; },
    foot: () => { const v = totRighe(st, st.data); return `${v && vedeSoldi() ? `<span class="foot-tot" id="tot-di"><small>${v.n === 1 ? '1 materiale' : v.n + ' materiali'}</small><b>${v.senza && !v.v ? '—' : EUR(v.v)}</b></span>` : ''}${foot(ex ? 'Salva modifiche' : 'Registra e crea il DDT')}`; },
    onField: (k, o, kind, el) => {
      if (rigaAggiorna(o, k)) return;
      if (k === 'numero') st.numAuto = false;
      if (k === 'data' && st.numAuto && !ex) { st.numero = ddtNumero(st.data); const i = $('[data-k=numero]', o.el); if (i) i.value = st.numero; }
      if (k === 'daId' || k === 'aId') repaintKeep(o, el);
    },
    onSave: async o => {
      const l1 = da(), l2 = S.data.luoghi.get(st.aId);
      if (!l1 || !l2) return ferr(o, 'Scegli da dove parte e dove arriva il materiale.');
      if (l1.id === l2.id) return ferr(o, 'Partenza e arrivo sono lo stesso luogo.');
      if (!validIso(st.data)) return ferr(o, 'Data non valida.');
      const rr = righeValide(st);
      if (typeof rr === 'string') return ferr(o, rr);
      if (!rr.length) return ferr(o, 'Aggiungi almeno una riga.');
      const numero = st.numero.trim() || ddtNumero(st.data, id);
      if ([...S.data.documenti.values()].some(d => d.id !== id && d.tipo === 'trasferimento' && String(d.numero || '').trim() === numero)) return ferr(o, `Il DDT interno n. ${numero} c’è già: cambia il numero.`);
      // stessa quantità per articolo, sommata: quanto ne esce davvero
      const tot = new Map(); for (const x of rr) tot.set(x.a.id, r6((tot.get(x.a.id) || 0) + x.qb));
      const gia = new Map(); if (ex) for (const r of ex.righe || []) gia.set(r.articoloId, r6((gia.get(r.articoloId) || 0) + (+r.qta || 0)));
      const sotto = [...tot].filter(([aid, q]) => { const d0 = disp(aid); return d0 != null && q > r6(d0 + (gia.get(aid) || 0)) + EPS; });
      if (sotto.length) {
        const nomi = sotto.map(([aid]) => artNome(aid)).join(', ');
        const msg = tieneMerce(l1) ? `In ${l1.nome} non c’è abbastanza ${nomi}: la giacenza andrà sotto zero e comparirà in «Oggi» da controllare. Di solito manca un carico. Registro lo stesso?` : `Da ${l1.nome} rientra più ${nomi} di quanto ci è arrivato. Registro lo stesso?`;
        if (!(await ask(msg, 'Registra lo stesso'))) return;
      }
      const doc = {...(ex ? strip(ex) : {}), tipo: 'trasferimento', daId: l1.id, aId: l2.id, numero, data: st.data, trasporto: st.trasporto.trim(), note: st.note.trim(), righe: rr.map(rigaSalvata), creato: ex?.creato || Date.now()};
      const nid = id || uid();
      if (!(await put('documenti', nid, doc))) return;
      o.dirty = false; closeSheet(); buzz();
      toast(`${ex ? 'DDT interno aggiornato' : `DDT interno n. ${numero} registrato`}`, false, {label: 'Scarica il PDF', fn: () => scaricaDdt(nid)});
      pre.onSaved?.(nid);
    }});
}

/* ---------- inventario e rettifiche ---------- */
const MOTIVI_F = [['inventario', 'Inventario'], ['rotto', 'Rotto o scartato'], ['perso', 'Perso'], ['iniziale', 'Merce già presente']];
function formRettifica(id, pre = {}) {
  const ex = id ? S.data.documenti.get(id) : null;
  const st = ex ? {luogoId: ex.luogoId, data: ex.data, motivo: ex.motivo || 'altro', note: ex.note || '', righe: (ex.righe || []).map(r => { const a = S.data.articoli.get(r.articoloId); const q = ex.motivo === 'inventario' ? (r.contato ?? 0) : Math.abs(+r.delta || 0); return {id: r.id, articoloId: r.articoloId, q: fmtIn(q), u: a?.unita || '', prezzo: haPrezzo(r) ? fmtIn(+r.prezzo) : ''}; })}
    : {luogoId: pre.luogoId || primoMagazzino(), data: today(), motivo: MOTIVI[pre.motivo] ? pre.motivo : 'inventario', note: '', righe: [nuovaRiga()]};
  if (!st.righe.length) st.righe.push(nuovaRiga());
  const gia = aid => ex && ex.luogoId === st.luogoId ? (ex.righe || []).filter(r => r.articoloId === aid).reduce((t, r) => t + (+r.delta || 0), 0) : 0;   // modificando: la giacenza senza questa rettifica
  const prima = aid => r6(giac(st.luogoId, aid) - gia(aid));
  const ctx = {prezzo: false, opts: {}, hint: r => {
    const x = rigaBase(r); if (!x.a) return ''; const g = prima(x.a.id), u = x.a.unita;
    if (st.motivo === 'inventario') { const qb = x.err === 'qta' && pnum(r.q) === 0 ? 0 : x.qb; if (qb == null) return `In giacenza ${fmtQ(g, u)}`; const d = r6(qb - g); return `${convTxt(r) ? convTxt(r) + ' · ' : ''}in giacenza ${fmtQ(g, u)} · ${Math.abs(d) < EPS ? 'torna' : d > 0 ? 'ne trovi ' + fmtQ(d, u) + ' in più' : 'ne mancano ' + fmtQ(-d, u)}`; }
    if (st.motivo === 'iniziale') return [convTxt(r), x.qb ? `dopo: ${fmtQ(r6(g + x.qb), u)}` : ''].filter(Boolean).join(' · ');
    return [convTxt(r), `in giacenza ${fmtQ(g, u)}${x.qb ? `, poi ${fmtQ(r6(g - x.qb), u)}` : ''}`].filter(Boolean).join(' · ');
  }};
  const labelQ = () => st.motivo === 'inventario' ? 'Contati' : st.motivo === 'iniziale' ? 'Quantità presente' : st.motivo === 'perso' ? 'Quantità persa' : 'Quantità da togliere';
  openSheet({form: true, st, ctx, title: ex ? 'Modifica rettifica' : st.motivo === 'iniziale' ? 'Merce già presente' : 'Inventario o rettifica',
    body: () => { ctx.prezzo = st.motivo === 'iniziale' && vedeSoldi(); ctx.prezzoPh = 'Quanto l’avete pagato'; ctx.labelQ = labelQ(); return `<div class="fld"><span>Che cosa registri</span>${fseg('motivo', st.motivo, vedeSoldi() || st.motivo === 'iniziale' ? MOTIVI_F : MOTIVI_F.filter(m => m[0] !== 'iniziale'))}</div>
      <p class="hint" style="margin:-6px 0 14px">${({inventario: 'Scrivi quanto conti davvero: l’app registra la differenza con la giacenza.', rotto: 'Materiale rotto, bagnato o scaduto da buttare: esce dalla giacenza.', perso: 'Materiale che non si trova più: esce dalla giacenza.', iniziale: 'La merce che c’è già quando cominci a usare l’app, con il prezzo pagato: serve a dare un valore alle consegne.'})[st.motivo] || ''}</p>
      <div class="g2"><label class="fld"><span>Dove</span><select data-k="luogoId">${luogoOpts(st.luogoId, {cant: false})}</select></label>${dateFld('data', 'Data', st.data)}</div>
      ${st.motivo === 'inventario' && !ex ? `<p><button type="button" class="btn sm" data-act="rett-tutti">${IC.reg}Metti tutti gli articoli in giacenza</button></p>` : ''}
      ${righeHTML(st, ctx)}
      <p><button type="button" class="btn" data-act="add-riga">${IC.plus}Aggiungi riga</button></p>
      <label class="fld"><span>Note</span><textarea data-k="note" rows="2">${esc(st.note)}</textarea></label>
      <p class="err" id="ferr" role="alert"></p>`; },
    foot: () => foot(ex ? 'Salva modifiche' : 'Registra'),
    onField: (k, o, kind, el) => { if (rigaAggiorna(o, k)) return; if (k === 'motivo' || k === 'luogoId') paintSheet(o); },
    onSave: async o => {
      if (!tieneMerce(S.data.luoghi.get(st.luogoId))) return ferr(o, 'Scegli il magazzino o l’officina.');
      if (!validIso(st.data)) return ferr(o, 'Data non valida.');
      const rr = righeValide(st, {prezzo: st.motivo === 'iniziale' && vedeSoldi(), zero: st.motivo === 'inventario'});
      if (typeof rr === 'string') return ferr(o, rr);
      if (!rr.length) return ferr(o, 'Aggiungi almeno una riga.');
      const righe = rr.map(x => {
        const base = {id: x.r.id || uid(), articoloId: x.a.id, qDoc: r6(x.q), uDoc: x.u};
        if (st.motivo === 'inventario') return {...base, contato: x.qb, delta: r6(x.qb - prima(x.a.id))};
        if (st.motivo === 'iniziale') return {...base, delta: x.qb, prezzo: x.prezzo};
        return {...base, delta: -x.qb};
      });
      const doc = {...(ex ? strip(ex) : {}), tipo: 'rettifica', luogoId: st.luogoId, data: st.data, motivo: st.motivo, note: st.note.trim(), righe, creato: ex?.creato || Date.now()};
      const nid = id || uid();
      if (!(await put('documenti', nid, doc))) return;
      o.dirty = false; closeSheet(); buzz();
      const diff = righe.filter(r => Math.abs(r.delta) > EPS).length;
      toast(st.motivo === 'inventario' ? (diff ? `Inventario registrato: ${diff === 1 ? '1 differenza' : diff + ' differenze'} con la giacenza` : 'Inventario registrato: tutto torna') : 'Registrato');
    }});
}

/* ---------- chiusura del cantiere: gli avanzi rientrano, la commessa si chiude ---------- */
function sheetChiudi(id) {
  const l = S.data.luoghi.get(id); if (!l || l.tipo !== 'cantiere') return;
  const c = consDi(id), arts = [...c.art.entries()].filter(([, x]) => x.q > EPS).map(([aid, x]) => ({aid, x, a: S.data.articoli.get(aid)})).filter(y => y.a).sort((p, q) => byName(p.a, q.a));
  const st = {data: today(), aId: primoMagazzino(), righe: arts.map(y => ({id: uid(), articoloId: y.aid, q: '', u: y.a.unita}))};
  const ctx = {fisse: true, labelQ: 'Avanzati', titolo: r => artNome(r.articoloId), hint: r => { const y = arts.find(z => z.aid === r.articoloId); const x = rigaBase(r); return `Arrivati netti: ${fmtQ(y.x.q, y.a.unita)}${!x.err && x.qb > 0 ? ` · usati ${fmtQ(r6(y.x.q - x.qb), y.a.unita)}` : ''}`; }};
  openSheet({form: true, tall: true, st, ctx, title: `Chiudi ${l.nome}`,
    body: () => `<p>Conta quello che avanza in cantiere: rientra con un DDT interno e la commessa si chiude con il costo vero dei materiali. Lascia vuoto quello che è finito.</p>
      <div class="g2"><label class="fld"><span>Gli avanzi vanno a</span><select data-k="aId">${luogoOpts(st.aId, {cant: false})}</select></label>${dateFld('data', 'Data di chiusura', st.data)}</div>
      ${arts.length ? righeHTML(st, ctx) : '<p class="muted">In questo cantiere non è arrivato niente.</p>'}
      <p class="err" id="ferr" role="alert"></p>`,
    foot: () => foot('Chiudi il cantiere'),
    onField: (k, o) => { rigaAggiorna(o, k); },
    onSave: async o => {
      if (!validIso(st.data)) return ferr(o, 'Data non valida.');
      const pieni = st.righe.filter(r => String(r.q).trim());
      const rr = righeValide({righe: pieni});
      if (typeof rr === 'string') return ferr(o, rr);
      if (rr.length && !tieneMerce(S.data.luoghi.get(st.aId))) return ferr(o, 'Scegli dove rientrano gli avanzi.');
      const ops = [];
      let numero = '';
      if (rr.length) { numero = ddtNumero(st.data); ops.push(['documenti', uid(), {tipo: 'trasferimento', daId: id, aId: st.aId, numero, data: st.data, trasporto: cfg().vettore || 'Mittente, con mezzo proprio', note: 'Avanzi alla chiusura del cantiere.', righe: rr.map(rigaSalvata), creato: Date.now()}]); }
      ops.push(['luoghi', id, {...strip(l), stato: 'chiuso', chiusura: st.data}]);
      if (!(await scriviTutti(ops))) return;
      o.dirty = false; closeSheet(); buzz();
      toast(`Cantiere chiuso: ${EUR0(consDi(id).tot)} di materiali${numero ? `, avanzi rientrati con il DDT n. ${numero}` : ''}`);
    }});
}
