import { quellen } from './data.js';
export const $ = s => document.querySelector(s), blatt = $('#blatt'), wurzel = document.documentElement;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const N = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }), Z = x => N(x, x < 20 ? 1 : 0);
export const pro = x => { const r = Math.round(x); return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r) + ' %'; }, art = d => d <= -25 ? 'stockt' : d >= 25 ? 'mehr' : '', farbe = d => `var(--${art(d) || 'normal'})`;
export const tag = (t, j = true) => new Date(t).toLocaleDateString('de-DE', { timeZone: 'UTC', day: 'numeric', month: 'long', ...(j && { year: 'numeric' }) }), uhr = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
export const her = t => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 90 ? `vor ${Math.round(s)} s` : s < 5400 ? `vor ${Math.round(s / 60)} min` : s < 129600 ? `vor ${Math.round(s / 3600)} Std.` : `vor ${Math.round(s / 86400)} Tagen`; };
export const frisch = (k, grenze) => { const q = quellen[k]; if (!q.stand) return `<span class="frisch alt" data-f="${k}">${q.fehler ? 'Quelle ' + q.fehler : 'wird geladen'}</span>`; const alt = Date.now() - q.stand > grenze || q.ok === false; return `<span class="frisch${alt ? ' alt' : ''}" data-f="${k}" data-g="${grenze}">${alt ? 'Letzter Stand ' : 'Live, '}${her(q.stand)}</span>`; };
export const pct = (x, d = 0) => { const r = +(x * 100).toFixed(d); return (r > 0 ? '+' : r < 0 ? '−' : '') + N(Math.abs(r), d) + ' %'; }, rein = (x, d = 0) => N(x * 100, d) + ' %', euro = (x, d = 0) => N(x, d) + ' €', kl = x => x < 0 ? 'runter' : x > 0 ? 'hoch' : '', liste = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a.at(-1);
export const wahlknoepfe = (id, l, an, name) => `<div class="wahl" id="${id}" role="group" aria-label="${name}">${l.map(([v, t]) => `<button data-v="${v}" aria-pressed="${String(v) === String(an)}">${t}</button>`).join('')}</div>`;
export const beiWahl = (id, f) => { const e = $('#' + id); e.onclick = x => { const b = x.target.closest('button'); if (!b) return; e.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', y === b)); f(b.dataset.v); }; };

// Schiffe
export const ALT = 60;   // Minuten: ältere Meldungen werden blass gezeigt, über 6 Stunden alte gar nicht
export const TYP = { tanker: ['#ff5b4d', 'Tanker'], container: ['#ffb93d', 'Container'], fracht: ['#3ddc84', 'Fracht'], klein: ['#7fa6c9', 'Kleine'] };
