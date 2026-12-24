# Nadelöhr
Handy-App (PWA ohne Server): Quanten-Auswahl aus 40 Aktien, Probe-Depot und 28 Meerengen in 3D. Antworte auf Deutsch und einfach, ohne Fachbegriffe.

## Aufbau
- `app/` ist die fertige Webseite, es gibt keinen Build-Schritt. `js/main.js` Wege und Meere, `js/aktien.js` Auswahl, Aktien, Depot, Rechnung, `js/scene.js` 3D (three.js), `js/karte.js` flache Live-Karte für Hormus (MapLibre, OpenFreeMap), `js/quant.js` Rechenkern, `js/data.js` Live-Quellen, `js/chart.js` Diagramme, `js/ui.js` Helfer.
- `tools/build_aktien.py` holt Kurse und rechnet den Rückblick, `tools/build_data.py history` den Schiffsverlauf. Beide schreiben nach `app/data/`.
- `mac/bauen.sh` baut die Mac-App, das geht nur auf einem Mac.
- `.github/workflows/daten.yml` holt Daten und veröffentlicht `app/` bei jedem Push auf `main`.

## Regeln
- Vor jedem Commit `node tools/pruefen.mjs` ausführen.
- Nach Änderungen in `app/` die Version `V` in `app/sw.js` erhöhen, sonst behalten Handys den alten Stand. Neue Dateien dort in `KERN` eintragen.
- Zuerst fürs Handy gestalten (390 px breit), dann für große Bildschirme. Dunkel mit Bernstein ist Standard, hell muss auch funktionieren.
- Zahlen ehrlich zeigen: Stand und Quelle nennen, keinen Quanten-Vorteil und keine Gewinne versprechen.
- Das Vorbild (quanten-tracker) hat keine Lizenz: keinen Code daraus übernehmen.
- Keine persönlichen Angaben und keine Schlüssel ins Projekt. Die App liest nur Daten und sendet nichts.
- Nicht mit anderen Projekten vermischen.
