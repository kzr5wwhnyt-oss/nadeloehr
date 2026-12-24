#!/usr/bin/env python3
"""Baut die mitgelieferten Dateien: Verlauf (IMF PortWatch), Brent (EIA), Relief (Terrain Tiles + Natural Earth).
Aufruf: build_data.py [history] [relief]   [slug …]   (ohne Angabe: alles)"""
import io, json, math, ssl, sys, time, urllib.parse, urllib.request
import multiprocessing as mp
import certifi
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

APP = Path(__file__).resolve().parent.parent / 'app'
PW = 'https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/Daily_Chokepoints_Data/FeatureServer/0/query'
START = '2023-01-01'
# id, slug, Name, Marker-lat, lon, Reliefmitte lat, lon, Breite in Grad
S = [
 (6,'hormus','Straße von Hormus',26.45,56.60,25.65,56.5,6.2),(4,'bab-al-mandab','Bab al-Mandab',12.60,43.35,12.9,43.6,6),
 (1,'suez','Suezkanal',30.55,32.31,30.4,32.6,4),(7,'kap','Kap der Guten Hoffnung',-34.93,20.0,-33.9,20.2,8),
 (5,'malakka','Straße von Malakka',1.9,102.2,2.2,102.2,7),(2,'panama','Panamakanal',9.12,-79.77,9.05,-79.7,3),
 (11,'taiwan','Taiwanstraße',24.5,119.6,24.2,119.9,7),(3,'bosporus','Bosporus',41.12,29.08,41.0,29.0,3),
 (8,'gibraltar','Straße von Gibraltar',35.95,-5.6,35.9,-5.4,4),(9,'dover','Straße von Dover',51.0,1.45,51.0,1.4,4),
 (10,'oeresund','Öresund',55.75,12.75,55.8,12.3,5),(12,'korea','Koreastraße',34.4,129.3,34.4,129.2,6),
 (13,'tsugaru','Tsugaru-Straße',41.35,140.4,41.4,140.6,5),(14,'luzon','Luzonstraße',20.3,121.3,20.3,121.2,7),
 (15,'lombok','Lombokstraße',-8.6,115.75,-8.5,115.9,4),(16,'ombai','Ombai-Straße',-8.5,125.0,-8.8,125.0,5),
 (17,'bohai','Bohai-Straße',38.4,120.9,38.4,120.6,6),(18,'torres','Torres-Straße',-10.4,142.2,-10.2,142.4,6),
 (19,'sunda','Sundastraße',-5.95,105.8,-6.1,105.7,4),(20,'makassar','Straße von Makassar',0.35,119.0,-0.6,118.4,9),
 (21,'magellan','Magellanstraße',-52.65,-69.6,-53.2,-70.6,8),(22,'yucatan','Straße von Yucatán',21.8,-85.8,21.7,-85.8,7),
 (23,'windward','Windward-Passage',20.0,-73.9,19.9,-74.0,6),(24,'mona','Mona-Passage',18.4,-67.8,18.4,-67.8,5),
 (25,'balabac','Balabac-Straße',7.6,117.0,7.6,117.1,5),(26,'bering','Beringstraße',65.9,-168.8,65.8,-168.6,10),
 (27,'mindoro','Mindoro-Straße',12.6,120.5,12.6,120.7,5),(28,'kertsch','Straße von Kertsch',45.25,36.55,45.3,36.6,4)]
CANALS = {1:[(32.33,31.35),(32.31,31.0),(32.33,30.7),(32.30,30.57),(32.37,30.38),(32.52,30.22),(32.57,29.95),(32.55,29.80)],
          2:[(-79.93,9.42),(-79.92,9.27),(-79.83,9.17),(-79.68,9.11),(-79.60,9.01),(-79.53,8.88)]}
W, H = 720, 540
CTX = ssl.create_default_context(cafile=certifi.where())

def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'chokepoint-app-build'}), timeout=40, context=CTX) as r: return r.read()
        except Exception:
            if i == tries-1: raise
            time.sleep(1.5*(i+1))

