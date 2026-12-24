// Schnelle Prüfung ohne Browser: node tools/pruefen.mjs
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
import { alles, MODI } from '../app/js/quant.js';
const W = path.join(path.dirname(fileURLToPath(import.meta.url)), '../app'); let fehler = 0;
const ok = (n, b, m = '') => { console.log(b ? 'ok    ' : 'FEHLER', n, m); if (!b) fehler++; };
for (const f of fs.readdirSync(W + '/js').filter(f => f.endsWith('.js'))) { let m = ''; try { execFileSync(process.execPath, ['--check', W + '/js/' + f], { stdio: 'pipe' }); } catch (e) { m = String(e.stderr).slice(0, 300); } ok('Syntax ' + f, !m, m); }
const kern = fs.readFileSync(W + '/sw.js', 'utf8').match(/KERN = \[(.*?)\]/s)[1].match(/'[^']+'/g).map(x => x.slice(1, -1)), fehlt = kern.filter(f => !fs.existsSync(path.join(W, f)));
ok('Dateien für offline vorhanden', !fehlt.length, fehlt.join(', ')); const ohne = fs.readdirSync(W + '/js').filter(f => f.endsWith('.js') && !kern.includes('js/' + f)); ok('Alle Skripte in KERN', !ohne.length, ohne.join(', '));
const A = JSON.parse(fs.readFileSync(W + '/data/aktien.json')); ok('40 Aktien mit gültigen Zahlen', A.aktien.length === 40 && A.aktien.every(a => [a.kurs, a.eurkurs, a.trend, a.schw].every(Number.isFinite)), 'Stand ' + A.stand);
MODI.forEach((m, i) => { const r = alles({ mu: A.mu, cov: A.cov, vorsicht: m[1], winkel: A.modi[i].winkel }), s = r.schichten.at(-1).anteile.reduce((a, b) => a + b, 0); ok('Rechnung ' + m[0], r.wahl.length === 4 && r.gruppen === 91390 && Math.abs(s - 4) < 1e-6, 'Platz ' + r.platz); });
process.exit(fehler ? 1 : 0);
