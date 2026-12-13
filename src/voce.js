/* ---------- la voce: si parla con l'assistente, e lui risponde a voce ----------
   Pensata per chi è in cantiere o in magazzino, magari con i guanti: un tocco sul microfono e Atlas ascolta (il
   riconoscimento vocale del telefono, in italiano); a fine frase manda la richiesta, legge la risposta ad alta voce e
   si rimette ad ascoltare, a mani libere. «Sì» conferma il riepilogo, «no» lo lascia stare, «annulla» torna indietro,
   «basta» chiude. Toccando il microfono mentre ascolta si manda subito; mentre parla, la si interrompe. Anche un tocco
   su Conferma o Lascia stare risponde alla domanda: l'app lo dice e riascolta. Eliminare per sempre resta un tocco sul
   tasto rosso. Se il telefono non lascia riascoltare da solo, si tocca il microfono a ogni turno; dove il
   riconoscimento vocale non c'è, il microfono porta alla tastiera, che ha la sua dettatura.
   Nell'anteprima su claude.ai la pagina non usa il microfono da sé: ascolta con la capacità «dictation» e legge con
   «tts», la voce di Claude; lì il microfono si tocca a ogni turno. La lettura ad alta voce si spegne dalla chat. */
const VC = {on: false, rec: null, stato: '', ascolta: false, zitti: 0, manuale: false, dice: 0, err: '', base: '', detto: '', timer: 0,
  leggi: lsGet('cf-voce-leggi') !== '0'};
const VC_TESTI = {ascolto: 'Ti ascolto…', penso: 'Ci penso…', parlo: 'Ti rispondo: tocca il microfono per interrompere', tocca: 'Tocca il microfono e parla'};
const CAP = {dict: null, tts: null, pronta: false, noVoce: false};   // noVoce: nell'anteprima la voce di Claude è stata spenta da chi guarda
function capCarica() {   // nell'anteprima: dettatura e voce di Claude, se la pagina le ha dichiarate
  if (!suClaude()) return;
  Promise.resolve().then(() => window.claude.use('dictation')).then(d => { CAP.dict = d || null; }).catch(() => {});
  Promise.resolve().then(() => window.claude.use('tts')).then(t => { CAP.tts = t || null; }).catch(() => {});
}
const vcSR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const vcPuo = () => !!(CAP.dict || (!suClaude() && vcSR()));   // nell'anteprima si ascolta solo con la dettatura di claude.ai
const vcLegge = () => !CAP.noVoce;
const VC_TASTIERA = 'Per dettare tocca il microfono della tastiera. Se non c’è: impostazioni del telefono → Tastiera → Dettatura.';
const VC_BASTA = /^(basta|chiudi|fine|stop|ho finito|grazie basta|basta grazie|chiudi l'assistente)$/;

function vcTocco() {   // il microfono dell'assistente
  if (!vcPuo()) { const t = $('#ass-q'); t?.focus(); toast(suClaude() ? 'Qui il microfono non c’è: scrivi la domanda.' : VC_TASTIERA); return; }
  if (!VC.on) { vcAccendi(); return; }
  if (VC.stato === 'parlo') { vcZitto(); vcAscolta(true); return; }
  if (VC.stato === 'ascolto') { vcFerma(); return; }   // si manda subito quello che ha sentito
  if (VC.stato !== 'penso') vcAscolta(true);
}
function vcAccendi() {
  VC.on = true; VC.zitti = 0; VC.manuale = !!CAP.dict;   // nell'anteprima si tocca a ogni turno
  // su iPhone la voce si sblocca solo dentro un tocco: una frase vuota, subito
  if (!CAP.tts) { try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(' ')); } catch { /* senza voce */ } }
  vcAscolta(true);
}
function vcSpegni(msg) {
  if (!VC.on && !VC.rec && !VC.ascolta && VC.stato !== 'parlo') return;
  VC.on = false; clearTimeout(VC.timer);
  vcFerma(true); vcZitto();
  VC.stato = ''; vcMostra();
  if (msg) toast(msg);
}
// smette di leggere: la frase interrotta non fa più niente quando finisce (VC.dice)
function vcZitto() {
  VC.dice++;
  try { speechSynthesis.cancel(); } catch { /* senza voce */ }
  try { CAP.tts?.stop(); } catch { /* già zitta */ }
  if (VC.stato === 'parlo') VC.stato = '';
}
function vcStato(s) { VC.stato = s; vcMostra(); }
function vcMostra() {   // la striscia sopra il campo, il microfono e il campo: si toccano senza ridisegnare il foglio
  const box = $('#ass-voce'), b = $('.ass-mic'), t = $('#ass-q');
  if (box) { box.hidden = !VC.on; box.dataset.stato = VC.stato; const x = $('.t', box); if (x) x.textContent = VC_TESTI[VC.stato] || 'A mani libere'; }
  if (b) { b.classList.toggle('on', VC.ascolta); b.setAttribute('aria-pressed', String(VC.ascolta)); b.setAttribute('aria-label', VC.ascolta ? 'Manda quello che hai detto' : VC.stato === 'parlo' ? 'Interrompi e parla' : 'Parla'); }
  for (const p of $$('.ass-parla')) p.classList.toggle('on', VC.ascolta);
  if (t) t.placeholder = VC.ascolta ? 'Ti ascolto…' : 'Scrivi, o tocca il microfono e parla…';
}

