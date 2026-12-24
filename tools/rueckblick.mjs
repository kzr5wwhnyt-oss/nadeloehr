// Rückblick für einen Modus: jeden Monat neu wählen, Kosten 0,1 % je Kauf und Verkauf
import { readFileSync } from 'node:fs';
import { MODI, winkelSuche, loese, zufall, messen, gruppe } from '../app/js/quant.js';
const e = JSON.parse(readFileSync(process.argv[2])), modus = +process.argv[3], v = MODI[modus][1], K = .001, P = e.preis, n = P[0].length;
const winkel = winkelSuche(e.aktuell.mu, e.aktuell.cov, v), rd = (x, s = 5) => +x.toFixed(s);
const wahl = [], exakt = [], W = Array.from({ length: 20 }, () => []), rn = W.map((_, i) => zufall(100 + i));
for (const f of e.faelle) { const l = loese(f.mu, f.cov, v, winkel, { seed: 1 }); wahl.push(l.wahl); exakt.push(l.exakt); W.forEach((w, i) => { let b = -1; for (const z of messen(l.p, 1024, rn[i])) if (b < 0 || l.a.kosten[z] < l.a.kosten[b]) b = z; w.push(gruppe(l.a.r, b)); }); }
function depot(w) { // gleichgewichtet zu Monatsbeginn; Umschichtung kostet auf das bewegte Geld
  let wert = 1, hat = new Map(); const r = [1]; for (let t = 0; t + 1 < P.length; t++) { const s = w[t]; if (!s) break; const soll = new Map(s.map(i => [i, 1 / s.length])); let um = 0; for (const i of new Set([...hat.keys(), ...soll.keys()])) um += Math.abs((soll.get(i) || 0) - (hat.get(i) || 0)); wert *= 1 - um * K; let g = 0; const neu = new Map(); for (const [i, a] of soll) { const x = a * P[t + 1][i] / P[t][i]; neu.set(i, x); g += x; } wert *= g; hat = new Map([...neu].map(([i, x]) => [i, x / g])); r.push(wert); } return r; }
const jahre = (P.length - 1) / 12, kenn = r => { let h = 1, dd = 0; for (const x of r) { h = Math.max(h, x); dd = Math.min(dd, x / h - 1); } return { pa: rd(r.at(-1) ** (1 / jahre) - 1), dd: rd(dd), mal: rd(r.at(-1), 3) }; };
const alle = Array.from({ length: n }, (_, i) => i), q = depot(wahl), x = depot(exakt), eq = depot(wahl.map(() => alle)), dax = e.dax.map(d => d / e.dax[0]);
const ohne = depot(wahl.map(w => { const o = w.filter(i => i !== e.star); return o; }));
const rnd = zufall(7); let schlechter = 0; for (let z = 0; z < 2000; z++) { const w = wahl.map(() => { const s = new Set(); while (s.size < 4) s.add(Math.floor(rnd() * n)); return [...s]; }); if (depot(w).at(-1) < q.at(-1)) schlechter++; }
const sp = W.map(w => kenn(depot(w)).pa).sort((a, b) => a - b);
const l = loese(e.aktuell.mu, e.aktuell.cov, v, winkel); const r4 = a => a.map(y => rd(y, 4));
console.log(JSON.stringify({ winkel: winkel.map(w => rd(w, 4)), jetzt: l.wahl, wahl, reihe: { q: r4(q), exakt: r4(x), alle: r4(eq), dax: r4(dax) }, kenn: { q: kenn(q), exakt: kenn(x), alle: kenn(eq), dax: kenn(dax), ohne: kenn(ohne), spanne: [sp[0], (sp[9] + sp[10]) / 2, sp[19]], schlechter: schlechter / 2000, treffer: q.slice(1).filter((y, i) => y / q[i] > eq[i + 1] / eq[i]).length, monate: q.length - 1 } }));
