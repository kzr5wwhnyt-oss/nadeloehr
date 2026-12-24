#!/usr/bin/env python3
"""Kurse von Yahoo Finance holen, Trend und Risiko berechnen, Rückblick rechnen (quant.mjs), app/data/aktien.json schreiben."""
import json, subprocess, sys, tempfile, time, warnings
from pathlib import Path
import numpy as np, pandas as pd, yfinance as yf
warnings.filterwarnings('ignore'); W = Path(__file__).resolve().parent; ZIEL = W.parent/'app/data/aktien.json'
A = """SAP.DE|SAP|Software;SIE.DE|Siemens|Industrie;ALV.DE|Allianz|Versicherung;DTE.DE|Deutsche Telekom|Telekom;MUV2.DE|Münchener Rück|Versicherung;BAS.DE|BASF|Chemie;BMW.DE|BMW|Auto;EOAN.DE|E.ON|Energie;MBG.DE|Mercedes-Benz|Auto;VOW3.DE|Volkswagen|Auto;DBK.DE|Deutsche Bank|Bank;DHL.DE|DHL Group|Logistik;IFX.DE|Infineon|Chips;RWE.DE|RWE|Energie;ADS.DE|Adidas|Konsum;BAYN.DE|Bayer|Gesundheit;HEN3.DE|Henkel|Konsum;DB1.DE|Deutsche Börse|Finanzen;RHM.DE|Rheinmetall|Rüstung;FRE.DE|Fresenius|Gesundheit;AAPL|Apple|Technik;MSFT|Microsoft|Software;NVDA|Nvidia|Chips;AMZN|Amazon|Handel und Cloud;JPM|JPMorgan|Bank;JNJ|Johnson & Johnson|Gesundheit;KO|Coca-Cola|Getränke;XOM|ExxonMobil|Öl und Gas;GOOGL|Alphabet|Internet;META|Meta|Internet;TSLA|Tesla|Auto;V|Visa|Finanzen;UNH|UnitedHealth|Gesundheit;PG|Procter & Gamble|Konsum;HD|Home Depot|Handel;MCD|McDonald’s|Gastronomie;DIS|Disney|Medien;CAT|Caterpillar|Industrie;COST|Costco|Handel;LLY|Eli Lilly|Gesundheit"""
A = [x.split('|') for x in A.split(';')]; SYM = [a[0] for a in A]
def kurse():
    for v in range(3):
        p = yf.download(SYM+['EURUSD=X','^GDAXI'], start='2012-05-01', auto_adjust=True, progress=False, threads=True)['Close']
        if all(p[c].notna().sum() > 3000 for c in p): return p
        time.sleep(5)
    sys.exit('Kurse unvollständig: '+str([c for c in p if p[c].notna().sum() <= 3000]))
def signal(q):   # q endet am Stichtag. Trend: zwölf Monate ohne den letzten. Schwankung: ein Jahr Tageskurse
    m = (q.iloc[-22]/q.iloc[-253]-1).values; r = q.iloc[-253:].pct_change().iloc[1:]; C = r.cov().values*252; d = np.diag(np.diag(C))
    return m, .5*m+.5*m.mean(), .8*C+.2*d   # beides zur Mitte gezogen, das macht die Schätzung stabiler
def main():
    p = kurse(); fx = p['EURUSD=X'].ffill(); offen = p[SYM].notna().sum(axis=1) >= 15   # Tage, an denen mindestens eine Börse offen war
    q = pd.DataFrame({s: p[s].ffill()/(1 if s.endswith('.DE') else fx) for s in SYM})[offen].ffill(); dax = p['^GDAXI'].ffill()[offen]
    q = q[q.notna().all(axis=1)]; dax = dax[q.index]; t = q.index
    ende = [i for i in range(253, len(t)-1) if t[i].month != t[i+1].month]   # Stichtag: letzter Handelstag des Monats, gekauft wird am nächsten Tag
    ende = [i for i in ende if t[i] >= pd.Timestamp('2013-12-01')]; punkte = [i+1 for i in ende]+([len(t)-1] if ende[-1]+1 < len(t)-1 else [])
    faelle = []
    for i in ende: m, mu, C = signal(q.iloc[:i+1]); faelle.append(dict(mu=mu.round(6).tolist(), cov=C.round(6).tolist()))
    m, mu, C = signal(q); preis = q.iloc[punkte].values; vor = q.iloc[-2]; woche = q.iloc[-253::5].iloc[-51:] if len(q) else q; linie = pd.concat([woche, q.iloc[[-1]]]) if woche.index[-1] != t[-1] else woche
    aktuell = dict(mu=mu.round(6).tolist(), cov=C.round(6).tolist())
    with tempfile.TemporaryDirectory() as d:
        ein = Path(d)/'ein.json'; ein.write_text(json.dumps(dict(faelle=faelle, aktuell=aktuell, preis=preis.round(5).tolist(), dax=dax.iloc[punkte].round(3).tolist(), star=SYM.index('RHM.DE'))))
        P = [subprocess.Popen(['node', str(W/'rueckblick.mjs'), str(ein), str(k)], stdout=subprocess.PIPE) for k in range(3)]   # je Modus ein Prozess
        modi = [json.loads(x.communicate()[0]) for x in P]; assert all(x.returncode == 0 for x in P)
    roh = {s: p[s].dropna() for s in SYM}
    out = dict(stand=str(t[-1].date()), gerechnet=pd.Timestamp.now('UTC').isoformat(timespec='seconds'), wechsel=str(t[ende[-1]].date()), aktien=[dict(sym=a[0], name=a[1], branche=a[2], eur=a[0].endswith('.DE'), kurs=round(float(roh[a[0]].iloc[-1]), 2), kurstag=str(roh[a[0]].index[-1].date()), heute=round(float(roh[a[0]].iloc[-1]/roh[a[0]].iloc[-2]-1), 5), eurkurs=round(float(q[a[0]].iloc[-1]), 4), trend=round(float(m[i]), 5), schw=round(float(C[i,i]**.5), 5), jahr=(linie[a[0]]/linie[a[0]].iloc[0]).round(4).tolist()) for i, a in enumerate(A)], dax=round(float(dax.iloc[-1]), 2), **aktuell, tage=[str(t[i].date()) for i in punkte], modi=modi)
    ZIEL.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':'))); print(out['stand'], len(ende), 'Monate', ZIEL.stat().st_size//1024, 'KB')
    for k, x in enumerate(modi): print(['vorsichtig','ausgewogen','offensiv'][k], x['kenn'], 'jetzt', [A[i][1] for i in x['jetzt']], 'vorher', [A[i][1] for i in x['wahl'][-1]])
main()
