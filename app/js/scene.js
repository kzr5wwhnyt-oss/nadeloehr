// 3D-Bühne: Globus mit Verkehrssäulen und Reliefmodelle der Meerengen
import * as THREE from "three";
import { OrbitControls } from '../vendor/OrbitControls.js';
import { ORTE } from './orte.js';
THREE.ColorManagement.enabled = false;
const V = (x, y, z) => new THREE.Vector3(x, y, z), ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const FARBEN = {
  tag: { bg: '#d5e3e7', land: '#ead59b', berg: '#b79a5b', see: ['#a9d5e8', '#c3e2ee', '#dceef4', '#eaf5f8'], kueste: '#5d5236', rand: '#17343f', randhell: '#f6fafb', stockt: '#b0176f', mehr: '#0b7f78', normal: '#3d5a66', hohl: '#17343f', tanker: '#ff5b4d', container: '#ffb93d', fracht: '#3ddc84', klein: '#7fa6c9', tor: '#b0176f', punkt: '#5d7f8c', gitter: '#b5c8cf', wahl: '#b45309', plus: '#0b7f78', minus: '#b0176f' },
  nacht: { bg: '#07090c', land: '#2c3138', berg: '#6a737e', see: ['#1a4763', '#12344b', '#0d2538', '#0a1826'], kueste: '#98a2ae', rand: '#1b2129', randhell: '#aab3bd', stockt: '#ff7466', mehr: '#5cc8f5', normal: '#ffb04a', hohl: '#eef1f4', tanker: '#ff5b4d', container: '#ffb93d', fracht: '#3ddc84', klein: '#7fa6c9', tor: '#ff7466', punkt: '#7f9fc8', gitter: '#2a313a', wahl: '#ffb04a', plus: '#35d69b', minus: '#ff7466' },
};
const GRUND = `
uniform sampler2D map; uniform vec3 land,berg,s0,s1,s2,s3,kueste; uniform float flip,dunkel; varying vec2 vUv; varying vec3 vN;
vec3 karte(){ vec2 uv=vec2(vUv.x, mix(vUv.y,1.-vUv.y,flip)); vec3 t=texture2D(map,uv).rgb; float w=max(fwidth(t.b),.004);
 float l=smoothstep(.5-w,.5+w,t.b), e=(t.r*255.-128.)/127., h=e*e*6000., q=t.g/.63;
 vec3 see=mix(s0,s1,smoothstep(6.,45.,h)); see=mix(see,s2,smoothstep(45.,160.,h)); see=mix(see,s3,smoothstep(300.,1800.,h)); see*=mix(1.,q,.16);
 vec3 erde=mix(land,berg,smoothstep(150.,2600.,h))*mix(1.,q,.62);
 vec3 c=mix(see,erde,l); float k=1.-smoothstep(0.,w*1.6,abs(t.b-.5)); return mix(c,kueste,k*.75)*dunkel; }`;

