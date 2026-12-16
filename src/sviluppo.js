/* ---------- la modalità sviluppatore: provare Atlas e il suo assistente con i dati di esempio ----------
   Non la vede chi usa l'app: si accende su questo dispositivo con sette tocchi sul numero della versione, in fondo alle
   Impostazioni (come su Android). Accendendola, se l'archivio è vuoto si caricano i dati di esempio, e con i dati di
   esempio arrivano due persone di prova, Dirigenza (direzione) e Dipendente (magazzino), con il PIN 1234 per tutti e
   due, e l'accesso con il PIN acceso: si prova l'app con gli occhi di tutti e due.
   L'assistente passa dal ponte di Cosmos, che ha la chiave di Claude: in Impostazioni → Sviluppatore si scrivono
   indirizzo e codice sviluppatore (DEV-…), che Cosmos dà in Impostazioni → Sviluppatore (dal ponte 22). Il ponte lo
   conta a parte, senza un cliente. Con quel codice l'assistente risponde solo con i dati di esempio e l'impresa non
   registrata: registrando l'impresa torna quello del suo piano, e le persone di prova se ne vanno.
   Il codice resta in questo browser (non nell'archivio, né nel backup). Uscendo dalla modalità sviluppatore si tolgono
   le persone di prova e il collegamento; i dati restano. */
const DEV = {n: 0, t: 0};
const DEV_K = 'cf-sviluppo', DEV_PONTE_K = 'cf-sviluppo-ponte', DEV_TOCCHI = 7, DEV_PIN = '1234';
const DEV_PERSONE = [['Dirigenza', 'direzione'], ['Dipendente', 'magazzino']];
IC.code = svg('<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15"/>');
const devOn = () => lsGet(DEV_K) === '1';
const devCfg = () => { try { const x = JSON.parse(lsGet(DEV_PONTE_K) || 'null'); return x && typeof x === 'object' && x.url && x.codice ? x : null; } catch { return null; } };
const devDemo = () => countSample() > 0 && !registered();
const devAss = () => servOk() && devOn() && !!devCfg() && devDemo();   // l'assistente con il codice sviluppatore
const devProva = () => persone().filter(p => p.prova);
SEZ_SET.sviluppo = ['Sviluppatore', IC.code];
SEZ_VISTE.sviluppo = () => impSviluppo();

/* --- i sette tocchi: dal terzo, quanti ne mancano --- */
function devToast(msg) { $$('#toast .toast.dev').forEach(x => x.remove()); toast(msg); $('#toast')?.lastElementChild?.classList.add('dev'); }
function devTocco() {
  const t = Date.now();
  DEV.n = t - DEV.t < 1500 ? DEV.n + 1 : 1; DEV.t = t;
  if (devOn()) { if (DEV.n >= 3) { DEV.n = 0; devToast('La modalità sviluppatore è già attiva: Impostazioni → Sviluppatore.'); } return; }
  const resto = DEV_TOCCHI - DEV.n;
  if (resto <= 0) { DEV.n = 0; devAccendi(); return; }
  if (DEV.n >= 3) devToast(resto === 1 ? 'Ancora un tocco per la modalità sviluppatore.' : `Ancora ${resto} tocchi per la modalità sviluppatore.`);
}
async function devAccendi() {
  if (!guard()) return;
  lsSet(DEV_K, '1');
  if (!countSample() && !ownCount() && !registered()) await loadSample();   // l'archivio vuoto: prima i dati di esempio
  const con = devDemo() && await devMettiPersone();
  while (stack.length) closeSheet();
  location.hash = con ? '#oggi' : '#impostazioni/sviluppo';
  bump();
  devToast(con ? `Modalità sviluppatore: entra come Dirigenza o Dipendente, PIN ${DEV_PIN}.` : 'Modalità sviluppatore attiva: la trovi in Impostazioni → Sviluppatore.');
}

/* --- le persone di prova: si aggiungono a quelle che ci sono; l'accesso com'era torna quando se ne vanno --- */
async function devMettiPersone() {
  const c = accCfg(), ps = persone(), nuove = [];
  for (const [nome, ruolo] of DEV_PERSONE) {
    if (ps.some(p => (p.prova && p.ruolo === ruolo) || norm(p.nome) === norm(nome))) continue;
    nuove.push({id: uid(), nome, ruolo, ...(await pinNuovo(DEV_PIN)), prova: true, creato: Date.now()});
  }
  if (!nuove.length && accessoAttivo()) return true;
  const prima = c?.sviluppo ? !!c.sviluppo.attivoPrima : !!c?.attivo;
  if (!(await salvaPersone([...ps, ...nuove], {attivo: true, sviluppo: {attivoPrima: prima}}))) return false;
  accAzzera(); accRicorda('', false);   // nessuno è dentro: si sceglie chi entra
  return true;
}
async function devTogliPersone() {
  const c = accCfg(); if (!c) return true;
  const via = devProva(), resto = persone().filter(p => !p.prova);
  if (!via.length && !c.sviluppo) return true;
  const attivo = c.sviluppo ? !!c.sviluppo.attivoPrima && resto.some(p => p.ruolo === 'direzione') : !!c.attivo;
  if (!(await salvaPersone(resto, {attivo, sviluppo: null}))) return false;
  if (via.some(p => p.id === ACC.chi)) { accAzzera(); accRicorda('', false); }
  return true;
}
// finita la prova (impresa registrata, esempi cancellati, un backup importato) o spenta la modalità: via le persone di prova
async function devSistema() {
  if (!allLoaded() || S.ro || (devOn() && devDemo()) || (!devProva().length && !accCfg()?.sviluppo)) return;
  await devTogliPersone();
}
function devBoot() {
  let n = 0;
  const t = setInterval(() => { if (allLoaded() || ++n > 80) { clearInterval(t); devSistema(); } }, 250);
}

