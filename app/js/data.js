// Daten: mitgelieferter Verlauf + laufend nachgeladene Zahlen. Jede Quelle meldet ihren Zustand in `quellen`.
const PW = 'https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/Daily_Chokepoints_Data/FeatureServer/0/query';
const HZ = 'https://hormuz.now', TAG = 864e5;
const F = ['n_total', 'n_tanker', 'n_container', 'n_dry_bulk', 'n_general_cargo', 'n_roro', 'capacity'];
export const quellen = {
  aktien: { name: 'Kurse der 40 Aktien, DAX, Dollar', von: 'Yahoo Finance', url: 'https://finance.yahoo.com/' },
  imf: { name: 'Schiffe pro Tag, alle 28 Engpässe', von: 'IMF PortWatch', url: 'https://portwatch.imf.org/' },
  schiffe: { name: 'Schiffspositionen Hormus', von: 'hormuz.now', url: 'https://hormuz.now/data' },
  hormus: { name: 'Durchfahrten Hormus', von: 'hormuz.now', url: 'https://hormuz.now/data' },
  kurs: { name: 'Brent, laufender Kurs', von: 'Binance Futures', url: 'https://www.binance.com/en/futures/BZUSDT' },
  spot: { name: 'Brent, Tageswerte', von: 'EIA über DataHub', url: 'https://github.com/datasets/oil-prices' },
};
export const D = { straits: [], bySlug: {}, days: 0, t0: 0, oil: [] };
const horcher = new Set(); export const beobachte = f => horcher.add(f); const melde = k => horcher.forEach(f => f(k));
export const lies = k => { try { return JSON.parse(localStorage.getItem('no.' + k)); } catch { return null; } };
export const merke = (k, v) => { try { localStorage.setItem('no.' + k, JSON.stringify(v)); } catch { /* voll oder gesperrt */ } };

export async function hole(url, art = 'json', ms = 15000) {
  const a = new AbortController(), t = setTimeout(() => a.abort(), ms);
  try { const r = await fetch(url, { signal: a.signal, cache: 'no-store' }); if (!r.ok) throw new Error('Antwort ' + r.status); return await r[art](); }
  finally { clearTimeout(t); }
}
export async function quelle(k, f) {
  const q = quellen[k]; if (q.laeuft) return; q.laeuft = true;
  try { const stand = await f(); q.ok = true; q.geholt = Date.now(); q.stand = stand ?? q.stand; q.fehler = null; }
  catch (e) { q.ok = false; q.fehler = e.name === 'AbortError' ? 'Zeitüberschreitung' : (navigator.onLine === false ? 'kein Internet' : 'nicht erreichbar'); console.warn(k, e); }
  finally { q.laeuft = false; melde(k); }
}
export const datum = i => new Date(D.t0 + i * TAG);
export const index = s => Math.round((Date.parse(s) - D.t0) / TAG);

