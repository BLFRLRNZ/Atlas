/* ---------- l'app di chi lavora in magazzino ----------
   Entrato con il PIN del magazzino, si vede quello che serve per lavorare: le quantità, dove sta la merce, i cantieri con
   indirizzo e responsabile, i DDT. Niente prezzi, costi, valori né fatture: quelli li vede la direzione.
   Oggi prima la voce: il microfono grande, gli esempi, e sotto le quattro registrazioni di tutti i giorni. */
IC.nav = svg('<path d="M20 4 3.5 10.8l7 2.7 2.7 7z"/>');
const OP_SUGG = ['Porta del materiale in cantiere', 'Quanto ne abbiamo in magazzino?', 'È arrivato un DDT'];
const OP_AZ = [['new-consegna', IC.truck, 'Consegna', 'in cantiere'], ['new-carico', IC.arrivo, 'Arrivo', 'dal fornitore'], ['new-rientro', IC.back, 'Rientro', 'dal cantiere'], ['inventario', IC.reg, 'Conta', 'inventario']];
const oraDi = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

/* --- Oggi --- */
function vOggiOp() {
  const me = io(), t = today(), k = avvisi(), ass = assOn() && !S.ro;
  const miei = [...S.data.documenti.values()].filter(d => d.data === t && d.tipo !== 'fattura' && (!me || d.chi === me.id)).sort((a, b) => (b.creato || 0) - (a.creato || 0));
  const kick = cap(new Date().toLocaleDateString('it-IT', {weekday: 'long', day: 'numeric', month: 'long'}));
  return `<section id="v-oggi" class="op-oggi"><div class="ph"><div><p class="kick">${esc(kick)}</p><h1>Ciao ${esc(nomeBreve(me))}</h1></div></div>
    ${servNoteOp()}
    ${modeNote(countSample() && S.mode === 'local')}
    ${ass ? `<div class="op-voce"><div class="op-disco"><button type="button" class="op-mic" data-act="ass-apri" aria-label="Tocca e parla">${IC.mic}</button></div>
      <b class="op-t">Tocca e parla</b><span class="op-s">Di’ cosa hai fatto o cosa ti serve</span>
      <div class="op-sugg">${OP_SUGG.map(x => `<button type="button" class="dchip" data-act="op-sugg" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
      <p class="op-oppure">Oppure a mano</p>
      <div class="op-azioni">${OP_AZ.map(([act, ic, t]) => `<button type="button" class="op-az" data-act="${act}"><span class="op-c" aria-hidden="true">${ic}</span><span>${t}</span></button>`).join('')}</div>`
    : S.ro ? '' : `<div class="op-tasti">${OP_AZ.map(([act, ic, t, s], i) => `<button type="button" class="op-tasto${i ? '' : ' pri'}" data-act="${act}">${ic}<span><b>${t}</b><small>${s}</small></span></button>`).join('')}</div>`}
    ${occhioOp(k)}
    <h2><span>Fatti oggi da te</span>${miei.length ? `<span class="todo-n">${miei.length}</span>` : ''}</h2>
    ${miei.length ? `<div class="list flat">${miei.map(docRow).join('')}</div>` : empty('Quello che registri oggi compare qui, con il tuo nome.', IC.check)}</section>`;
}
// sola lettura: a chi è del magazzino basta saperlo; l'abbonamento e gli avvisi del servizio sono della direzione
function servNoteOp() {
  if (!S.ro || !S.roServizio) return '';
  return `<div class="note serv bad" id="serv-nota" role="status">${IC.alert}<span><b>${APP} è in sola lettura</b> Si vede tutto, ma per ora non si registra niente: avvisa la direzione.</span></div>`;
}
// da tenere d'occhio: le scorte basse (in ufficio le vedono già, per ordinare) e le giacenze sotto zero (si conta)
function occhioOp(k) {
  const u = k.under.length, n = k.neg.length; if (!u && !n) return '';
  const t = [u ? `${u === 1 ? '1 articolo' : u + ' articoli'} sotto la scorta minima` : '', n ? `${n === 1 ? '1 giacenza' : n + ' giacenze'} sotto zero` : ''].filter(Boolean).join(', ');
  const d = [u ? `${elenco(k.under.map(a => a.nome))}: in ufficio lo vedono già.` : '', n ? `${elenco([...new Set(k.neg.map(x => artNome(x.aid)))])}: va contato.` : ''].filter(Boolean).join(' ');
  return `<button type="button" class="alb amb" id="alb-occhio" data-act="op-occhio"><span class="ai">${n ? IC.alert : IC.box}</span><span class="m"><b>${esc(cap(t))}</b><span>${esc(d)}</span></span></button>`;
}
function sheetOcchio() {
  openSheet({live: true, tall: true, cosa: 'occhio', title: 'Da tenere d’occhio', body: () => {
    const k = avvisi();
    const g = (id, t, rows, nota) => rows.length ? `<section class="grp" id="g-${id}"><div class="grp-h"><b>${esc(t)}</b><span class="todo-n">${rows.length}</span></div>${nota ? `<p class="hint" style="margin:-4px 4px 8px">${esc(nota)}</p>` : ''}<div class="list">${rows.join('')}</div></section>` : '';
    return g('negativi', 'Giacenze sotto zero', k.neg.map(negRow), 'Di solito manca un arrivo da registrare: se no, conta e correggi.') + g('scorta', 'Sotto la scorta minima', k.under.map(underRow), 'In ufficio le vedono già, per ordinarle.')
      || `<div class="empty done"><span class="ei">${IC.check}</span><b>Tutto in ordine</b><span>Nessuna giacenza sotto zero e le scorte sono a posto.</span></div>`;
  }});
}

/* --- cantieri, documenti, fornitori, impostazioni --- */
function cantRowOp(l) {
  const c = consDi(l.id);
  return `<button type="button" class="row" data-act="open-cant" data-id="${esc(l.id)}">${av(l.stato === 'chiuso' ? IC.lock : IC.site)}<span class="m"><b>${esc(l.nome)}</b><span>${esc(l.indirizzo || [l.commessa, l.cliente].filter(Boolean).join(' · ') || 'Cantiere')}</span></span>${c.ultimo ? `<span class="s"><span class="q">${fmtDs(c.ultimo)}</span><small class="muted">ultimo DDT</small></span>` : ''}</button>`;
}
function cantBodyOp(id) {
  const l = S.data.luoghi.get(id); if (!l) return empty('Cantiere eliminato.');
  const c = consDi(id), tel = String(l.telefono || '').replace(/[^\d+]/g, '');
  const arts = [...c.art.entries()].map(([aid, x]) => ({a: S.data.articoli.get(aid), aid, x})).filter(y => Math.abs(y.x.q) > EPS || y.x.arr > EPS).sort((m, n) => byName(m.a || {}, n.a || {}));
  const docs = c.docs.map(d => S.data.documenti.get(d)).filter(Boolean).sort((m, n) => docOrd(n, m));
  const sopra = [l.commessa, l.cliente, l.stato === 'chiuso' ? `chiuso il ${fmtL(l.chiusura)}` : l.apertura ? `aperto il ${fmtL(l.apertura)}` : ''].filter(Boolean).join(', ');
  const mappa = l.indirizzo ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.indirizzo)}` : '';
  return `<div class="dh">${sopra ? `<p class="muted">${esc(cap(sopra))}</p>` : ''}</div>
    ${l.indirizzo ? `<div class="op-card" id="op-dove">${av(IC.pin, 'tint')}<span class="m"><b>${esc(l.indirizzo)}</b><span>La strada si apre nelle mappe</span></span><a class="op-vai" href="${esc(mappa)}" target="_blank" rel="noopener" aria-label="Portami lì: apre le mappe" title="Portami lì">${IC.nav}</a></div>` : ''}
    ${l.responsabile ? `<div class="op-card" id="op-resp">${av(initials(l.responsabile))}<span class="m"><b>${esc(l.responsabile)}</b><span>${tel ? esc(l.telefono) : 'Responsabile del cantiere'}</span></span>${tel ? `<a class="op-chiama" href="tel:${esc(tel)}" aria-label="Chiama ${esc(l.responsabile)}" title="Chiama">${IC.phone}</a>` : ''}</div>` : ''}
    <h3>Arrivato in cantiere</h3>${arts.length ? `<div class="list">${arts.map(({a, aid, x}) => `<button type="button" class="row" data-act="open-art" data-id="${esc(aid)}">${av(catIc(a?.categoria))}<span class="m"><b>${esc(a?.nome || 'Articolo eliminato')}</b><span>${x.rie > EPS ? `arrivati ${esc(fmtQ(x.arr, a?.unita))}, rientrati ${esc(fmtQ(x.rie, a?.unita))}` : esc(altraU(a, x.q) || catNome(a?.categoria))}</span></span><span class="s"><span class="q">${esc(fmtQ(x.q, a?.unita))}</span></span></button>`).join('')}</div>` : '<p class="muted">Ancora niente.</p>'}
    <h3>DDT</h3>${docs.length ? `<div class="list">${docs.map(docRow).join('')}</div>` : '<p class="muted">Nessun DDT.</p>'}
    ${l.note ? `<h3>Note</h3><p style="white-space:pre-wrap">${esc(l.note)}</p>` : ''}`;
}
function docRowOp(d) {
  const n = (d.righe || []).filter(r => !r.skip).length, altro = d.chiNome && d.chi !== ACC.chi, ora = d.data === today() && d.creato ? oraDi(d.creato) : '';
  return rigaAz('doc', d.id, 'open-doc', `${av(DOCAB[d.tipo] || 'DOC')}<span class="m"><b>${esc(docTitolo(d))}</b><span>${fmtDs(d.data)} · ${esc(docSub(d))}</span>${altro ? `<span class="mc"><span class="chip">${esc(d.chiNome)}</span></span>` : ''}</span><span class="s"><span class="q">${ora || (n === 1 ? '1 riga' : n + ' righe')}</span>${ora ? `<small class="muted">${n === 1 ? '1 riga' : n + ' righe'}</small>` : ''}</span>`, docName(d));
}
function righeTabOp(d) {
  const ret = d.tipo === 'rettifica';
  const rows = (d.righe || []).filter(r => !r.skip).map(r => {
    const a = S.data.articoli.get(r.articoloId), q = ret ? +r.delta || 0 : +r.qta || 0;
    const qt = ret ? (d.motivo === 'inventario' ? `contati ${fmtQ(+r.contato || 0, a?.unita)} · ${Math.abs(q) < EPS ? 'torna' : (q > 0 ? '+' : '−') + fmtQ(Math.abs(q), a?.unita)}` : `${q > 0 ? '+' : '−'}${fmtQ(Math.abs(q), a?.unita)}`) : qDoc(r, a);
    return `<tr><td><button type="button" class="lnk" data-act="open-art" data-id="${esc(r.articoloId)}">${esc(a?.nome || 'Articolo eliminato')}</button></td><td class="n">${esc(qt)}</td></tr>`;
  }).join('');
  return `<div class="tblw"><table class="tbl"><thead><tr><th>Articolo</th><th class="n">Quantità</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function vDocumentiOp() {
  const F = ['carico', 'trasferimento', 'rettifica'].includes(UI.docF) ? UI.docF : 'tutti';
  const tutti = [...S.data.documenti.values()].filter(d => d.tipo !== 'fattura');
  const docs = tutti.filter(d => F === 'tutti' || d.tipo === F).sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')) || (b.creato || 0) - (a.creato || 0));
  const rows = pagina('doc', docs, 'op' + F).map(docRow).join('') + altri('doc', docs, 'DDT', IC.doc);
  return `<section id="v-documenti"><div class="ph"><div><p class="kick">${tutti.length === 1 ? '1 documento' : NF.format(tutti.length) + ' documenti'}</p><h1>DDT</h1></div></div>
    ${docNav('documenti')}
    <div class="bar">${seg('docF', [['tutti', 'Tutti'], ['carico', 'DDT fornitori'], ['trasferimento', 'DDT interni'], ['rettifica', 'Inventari']])}</div>
    ${docs.length ? `<div class="list flat">${rows}</div>` : empty(F === 'tutti' ? 'Nessun DDT. Quando registri un arrivo o una consegna, lo trovi qui.' : 'Nessun documento di questo tipo.', IC.doc)}</section>`;
}
function sheetFornitoreOp(id) {
  const f = S.data.fornitori.get(id); if (!f) return;
  const tel = String(f.telefono || '').replace(/[^\d+]/g, '');
  openSheet({small: true, title: f.nome, body: () => `<div class="list">${tel ? `<a class="row" href="tel:${esc(tel)}">${av(IC.phone, 'tint')}<span class="m"><b>Chiama</b><span>${esc(f.telefono)}</span></span></a>` : `<div class="row">${av(IC.phone)}<span class="m"><b>Telefono</b><span>Non indicato</span></span></div>`}${f.email ? `<a class="row" href="mailto:${esc(f.email)}">${av(IC.mail, 'tint')}<span class="m"><b>Scrivi</b><span>${esc(f.email)}</span></span></a>` : ''}</div>
      ${f.note ? `<p style="white-space:pre-wrap;margin-top:12px">${esc(f.note)}</p>` : ''}`});
}
function impOperatore(z) {
  const testa = t => `<div class="ph"><div><a class="indietro" href="#impostazioni">${IC.left}<span>Impostazioni</span></a><h1>${t}</h1></div></div>`;
  if (z === 'aspetto') return `<section id="v-impostazioni" data-sez="aspetto">${testa('Aspetto')}${temaCard()}</section>`;
  if (z) return `<section id="v-impostazioni" data-sez="${z}">${testa(SEZ_SET[z][0])}${soloDirezione()}</section>`;
  const p = io(), ver = appVersione();
  return `<section id="v-impostazioni"><div class="ph"><div><h1>Impostazioni</h1></div></div>
    <div class="setgrp" id="chi-sei"><h2>Chi sei</h2><div class="list"><div class="row">${av(initials(p?.nome), 'tint')}<span class="m"><b>${esc(p?.nome || '')}</b><span>${esc(RUOLI[p?.ruolo]?.[0] || '')}</span></span></div></div>
      <p class="hint" style="margin:10px 4px">${esc(RUOLI[p?.ruolo]?.[1] || '')}</p>
      <div class="acts"><button type="button" class="btn" data-act="acc-mio-pin">Cambia il PIN</button><button type="button" class="btn pri" data-act="acc-esci">Cambia persona</button></div></div>
    ${temaCard()}
    ${aiutoBox()}
    <div class="setgrp"><p class="about"><span class="logo">${LOGO}</span><span><b>${APP}</b>${ver ? ` · versione ${esc(ver)}` : ''}<br>Magazzino, cantieri e documenti. Parte di ${LINEA}, i gestionali di ${AZIENDA}.</span></p></div></section>`;
}
const ACT_OP = {
  'op-sugg': async b => { const t = b.dataset.v; await sheetAssistente(false); if (top()?.isAss) assChiedi(t); },
  'op-occhio': () => sheetOcchio()
};