def history():
    F = ['n_total','n_tanker','n_container','n_dry_bulk','n_general_cargo','n_roro','capacity']
    def page(o):
        q = dict(where=f"date>=DATE '{START}'", outFields='date,portid,'+','.join(F), orderByFields='ObjectId',
                 resultOffset=o, resultRecordCount=10000, f='json')
        d = json.loads(get(PW+'?'+urllib.parse.urlencode(q)))
        if 'features' not in d: raise RuntimeError(d)
        return [f['attributes'] for f in d['features']]
    cnt = json.loads(get(PW+'?'+urllib.parse.urlencode(dict(where=f"date>=DATE '{START}'", returnCountOnly='true', f='json'))))['count']
    with ThreadPoolExecutor(5) as ex: rows = [r for p in ex.map(page, range(0, cnt, 10000)) for r in p]
    assert len(rows) == cnt, (len(rows), cnt)
    dates = sorted({r['date'] for r in rows}); ix = {d:i for i,d in enumerate(dates)}
    assert (np.datetime64(dates[-1])-np.datetime64(dates[0])).astype(int)+1 == len(dates), 'Lücke im Kalender'
    out = {}
    for s in S: out[s[0]] = [[None]*len(dates) for _ in F]
    for r in rows:
        a = out[int(r['portid'].replace('chokepoint',''))]
        for j,f in enumerate(F):
            v = r[f]; a[j][ix[r['date']]] = v if v is None or f != 'capacity' else round(v/1000)
    miss = sum(v is None for a in out.values() for c in a for v in c)
    oil = [l.split(',') for l in get('https://raw.githubusercontent.com/datasets/oil-prices/main/data/brent-daily.csv').decode().split()[1:]]
    oil = [[d, float(p)] for d,p in oil if d >= START and p]
    straits = [dict(id=a,slug=b,name=c,lat=d,lon=e,rlat=f,rlon=g,rw=h) for a,b,c,d,e,f,g,h in S]
    (APP/'data/base.json').write_text(json.dumps(dict(start=dates[0],last=dates[-1],fields=['total','tanker','container','bulk','general','roro','cargo'],straits=straits,series=out,oil=oil), ensure_ascii=False, separators=(',',':')))
    print('Verlauf', cnt, 'Zeilen', dates[0], dates[-1], 'fehlend', miss, 'Öl bis', oil[-1], (APP/'data/base.json').stat().st_size//1024, 'KB')

def land(res):
    t = json.loads(get(f'https://cdn.jsdelivr.net/npm/world-atlas@2/land-{res}.json')); sx,sy = t['transform']['scale']; tx,ty = t['transform']['translate']
    arcs = []
    for a in t['arcs']:
        p = np.cumsum(np.array(a), axis=0); arcs.append(p*[sx,sy]+[tx,ty])
    def ring(r):   # über die Datumsgrenze hinweg zusammenhängend; Ringe um den Pol werden dort geschlossen
        q = np.concatenate([(arcs[i] if i>=0 else arcs[~i][::-1]) for i in r]); q[:,0] = np.unwrap(q[:,0], period=360)
        if abs(q[-1,0]-q[0,0]) > 180: q = np.vstack([q,[q[-1,0],-90],[q[0,0],-90]])
        return q
    polys = []
    for g in t['objects']['land']['geometries']:
        for p in (g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]): polys.append([ring(r) for r in p])
    return polys

my = lambda lat: (1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2
CACHE = Path.home()/'Library/Caches/nadeloehr-hoehen'
def lade(k):
    z,x,y = k; f = CACHE/f'{z}_{x%2**z}_{y}.png'
    if not f.exists():
        b = get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x%2**z}/{y}.png'); f.write_bytes(b)
    return f
def tile(k):
    im = Image.open(lade(k)).convert('RGB')
    a = np.asarray(im).astype(np.float32); return a[...,0]*256+a[...,1]+a[...,2]/256-32768

def enc(h): return np.clip(128+np.sign(h)*np.sqrt(np.abs(h)/6000)*127, 0, 255)   # Wurzelskala, +-6000 m
def shade(h, mpp, ex):
    gy,gx = np.gradient(h*ex/mpp); n = 1/np.sqrt(gx*gx+gy*gy+1)
    l = np.array([-.55,-.55,.63]); return np.clip((-gx*l[0]-gy*l[1]+l[2])*n, 0, 1)
def save(path, h, sh, mask, q=86):
    Image.fromarray(np.vstack([enc(h), sh*255, mask]).astype(np.uint8), 'L').convert('RGB').save(path, 'WEBP', quality=q, method=5)