/* --- il collegamento dell'assistente: indirizzo e codice sviluppatore, provati con il ponte --- */
async function devProvaPonte(url0, codice0) {
  const url = String(url0 || '').trim(), codice = String(codice0 || '').replace(/\s+/g, '').toUpperCase();
  if (!/^https:\/\/\S+$/i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/\S*$/i.test(url)) return {errore: 'Scrivi l’indirizzo del servizio: comincia con https:// e finisce con /exec.'};
  try { new URL(url); } catch { return {errore: 'Questo indirizzo non è valido.'}; }
  if (!/^DEV-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(codice)) return {errore: /^[A-Z]{2}-/.test(codice) ? 'Questo è il codice di un cliente: qui va il codice sviluppatore, che comincia con DEV-.' : 'Scrivi il codice sviluppatore: comincia con DEV-, e lo trovi in Cosmos → Impostazioni → Sviluppatore.'};
  let j;
  try { j = await servReq({url, codice}); }
  catch (e) { return {errore: e?.code === 'codice' ? 'Il ponte non riconosce questo codice: controllalo in Cosmos → Impostazioni → Sviluppatore. Serve il ponte 22.' : servErr(e)}; }
  if (j.sviluppo !== true) return {errore: 'Questo non è un codice sviluppatore: lo trovi in Cosmos → Impostazioni → Sviluppatore.'};
  return {rec: {url, codice, t: Date.now()}};
}
// indirizzo e codice copiati insieme da Cosmos e incollati nell'indirizzo: si dividono da soli
function devDividi(o, el) {
  const m = /^\s*(https?:\/\/\S+?)\s*(DEV-[A-Z0-9]{4}-[A-Z0-9]{4})\s*$/i.exec(el.value || '');
  if (!m) return;
  o.st.url = m[1]; o.st.codice = m[2].toUpperCase(); el.value = o.st.url;
  const c = $('[data-k="codice"]', o.el); if (c) c.value = o.st.codice;
}
function devFormCollega() {
  if (!servOk()) return;
  const c = devCfg() || {}, st = {url: c.url || servCfg()?.url || '', codice: c.codice || ''};
  openSheet({form: true, st, title: 'Collega l’assistente', body: () => `<p class="muted" style="margin-top:0">Con il codice sviluppatore l’assistente risponde con i dati di esempio, senza registrare l’impresa. Indirizzo e codice li trovi in Cosmos → Impostazioni → Sviluppatore.</p>
      <label class="fld"><span>Indirizzo del servizio</span><input type="text" inputmode="url" data-k="url" value="${esc(st.url)}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <label class="fld"><span>Codice sviluppatore</span><input type="text" data-k="codice" value="${esc(st.codice)}" placeholder="DEV-…" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <p class="hint" style="margin:-6px 0 14px">Se in Cosmos li hai copiati tutti e due insieme, incollali nell’indirizzo: si dividono da soli.</p>
      <p class="err" id="ferr" role="alert"></p>`,
    foot: () => foot('Prova e collega'),
    onField: (k, o, kind, el) => { if (k === 'url' && kind === 'input') devDividi(o, el); },
    onSave: async o => {
      const a = await devProvaPonte(st.url, st.codice);
      if (a.errore) return ferr(o, a.errore);
      lsSet(DEV_PONTE_K, JSON.stringify(a.rec));
      o.dirty = false; closeSheet(); bump();
      toast(devDemo() ? 'Assistente collegato: aprilo con il microfono in alto.' : 'Collegato: l’assistente risponde con i dati di esempio, prima di registrare l’impresa.');
    }});
}

