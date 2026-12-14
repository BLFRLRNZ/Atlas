/* ---------- Atlas ----------
   Il magazzino materiali di un'impresa edile: magazzino, officine e cantieri. Fa parte di Cosmos, la linea di gestionali
   di Cosmos Technology, e nasce dal motore di Hestia, allora Barista Flow (archivio sul dispositivo, fogli, PDF, lettura delle fatture
   elettroniche); qui la merce si muove fra i luoghi e quello che arriva in cantiere va sulla sua commessa: consumato
   all'arrivo, gli avanzi rientrano. */
const APP = 'Atlas';
const LINEA = 'Cosmos', AZIENDA = 'Cosmos Technology';
const svg = p => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const IC = {
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  mail: svg('<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7.5 7.5 5.5 7.5-5.5"/>'),
  cam: svg('<path d="M4.5 8.5h3l1.5-2.5h6l1.5 2.5h3a1 1 0 0 1 1 1v8.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>'),
  copy: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>'),
  down: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>'),
  left: svg('<path d="m14.5 6-6 6 6 6"/>'),
  right: svg('<path d="m9.5 6 6 6-6 6"/>'),
  alert: svg('<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.3"/>'),
  clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  box: svg('<path d="m3.5 7.5 8.5-4 8.5 4v9l-8.5 4-8.5-4z"/><path d="m3.5 7.5 8.5 4 8.5-4M12 11.5v9"/>'),
  trend: svg('<path d="m4 16 5.5-5.5 4 4L20 8"/><path d="M15 8h5v5"/>'),
  chef: svg('<path d="M7 17.5h10V21H7z"/><path d="M7 17.5v-4a4 4 0 1 1 1.8-7.6 4 4 0 0 1 6.4 0A4 4 0 1 1 17 13.5v4"/>'),
  doc: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14.5 3v4.5H19M9 12h7M9 16h5"/>'),
  receipt: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
  truck: svg('<path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  tag: svg('<path d="M3.5 12.5V4.5h8l9 9-8 8z"/><circle cx="8" cy="9" r="1.4"/>'),
  bottle: svg('<path d="M10 3h4v3l1.5 2.5V20a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V8.5L10 6z"/><path d="M8.5 12h7"/>'),
  bag: svg('<path d="M5 8h14l-1 12.5H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
  wheat: svg('<path d="M12 21V9"/><path d="M12 13c-2.5 0-4-1.5-4-4 2.5 0 4 1.5 4 4zM12 13c2.5 0 4-1.5 4-4-2.5 0-4 1.5-4 4zM12 9c-2 0-3.2-1.2-3.2-3.2C10.8 5.8 12 7 12 9zM12 9c2 0 3.2-1.2 3.2-3.2C13.2 5.8 12 7 12 9z"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  qr: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><path d="M13.5 13.5h2.5v2.5h-2.5zM17.5 17.5H20V20h-2.5zM13.5 20h1.5M20 13.5v1.5"/>'),
  disp: svg('<rect x="3" y="4" width="12.5" height="16" rx="2"/><path d="M8 17h2.5"/><rect x="14.5" y="9" width="6.5" height="11" rx="1.5"/>'),
  phone: svg('<path d="M7 3.5h2.6l1.6 4.2-2.1 1.5a11.5 11.5 0 0 0 5.7 5.7l1.5-2.1 4.2 1.6V17a2 2 0 0 1-2 2A15.5 15.5 0 0 1 5 5.5a2 2 0 0 1 2-2z"/>'),
  chat: svg('<path d="M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5z"/><path d="m12 7.6.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'),
  voce: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  send: svg('<path d="M12 19V5.5M6.5 11 12 5.5l5.5 5.5"/>'),
  dots: svg('<circle cx="12" cy="5.5" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.6" fill="currentColor" stroke="none"/>'),
  pen: svg('<path d="M4.5 19.5h4l10-10a2.8 2.8 0 0 0-4-4l-10 10z"/><path d="m13 7 4 4"/>'),
  arch: svg('<rect x="3.5" y="4.5" width="17" height="4.5" rx="1"/><path d="M5 9v9.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>'),
  trash: svg('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>'),
  sell: svg('<path d="M4 7h16l-1.5 10.5h-13z"/><path d="M9 11v3M15 11v3"/>'),
  info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.2"/>'),
  shop: svg('<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20"/>'),
  banco: svg('<path d="M3.5 12.5h17M5 12.5V20h14v-7.5M5 16.2h14"/><path d="M8.6 5.8h5.6v1.7a2.8 2.8 0 0 1-5.6 0z"/><path d="M14.2 6.4h.9a1.2 1.2 0 0 1 0 2.4h-1.1"/>'),
  thermo: svg('<path d="M10 13.8V5.5a2 2 0 1 1 4 0v8.3a4 4 0 1 1-4 0z"/><path d="M12 9.5v7"/>'),
  clean: svg('<path d="M11 3.5l1.7 4.3 4.3 1.7-4.3 1.7L11 15.5l-1.7-4.3L5 9.5l4.3-1.7z"/><path d="M17.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
  link: svg('<path d="M10.2 13.8a4 4 0 0 0 5.66 0l3.3-3.3a4 4 0 0 0-5.66-5.66l-1.2 1.2"/><path d="M13.8 10.2a4 4 0 0 0-5.66 0l-3.3 3.3a4 4 0 0 0 5.66 5.66l1.2-1.2"/>'),
  db: svg('<ellipse cx="12" cy="6" rx="7" ry="2.7"/><path d="M5 6v12c0 1.5 3.1 2.7 7 2.7s7-1.2 7-2.7V6M5 12c0 1.5 3.1 2.7 7 2.7s7-1.2 7-2.7"/>'),
  tema: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>'),
  reg: svg('<path d="M9 5H7.2a1.7 1.7 0 0 0-1.7 1.7v12.6A1.7 1.7 0 0 0 7.2 21h9.6a1.7 1.7 0 0 0 1.7-1.7V6.7A1.7 1.7 0 0 0 16.8 5H15"/><rect x="9" y="3.2" width="6" height="3.6" rx="1"/><path d="m9 13.8 2.1 2.1 4-4.3"/>'),
  euro: svg('<circle cx="12" cy="12" r="8.5"/><path d="M15.4 8.7a4.3 4.3 0 1 0 0 6.6M7.6 10.9h5.6M7.6 13.3h4.8"/>'),
  bolt: svg('<path d="M13 3.5 5.5 13.2h5.6L10 20.5l8.5-10.2h-5.7z"/>'),
  user: svg('<circle cx="12" cy="8.3" r="3.8"/><path d="M4.8 20c.9-3.7 3.7-5.6 7.2-5.6s6.3 1.9 7.2 5.6"/>'),
  wrench: svg('<path d="M14.6 4.2a4.6 4.6 0 0 0-5.3 6.1l-5.6 5.6a1.9 1.9 0 0 0 2.7 2.7l5.6-5.6a4.6 4.6 0 0 0 6.1-5.3l-2.8 2.8-2.6-.7-.7-2.6z"/>'),
  card: svg('<rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="M3 9.5h18M6.5 15h4"/>'),
  bug: svg('<path d="M9 7.5a3 3 0 0 1 6 0M8 10.5c0-1.7 1.8-3 4-3s4 1.3 4 3v3.5a4 4 0 0 1-8 0zM12 9v9M8 12H4.5M19.5 12H16M8.5 16.5 5.5 19M15.5 16.5l3 2.5M8.6 9 6 6.5M15.4 9 18 6.5"/>'),
  medal: svg('<circle cx="12" cy="9" r="5"/><path d="m9 13.2-1.5 7.3L12 18l4.5 2.5-1.5-7.3"/>'),
  flask: svg('<path d="M9.5 3.5h5M10.5 3.5v5.2L5.4 17.6a1.9 1.9 0 0 0 1.6 2.9h10a1.9 1.9 0 0 0 1.6-2.9l-5.1-8.9V3.5M7.6 14h8.8"/>'),
  clip: svg('<path d="m20 11.5-7.6 7.6a4.8 4.8 0 0 1-6.8-6.8l7.9-7.9a3.2 3.2 0 0 1 4.5 4.5l-7.8 7.8a1.6 1.6 0 0 1-2.3-2.3l7.1-7.1"/>'),
  // del cantiere
  site: svg('<path d="M6 20.5V7M8.5 20.5V7M6 10l2.5 2.5M8.5 12.5 6 15M6 15l2.5 2.5M4 20.5h6.5M2.5 7h18.5M7.25 3.5 2.5 7M7.25 3.5 19.5 7M2.5 7v2.4h2.6V7"/><path d="M16.5 7v4.6M15 11.6h3v2.6h-3z"/>'),
  store: svg('<path d="M3.5 8.5 12 4l8.5 4.5v11h-17z"/><path d="M7.5 19.5v-7h9v7M7.5 16h9"/>'),
  swap: svg('<path d="M4 8.5h14l-3.5-3.5M20 15.5H6l3.5 3.5"/>'),
  back: svg('<path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5h10a5 5 0 0 1 0 10H11"/>'),
  pin: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  layers: svg('<path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8z"/><path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5"/>'),
  brick: svg('<rect x="3" y="6" width="18" height="12" rx="1.2"/><path d="M3 12h18M9.5 6v6M14.5 12v6"/>'),
  rebar: svg('<path d="M5 19.5 19.5 5M8.5 20 20 8.5"/><path d="m7 15.5 1.5 1.5M10 12.5l1.5 1.5M13 9.5l1.5 1.5M16 6.5 17.5 8"/>'),
  drop: svg('<path d="M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.5 6-10.5z"/>'),
  pipe: svg('<path d="M3.5 8.5h6.5a4 4 0 0 1 4 4v8M3.5 13H9a1 1 0 0 1 1 1v6.5"/><path d="M3.5 7v7.5M8.5 20.5h7"/>'),
  screw: svg('<path d="M8.5 3.5h7v3h-7zM12 6.5v14"/><path d="m9.5 9.5 5 1.5M9.5 13l5 1.5M9.5 16.5l5 1.5"/>'),
  wood: svg('<path d="M3.5 7.5h17v4h-17zM3.5 13h17v4h-17z"/><path d="M8 7.5v4M15 13v4"/>'),
  wave: svg('<rect x="3" y="5.5" width="18" height="13" rx="1.2"/><path d="M3 12c3 0 3-3 6-3s3 6 6 6 3-3 6-3"/>'),
  sand: svg('<path d="M3 19c2.5-6 5-9.5 9-9.5s6.5 3.5 9 9.5z"/><path d="M9 15.5h.01M12.5 14h.01M15 16.5h.01"/>'),
  cart: svg('<path d="M3.5 4.5h2l2.2 10.5h10.3l2-7.5H7"/><circle cx="9.5" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>'),
  lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>'),
  arrivo: svg('<path d="M12 3.5v8.5M8.5 8.5 12 12l3.5-3.5"/><path d="M4 13.5v5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-5"/>'),
  swapv: svg('<path d="M8 19V4.5M8 4.5 4.5 8M8 4.5 11.5 8"/><path d="M16 5v14.5M16 19.5 12.5 16M16 19.5l3.5-3.5"/>'),
  home: svg('<path d="M4 11.5 12 5l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z"/>'),
  sliders: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  orbit: svg('<circle cx="12" cy="12" r="3.6"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-24 12 12)"/>'),
  scale: svg('<path d="M12 4v16M6 20h12M5 7h14M7.5 7 4.5 13.5a3 3 0 0 0 6 0zM16.5 7l-3 6.5a3 3 0 0 0 6 0z"/>')
};
/* il marchio di Atlas: la A che regge la sfera (il titano che regge la volta del cielo) */
const LOGO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="6.2" r="3.2"/><path d="M4.5 20.5 12 10l7.5 10.5M8 15.6h8"/></svg>`;

/* ---------- utilità ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clone = o => JSON.parse(JSON.stringify(o ?? null));
const r6 = x => Math.round(x * 1e6) / 1e6;
const r2 = x => Math.round(x * 100) / 100;
const EPS = 1e-6;
const pad = n => String(n).padStart(2, '0');
const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoOf(new Date());
const parseIso = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const validIso = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(parseIso(s)) && parseIso(s).toISOString().slice(0, 10) === s;
const addDays = (s, n) => { const d = parseIso(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 864e5);
const fmtD = s => validIso(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—';
const fmtDs = s => !validIso(s) ? '—' : s.slice(0, 4) === today().slice(0, 4) ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}`;
/* «19 novembre», con l'anno se non è quest'anno (o se chiesto): «31 ottobre 2026» */
const fmtL = (s, anno) => validIso(s) ? `${+s.slice(8, 10)} ${MESI[+s.slice(5, 7) - 1]}${anno || s.slice(0, 4) !== today().slice(0, 4) ? ' ' + s.slice(0, 4) : ''}` : '—';
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const meseDi = s => validIso(s) ? MESI[+s.slice(5, 7) - 1] : '';
/* i migliaia sempre col punto, anche a quattro cifre: 6.169 €, come si scrive nei documenti dell'impresa */
const NF = new Intl.NumberFormat('it-IT', {useGrouping: true, maximumFractionDigits: 3});
const num = n => NF.format(Math.round(n * 1000) / 1000);
const EUR = v => (v == null || !isFinite(v)) ? '—' : new Intl.NumberFormat('it-IT', {useGrouping: true, style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: Math.abs(v) < 1 && v !== 0 ? 3 : 2}).format(v);
const EUR0 = v => (v == null || !isFinite(v)) ? '—' : new Intl.NumberFormat('it-IT', {useGrouping: true, style: 'currency', currency: 'EUR', maximumFractionDigits: 0}).format(v);
const pnum = v => {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').trim().replace(/[\s\u00a0\u202f]/g, '');
  if (s === '') return NaN;
  if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');   // 1.440 o 12.500,50: i punti delle migliaia
  return Number(s.replace(',', '.'));
};
const fmtIn = x => (x == null || isNaN(x)) ? '' : String(r6(x)).replace('.', ',');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const byName = (a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'it');
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* non disponibile */ } };
const pct = x => (x == null || !isFinite(x)) ? '—' : `${x > 0 ? '+' : x < 0 ? '−' : ''}${num(Math.abs(Math.round(x * 1000) / 10))}%`;
const notifIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/* ---------- unità di misura ----------
   Ogni articolo si conta nella sua unità di magazzino (sacchi, kg, metri, pezzi…). Le conversioni dell'articolo dicono
   quante unità di magazzino fa un'altra unità: 1 bancale = 60 sacchi, 1 barra di ø12 = 10,66 kg. Kg, tonnellate e
   quintali si convertono da soli. [singolare, plurale, simbolo] */
const UNITA = {
  pz: ['pezzo', 'pezzi', 'pz'], kg: ['kg', 'kg', 'kg'], t: ['tonnellata', 'tonnellate', 't'], m: ['metro', 'metri', 'm'], m2: ['m²', 'm²', 'm²'], m3: ['m³', 'm³', 'm³'], l: ['litro', 'litri', 'l'],
  sacco: ['sacco', 'sacchi'], bancale: ['bancale', 'bancali'], barra: ['barra', 'barre'], rotolo: ['rotolo', 'rotoli'], matassa: ['matassa', 'matasse'],
  pannello: ['pannello', 'pannelli'], lastra: ['lastra', 'lastre'], pacco: ['pacco', 'pacchi'], conf: ['confezione', 'confezioni'],
  cartuccia: ['cartuccia', 'cartucce'], bombola: ['bombola', 'bombole'], tanica: ['tanica', 'taniche'], secchio: ['secchio', 'secchi']
};
const QUINTALE = 'q';
const uOk = u => (UNITA[u] ? u : '');
const uNome = (u, q = 2) => { const x = UNITA[u]; if (!x) return u === QUINTALE ? 'quintali' : u || ''; return x[2] || (Math.abs(q) === 1 ? x[0] : x[1]); };
const uLungo = u => { const x = UNITA[u]; return x ? (x[2] && x[2] !== x[1] ? `${x[1]} (${x[2]})` : x[1]) : u; };
const fmtQ = (q, u) => { if (q == null || isNaN(q)) return '—'; if (Math.abs(q) < EPS) q = 0; return `${num(q)} ${uNome(u, q)}`.trim(); };
// quante unità di magazzino fa un'unità u (NaN se l'articolo non lo sa)
function fattore(a, u) {
  const b = a?.unita; if (!b || !u) return NaN;
  if (u === b) return 1;
  const c = (Array.isArray(a.conv) ? a.conv : []).find(x => x && x.u === u); if (c && +c.k > 0) return +c.k;
  const fisso = {kg: {t: 1000, q: 100}, t: {kg: .001, q: .1}}[b]?.[u];
  return fisso || NaN;
}
// le unità in cui si può scrivere una quantità dell'articolo: la sua, quelle convertite e quelle fisse (kg e t)
const unitaDi = a => [...new Set([a?.unita, ...(Array.isArray(a?.conv) ? a.conv.map(x => x.u) : []), ...(a?.unita === 'kg' ? ['t'] : a?.unita === 't' ? ['kg'] : [])].filter(u => u && (UNITA[u] || u === QUINTALE)))];
// la stessa quantità nell'unità più grande che l'articolo conosce: 120 sacchi ≈ 2 bancali
function altraU(a, q) {
  if (!a || !(Math.abs(q) > EPS)) return '';
  const big = (Array.isArray(a.conv) ? a.conv : []).filter(x => +x.k > 1 && Math.abs(q) / x.k >= 1).sort((x, y) => y.k - x.k)[0];
  if (!big) return '';
  const v = q / big.k, tondo = Math.abs(v - Math.round(v)) < 0.01;
  return `${tondo ? '' : '≈ '}${num(Math.round(v * 10) / 10)} ${uNome(big.u, Math.round(v * 10) / 10)}`;
}

/* ---------- categorie dei materiali ---------- */
const CATE = {
  leganti: ['Cementi e malte', 'bag'], inerti: ['Inerti', 'sand'], cls: ['Calcestruzzo', 'truck'], laterizi: ['Laterizi e blocchi', 'brick'],
  ferro: ['Ferro e reti', 'rebar'], legname: ['Legname e casseri', 'wood'], isolanti: ['Isolanti e guaine', 'wave'], idraulica: ['Idraulica', 'pipe'],
  elettrico: ['Materiale elettrico', 'bolt'], ferramenta: ['Ferramenta e fissaggi', 'screw'], chimici: ['Chimici e sigillanti', 'drop'], altro: ['Altro', 'box']
};
const catOk = c => (CATE[c] ? c : 'altro');
const catIc = c => IC[CATE[catOk(c)][1]] || IC.box;
const catNome = c => CATE[catOk(c)][0];

/* ---------- luoghi: magazzini e officine tengono la merce; il cantiere la consuma all'arrivo ---------- */
const LUOGHI = {magazzino: ['Magazzino', 'magazzini'], officina: ['Officina', 'officine'], cantiere: ['Cantiere', 'cantieri']};
const tieneMerce = l => !!l && (l.tipo === 'magazzino' || l.tipo === 'officina');
const lIc = l => l?.tipo === 'cantiere' ? IC.site : l?.tipo === 'officina' ? IC.wrench : IC.store;