async function relief(slug) {
  const im = new Image(); im.src = new URL(`../relief/${slug}.webp`, import.meta.url); await im.decode();
  const w = im.naturalWidth, h = im.naturalHeight / 3, c = document.createElement('canvas'); c.width = w; c.height = h * 3;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const p = g.getImageData(0, 0, w, h * 3).data, d = new Uint8Array(w * h * 4), n = w * h;
  for (let i = 0; i < n; i++) { d[i * 4] = p[i * 4]; d[i * 4 + 1] = p[(i + n) * 4]; d[i * 4 + 2] = p[(i + 2 * n) * 4]; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, w, h); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return { t, d, w, h };
}
const my = la => (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2;
const aufKugel = (la, lo, r) => { const p = (lo + 180) * Math.PI / 180, t = (90 - la) * Math.PI / 180; return V(-r * Math.cos(p) * Math.sin(t), r * Math.cos(t), r * Math.sin(p) * Math.sin(t)); };

function rumpf(art) { // Bug zeigt nach +x, Länge 1
  const teile = [], s = new THREE.Shape(); s.moveTo(-.5, -.09); s.lineTo(.27, -.1); s.quadraticCurveTo(.42, -.08, .5, 0); s.quadraticCurveTo(.42, .08, .27, .1); s.lineTo(-.5, .09); s.closePath();
  const r = new THREE.ExtrudeGeometry(s, { depth: .09, bevelEnabled: false, curveSegments: 4 }); r.rotateX(-Math.PI / 2); teile.push([r, 1]);
  const kiste = (x, l, b, h, f, y = .09) => { const k = new THREE.BoxGeometry(l, h, b); k.translate(x, y + h / 2, 0); teile.push([k, f]); };
  kiste(-.4, .1, .16, .13, 1.6);
  if (art === 'container') for (let i = 0; i < 4; i++) kiste(-.24 + i * .16, .14, .17, .09 - (i === 3 ? .03 : 0), i % 2 ? 1.25 : .85);
  if (art === 'tanker') { kiste(-.02, .58, .03, .025, 1.5); kiste(.02, .04, .15, .04, 1.5); }
  if (art === 'fracht') for (let i = 0; i < 4; i++) kiste(-.22 + i * .15, .1, .12, .035, 1.35);
  const P = [], N = [], C = []; for (const [g0, f] of teile) { const g = g0.index ? g0.toNonIndexed() : g0; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(f, f, f); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
const RUEMPFE = {};

export class Buehne {
  constructor(canvas, schilder, cb) {
    this.cb = cb; this.canvas = canvas; this.schilder = schilder; this.modus = 'leer'; this.filter = { arten: new Set(['tanker', 'container', 'fracht']), fahrend: false };
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.cam = new THREE.PerspectiveCamera(34, 1, .05, 60); this.cam.position.set(0, 2, 7);
    this.c = new OrbitControls(this.cam, canvas); Object.assign(this.c, { enableDamping: true, dampingFactor: .08, rotateSpeed: .55, zoomSpeed: .8 });
    this.c.addEventListener('start', () => { this.beruehrt = true; this.flug = null; });
    this.gs = new THREE.Scene(); this.rs = new THREE.Scene(); this.ps = new THREE.Scene(); this.pins = []; this.labels = []; this.uhr = 0; this.leistenSuchen();
    for (const s of [this.gs, this.rs, this.ps]) { const h = new THREE.HemisphereLight('#ffffff', '#9aa8ae', 1.75), d = new THREE.DirectionalLight('#ffffff', 1.5); d.position.set(-4, 7, -3); s.add(h, d); }
    this.uni = { land: {}, berg: {}, s0: {}, s1: {}, s2: {}, s3: {}, kueste: {} }; for (const k in this.uni) this.uni[k].value = new THREE.Color();
    let x0, y0, t0; canvas.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); });
    canvas.addEventListener('pointerup', e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 7 && performance.now() - t0 < 600) this.tippen(e, e.pointerType !== 'mouse'); });
    canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = this.treffer(e, 14) ? 'pointer' : 'grab'; });
    new ResizeObserver(() => this.groesse()).observe(canvas.parentElement); this.groesse();
    this.sichtbar = true; new IntersectionObserver(e => { this.sichtbar = e.at(-1).isIntersecting; }).observe(canvas);
    this.tick = this.tick.bind(this); requestAnimationFrame(this.tick);
  }
  leistenSuchen() { this.leisten = [...this.canvas.parentElement.querySelectorAll('.lupe,#oben>*,#unten>*,#karte')]; }
  groesse() { const { clientWidth: w, clientHeight: h } = this.canvas.parentElement; if (!w || !h) return; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (!this.beruehrt) this.heim(false); }
  thema(name) {
    const f = this.f = FARBEN[name], u = this.uni; this.gs.background = new THREE.Color(f.bg); this.rs.background = this.ps.background = this.gs.background; if (this.punkte) this.raumBoden();
    u.land.value.set(f.land); u.berg.value.set(f.berg); u.kueste.value.set(f.kueste); f.see.forEach((c, i) => u['s' + i].value.set(c));
    if (this.saeulen) this.tagSetzen(this.tag); if (this.region) { const r = this.region; r.rand.forEach((m, i) => m.material.color.set(i % 2 ? f.rand : f.randhell)); this.torBauen(); this.schiffeZeichnen(true); this.spurZeichnen(); }
  }
  material(t, flip, dunkel = 1) { return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...this.uni, map: { value: t }, flip: { value: flip }, dunkel: { value: dunkel } }, vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){vUv=uv;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GRUND + 'void main(){gl_FragColor=vec4(karte(),1.);}' }); }
  // ---- Globus
  async globus(straits) {
    const t = await relief('welt'), m = this.material(t.t, 1);
    m.fragmentShader = GRUND + 'void main(){vec3 c=karte();float r=clamp(vN.z,0.,1.);gl_FragColor=vec4(c*mix(.62,1.03,pow(r,.55)),1.);}';
    this.gs.add(new THREE.Mesh(new THREE.SphereGeometry(2, 128, 72), m)); this.straits = straits; this.saeulen = [];
    const zyl = new THREE.CylinderGeometry(1, 1, 1, 20); zyl.translate(0, .5, 0); const ring = new THREE.TorusGeometry(1, .13, 6, 28); ring.rotateX(Math.PI / 2);
    for (const s of straits) {
      const g = new THREE.Group(), p = aufKugel(s.lat, s.lon, 2), n = p.clone().normalize(); g.position.copy(p); g.quaternion.setFromUnitVectors(V(0, 1, 0), n);
      const hohl = new THREE.Mesh(zyl, new THREE.MeshBasicMaterial({ transparent: true, opacity: .2, depthWrite: false })), voll = new THREE.Mesh(zyl, new THREE.MeshLambertMaterial()), kranz = new THREE.Mesh(ring, new THREE.MeshBasicMaterial());
      const H = .05 + s.normal[0] / 240 * .72; hohl.scale.set(.032, H, .032); kranz.scale.setScalar(.032); kranz.position.y = H; g.add(hohl, voll, kranz); this.gs.add(g); this.saeulen.push({ s, g, hohl, voll, kranz, p, n, H, spitze: p.clone().addScaledVector(n, H + .03) });
    }
    this.tagSetzen(this.tag);
  }
  tagSetzen(i) {
    this.tag = i; if (!this.saeulen) return;
    for (const a of this.saeulen) { const j = a.s.avg[0][Math.min(i ?? 1e9, a.s.avg[0].length - 1)], d = j / a.s.normal[0] - 1, h = Math.max(.012, .72 * j / 240 + .05 * Math.min(1, j / a.s.normal[0])); a.voll.scale.set(.026, h, .026); a.voll.material.color.set(d <= -.25 ? this.f.stockt : d >= .25 ? this.f.mehr : this.f.normal); a.voll.material.emissive.copy(a.voll.material.color).multiplyScalar(.35); a.hohl.material.color.set(this.f.hohl); a.kranz.material.color.set(this.f.hohl); a.d = d; a.spitze.copy(a.p).addScaledVector(a.n, Math.max(h, a.H) + .03); }
    if (this.modus === 'globus') this.schilderBauen();
  }
  zeigeGlobus() { if (this.modus === 'globus') return; this.wechsel(() => { this.modus = 'globus'; const v = this.region ? aufKugel(this.region.s.lat, this.region.s.lon, 1) : null; this.beruehrt = false; this.blick = v; this.heim(false); this.schilderBauen(); }); }
  heim(weich = true) {
    const eng = Math.max(1, 1.18 / (this.cam.aspect || 1)); let p, z = V(0, 0, 0);
    if (this.modus === 'globus') { p = (this.blick || aufKugel(24, 48, 1)).clone(); p.y = Math.max(-.5, Math.min(.6, p.y)); p.normalize().multiplyScalar(8.3 * eng); Object.assign(this.c, { enablePan: false, minDistance: 3.1, maxDistance: 16, minPolarAngle: .15, maxPolarAngle: 3 }); }
    else if (this.modus === 'raum') { const e3 = Math.max(1.07, 1.12 / (this.cam.aspect || 1)); z = V(0, .5, 0); p = V(2.75 * e3, 2.6 * e3, 5.1 * e3); Object.assign(this.c, { enablePan: false, minDistance: 2.2, maxDistance: 14, minPolarAngle: .1, maxPolarAngle: 1.5 }); }
    else { const e2 = Math.max(1, 1.6 / (this.cam.aspect || 1)); z = V(0, 0, .35); p = V(0, 10.4 * e2, 7.6 * e2); Object.assign(this.c, { enablePan: true, minDistance: 1.4, maxDistance: 30, minPolarAngle: 0, maxPolarAngle: 1.36 }); }
    if (weich && !ruhig.matches) this.fliege(p, z, 700); else { this.cam.position.copy(p); this.c.target.copy(z); this.c.update(); }
  }
  zoom(f) { this.beruehrt = true; const d = this.cam.position.clone().sub(this.c.target); d.setLength(Math.min(this.c.maxDistance, Math.max(this.c.minDistance, d.length() * f))); this.fliege(d.add(this.c.target), this.c.target.clone(), 260); }
  fliege(p, z, ms, fertig) { if (ruhig.matches) { this.cam.position.copy(p); this.c.target.copy(z); fertig?.(); return; } this.flug = { p0: this.cam.position.clone(), z0: this.c.target.clone(), p, z, t: performance.now(), ms, fertig, kugel: this.modus === 'globus' }; }
  wechsel(f) { const b = this.canvas.parentElement; b.classList.add('wechsel'); clearTimeout(this.wt); return new Promise((ok, nein) => { this.wt = setTimeout(() => { try { f(); ok(); } catch (e) { nein(e); } finally { b.classList.remove('wechsel'); } }, ruhig.matches ? 0 : 220); }); }
  // ---- Raum: Schwankung nach rechts, Trend nach hinten, Höhe = wie oft gewählt
  zeigeRaum() { this.lauf = (this.lauf || 0) + 1; if (this.modus === 'raum') return; return this.wechsel(() => { this.modus = 'raum'; this.beruehrt = false; this.heim(false); this.schilderBauen(); }); }
  setzeRaum(l, gewaehlt) {
    const neu = !this.punkte; this.gewaehlt = gewaehlt; const st = q => { const a = [...q].sort((x, y) => x - y); return [Math.floor(a[0] * 5) / 5, Math.ceil(a.at(-1) * 5) / 5]; };
    this.achse = { x: st(l.map(p => p.schw)), z: st(l.map(p => p.trend)) }; const px = v => ((v - this.achse.x[0]) / (this.achse.x[1] - this.achse.x[0]) * 2 - 1) * 1.6, pz = v => (1 - (v - this.achse.z[0]) / (this.achse.z[1] - this.achse.z[0]) * 2) * 1.25; this.px = px; this.pz = pz;
    if (neu) { this.punkte = l.map(() => { const kugel = new THREE.Mesh(this.kg ||= new THREE.SphereGeometry(1, 24, 16), new THREE.MeshLambertMaterial()), stab = new THREE.Mesh(this.sg ||= new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, .5, 0), new THREE.MeshBasicMaterial({ transparent: true })), fuss = new THREE.Mesh(this.fg ||= new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true })); this.ps.add(kugel, stab, fuss); return { kugel, stab, fuss, h: 0, r: .03, kopf: V(0, 0, 0) }; }); }
    l.forEach((p, i) => { const q = this.punkte[i]; Object.assign(q, { d: p, x: px(p.schw), z: pz(p.trend), hz: Math.max(.03, p.hoehe * 1.65), rz: p.aus ? 0 : p.wahl ? .078 : .045 }); }); neu ? this.raumBoden() : this.raumFarben(); if (this.modus === 'raum') this.schilderBauen();
  }
  raumFarben() { if (!this.f) return; for (const q of this.punkte || []) { const c = q.d.wahl ? this.f.wahl : q.d.i === this.gewaehlt ? this.f.hohl : this.f.punkt; q.kugel.material.color.set(c); q.kugel.material.emissive.set(c).multiplyScalar(q.d.wahl ? .45 : .18); q.stab.material.color.set(c); q.stab.material.opacity = q.d.wahl ? .95 : .4; q.fuss.material.color.set(c); q.fuss.material.opacity = .5; } }
  raumBoden() {
    if (!this.f || !this.achse) return; if (this.boden) { this.ps.remove(this.boden); this.boden.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); } const g = this.boden = new THREE.Group(), f = this.f, { x, z } = this.achse; this.ps.add(g); this.ticks = [];
    const flaeche = (a, b, c, o) => { const h = Math.abs(b - a); if (h < .01) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.position.set(0, -.004, (a + b) / 2); g.add(m); }, n0 = Math.max(-1.25, Math.min(1.25, this.pz(0))); flaeche(-1.25, n0, f.plus, .1); flaeche(n0, 1.25, f.minus, .1);
    const strich = (a, b, c, dick) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(a.x - b.x) || dick, .002, Math.abs(a.z - b.z) || dick), new THREE.MeshBasicMaterial({ color: c })); m.position.copy(a).add(b).multiplyScalar(.5); g.add(m); }; const dz = (z[1] - z[0]) > 1.6 ? .4 : .2, dx = (x[1] - x[0]) > .7 ? .2 : .1;
    for (let v = x[0]; v < x[1] + .001; v += dx) { const X = this.px(v); strich(V(X, 0, -1.25), V(X, 0, 1.25), f.gitter, .008); this.ticks.push([V(X, 0, 1.4), Math.round(v * 100) + ' %']); }
    for (let v = Math.ceil(z[0] / dz - .001) * dz; v < z[1] + .001; v += dz) { const Z = this.pz(v), n = Math.abs(v) < .01; strich(V(-1.6, 0, Z), V(1.6, 0, Z), n ? f.hohl : f.gitter, n ? .014 : .008); this.ticks.push([V(-1.8, 0, Z), (v > .01 ? '+' : v < -.01 ? '−' : '') + Math.abs(Math.round(v * 100)) + ' %']); }
    this.ticks.push([V(0, 0, 1.68), 'Schwankung im Jahr', 1], [V(-2.12, .0, -.1), 'Trend', 1]); this.raumFarben(); if (this.modus === 'raum') this.schilderBauen();
  }
  raumSchritt(dt) { const k = ruhig.matches ? 1 : 1 - Math.exp(-dt * 5); for (const q of this.punkte || []) { q.h += (q.hz - q.h) * k; q.r += (q.rz - q.r) * k; const r = Math.max(.0001, q.r); q.kugel.position.set(q.x, q.h, q.z); q.kugel.scale.setScalar(r); q.stab.position.set(q.x, 0, q.z); q.stab.scale.set(r * .2, Math.max(.001, q.h), r * .2); q.fuss.position.set(q.x, .003, q.z); q.fuss.scale.setScalar(r * .75); q.kopf.set(q.x, q.h + r, q.z); q.kugel.visible = q.stab.visible = q.fuss.visible = q.r > .004; } }
  // ---- Region
  ruhe() { this.lauf = (this.lauf || 0) + 1; clearTimeout(this.wt); this.canvas.parentElement.classList.remove('wechsel'); this.modus = 'leer'; }   // Karte liegt darüber, 3D pausiert
  async zeigeRegion(s) {
    const lauf = this.lauf = (this.lauf || 0) + 1; if (this.region?.s === s && this.modus === 'region') return;
    const laden = relief(s.slug); laden.catch(() => {});
    if (this.modus === 'globus' && this.saeulen && !ruhig.matches) await new Promise(ok => { const p = aufKugel(s.lat, s.lon, 3.3); this.fliege(p, V(0, 0, 0), 850, ok); setTimeout(ok, 1100); });
    if (lauf !== this.lauf) return; const t = await laden; if (lauf !== this.lauf) return;
    return this.wechsel(() => { if (lauf !== this.lauf) return; this.modus = 'region'; this.regionBauen(s, t); this.beruehrt = false; this.heim(false); if (!ruhig.matches) { const p = this.cam.position.clone(); this.cam.position.multiplyScalar(1.25); this.fliege(p, this.c.target.clone(), 900); } });
  }
  xy(la, lo) { const r = this.region; return V(((lo + 180) / 360 - r.x0) / r.fw * 10 - 5, 0, (my(la) - r.y0) / r.fh * 7.5 - 3.75); }
  hoehe(x, z) { const { t, sk } = this.region, i = Math.round((x + 5) / 10 * (t.w - 1)), j = Math.round((z + 3.75) / 7.5 * (t.h - 1)); if (i < 0 || j < 0 || i >= t.w || j >= t.h) return 0; const k = (j * t.w + i) * 4, e = (t.d[k] - 128) / 127; return t.d[k + 2] > 128 ? Math.max(0, e * e * 6000 * sk) : 0; }
  regionBauen(s, t) {
    if (this.region) { this.rs.remove(this.region.g); this.region.g.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); this.region.t.t.dispose(); }
    this.auswahl = null; const g = new THREE.Group(), fw = s.rw / 360, fh = fw * .75, r = this.region = { s, g, t, fw, fh, x0: (s.rlon + 180) / 360 - fw / 2, y0: my(s.rlat) - fh / 2, rand: [] }; this.rs.add(g);
    let max = 0; for (let i = 0; i < t.d.length; i += 4) if (t.d[i + 2] > 128) { const e = (t.d[i] - 128) / 127, h = e * e * 6000; if (h > max) max = h; } r.sk = .62 / Math.max(900, max);
    const nx = 300, nz = 225, G = new THREE.PlaneGeometry(10, 7.5, nx, nz); G.rotateX(-Math.PI / 2); const P = G.attributes.position, U = G.attributes.uv;
    for (let i = 0; i < P.count; i++) { P.setY(i, this.hoehe(P.getX(i), P.getZ(i))); U.setY(i, 1 - U.getY(i)); }
    g.add(new THREE.Mesh(G, this.material(t.t, 0)));
    const sp = [], su = [], si = [], b = -.32, kante = []; for (let i = 0; i <= nx; i++) kante.push(i); for (let j = 1; j <= nz; j++) kante.push(j * (nx + 1) + nx); for (let i = nx - 1; i >= 0; i--) kante.push(nz * (nx + 1) + i); for (let j = nz - 1; j >= 0; j--) kante.push(j * (nx + 1));
    kante.forEach((k, i) => { sp.push(P.getX(k), P.getY(k), P.getZ(k), P.getX(k), b, P.getZ(k)); su.push(U.getX(k), U.getY(k), U.getX(k), U.getY(k)); if (i) si.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); });
    const W = new THREE.BufferGeometry(); W.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); W.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); W.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(sp.length).fill(0), 3)); W.setIndex(si); g.add(new THREE.Mesh(W, this.material(t.t, 0, .72)));
    // Kartenrahmen: ein Feld je halbem bzw. ganzem Grad, wie auf Seekarten
    const st = s.rw > 5 ? 1 : .5, lonW = s.rlon - s.rw / 2, la = z => Math.atan(Math.sinh(Math.PI * (1 - 2 * (r.y0 + (z + 3.75) / 7.5 * fh)))) * 180 / Math.PI, laN = la(-3.75), laS = la(3.75); r.grade = [];
    const feld = (x, z, w, d, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .36, d), new THREE.MeshLambertMaterial({ color: k % 2 ? this.f.rand : this.f.randhell })); m.position.set(x, -.15, z); g.add(m); (r.rand[k & 1 ? 'push' : 'push'])(m); m.userData.k = k; };
    const reihe = (a, b2, f) => { for (let k = Math.floor(a / st); k * st < b2; k++) f(Math.max(a, k * st), Math.min(b2, (k + 1) * st), ((k % 2) + 2) % 2, k * st); };
    reihe(lonW, lonW + s.rw, (a, e, k, v) => { const x = a2 => (a2 - lonW) / s.rw * 10 - 5; for (const z of [-3.83, 3.83]) feld((x(a) + x(e)) / 2, z, x(e) - x(a), .16, k); if (v >= lonW && v % (st * 2 * (s.rw > 7 ? 1 : .5)) === 0) r.grade.push([V(x(v), -.1, 4.3), grad(v, 'O', 'W')]); });
    reihe(laS, laN, (a, e, k, v) => { const z = q => this.xy(q, s.rlon).z; for (const x of [-5.08, 5.08]) feld(x, (z(a) + z(e)) / 2, .16, z(a) - z(e), k); if (v >= laS && v % 1 === 0) r.grade.push([V(-5.42, 0, z(v)), grad(v, 'N', 'S')]); });
    for (const x of [-5.08, 5.08]) for (const z of [-3.83, 3.83]) feld(x, z, .16, .16, 1); r.rand.sort((a, b2) => a.userData.k - b2.userData.k); r.rand.forEach(m => m.material.color.set(m.userData.k % 2 ? this.f.rand : this.f.randhell));
    this.torBauen(); this.schiffeZeichnen(true); this.schilderBauen();
  }
  torBauen() {
    const r = this.region, s = r.s; if (r.tor) { r.g.remove(r.tor); } const g = r.tor = new THREE.Group(); r.g.add(g); r.rand.forEach(m => m.material.color.set(m.userData.k % 2 ? this.f.rand : this.f.randhell));
    if (s.slug === 'hormus') { const a = this.xy(26.37, 56.38), b = this.xy(26.8, 57.05), n = 13; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(a.distanceTo(b) / n * .6, .012, .03), new THREE.MeshBasicMaterial({ color: this.f.tor })); m.position.lerpVectors(a, b, (i + .5) / n).setY(.012); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); g.add(m); } r.spitze = this.xy(26.6, 56.72).setY(.05); return; }
    const p = this.xy(s.lat, s.lon), zyl = new THREE.CylinderGeometry(1, 1, 1, 40); zyl.translate(0, .5, 0); const H = 1.15, q = Math.min(1.8, s.jetzt[0] / s.normal[0]);
    const voll = new THREE.Mesh(zyl, new THREE.MeshLambertMaterial({ color: s.diff <= -25 ? this.f.stockt : s.diff >= 25 ? this.f.mehr : this.f.normal })); voll.material.emissive.copy(voll.material.color).multiplyScalar(.35); voll.scale.set(.13, Math.max(.01, H * q), .13); voll.position.copy(p);
    const hohl = new THREE.Mesh(zyl, new THREE.MeshBasicMaterial({ color: this.f.hohl, transparent: true, opacity: .16, depthWrite: false })); hohl.scale.set(.165, H, .165); hohl.position.copy(p);
    const ring = new THREE.TorusGeometry(.165, .011, 8, 48); ring.rotateX(Math.PI / 2); const k = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: this.f.hohl })); k.position.copy(p).setY(H); g.add(voll, hohl, k); r.spitze = p.clone().setY(H * Math.max(1, q) + .12);
  }
  // ---- Schiffe
  setzeSchiffe(l) { this.schiffe = l; if (this.auswahl) this.auswahl = l.find(s => s.id === this.auswahl.id) || this.auswahl; this.schiffeZeichnen(true); if (this.auswahl) { this.spurZeichnen(); this.schilderBauen(); } }
  setzeFilter(f) { Object.assign(this.filter, f); this.schiffeZeichnen(true); }
  passt(s) { const f = this.filter; return f.arten.has(s.art) && (!f.fahrend || s.kn > .5); }
  schiffeZeichnen(neu) {
    const r = this.region; if (!r) return; if (r.s.slug !== 'hormus' || !this.schiffe) return;
    const dist = this.cam.position.distanceTo(this.c.target); if (!neu && Math.abs(dist / (this.dz || 1) - 1) < .04) return; this.dz = dist;
    if (neu) {
      r.flotte?.forEach(m => { r.g.remove(m); m.dispose(); m.material.dispose(); }); r.flotte = []; r.liste = this.schiffe.filter(s => this.passt(s)); for (const s of r.liste) { s.pos = this.xy(s.lat, s.lon); s.drin = Math.abs(s.pos.x) < 5 && Math.abs(s.pos.z) < 3.75; } r.liste = r.liste.filter(s => s.drin);
      for (const art of ['tanker', 'container', 'fracht', 'klein']) { const l = r.liste.filter(s => s.art === art); if (!l.length) continue; const m = new THREE.InstancedMesh(RUEMPFE[art] ||= rumpf(art), new THREE.MeshLambertMaterial({ vertexColors: true }), l.length); m.userData.l = l; m.frustumCulled = false; const c = new THREE.Color(), w = new THREE.Color(this.f.see[1]); l.forEach((s, i) => m.setColorAt(i, c.set(this.f[art]).lerp(w, s.alter > 60 ? .5 : 0))); r.g.add(m); r.flotte.push(m); }
      const fahrt = r.liste.filter(s => s.kn > 1 && s.kn <= 30); if (fahrt.length) { const w = new THREE.PlaneGeometry(1, 1); w.rotateX(-Math.PI / 2); w.translate(-.5, 0, 0); const mat = this.wm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(this.f === FARBEN.nacht ? '#dff3fa' : '#ffffff') } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t;uniform vec3 c;varying vec2 u;void main(){float y=abs(u.y-.5)*2.,b=mix(1.,.25,u.x);float a=smoothstep(b,b-.3,y)*u.x*u.x*(.75+.25*sin(u.x*16.-t*3.));gl_FragColor=vec4(c,a*.85);}' }); const m = new THREE.InstancedMesh(w, mat, fahrt.length); m.userData = { l: fahrt, welle: true }; m.frustumCulled = false; r.g.add(m); r.flotte.push(m); }
    }
    const o = new THREE.Object3D(), k = Math.max(.035, Math.min(.2, dist * .0125));
    r.ziel?.scale.setScalar(dist * .018); if (r.spur && Math.abs(dist / (r.spurDz || dist) - 1) > .3) this.spurZeichnen();
    for (const m of r.flotte) { m.userData.l.forEach((s, i) => { const L = k * (s.art === 'klein' ? .55 : Math.max(.65, Math.min(1.35, s.len / 230))); o.position.copy(s.pos); o.rotation.set(0, Math.PI / 2 - s.kurs * Math.PI / 180, 0); if (m.userData.welle) { o.position.y = .006; o.scale.set(L * (.7 + s.kn / 9), 1, L * .5); } else o.scale.set(L, L * 1.25, L * 1.15); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }
  }
  waehle(s, spur) { this.auswahl = s; this.spur = spur; this.spurZeichnen(); this.schilderBauen(); }
  spurZeichnen() { const r = this.region; if (!r) return; if (r.spur) { r.g.remove(r.spur); r.spur.geometry.dispose(); r.spur = null; } if (r.ziel) { r.g.remove(r.ziel); r.ziel = null; } if (!this.auswahl) return; const R = new THREE.TorusGeometry(1, .06, 8, 48); R.rotateX(Math.PI / 2); r.ziel = new THREE.Mesh(R, new THREE.MeshBasicMaterial({ color: this.f.container })); r.ziel.position.copy(this.xy(this.auswahl.lat, this.auswahl.lon)).setY(.02); r.ziel.scale.setScalar((this.dz || 10) * .018); r.g.add(r.ziel); if (!(this.spur?.length > 1)) return; const p = this.spur.map(q => this.xy(...q).setY(.02)).filter((q, i, a) => Math.abs(q.x) < 5 && Math.abs(q.z) < 3.75 && (!i || q.distanceTo(a[i - 1]) > .002)); if (p.length < 2) return; const k = new THREE.CurvePath(); for (let i = 1; i < p.length; i++) k.add(new THREE.LineCurve3(p[i - 1], p[i])); r.spur = new THREE.Mesh(new THREE.TubeGeometry(k, Math.min(600, p.length * 3), Math.min(.012, (this.dz || 10) * .0011), 5), new THREE.MeshBasicMaterial({ color: this.f[this.auswahl.art] })); r.g.add(r.spur); r.spurDz = this.dz; }
  // ---- Tippen
  schirm(p) { const q = p.clone().project(this.cam); return [(q.x + 1) / 2 * this.w, (1 - q.y) / 2 * this.h, q.z]; }
  treffer(e, max) {
    const b = this.canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = max;
    const pruef = (p, o) => { const [a, c, z] = this.schirm(p), d = Math.hypot(a - x, c - y); if (z < 1 && d < bd) { bd = d; best = o; } };
    if (this.modus === 'raum') { for (const q of this.punkte || []) if (!q.d.aus) pruef(q.kugel.position, q.d); } else if (this.modus === 'globus') { for (const a of this.saeulen || []) if (this.vorn(a)) { pruef(a.p, a.s); pruef(a.spitze, a.s); pruef(a.p.clone().lerp(a.spitze, .5), a.s); } } else for (const s of (this.region?.s.slug === 'hormus' && this.region.liste) || []) pruef(s.pos, s);
    return best;
  }
  tippen(e, finger) { const t = this.treffer(e, finger ? 28 : 16); if (this.modus === 'raum') { if (t) this.cb.aktie(t.i); } else if (this.modus === 'globus') { if (t) this.cb.engpass(t); } else if (this.region?.s.slug === 'hormus') this.cb.schiff(t); }
  vorn(a) { return this.cam.position.clone().sub(a.p).dot(a.n) > .05; }
  // ---- Schilder
  schilderBauen() {
    this.leistenSuchen();    this.schilder.textContent = ''; this.labels = []; const neu = (txt, k, p, rang, extra) => { const e = document.createElement(k.includes('engpass') ? 'button' : 'span'); e.className = 'schild ' + k; e.textContent = txt; if (extra) { const b = document.createElement('b'); b.textContent = extra; e.append(b); } this.schilder.append(e); const l = { e, p, rang }; this.labels.push(l); return l; };
    if (this.modus === 'raum') { const l = (this.punkte || []).filter(q => !q.d.aus), an = [...l].sort((a, b) => b.d.hoehe - a.d.hoehe).filter(q => !q.d.wahl).slice(0, 3); for (const q of l) { const g = q.d.i === this.gewaehlt; if (q.d.wahl || g || an.includes(q)) neu(q.d.name, 'aktie' + (q.d.wahl ? ' wahl' : '') + (g ? ' an' : ''), q.kopf, g ? 0 : q.d.wahl ? 1 : 3).weicht = q.d.wahl || g; } (this.ticks || []).forEach(([p, n, a]) => neu(n, a ? 'grad achse' : 'grad', p, 8 - (a || 0))); }
    else if (this.modus === 'globus') { const kl = d => d <= -.25 ? ' stockt' : d >= .25 ? ' mehr' : ''; const V0 = ['hormus', 'bab-al-mandab', 'suez', 'panama', 'malakka', 'kap', 'taiwan', 'gibraltar', 'bosporus', 'dover']; for (const a of this.saeulen || []) { const i = V0.indexOf(a.s.slug), pr = Math.round(a.d * 100), l = neu(a.s.name + ' ', 'engpass' + kl(a.d), a.spitze, (a.s.slug === 'hormus' ? 0 : 100 - Math.abs(pr) - (i >= 0 ? 20 : 0)), (pr > 0 ? '+' : pr < 0 ? '−' : '') + Math.abs(pr) + ' %'); l.a = a; l.e.tabIndex = -1; l.e.onclick = () => this.cb.engpass(a.s); } }
    else if (this.region) { const r = this.region, s = r.s; if (this.auswahl) neu(this.auswahl.name, 'gewaehlt', this.auswahl.pos || this.xy(this.auswahl.lat, this.auswahl.lon), 0); neu(s.name, 'haupt', r.spitze, 1); for (const [n, la, lo, k] of ORTE[s.slug] || []) { const p = this.xy(la, lo); if (Math.abs(p.x) < 4.9 && Math.abs(p.z) < 3.7) { p.y = k === 'm' ? 0 : this.hoehe(p.x, p.z) + .05; neu(n, k === 'm' ? 'meer' : k === 's' ? 'stadt' : 'land', p, k === 's' ? 6 : 4); } } r.grade.forEach(([p, n]) => neu(n, 'grad', p, 9)); }
    this.labels.sort((a, b) => a.rang - b.rang);
  }
  schilderSetzen() {
    const o = this.canvas.getBoundingClientRect(), belegt = this.leisten.filter(e => e.offsetWidth && !e.hidden).map(e => { const b = e.getBoundingClientRect(); return [b.left - o.left, b.top - o.top, b.width, b.height]; }); let offen = this.w < 600 ? 5 : 8; for (const l of this.labels) { let an = !l.a || (offen > 0 && this.vorn(l.a)); const [x, y, z] = this.schirm(l.p); if (z > 1 || x < -40 || y < 0 || x > this.w + 40 || y > this.h) an = false; if (!l.b) { l.b = l.e.offsetWidth; l.h = l.e.offsetHeight; } const mitte = l.e.classList.contains('grad') || l.e.classList.contains('land') || l.e.classList.contains('meer'), X = Math.max(4, Math.min(this.w - l.b - 4, x - l.b / 2)), Y0 = mitte ? y - l.h / 2 : y - l.h - 6; let XX = X, Y = Y0; const frei = (a, c) => !belegt.some(q => a < q[0] + q[2] + 4 && a + l.b + 4 > q[0] && c < q[1] + q[3] + 2 && c + l.h + 2 > q[1]); if (an && !frei(XX, Y)) { an = false; if (l.weicht) for (const [dx, dy] of [[l.b / 2 + 14, l.h / 2 + 6], [-l.b / 2 - 14, l.h / 2 + 6], [l.b / 2 + 14, l.h + 14], [-l.b / 2 - 14, l.h + 14], [0, -l.h - 4]]) { const a = Math.max(4, Math.min(this.w - l.b - 4, x - l.b / 2 + dx)), c = Y0 + dy; if (frei(a, c)) { XX = a; Y = c; an = true; break; } } } if (an && l.a) offen--; if (an) belegt.push([XX, Y, l.b, l.h]); l.e.style.transform = `translate(${XX.toFixed(1)}px,${Y.toFixed(1)}px)`; l.e.classList.toggle('weg', !an); }
  }
  tick(t) {
    requestAnimationFrame(this.tick); if (!this.sichtbar || document.hidden || !this.w || !this.f || this.modus === 'leer') return; const dt = Math.min(.1, (t - this.uhr) / 1000); this.uhr = t;
    if (this.flug) { const f = this.flug, k = Math.min(1, (performance.now() - f.t) / f.ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; if (f.kugel) { const a = f.p0.clone().normalize(), b = f.p.clone().normalize(), q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, b), e); this.cam.position.copy(a.applyQuaternion(q)).multiplyScalar(f.p0.length() * (1 - e) + f.p.length() * e); } else this.cam.position.lerpVectors(f.p0, f.p, e); this.c.target.lerpVectors(f.z0, f.z, e); if (k === 1) { this.flug = null; f.fertig?.(); } }
    else if ((this.modus === 'globus' || this.modus === 'raum') && !this.beruehrt && !ruhig.matches) { this.cam.position.applyAxisAngle(V(0, 1, 0), dt * .035); }
    if (this.modus === 'raum') this.raumSchritt(dt);
    if (this.modus === 'region') { const z = this.c.target; z.x = Math.max(-5, Math.min(5, z.x)); z.z = Math.max(-3.75, Math.min(3.75, z.z)); z.y = 0; this.schiffeZeichnen(false); if (this.wm && !ruhig.matches) this.wm.uniforms.t.value = t / 1000; }
    this.c.update(); this.r.render({ globus: this.gs, region: this.rs, raum: this.ps }[this.modus], this.cam); this.schilderSetzen();
  }
}
const grad = (v, p, m) => { v = v > 180 ? v - 360 : v < -180 ? v + 360 : v; return Math.abs(v).toLocaleString('de-DE') + '° ' + (v >= 0 ? p : m); };
