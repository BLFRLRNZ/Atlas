/* ---------- fatture elettroniche: lettura dei file XML (anche firmati .p7m e dentro uno zip) ---------- */
const FE_TIPI = ['TD01', 'TD02', 'TD05', 'TD24', 'TD25', 'TD26'];   // fatture che portano merce; le note di credito (TD04) no
const FE = {list: [], altri: []};   // le fatture scelte in questa sessione e i file degli zip che non sono fatture

const feNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const feNome = s => feNorm(s).replace(/\b(s r l s|s r l|srls|srl|s p a|spa|s n c|snc|s a s|sas|soc coop|societa cooperativa|societa|soc|unipersonale|di|e|c|ditta)\b/g, ' ').replace(/\s+/g, ' ').trim();
const fePiva = s => String(s || '').replace(/^[A-Za-z]{2}/, '').replace(/\s/g, '');
const feNum1 = s => (String(s || '').match(/\d+/) || [''])[0].replace(/^0+/, '');
const feRif = f => `n. ${f.numero} del ${fmtD(f.data)}`;

/* --- dai byte del file al testo XML --- */
const feCat = parts => { const o = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
function feIsXml(b) { let i = 0; if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) i = 3; while (i < b.length && [0x20, 0x09, 0x0a, 0x0d].includes(b[i])) i++; return b[i] === 0x3c; }
/* busta firmata CAdES (.p7m): si cerca il contenuto, anche spezzato in più pezzi o con lunghezze indefinite */
function feBer(b) {
  let found = null;
  const len = i => { const l = b[i]; if (l < 0x80) return [l, i + 1]; if (l === 0x80) return [-1, i + 1]; let n = l & 0x7f, v = 0; i++; while (n--) v = v * 256 + b[i++]; return [v, i]; };
  const el = i => {
    const tag = b[i++];
    if ((tag & 0x1f) === 0x1f) while (b[i++] & 0x80);
    const [l, p] = len(i), cons = tag & 0x20, octets = (tag & 0xdf) === 0x04;
    if (!cons) { if (l < 0) return b.length; const end = p + l; if (octets && !found && l > 0 && feIsXml(b.subarray(p, end))) found = b.subarray(p, end); return end; }
    const end = l < 0 ? b.length : p + l, parts = octets ? [] : null;
    let q = p;
    while (q < end && !found) {
      if (l < 0 && b[q] === 0 && b[q + 1] === 0) { q += 2; break; }
      if (parts) { const [cl, cp] = len(q + 1); parts.push(b.subarray(cp, cp + cl)); q = cp + cl; }
      else q = el(q);
    }
    if (parts && !found) { const all = feCat(parts); if (feIsXml(all)) found = all; }
    return l < 0 ? q : end;
  };
  try { el(0); } catch { /* busta non leggibile */ }
  return found;
}
function feB64(b) {
  const head = new TextDecoder('latin1').decode(b.subarray(0, 80)).trim();
  if (!/^MI[A-Za-z0-9+/]/.test(head)) return null;
  try { const s = atob(new TextDecoder('latin1').decode(b).replace(/[^A-Za-z0-9+/=]/g, '')); return Uint8Array.from(s, c => c.charCodeAt(0)); } catch { return null; }
}
function feXmlBytes(b) {
  if (feIsXml(b)) return b;
  const der = feB64(b) || b, inner = feBer(der);
  if (inner) return inner;
  const s = new TextDecoder('latin1').decode(der), i = s.search(/<\?xml|<([\w.-]+:)?FatturaElettronica[\s>]/), j = s.search(/<\/([\w.-]+:)?FatturaElettronica>/);
  return i >= 0 && j > i ? der.subarray(i, s.indexOf('>', j) + 1) : null;
}
function feText(b) {
  const enc = (new TextDecoder('latin1').decode(b.subarray(0, 200)).match(/encoding=["']([\w-]+)["']/i) || [])[1] || 'utf-8';
  try { return new TextDecoder(enc).decode(b); } catch { return new TextDecoder('utf-8').decode(b); }
}
/* zip scaricato dal portale, dal commercialista o arrivato per mail: si leggono i file dentro, anche negli zip dentro lo
   zip. Si legge anche lo ZIP64 e lo zip con qualcosa davanti (autoestraente); quello che non si può aprire (protetto da
   password, compresso in un modo raro, rovinato) si salta dicendolo, e il resto si legge lo stesso */
const FE_ZIP = {profondo: 5, file: 3000, byte: 300 * 1024 * 1024, uno: 60 * 1024 * 1024};   // zip dentro zip, quanti file e quanti byte in tutto, un file
const feIsZip = b => b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && ((b[2] === 3 && b[3] === 4) || (b[2] === 5 && b[3] === 6));
// uno zip con qualcosa davanti (autoestraente): la fine della directory c'è, negli ultimi 64 KB
const feHaZip = b => { for (let i = b.length - 22, m = Math.max(0, b.length - 65557); i >= m; i--) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 5 && b[i + 3] === 6) return true; return false; };
async function feUnzip(b, conto = {file: 0, byte: 0}) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
  const u64 = i => Number(dv.getBigUint64(i, true));
  let e = b.length - 22; const min = Math.max(0, b.length - 22 - 65535);   // la fine della directory, dopo un eventuale commento
  while (e >= min && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < min) throw new Error('zip');
  let n = dv.getUint16(e + 10, true), dim = dv.getUint32(e + 12, true), cd = dv.getUint32(e + 16, true), fine = e;
  if ((n === 0xffff || dim === 0xffffffff || cd === 0xffffffff) && e >= 20 && dv.getUint32(e - 20, true) === 0x07064b50) {   // ZIP64
    const z = u64(e - 12);
    if (z + 56 <= b.length && dv.getUint32(z, true) === 0x06064b50) { n = u64(z + 32); dim = u64(z + 40); cd = u64(z + 48); fine = z; }
  }
  const sh = Math.max(0, fine - dim - cd);   // byte davanti allo zip vero: gli spostamenti scritti nello zip partono da lì
  let p = cd + sh;
  for (let k = 0; k < n && p + 46 <= b.length && dv.getUint32(p, true) === 0x02014b50; k++) {
    const flag = dv.getUint16(p + 8, true), metodo = dv.getUint16(p + 10, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    let csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true), lho = dv.getUint32(p + 42, true);
    const name = new TextDecoder(flag & 0x800 ? 'utf-8' : 'windows-1252').decode(b.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/');
    if (usize === 0xffffffff || csize === 0xffffffff || lho === 0xffffffff) {   // le misure grandi stanno nel campo ZIP64
      for (let x = p + 46 + nl, xe = x + xl; x + 4 <= xe;) {
        const id = dv.getUint16(x, true), sz = dv.getUint16(x + 2, true);
        if (id === 1) { let q = x + 4; if (usize === 0xffffffff) { usize = u64(q); q += 8; } if (csize === 0xffffffff) { csize = u64(q); q += 8; } if (lho === 0xffffffff) lho = u64(q); break; }
        x += 4 + sz;
      }
    }
    p += 46 + nl + xl + cl;
    if (name.endsWith('/') || /(^|\/)(__MACOSX|\.)/.test(name)) continue;   // cartelle e file nascosti (del Mac)
    if (++conto.file > FE_ZIP.file) { out.push({name, err: 'troppi file negli zip: questo e i seguenti non li ho aperti'}); break; }
    if (flag & 1) { out.push({name, err: 'protetto da password'}); continue; }
    if (metodo !== 0 && metodo !== 8) { out.push({name, err: 'compresso in un modo che l’app non sa aprire'}); continue; }   // bzip2, LZMA, Deflate64…
    if (usize > FE_ZIP.uno || (conto.byte += usize) > FE_ZIP.byte) { out.push({name, err: 'troppo grande'}); continue; }
    const L = lho + sh;
    if (L + 30 > b.length || dv.getUint32(L, true) !== 0x04034b50) { out.push({name, err: 'rovinato'}); continue; }
    const start = L + 30 + dv.getUint16(L + 26, true) + dv.getUint16(L + 28, true), data = b.subarray(start, start + csize);
    try {
      const bytes = metodo === 0 ? data : new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      out.push({name, bytes});
    } catch { out.push({name, err: 'rovinato'}); }
  }
  return out;
}

/* --- dal testo XML alla fattura --- */
const feLotto = s => (String(s || '').match(/\bLOT(?:TO)?\b\.?\s*:?\s*([A-Z0-9][A-Z0-9\-/.]{2,24})/i) || [])[1] || '';
function feData(s) {
  s = String(s || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return validIso(s.slice(0, 10)) ? s.slice(0, 10) : '';
  const m = s.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); if (!m) return '';
  const y = m[3].length === 2 ? '20' + m[3] : m[3], iso = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return validIso(iso) ? iso : '';
}
const feScadTxt = s => { const m = String(s || '').match(/\b(?:SCAD\w*|TMC|DA CONSUMARSI)\b\.?\s*:?\s*(?:IL\s+|ENTRO\s+)?(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})/i); return m ? feData(m[1]) : ''; };
function feParse(text, file) {
  const doc = new DOMParser().parseFromString(text, 'application/xml'), root = doc.documentElement;
  if (!root || doc.getElementsByTagName('parsererror').length) return {err: 'il file non è un XML leggibile'};
  const rn = root.localName;
  if (/^(FileMetadati|RicevutaConsegna|NotificaScarto|NotificaEsito|NotificaMancataConsegna|MetadatiInvioFile|AttestazioneTrasmissioneFattura)/.test(rn)) return {ignore: true};
  if (rn !== 'FatturaElettronica' && rn !== 'FatturaElettronicaSemplificata') return {err: 'non è una fattura elettronica'};
  const kids = (el, name) => el ? [...el.children].filter(c => c.localName === name) : [];
  const q = (el, path) => { let cur = el ? [el] : []; for (const n of path.split('/')) cur = cur.flatMap(x => kids(x, n)); return cur[0] || null; };
  const tx = (el, path) => (q(el, path)?.textContent || '').trim();
  const num = s => { const v = parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : null; };
  const sempl = rn === 'FatturaElettronicaSemplificata';
  const ced = q(root, 'FatturaElettronicaHeader/CedentePrestatore'), an = sempl ? ced : q(ced, 'DatiAnagrafici');
  const forn = {
    nome: tx(an, 'Anagrafica/Denominazione') || tx(an, 'Denominazione') || [tx(an, 'Anagrafica/Nome') || tx(an, 'Nome'), tx(an, 'Anagrafica/Cognome') || tx(an, 'Cognome')].filter(Boolean).join(' '),
    piva: tx(an, 'IdFiscaleIVA/IdCodice'), cf: tx(an, 'CodiceFiscale'),
    sede: [tx(ced, 'Sede/Indirizzo'), tx(ced, 'Sede/NumeroCivico'), tx(ced, 'Sede/CAP'), tx(ced, 'Sede/Comune'), tx(ced, 'Sede/Provincia') ? `(${tx(ced, 'Sede/Provincia')})` : ''].filter(Boolean).join(' '),
    email: tx(ced, 'Contatti/Email'), telefono: tx(ced, 'Contatti/Telefono')
  };
  // il cliente: nelle ordinarie DatiAnagrafici, nelle semplificate IdentificativiFiscali e AltriDatiIdentificativi
  const ces = q(root, 'FatturaElettronicaHeader/CessionarioCommittente'), can = q(ces, 'DatiAnagrafici'), cid = q(ces, 'IdentificativiFiscali'), cal = q(ces, 'AltriDatiIdentificativi');
  const cliente = ces ? {
    nome: tx(can, 'Anagrafica/Denominazione') || tx(cal, 'Denominazione') || [tx(can, 'Anagrafica/Nome') || tx(cal, 'Nome'), tx(can, 'Anagrafica/Cognome') || tx(cal, 'Cognome')].filter(Boolean).join(' '),
    piva: tx(can, 'IdFiscaleIVA/IdCodice') || tx(cid, 'IdFiscaleIVA/IdCodice'), cf: tx(can, 'CodiceFiscale') || tx(cid, 'CodiceFiscale')} : null;
  const fatture = kids(root, 'FatturaElettronicaBody').map((B, bi) => {
    const G = q(B, 'DatiGenerali/DatiGeneraliDocumento');
    const righe = sempl
      ? kids(B, 'DatiBeniServizi').map((L, i) => ({n: i + 1, codice: '', descr: tx(L, 'Descrizione'), qta: null, um: '', prezzo: null, totale: num(tx(L, 'Importo')), tipoCP: '', lotto: feLotto(tx(L, 'Descrizione')), scadenza: feScadTxt(tx(L, 'Descrizione'))}))
      : kids(q(B, 'DatiBeniServizi'), 'DettaglioLinee').map((L, i) => {
        const adg = kids(L, 'AltriDatiGestionali'), descr = tx(L, 'Descrizione');
        const lot = adg.find(x => /lott/i.test(tx(x, 'TipoDato'))), sca = adg.find(x => /scad|tmc/i.test(tx(x, 'TipoDato')));
        return {n: +tx(L, 'NumeroLinea') || i + 1, codice: tx(L, 'CodiceArticolo/CodiceValore'), descr, qta: num(tx(L, 'Quantita')), um: tx(L, 'UnitaMisura'), prezzo: num(tx(L, 'PrezzoUnitario')), totale: num(tx(L, 'PrezzoTotale')), tipoCP: tx(L, 'TipoCessionePrestazione'),
          lotto: (lot && (tx(lot, 'RiferimentoTesto') || tx(lot, 'RiferimentoNumero'))) || feLotto(descr),
          scadenza: (sca && (feData(tx(sca, 'RiferimentoData')) || feData(tx(sca, 'RiferimentoTesto')))) || feScadTxt(descr)};
      });
    // il riepilogo IVA: imponibile e imposta esatti, per registrare come spesa una fattura che non è merce
    const riep = sempl ? [] : kids(q(B, 'DatiBeniServizi'), 'DatiRiepilogo').map(R => ({aliquota: num(tx(R, 'AliquotaIVA')) || 0, imponibile: num(tx(R, 'ImponibileImporto')) || 0, imposta: num(tx(R, 'Imposta')) || 0}));
    const lordo = sempl ? kids(B, 'DatiBeniServizi').reduce((s, L) => s + (num(tx(L, 'Importo')) || 0), 0) : 0;   // nella semplificata l'importo comprende l'IVA
    const impS = sempl ? kids(B, 'DatiBeniServizi').reduce((s, L) => { const i = num(tx(L, 'Importo')) || 0, im = num(tx(L, 'DatiIVA/Imposta')), al = num(tx(L, 'DatiIVA/Aliquota')); return s + (im != null ? im : al ? i - i / (1 + al / 100) : 0); }, 0) : 0;
    const cent = v => Math.round(v * 100) / 100;
    const iva = riep.length ? {imponibile: cent(riep.reduce((s, r) => s + r.imponibile, 0)), imposta: cent(riep.reduce((s, r) => s + r.imposta, 0)), aliquote: riep} : sempl && lordo ? {imponibile: cent(lordo - impS), imposta: cent(impS)} : {};
    return {file, part: bi, sempl, forn, cliente, tipo: tx(G, 'TipoDocumento'), numero: tx(G, 'Numero'), data: tx(G, 'Data').slice(0, 10), totale: num(tx(G, 'ImportoTotaleDocumento')), ...iva,
      ddt: kids(q(B, 'DatiGenerali'), 'DatiDDT').map(d => ({numero: tx(d, 'NumeroDDT'), data: tx(d, 'DataDDT').slice(0, 10), linee: kids(d, 'RiferimentoNumeroLinea').map(x => Math.round(+x.textContent.trim())).filter(n => n > 0)})), righe};
  });
  return {fatture};
}