function rechne(s) {
  s.avg = s.series.map(a => { const o = new Float32Array(a.length); let sum = 0; for (let i = 0; i < a.length; i++) { sum += a[i]; if (i > 6) sum -= a[i - 7]; o[i] = sum / Math.min(7, i + 1); } return o; });
  const jahr = index('2024-01-01');
  s.normal = s.series.map(a => { let x = 0; for (let i = 0; i < jahr; i++) x += a[i]; return x / jahr; });
  s.jetzt = s.avg.map(a => a[a.length - 1]);
  s.diff = (s.jetzt[0] / s.normal[0] - 1) * 100;
}
function einbauen(rows) {
  const letzte = Math.max(...rows.map(r => index(r[0])));
  // Nur Tage übernehmen, für die alle 28 Engpässe und alle Zwischentage vorliegen
  const je = new Map(); for (const r of rows) { const i = index(r[0]); je.set(i, (je.get(i) || 0) + 1); }
  let ende = D.days - 1; while (ende < letzte && je.get(ende + 1) === D.straits.length) ende++;
  for (const r of rows) { const i = index(r[0]); if (i < 0 || i > ende || r.slice(2).some(v => v == null)) continue; const s = D.byId[r[1]]; if (s) s.series.forEach((a, j) => { a[i] = r[j + 2]; }); }
  D.days = ende + 1; D.straits.forEach(rechne);
}
export async function start() {
  const b = await hole(new URL('../data/base.json', import.meta.url), 'json', 30000);
  D.t0 = Date.parse(b.start); D.days = index(b.last) + 1; D.oil = b.oil; D.byId = {};
  D.straits = b.straits.map(s => ({ ...s, series: b.series[s.id] }));
  for (const s of D.straits) { D.byId[s.id] = s; D.bySlug[s.slug] = s; }
  quellen.imf.stand = Date.parse(b.last); quellen.spot.stand = Date.parse(b.oil.at(-1)[0]);
  D.straits.forEach(rechne);
  const alt = lies('imf'); if (alt?.length) { einbauen(alt); quellen.imf.stand = D.t0 + (D.days - 1) * TAG; }
  const h = lies('hormus'); if (h) { D.hormus = h; quellen.hormus.stand = h.generatedAt; }
  D.durchfahrten = lies('durchfahrten') || [];
}
export const ladeImf = () => quelle('imf', async () => {
  const seit = datum(D.days - 22).toISOString().slice(0, 10);
  const q = new URLSearchParams({ where: `date>=DATE '${seit}'`, outFields: 'date,portid,' + F.join(','), orderByFields: 'date', resultRecordCount: 10000, f: 'json' });
  const d = await hole(PW + '?' + q); if (!d.features?.length) throw new Error('leer');
  const rows = d.features.map(({ attributes: a }) => [a.date, +a.portid.replace('chokepoint', ''), ...F.map(f => f === 'capacity' && a[f] != null ? Math.round(a[f] / 1000) : a[f])]);
  einbauen(rows); merke('imf', rows); return D.t0 + (D.days - 1) * TAG;
});
export const ladeSpot = () => quelle('spot', async () => {
  const t = await hole('https://raw.githubusercontent.com/datasets/oil-prices/main/data/brent-daily.csv', 'text');
  const r = t.trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(x => x[0] >= '2023-01-01' && +x[1]).map(x => [x[0], +x[1]]);
  if (r.length < 500) throw new Error('unvollständig'); D.oil = r; return Date.parse(r.at(-1)[0]);
});
export const ladeKurs = () => quelle('kurs', async () => {
  const d = await hole('https://fapi.binance.com/fapi/v1/ticker/24hr?symbol=BZUSDT'); const p = +d.lastPrice; if (!(p > 0)) throw new Error('kein Kurs');
  D.kurs = { preis: p, diff: +d.priceChangePercent, hoch: +d.highPrice, tief: +d.lowPrice, t: d.closeTime }; return d.closeTime;
});
export const ladeHormus = () => quelle('hormus', async () => {
  const [s, c] = await Promise.all([hole(HZ + '/status.json'), hole(HZ + '/api/crossings?hours=72&limit=100')]);
  D.hormus = s; D.durchfahrten = c.crossings || []; merke('hormus', s); merke('durchfahrten', D.durchfahrten.slice(0, 40)); return s.generatedAt;
});
const klein = new Set(['special', 'pleasure', 'passenger', 'highspeed', 'fishing', 'unknown']);
export const ladeSchiffe = () => quelle('schiffe', async () => {
  const d = await hole(HZ + '/api/snapshot?format=compact'); const f = Object.fromEntries(d.fields.map((n, i) => [n, i])); if (!d.rows?.length) throw new Error('leer');
  D.schiffe = d.rows.filter(r => r[f.category] !== 'navaid').map(r => ({
    id: String(r[f.id]), name: r[f.name] || 'Ohne Namen', lat: r[f.lat], lon: r[f.lon], kn: r[f.speed] || 0, kurs: (r[f.speed] > .5 ? r[f.course] : r[f.heading]) || r[f.course] || 0, weg: r[f.course], bug: r[f.heading] || 0, len: r[f.length] || 0,
    flagge: r[f.flag], typ: r[f.type] || '', ziel: r[f.destination] || '', dwt: r[f.dwt] || 0, alter: r[f.ageMin] || 0, handel: !!r[f.commercial],
    art: !r[f.commercial] || klein.has(r[f.category]) ? 'klein' : r[f.category] === 'tanker' ? 'tanker' : /container/i.test(r[f.type]) ? 'container' : 'fracht' }));
  D.schiffe = D.schiffe.filter(s => s.alter <= 360 && Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180); return d.t;
});
export async function spur(id) { const d = await hole(`${HZ}/api/vessel/${encodeURIComponent(id)}`); return (d.track || []).map(p => [p.lat, p.lon, p.t]); }
