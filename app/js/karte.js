// Flache Live-Karte: echte Schiffspositionen auf einer stufenlos zoombaren Karte (MapLibre, Kacheln von OpenFreeMap)
import { ALT, TYP } from './ui.js';
import * as ML from '../vendor/maplibre-gl.js';
ML.setWorkerUrl(new URL('../vendor/maplibre-gl-worker.js', import.meta.url).href);
const F = {
  nacht: { land: '#171c23', stadt: '#1f262f', wasser: '#0b2436', tief: '#0b2436', kueste: '#3f6b85', grenze: '#56606b', wort: '#c3ccd5', leise: '#8a96a2', hof: '#0b0f14', see: '#5f8ca6', rand: '#05080b', wahl: '#ffffff', strasse: '#2a323c' },
  tag: { land: '#e9e4d6', stadt: '#dcd5c2', wasser: '#bfdbe6', kueste: '#7fa3b1', grenze: '#8d8672', wort: '#2b3940', leise: '#5d6b72', hof: '#f7f4ec', see: '#4a7c92', rand: '#10222b', wahl: '#0b1a22', strasse: '#cfc7b2' } };
const de = ['coalesce', ['get', 'name:de'], ['get', 'name:latin'], ['get', 'name']], gerade = ['Noto Sans Regular'], fett = ['Noto Sans Bold'], schraeg = ['Noto Sans Italic'], leer = { type: 'FeatureCollection', features: [] };
const WORTE = { type: 'FeatureCollection', features: [['Straße von Hormus', 56.62, 26.62, 1], ['Persischer Golf', 54.85, 25.75, 1], ['Golf von Oman', 57.75, 25.0, 1], ['Iran', 56.6, 27.75, 0], ['Oman', 56.3, 23.7, 0], ['V. A. Emirate', 55.4, 24.55, 0]].map(([n, x, y, see]) => ({ type: 'Feature', properties: { n, see: !!see }, geometry: { type: 'Point', coordinates: [x, y] } })) };
const rampe = (...s) => ['interpolate', ['linear'], ['zoom'], ...s];
function stil(f, nacht) {
  const o = { source: 'karte' }, wort = (id, l, filter, groesse, farbe, font, mehr = {}, minzoom = 0, maxzoom = 24) => ({ id, type: 'symbol', ...o, 'source-layer': l, minzoom, maxzoom, filter, layout: { 'text-field': de, 'text-font': font, 'text-size': groesse, 'text-max-width': 8, ...mehr }, paint: { 'text-color': farbe, 'text-halo-color': f.hof, 'text-halo-width': 1.4 } });
  return { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { karte: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, relief: { type: 'raster', tileSize: 256, maxzoom: 6, tiles: ['https://tiles.openfreemap.org/natural_earth/ne2sr/{z}/{x}/{y}.png'] }, schiffe: { type: 'geojson', data: leer }, voraus: { type: 'geojson', data: leer }, rumpf: { type: 'geojson', data: leer }, spur: { type: 'geojson', data: leer }, worte: { type: 'geojson', data: WORTE } }, layers: [
    { id: 'grund', type: 'background', paint: { 'background-color': f.land } },
    { id: 'relief', type: 'raster', source: 'relief', maxzoom: 10, paint: { 'raster-saturation': -1, 'raster-opacity': rampe(5, nacht ? .16 : .3, 10, 0), 'raster-brightness-max': nacht ? .7 : 1 } },
    { id: 'stadt', type: 'fill', ...o, 'source-layer': 'landuse', filter: ['==', ['get', 'class'], 'residential'], paint: { 'fill-color': f.stadt } },
    { id: 'strasse', type: 'line', ...o, 'source-layer': 'transportation', minzoom: 8, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false], paint: { 'line-color': f.strasse, 'line-width': rampe(8, .5, 14, 3) } },
    { id: 'wasser', type: 'fill', ...o, 'source-layer': 'water', paint: { 'fill-color': f.wasser } },
    { id: 'kueste', type: 'line', ...o, 'source-layer': 'water', paint: { 'line-color': f.kueste, 'line-width': rampe(5, .6, 12, 1.4) } },
    { id: 'steg', type: 'line', ...o, 'source-layer': 'transportation', minzoom: 11, filter: ['==', ['get', 'class'], 'pier'], paint: { 'line-color': f.stadt, 'line-width': rampe(11, 1, 16, 6) } },
    { id: 'grenze', type: 'line', ...o, 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': f.grenze, 'line-width': 1, 'line-dasharray': [4, 2] } },
    wort('see', 'water_name', ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false], 14, f.see, schraeg, {}, 9.5),
    { id: 'gross', type: 'symbol', source: 'worte', maxzoom: 9.5, layout: { 'text-field': ['get', 'n'], 'text-font': ['case', ['get', 'see'], ['literal', schraeg], ['literal', fett]], 'text-size': rampe(5, 11, 8, 16), 'text-letter-spacing': .06, 'text-max-width': 9 }, paint: { 'text-color': ['case', ['get', 'see'], f.see, f.leise], 'text-halo-color': f.hof, 'text-halo-width': 1 } },
    { id: 'spur', type: 'line', source: 'spur', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': f.wahl, 'line-width': 2.4, 'line-opacity': .85 } },
    { id: 'voraus', type: 'line', source: 'voraus', minzoom: 8.5, paint: { 'line-color': ['get', 'farbe'], 'line-width': 1.4, 'line-opacity': .65 } },
    wort('ort', 'place', ['match', ['get', 'class'], ['city', 'town'], true, false], rampe(6, 12, 11, 16), f.wort, gerade, { 'symbol-sort-key': ['get', 'rank'], 'text-variable-anchor': ['right', 'left', 'top', 'bottom'], 'text-radial-offset': .5 }, 6),
    wort('dorf', 'place', ['match', ['get', 'class'], ['village', 'island'], true, false], 12, f.leise, gerade, {}, 10),
    wort('land', 'place', ['==', ['get', 'class'], 'country'], rampe(3, 12, 8, 19), f.wort, fett, {}, 0, 6),
    { id: 'rumpf', type: 'fill', source: 'rumpf', minzoom: 13, paint: { 'fill-color': ['get', 'farbe'], 'fill-opacity': ['case', ['get', 'alt'], .35, .95], 'fill-outline-color': f.rand } },
    { id: 'schiffe', type: 'symbol', source: 'schiffe', layout: { 'icon-image': ['get', 'bild'], 'icon-rotate': ['get', 'kurs'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['get', 'rang'],
      'icon-size': rampe(5, ['*', .42, ['get', 'gross']], 8, ['*', .8, ['get', 'gross']], 11, ['*', 1.15, ['get', 'gross']], 15, ['*', 1.4, ['get', 'gross']]) }, paint: { 'icon-opacity': ['step', ['zoom'], ['case', ['get', 'alt'], .38, 1], 14, ['case', ['get', 'umriss'], .0, ['get', 'alt'], .38, 1]] } },
    { id: 'namen', type: 'symbol', source: 'schiffe', minzoom: 10.5, layout: { 'text-field': ['get', 'name'], 'text-font': gerade, 'text-size': 12, 'text-variable-anchor': ['top', 'bottom', 'right', 'left'], 'text-radial-offset': 1.1, 'symbol-sort-key': ['-', ['get', 'rang']] }, paint: { 'text-color': f.wort, 'text-halo-color': f.hof, 'text-halo-width': 1.5 } },
    { id: 'wahl', type: 'circle', source: 'schiffe', filter: ['==', ['get', 'id'], ''], paint: { 'circle-radius': rampe(6, 13, 12, 22), 'circle-color': 'transparent', 'circle-stroke-color': f.wahl, 'circle-stroke-width': 2.5 } }] };
}
function zeichen(farbe, art, rand) {   // Pfeil: fährt. Punkt: liegt still
  const g = 78, c = document.createElement('canvas'); c.width = c.height = g; const x = c.getContext('2d'); x.scale(3, 3); x.beginPath(); if (art === 'pfeil') { x.moveTo(13, 1.5); x.lineTo(20.5, 23.5); x.lineTo(13, 18.8); x.lineTo(5.5, 23.5); x.closePath(); } else x.arc(13, 13, 6, 0, 7);
  x.lineJoin = 'round'; x.lineWidth = 2.2; x.strokeStyle = rand; x.stroke(); x.fillStyle = farbe; x.fill(); return x.getImageData(0, 0, g, g);
}
const vor = (lat, lon, grad, m) => { const r = grad * Math.PI / 180; return [lon + Math.sin(r) * m / (111320 * Math.cos(lat * Math.PI / 180)), lat + Math.cos(r) * m / 111320]; };
const RUMPF = [[0, .5], [.075, .36], [.08, -.44], [.055, -.5], [-.055, -.5], [-.08, -.44], [-.075, .36], [0, .5]];
export const faehrt = s => s.kn > .5 && s.kn <= 40, richtung = s => faehrt(s) && s.weg != null ? s.weg : s.bug || s.weg || 0;
export class Karte {
  constructor(ziel, cb) { this.ziel = ziel; this.cb = cb; this.liste = []; this.auswahl = null; }
  start(nacht) {
    const lage = this.m ? { center: this.m.getCenter(), zoom: this.m.getZoom(), bearing: this.m.getBearing() } : { bounds: KASTEN(), fitBoundsOptions: { padding: this.rand() } }; this.m?.remove(); this.nacht = nacht; this.f = F[nacht ? 'nacht' : 'tag']; this.fertig = false;
    const m = this.m = new ML.Map({ container: this.ziel, style: stil(this.f, nacht), ...lage, minZoom: 4.5, maxZoom: 17, attributionControl: false, pitchWithRotate: false, maxPitch: 0, dragRotate: false, fadeDuration: 150 }); m.touchZoomRotate.disableRotation(); m.keyboard.disableRotation?.();
    m.on('load', () => { if (m !== this.m) return; for (const [k, [c]] of Object.entries(TYP)) for (const a of ['pfeil', 'punkt']) m.addImage(k + '-' + a, zeichen(c, a, this.f.rand), { pixelRatio: 3 }); this.fertig = true; this.zeichne(); this.waehle(this.auswahl, this.spur); });
    m.on('click', e => { const r = 16, l = m.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['schiffe', 'rumpf'] }); let b = null, d = 1e9; for (const x of l) { const s = this.liste.find(q => q.id === x.properties.id); if (!s) continue; const p = m.project([s.lon, s.lat]), w = Math.hypot(p.x - e.point.x, p.y - e.point.y); if (w < d) { d = w; b = s; } } this.cb.schiff(b); });
    m.on('error', e => { if (/tiles\.openfreemap/.test(e.error?.url || e.error?.message || '')) this.cb.fehler?.(); }); for (const t of ['mouseenter', 'mouseleave']) m.on(t, 'schiffe', () => { m.getCanvas().style.cursor = t === 'mouseenter' ? 'pointer' : ''; });
  }
  setze(l) { this.liste = l; if (this.auswahl) this.auswahl = l.find(s => s.id === this.auswahl.id) || this.auswahl; this.zeichne(); }
  zeichne() {
    if (!this.fertig) return; const P = [], V = [], R = [], pt = (g, p) => ({ type: 'Feature', geometry: g, properties: p });
    for (const s of this.liste) { const an = faehrt(s), k = richtung(s), farbe = TYP[s.art][0], alt = s.alter > ALT, umriss = s.len > 20 && (an || !!s.bug), L = Math.min(s.len, 420); P.push(pt({ type: 'Point', coordinates: [s.lon, s.lat] }, { id: s.id, name: s.name, bild: s.art + (an ? '-pfeil' : '-punkt'), kurs: an ? k : 0, alt, umriss, gross: (s.art === 'klein' ? .6 : .72 + Math.min(L, 400) / 800) * (an ? 1.12 : .72), rang: (alt ? 0 : 1000) + (an ? 500 : 0) + (s.art === 'klein' ? 0 : 200) }));
      if (an && !alt && s.kn <= 30) V.push(pt({ type: 'LineString', coordinates: [[s.lon, s.lat], vor(s.lat, s.lon, k, s.kn * 1852 / 6)] }, { farbe }));
      if (umriss) { const r = k * Math.PI / 180; R.push(pt({ type: 'Polygon', coordinates: [RUMPF.map(([x, y]) => { const e = (x * Math.cos(r) + y * Math.sin(r)) * L, n = (y * Math.cos(r) - x * Math.sin(r)) * L; return [s.lon + e / (111320 * Math.cos(s.lat * Math.PI / 180)), s.lat + n / 111320]; })] }, { id: s.id, farbe, alt })); } }
    const S = (n, f) => this.m.getSource(n).setData({ type: 'FeatureCollection', features: f }); S('schiffe', P); S('voraus', V); S('rumpf', R);
  }
  waehle(s, spur) { this.auswahl = s; this.spur = spur; if (!this.fertig) return; this.m.setFilter('wahl', ['==', ['get', 'id'], s?.id || '']); this.m.getSource('spur').setData(s && spur?.length > 1 ? { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: teile(spur) } } : leer); }
  rand() { const h = this.ziel.clientHeight || 500, u = document.querySelector('.schiffe')?.offsetHeight || 90; return { top: 34, left: 0, right: 0, bottom: Math.min(u + 6, h * .35) }; }   // Platz für die Leisten
  zoom(f) { this.m.easeTo({ zoom: this.m.getZoom() + f, duration: 250 }); }
  heim() { this.m.fitBounds(KASTEN(), { padding: this.rand(), duration: 600 }); }
  zu(s) { this.m.flyTo({ center: [s.lon, s.lat], zoom: Math.max(this.m.getZoom(), 10), duration: 900 }); }
  ende() { this.m?.remove(); this.m = null; this.fertig = false; }
}
// Ausschnitt mit Bandar Abbas, der Enge, Fudschaira und Sohar
const KASTEN = () => [[55.0, 24.1], [57.7, 27.0]];
// Sprünge durch gestörtes GPS nicht als Fahrt zeichnen: über 40 Knoten, und große Lücken nicht überbrücken
export function teile(p) { const r = []; let l = []; for (let i = 0; i < p.length; i++) { const a = p[i - 1], b = p[i]; if (a) { const km = Math.hypot((b[0] - a[0]) * 111.3, (b[1] - a[1]) * 111.3 * Math.cos(b[0] * Math.PI / 180)), h = a[2] && b[2] ? Math.abs(b[2] - a[2]) / 36e5 : 0; if (h ? (km > 2 && km / h > 74) || (km > 40 && h > 2) : km > 60) { if (l.length > 1) r.push(l); l = []; } } l.push([b[1], b[0]]); } if (l.length > 1) r.push(l); return r; }
