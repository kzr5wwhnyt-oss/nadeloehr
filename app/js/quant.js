// Quantenrechnung, exakt simuliert: QAOA auf allen Gruppen „K aus N Aktien“, Mischer tauscht entlang eines Rings.
// Läuft als Modul in der App, als Web Worker und in Node (Rückblick).
export function zufall(seed) { let a = seed >>> 0; return () => { a = (a + 0x9e3779b9) >>> 0; let t = a ^ (a >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 2 ** 32; }; }
const raeume = new Map();
export function raum(n, k) {
  const key = n + '/' + k; if (raeume.has(key)) return raeume.get(key);
  const binom = Array.from({ length: k + 1 }, () => new Int32Array(n + 1)); for (let i = 0; i <= n; i++) { binom[0][i] = 1; for (let j = 1; j <= k; j++) binom[j][i] = i ? binom[j][i - 1] + binom[j - 1][i - 1] : 0; }
  const anzahl = binom[k][n], gruppen = new Uint8Array(anzahl * k), g = Array.from({ length: k }, (_, i) => i);
  for (let z = 0; z < anzahl; z++) { gruppen.set(g, z * k); let i = 0; while (i + 1 < k && g[i] + 1 === g[i + 1]) i++; g[i]++; for (let j = 0; j < i; j++) g[j] = j; }
  const platz = a => { let r = 0; for (let i = 0; i < k; i++) r += binom[i + 1][a[i]]; return r; };
  const kanten = Array.from({ length: n }, () => []), h = new Array(k);
  for (let z = 0; z < anzahl; z++) for (let q = 0; q < k; q++) { const i = gruppen[z * k + q], j = (i + 1) % n; let belegt = false; for (let m = 0; m < k; m++) { h[m] = gruppen[z * k + m]; if (h[m] === j) belegt = true; } if (belegt) continue; h[q] = j; h.sort((a, b) => a - b); kanten[i].push(z, platz(h)); }
  const r = { n, k, anzahl, gruppen, kanten: kanten.map(x => Int32Array.from(x)) }; if (raeume.size > 6) raeume.clear(); raeume.set(key, r); return r;
}
export const gruppe = (r, z) => Array.from(r.gruppen.subarray(z * r.k, (z + 1) * r.k));
export function kennzahl(sel, mu, cov) { let e = 0, v = 0; for (const i of sel) { e += mu[i]; for (const j of sel) v += cov[i][j]; } return { rendite: e / sel.length, schwankung: Math.sqrt(v) / sel.length }; }
// Güte jeder Gruppe: Risiko mal Vorsicht minus erwarteter Trend. Klein ist gut.
export function aufgabe(r, mu, cov, vorsicht) {
  const { anzahl, k, gruppen } = r, kosten = new Float64Array(anzahl); let s = 0, q = 0;
  for (let z = 0; z < anzahl; z++) { let e = 0, v = 0; for (let a = 0; a < k; a++) { const i = gruppen[z * k + a]; e += mu[i]; v += cov[i][i]; for (let b = a + 1; b < k; b++) v += 2 * cov[i][gruppen[z * k + b]]; } const c = vorsicht * v / (k * k) - e / k; kosten[z] = c; s += c; q += c * c; }
  const m = s / anzahl, sd = Math.sqrt(q / anzahl - m * m), phase = kosten.map(c => (c - m) / sd), rang = Int32Array.from({ length: anzahl }, (_, i) => i).sort((a, b) => kosten[a] - kosten[b]); return { r, kosten, phase, rang };
}
// winkel = [γ1..γp, β1..βp]; schichten < p rechnet nur den Anfang
export function lauf(a, winkel, schichten = winkel.length / 2) {
  const p = winkel.length / 2, n = a.phase.length, re = new Float64Array(n).fill(1 / Math.sqrt(n)), im = new Float64Array(n), ph = a.phase;
  for (let l = 0; l < schichten; l++) {
    const g = winkel[l], c = Math.cos(winkel[p + l]), s = Math.sin(winkel[p + l]);
    for (let i = 0; i < n; i++) { const co = Math.cos(g * ph[i]), si = Math.sin(g * ph[i]), x = re[i], y = im[i]; re[i] = x * co + y * si; im[i] = y * co - x * si; }
    for (const e of a.r.kanten) for (let q = 0; q < e.length; q += 2) { const u = e[q], w = e[q + 1], ur = re[u], ui = im[u], wr = re[w], wi = im[w]; re[u] = c * ur + s * wi; im[u] = c * ui - s * wr; re[w] = c * wr + s * ui; im[w] = c * wi - s * ur; }
  }
  for (let i = 0; i < n; i++) re[i] = re[i] * re[i] + im[i] * im[i]; return re;
}
// Ziel der Winkelsuche: mittlere Güte des besten Anteils aller Messungen
function ziel(a, w, anteil) { const p = lauf(a, w); let rest = anteil, s = 0; for (const z of a.rang) { const x = Math.min(p[z], rest); s += x * a.phase[z]; rest -= x; if (rest <= 0) break; } return s / anteil; }
function suche(a, start, anteil, schritt, runden) { let x = start.slice(), f = ziel(a, x, anteil); const d = x.map(() => schritt); for (let r = 0; r < runden; r++) { let besser = false; for (let i = 0; i < x.length; i++) { let ok = false; for (const v of [1, -1]) { const y = x.slice(); y[i] += v * d[i]; const g = ziel(a, y, anteil); if (g < f) { x = y; f = g; d[i] *= v * 1.4; ok = besser = true; break; } } if (!ok) d[i] *= .5; } if (!besser && Math.max(...d.map(Math.abs)) < .008) break; } return { x, f }; }
export function winkelSuche(mu, cov, vorsicht, k = 4, p = 5, anteil = .02) {
  const n = mu.length, m = Math.min(14, n), id = Array.from({ length: m }, (_, i) => Math.floor(i * n / m)), klein = aufgabe(raum(m, k), id.map(i => mu[i]), id.map(i => id.map(j => cov[i][j])), vorsicht); let best = null;
  // Viele Startpunkte am kleinen Problem, die besten Kandidaten am ganzen vergleichen, den Sieger nachstellen
  const rnd = zufall(11), kand = []; for (let s = 0; s < 24; s++) { const v = s % 2 ? 1 : -1, g = s < 4 ? .5 + .5 * (s >> 1) : .3 + 1.6 * rnd(), b = s < 4 ? .7 : .25 + .9 * rnd(); kand.push(suche(klein, [...Array.from({ length: p }, (_, i) => g * (i + 1) / p), ...Array.from({ length: p }, (_, i) => v * b * (1 - i / p))], .05, .2, 60)); }
  kand.sort((a, b) => a.f - b.f); if (n === m) return kand[0].x; const gross = aufgabe(raum(n, k), mu, cov, vorsicht);
  best = kand.slice(0, 10).map(c => ({ x: c.x, f: ziel(gross, c.x, anteil) })).sort((a, b) => a.f - b.f)[0]; return suche(gross, best.x, anteil, .1, 9).x;
}
export const nachstellen = (mu, cov, vorsicht, winkel, k = 4) => suche(aufgabe(raum(mu.length, k), mu, cov, vorsicht), winkel, .02, .1, 3).x;
export function messen(p, wieoft, rnd) { const cdf = new Float64Array(p.length); let s = 0; for (let i = 0; i < p.length; i++) cdf[i] = s += p[i]; const g = new Set(); for (let t = 0; t < wieoft; t++) { const u = rnd() * s; let l = 0, h = p.length - 1; while (l < h) { const m = (l + h) >> 1; if (cdf[m] < u) l = m + 1; else h = m; } g.add(l); } return g; }
export function anteile(r, p) { const m = new Float64Array(r.n); for (let z = 0; z < r.anzahl; z++) for (let q = 0; q < r.k; q++) m[r.gruppen[z * r.k + q]] += p[z]; return m; }
export function loese(mu, cov, vorsicht, winkel, { k = 4, messungen = 1024, seed = 1 } = {}) {
  const r = raum(mu.length, k), a = aufgabe(r, mu, cov, vorsicht), p = lauf(a, winkel); let wahl = -1; for (const z of messen(p, messungen, zufall(seed))) if (wahl < 0 || a.kosten[z] < a.kosten[wahl]) wahl = z;
  return { a, p, wahl: gruppe(r, wahl), platz: a.rang.indexOf(wahl) + 1, exakt: gruppe(r, a.rang[0]) };
}
export const MODI = [['Vorsichtig', 10], ['Ausgewogen', 4], ['Offensiv', 1.5]];
// Alles, was die Anzeige braucht, samt Zwischenständen nach jeder Schicht
export function alles({ mu, cov, vorsicht, winkel, neu, k = 4, messungen = 1024 }) {
  if (neu) winkel = nachstellen(mu, cov, vorsicht, winkel, k); const l = loese(mu, cov, vorsicht, winkel, { k, messungen }), n = l.a.kosten.length, B = 40, schichten = [];
  for (let s = 0; s <= winkel.length / 2; s++) { const p = lauf(l.a, winkel, s), h = new Array(B).fill(0), m = new Array(B).fill(0); l.a.rang.forEach((z, i) => { const b = Math.floor(i * B / n); h[b] += p[z]; m[b]++; }); schichten.push({ anteile: Array.from(anteile(l.a.r, p)), faktor: h.map((x, b) => x / (m[b] / n)) }); }
  return { wahl: l.wahl, exakt: l.exakt, platz: l.platz, gruppen: n, schichten, ...kennzahl(l.wahl, mu, cov) };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => { try { self.postMessage({ id: e.data.id, r: alles(e.data) }); } catch (f) { self.postMessage({ id: e.data.id, fehler: String(f) }); } };