def one(slug):
    i,la,x0,y0,fw,fh,z = JOBS[slug]; n = 2**z*256; ax,ay = int(x0*n/256), int(y0*n/256); bx,by = int((x0+fw)*n/256), int((y0+fh)*n/256)
    big = np.vstack([np.hstack([tile((z,x,y)) for x in range(ax,bx+1)]) for y in range(ay,by+1)])
    l,t = x0*n-ax*256, y0*n-ay*256
    h = np.asarray(Image.fromarray(big, 'F').resize((W,H), Image.BICUBIC, box=(l,t,l+fw*n,t+fh*n)))
    k = 3; m = Image.new('L',(W*k,H*k),0); d = ImageDraw.Draw(m)
    P = lambda r: [(float(a),float(b)) for a,b in zip(((r[:,0]+180)/360-x0)/fw*W*k, (my(np.clip(r[:,1],-85,85))-y0)/fh*H*k)]
    for p in L:
        for off in (0,360,-360):
            r = p[0]+[off,0]; q = np.array(P(r))
            if q[:,0].max()<0 or q[:,0].min()>W*k or q[:,1].max()<0 or q[:,1].min()>H*k: continue
            d.polygon(P(r), fill=255)
            for hole in p[1:]: d.polygon(P(hole+[off,0]), fill=0)
    if i in CANALS: d.line(P(np.array(CANALS[i])), fill=0, width=11, joint='curve')
    mask = np.asarray(m.resize((W,H), Image.LANCZOS)).astype(np.float32)
    mpp = 40075016*fw/W*math.cos(math.radians(la)); f = mask/255
    see = np.sqrt(np.maximum(-np.where(f>.5, 0, h), 0)).astype(np.float32); g = (f<=.5).astype(np.float32)   # Seegrund glätten, Küste nicht verwischen
    def weich(a):
        a = a.reshape(H//4,4,W//4,4).mean((1,3))
        for _ in range(7): q = np.pad(a,1,mode='edge'); a = sum(q[1+y:H//4+1+y,1+x:W//4+1+x] for y in (-1,0,1) for x in (-1,0,1))/9
        return np.asarray(Image.fromarray(a.astype(np.float32),'F').resize((W,H),Image.BICUBIC))
    see = (weich(see)/np.maximum(weich(g),.02))**2; h = np.where(f>.5, h, -see)
    hh = np.where(f>.5, np.maximum(h,2), np.minimum(h,-2))
    save(APP/f'relief/{slug}.webp', hh, shade(hh,mpp,2.2 if mpp>400 else 1.6), mask)

def relief(only=()):
    CACHE.mkdir(parents=True, exist_ok=True)
    global L, JOBS
    L = land('10m'); jobs = JOBS = {}; keys = set()
    for s in S:
        if only and s[1] not in only: continue
        i,slug,_,_,_,la,lo,w = s
        fw = w/360; fh = fw*H/W; x0 = (lo+180)/360-fw/2; y0 = float(my(la))-fh/2
        z = min(11, max(4, math.ceil(math.log2(W/(fw*256))))); n = 2**z
        jobs[slug] = (i,la,x0,y0,fw,fh,z)
        for tx in range(int(x0*n), int((x0+fw)*n)+1):
            for ty in range(int(y0*n), int((y0+fh)*n)+1): keys.add((z,tx,ty))
    if not only or 'welt' in only: keys |= {(4,x,y) for x in range(16) for y in range(16)}
    with ThreadPoolExecutor(20) as ex: n = len(list(ex.map(lade, keys)))
    print(n, 'Höhenkacheln')
    with mp.get_context('fork').Pool(3) as pool: pool.map(one, jobs)   # drei Kerne
    if only and 'welt' not in only: return
    # Globus, equirektangular
    gw,gh = 2048,1024; w = np.vstack([np.hstack([tile((4,x,y)) for x in range(16)]) for y in range(16)])
    lat = 90-(np.arange(gh)+.5)*180/gh; yy = np.clip((my(np.clip(lat,-85,85))*4096).astype(int),0,4095); xx = ((np.arange(gw)+.5)/gw*4096).astype(int)
    h = w[yy][:,xx]; m = Image.new('L',(gw*2,gh*2),0); d = ImageDraw.Draw(m)
    for p in land('50m'):
        f = lambda r:[((a+180)/360*gw*2,(90-b)/180*gh*2) for a,b in r]
        for off in (0,360,-360):
            d.polygon(f(p[0]+[off,0]),fill=255)
            for q in p[1:]: d.polygon(f(q+[off,0]),fill=0)
    mask = np.asarray(m.resize((gw,gh),Image.LANCZOS)).astype(np.float32); hh = np.where(mask>127,np.maximum(h,2),np.minimum(h,-2))
    save(APP/'relief/welt.webp', hh, shade(hh,19500,9), mask, 84)
    print('Relief', sum(f.stat().st_size for f in (APP/'relief').glob('*.webp'))//1024, 'KB gesamt; Hormus', (APP/'relief/hormus.webp').stat().st_size//1024)

if __name__ == '__main__':
    a = sys.argv[1:] or ['history','relief']
    if 'history' in a: history()
    if 'relief' in a: relief([x for x in a if x not in ('history','relief')])