/* --- ascoltare: il riconoscimento del telefono, o la dettatura di claude.ai --- */
function vcAscolta(tocco) {
  if (!VC.on || VC.ascolta) return;
  if (AS.busy) { vcStato('penso'); return; }
  const t = $('#ass-q'); VC.base = t ? t.value.trim() : ''; VC.detto = ''; VC.err = '';
  if (CAP.dict) return vcDetta(tocco);
  const R = vcSR(); let r = null;
  try { r = new R(); } catch { r = null; }
  if (!r) { vcSpegni(); t?.focus(); toast(VC_TASTIERA); return; }
  r.lang = 'it-IT'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  VC.rec = r; VC.ascolta = true; let partito = false;
  r.onstart = () => { partito = true; };
  r.onresult = e => {
    let fin = '', ora = '';
    for (const x of e.results) { if (x.isFinal) fin += x[0]?.transcript || ''; else ora += x[0]?.transcript || ''; }
    VC.detto = (fin || ora).trim();
    vcCampo([VC.base, fin, ora].map(s => String(s || '').trim()).filter(Boolean).join(' '));
  };
  r.onerror = e => { VC.err = e?.error || 'errore'; };
  r.onend = () => { if (VC.rec === r) vcFine(); };
  vcStato('ascolto');
  try { r.start(); } catch { VC.rec = null; VC.ascolta = false; VC.manuale = true; vcStato('tocca'); return; }
  clearTimeout(VC.timer);
  VC.timer = setTimeout(() => {   // il permesso mai arrivato, o un riascolto che il telefono non lascia partire
    if (VC.rec === r && !partito) { VC.err = 'non-parte'; try { r.abort(); } catch { vcFine(); } }
  }, tocco ? 15000 : 6000);
}
function vcDetta() {   // claude.ai: start() dritto dal tocco, niente attese prima
  const d = CAP.dict;
  if (!CAP.pronta) {
    CAP.pronta = true;
    d.onPartial(({text}) => { if (VC.ascolta) vcCampo([VC.base, VC.detto, text].filter(Boolean).join(' ')); });
    d.onFinal(({text}) => { if (VC.ascolta) { VC.detto = [VC.detto, String(text || '').trim()].filter(Boolean).join(' '); vcCampo([VC.base, VC.detto].filter(Boolean).join(' ')); } });
    d.onState(({state, reason}) => { if (state === 'idle' && VC.ascolta) { if (reason && !['stopped', 'viewer_stopped', 'completed', 'silence'].includes(reason)) VC.err = reason; vcFine(); } });
  }
  VC.ascolta = true; vcStato('ascolto');
  d.start().catch(e => { VC.err = e?.code || 'errore'; if (VC.ascolta) vcFine(); });
}
function vcCampo(v) { const q = $('#ass-q'); if (q) { q.value = v; assAltezza(q); } }
function vcFerma(muto) {   // muto: si spegne tutto, quello che ha sentito non parte
  if (muto) VC.detto = '';
  if (CAP.dict && VC.ascolta) { if (muto) VC.ascolta = false; CAP.dict.stop().catch(() => {}); if (muto) vcMostra(); return; }
  const r = VC.rec; if (!r) return;
  if (muto) { VC.rec = null; VC.ascolta = false; try { r.abort(); } catch { /* già fermo */ } vcMostra(); return; }
  try { r.stop(); } catch { vcFine(); }
}
// la frase è finita: si manda; niente sentito due volte di fila: si aspetta un tocco
function vcFine() {
  clearTimeout(VC.timer);
  const err = VC.err, detto = VC.detto.trim(), base = VC.base;
  Object.assign(VC, {rec: null, ascolta: false, err: '', detto: '', base: ''});
  if (err === 'not_granted') { CAP.dict = null; vcSpegni(); toast('Il microfono è spento per questa pagina: puoi scrivere.'); return; }   // la dettatura non si richiede più
  if (['not-allowed', 'service-not-allowed'].includes(err)) { vcSpegni(); toast('Per parlare serve il permesso del microfono. Intanto puoi scrivere, o usare il microfono della tastiera.', true); return; }
  if (err === 'non-parte' && !detto) { VC.manuale = true; if (VC.on) vcStato('tocca'); return; }
  if (!detto) {
    vcCampo(base);
    if (!VC.on) { vcMostra(); return; }
    if (++VC.zitti >= 2 || VC.manuale || ['audio-capture', 'network', 'language-not-supported'].includes(err)) { vcStato('tocca'); if (err && !['no-speech', 'aborted'].includes(err)) toast(vcErr(err), true); return; }
    vcAscolta(false); return;
  }
  VC.zitti = 0;
  if (VC_BASTA.test(norm(detto).replace(/[’`]/g, "'"))) { vcCampo(base); vcSpegni('A dopo.'); return; }
  vcCampo('');
  vcStato('penso');
  assChiedi([base, detto].filter(Boolean).join(' '));
}
function vcErr(e) {
  if (e === 'audio-capture') return 'Il microfono non è disponibile.';
  if (e === 'network') return 'Per capire la voce serve la rete.';
  if (e === 'language-not-supported') return 'La voce in italiano non c’è su questo dispositivo: usa il microfono della tastiera.';
  return 'Non ho capito: riprova, o scrivi.';
}

/* --- rispondere a voce: la risposta, poi si torna ad ascoltare --- */
const vcPulito = t => String(t || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*(?:[-•*]|\d+[.)])\s+/gm, '').replace(/[#_`>]/g, '').replace(/\s*\n+\s*/g, '. ').replace(/\.\s*\./g, '.').replace(/\s{2,}/g, ' ').trim();
function vcRisposta(testo) {
  if (!VC.on) return;
  const t = vcPulito(testo);
  if (!t || !VC.leggi || !vcLegge()) { vcDopo(); return; }
  vcParla(t).then(() => vcDopo(), () => vcDopo());
}
function vcDopo() {   // dopo una risposta (o quando non c'è niente da dire): si riascolta, o si aspetta il tocco
  if (!VC.on || VC.ascolta) return;
  if (AS.busy) { vcStato('penso'); return; }
  if (VC.manuale) vcStato('tocca'); else vcAscolta(false);
}
let VC_VOCE;   // la voce italiana del telefono: la prima volta si cerca
function vcVoce() {
  if (VC_VOCE !== undefined) return VC_VOCE;
  const vs = (() => { try { return speechSynthesis.getVoices(); } catch { return []; } })().filter(v => /^it(-|_|$)/i.test(v.lang));
  if (!vs.length) return null;   // le voci arrivano dopo: si riprova la volta dopo
  VC_VOCE = vs.find(v => /it-IT/i.test(v.lang) && /premium|enhanced|natural|neural/i.test(v.name)) || vs.find(v => /it-IT/i.test(v.lang) && v.localService) || vs[0];
  return VC_VOCE;
}
function vcParla(t) {
  const mio = ++VC.dice; vcStato('parlo');
  if (CAP.tts) return CAP.tts.speak(t.slice(0, 2000), {language: 'it'})
    .catch(e => { if (e?.code === 'not_granted') { CAP.tts = null; CAP.noVoce = true; assDipingi(); } })   // spenta da chi guarda: niente più lettura
    .finally(() => { if (VC.dice === mio && VC.stato === 'parlo') VC.stato = ''; });
  return new Promise(res => {
    let u;
    try { u = new SpeechSynthesisUtterance(t); } catch { res(); return; }
    u.lang = 'it-IT'; const v = vcVoce(); if (v) { try { u.voice = v; } catch { /* resta quella di partenza */ } }
    const fine = () => { clearInterval(tic); if (VC.dice === mio) { if (VC.stato === 'parlo') VC.stato = ''; res(); } };
    u.onend = fine; u.onerror = fine;
    // Chrome a volte si ferma da solo sulle frasi lunghe, o non chiama mai onend: si controlla ogni tanto
    const tic = setInterval(() => { try { if (!speechSynthesis.speaking && !speechSynthesis.pending) fine(); else if (speechSynthesis.paused) speechSynthesis.resume(); } catch { fine(); } }, 800);
    try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { fine(); }
  });
}