/* --- Impostazioni → Sviluppatore --- */
function devRiassunto() {
  const c = devCfg(), n = devProva().length;
  const ass = !servOk() ? '' : !c ? 'Assistente da collegare' : devDemo() ? 'Assistente collegato' : 'Assistente solo con i dati di esempio';
  return [ass, n ? `persone di prova, PIN ${DEV_PIN}` : ''].filter(Boolean).join(' · ').replace(/^p/, 'P') || 'Modalità sviluppatore';
}
function impSviluppo() {
  const c = devCfg(), demo = devDemo(), ps = devProva().sort((a, b) => (b.ruolo === 'direzione') - (a.ruolo === 'direzione'));
  const ass = !servOk() ? `<p class="muted" style="margin:0">L’assistente si collega dall’app pubblicata sul sito: da questa anteprima la pagina non può collegarsi.</p>`
    : c ? `<p style="margin-top:0"><b>Collegato</b> al ponte di Cosmos con il codice <b class="codice">${esc(c.codice)}</b>.</p>
      ${demo ? `<p class="hint">Risponde con i dati di esempio: aprilo con il microfono in alto, come Dirigenza o come Dipendente.</p>` : `<p class="note warn">${IC.alert}<span>Risponde solo con i dati di esempio, prima di registrare l’impresa.</span></p>`}
      <div class="acts"><button type="button" class="btn" data-act="svil-collega">Cambia</button><button type="button" class="btn" data-act="svil-scollega">Scollega</button></div>`
    : `<p style="margin-top:0">L’assistente chiede a Claude passando dal ponte di Cosmos. Con il codice sviluppatore risponde con i dati di esempio, senza registrare l’impresa.</p>
      <button type="button" class="btn pri w" data-act="svil-collega">${IC.link}Collega l’assistente</button>`;
  const per = ps.length ? `<div class="list">${ps.map(p => `<div class="row">${av(initials(p.nome), p.ruolo === 'direzione' ? 'tint' : '')}<span class="m"><b>${esc(p.nome)}${p.id === ACC.chi ? ' <small class="muted">(tu)</small>' : ''}</b><span>${esc(RUOLI[p.ruolo][0])} · PIN ${DEV_PIN}</span></span></div>`).join('')}</div>
      <p class="hint" style="margin:10px 4px">Per passare dall’una all’altra: tocca il tuo nome in alto, poi «Cambia persona».</p>
      <button type="button" class="btn w" data-act="svil-togli-persone">Togli le persone di prova</button>`
    : `<div class="card">${demo ? `<p style="margin-top:0">Due persone pronte, con il PIN ${DEV_PIN}: Dirigenza vede tutto, Dipendente solo il lavoro del magazzino.</p>
      <button type="button" class="btn w" data-act="svil-persone">Metti le persone di prova</button>`
    : '<p class="muted" style="margin:0">Le persone di prova ci sono solo con i dati di esempio.</p>'}</div>`;
  return `<p class="muted setlead">Su questo dispositivo, per provare ${APP} e il suo assistente con i dati di esempio. Chi usa l’app non la vede: si apre con sette tocchi sulla versione.</p>
    <div class="setgrp" id="sviluppo"><h2>Assistente</h2><div class="card">${ass}</div></div>
    <div class="setgrp" id="sviluppo-persone"><h2>Persone di prova</h2>${per}</div>
    <div class="setgrp"><h2>Uscire</h2><div class="card"><p class="muted" style="margin-top:0">Toglie le persone di prova e il collegamento dell’assistente da questo dispositivo. I dati restano.</p>
      <button type="button" class="btn dan w" data-act="svil-esci">Esci dalla modalità sviluppatore</button></div></div>`;
}
// in Oggi della direzione, finché l'assistente non è collegato
function devNota() {
  if (!devOn() || !servOk() || !devDemo() || devCfg() || assOn()) return '';
  return `<div class="note" id="sviluppo-nota">${IC.code}<span><b>Modalità sviluppatore</b> Per provare l’assistente con i dati di esempio, collegalo con il codice sviluppatore di Cosmos.
    <button type="button" class="btn sm" data-act="svil-collega">Collega l’assistente</button></span></div>`;
}
async function devEsci() {
  if (!(await ask('Esco dalla modalità sviluppatore? Tolgo le persone di prova e il collegamento dell’assistente da questo dispositivo. I dati restano.', 'Esci', true))) return;
  lsSet(DEV_PONTE_K, ''); lsSet(DEV_K, '');
  if (!(await devTogliPersone())) return;
  accAzzera(); while (stack.length) closeSheet();
  location.hash = '#impostazioni'; bump();
  toast('Modalità sviluppatore spenta.');
}
const ACT_SVIL = {
  'svil-tocco': () => devTocco(),
  'svil-collega': () => { while (stack.length) closeSheet(); devFormCollega(); },
  'svil-scollega': () => { lsSet(DEV_PONTE_K, ''); accAzzera(); bump(); toast('Assistente scollegato.'); },
  'svil-persone': async () => { if (guard() && await devMettiPersone()) { location.hash = '#oggi'; bump(); toast(`Entra come Dirigenza o Dipendente, PIN ${DEV_PIN}.`); } },
  'svil-togli-persone': async () => { if (guard() && await devTogliPersone()) { bump(); toast('Persone di prova tolte.'); } },
  'svil-esci': () => devEsci()
};
