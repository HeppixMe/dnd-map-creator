# dnd-map-creator

Open-Source-Karteneditor im Browser für mittelalterliche Fantasywelten (MIT-Lizenz).
Eine zusammenhängende Welt, stufenloser Zoom von Kontinent über Region bis Stadt.

```bash
npm install
npm run dev        # Entwicklungsserver
npm run build      # Typprüfung + Produktions-Build nach dist/
```

## Bedienung

Aufbau wie in gängigen Editoren: Werkzeugleiste links, Eigenschaften und Ebenen rechts, Datei- und Zoom-Steuerung oben, Hinweise unten.
Beim ersten Start erklärt eine Karte die Grundschritte, `?` öffnet alle Tastenkürzel.

| Werkzeug | Taste | Bedienung |
|---|---|---|
| Auswählen | V | Klick wählt, Ziehen verschiebt. Griffe am Rahmen drehen (Umschalt: 15°-Schritte) und skalieren. Eigenschaften rechts. |
| Verschieben | H | Ziehen. In jedem Werkzeug auch mit Leertaste, Mitteltaste oder rechter Maustaste. |
| Terrain | B | Land, Wald, Gebirge, Wüste, Schnee und Sumpf malen, "Meer" radiert. Die Pinselgröße gilt am Bildschirm (`[` und `]`). |
| Sprites | S | Palette mit Vorschau. Einzeln setzen (mit Vorschau am Mauszeiger) oder streuen (X wechselt den Modus). |
| Linien | L | 19 Typen: Flüsse, Bäche, Kanäle; Pfad, Dreckstraße, Landstraße, Pflaster, Prachtstraße, Gasse; Grenze, Mauer, Palisade, Zaun, Hecke; Flächen (Stadtgebiet, Hügel/Höhenlinien, Acker, Platz, Park). Linien: Klick setzt Punkte, Doppelklick oder Enter beendet, Esc bricht ab. Danach Punkte ziehen, Doppelklick fügt ein oder entfernt. |
| Text | T | Klick setzt einen Text, du tippst sofort. Stufe Kontinent, Region oder Ort bestimmt Größe und Zoombereich. |
| Radierer | E | Entfernt Sprites, Texte und Linien unter dem Ring. |

Weitere Kürzel: Strg+Z / Strg+Y (Rückgängig/Wiederholen), Strg+D (duplizieren), Strg+A (alles wählen), Entf, Pfeiltasten (feines Verschieben), Strg+S (speichern), `0` (ganze Karte zeigen), Mausrad (zoomen um den Mauszeiger).

- **Zoom:** Mausrad, Schaltflächen Kontinent / Region / Stadt, ±, ⤢ (ganze Karte). Objekte erscheinen nur in ihrer Zoomstufe. Unter "Ebenen" kannst du Ebenen ausblenden oder die Zoom-Sichtbarkeit abschalten.
- **Automatisch gesichert:** Die Karte wird in IndexedDB des Browsers zwischengespeichert (auch mehrere Dutzend MB) und beim nächsten Öffnen wiederhergestellt.
- **Speichern/Öffnen:** JSON (`format: dnd-map-creator`, `version: 1`), wird beim Laden geprüft, bevor die Karte ersetzt wird.
- **PNG Karte:** die ganze Karte, **alle Objekte sichtbar** (unabhängig vom Zoom), so groß wie sinnvoll (bis 2-fach, maximal 8192 px Kantenlänge und 50 Megapixel; schafft der Browser das nicht, wird automatisch kleiner exportiert). Überlappende Beschriftungen verschiebt der Export zum nächsten freien Platz, ausgeblendet wird keine. **PNG Ansicht:** der aktuelle Ausschnitt in doppelter Auflösung.

### Mehrfachauswahl, Gruppen, Sperren
- **Auswahlrahmen:** Mit dem Auswahlwerkzeug auf leerer Fläche aufziehen. Umschalt+Klick fügt Objekte hinzu oder entfernt sie.
- **Gruppen:** Strg+G gruppiert, Strg+Umschalt+G löst auf. Ein Klick auf ein Mitglied wählt die ganze Gruppe, Alt+Klick nur das einzelne Objekt. Gruppen werden gemeinsam bewegt, dupliziert und gelöscht.
- **Sperren:** Einzelne Objekte (Schaltfläche "Sperren") oder ganze Ebenen (Schloss neben der Ebene). Gesperrtes lässt sich nicht anklicken, verschieben, wegradieren oder darauf setzen. "Alle entsperren" erscheint, sobald etwas gesperrt ist.

### Terrain mit Sprites
Der Terrain-Pinsel kann "Passende Sprites mitmalen": Wald bekommt Bäume, Gebirge Berge, Land je nach **Biom** (Gemäßigt, Nord, Wüste, Sumpf) Büsche, Dünen, Schneetannen oder Sumpfpflanzen. Terrain und Sprites sind zusammen ein Undo-Schritt. Im Streu-Modus der Sprites regelt "Dichte", wie viele pro Zug fallen.

### Stadtgenerator
1. Werkzeug *Linien* (L), Typ **Stadtgebiet** wählen und das Gebiet mit gedrückter Maustaste frei umranden (Flächen schließen sich selbst). Optional vorher einen **Hügel** (Höhenlinien) zeichnen.
2. Das Gebiet auswählen, rechts im Kasten *Stadt generieren* Art (Residenzstadt, Handelsstadt, Hafenstadt, Magierstadt, Festungsstadt, Dorf) und Kultur (Menschen, Zwerge, Wüstenvolk, Nordvolk, Elfen) wählen, **Stadt erzeugen**.
3. Entstehen: Marktplatz, Prachtstraßen zu den Toren, Ringstraße, Gassen, Häuser entlang der Straßen (50 Wohnhäuser, 35 Läden, Hütten), Wahrzeichen (Burg oder Schloss auf dem Hügel, Kathedrale, Akademie, Erzmagierturm …), Felder, Parks, Stadtmauer mit Toren und der Name. Bei Hafenstädten Stege, Schiffe und Kran, wenn das Gebiet ans Meer grenzt.
4. **Neu würfeln** ersetzt das Ergebnis (ein Undo-Schritt). Alles ist normale Sprites und Linien und danach von Hand änderbar.

### Kartenrahmen
Unter *Ebenen* → *Kartenrahmen* gibt es einen Pergamentrahmen mit Zierleiste, Eckornamenten und Titelband. Er wird mitgespeichert und mit exportiert.

### Vorlagen
Oben unter "Vorlagen": **Insel der vier Königreiche** (Spiegelsee mit Erzmagierturm; Zwerge im Gebirge, Wüstenvolk, Nordvolk im Eis, Elfen im Tannenwald; vier Hauptstädte, acht Dörfer und ein Seehafen, Flüsse, Straßen, Grenzen, Drachen, Rahmen; rund 9500 Sprites), *Insel Eldoria*, *Die Sieben Inseln* (Schnee-, Wüsten- und Sumpfinsel) und *Hafenstadt Salzhafen* (Detailkarte, auf Stadt zoomen).

### Touch
Ein Finger bedient das gewählte Werkzeug, zwei Finger zoomen (zusammenziehen) und verschieben die Karte. Auf schmalen Bildschirmen rutscht das Panel unter die Karte.

## Auf dem Raspberry Pi betreiben

Der Editor ist eine statische Seite: Der Pi liefert nur Dateien aus, gerechnet wird im Browser des Geräts, das die Seite öffnet (Laptop, Tablet, Handy im selben Netz).

**Variante A: nginx (empfohlen, dauerhaft)**
```bash
# auf dem Rechner mit Node (Pi geht auch, siehe unten)
npm install && npm run build
scp -r dist/* pi@raspberrypi.local:/tmp/karte/
```
```bash
# auf dem Pi
sudo apt install nginx
sudo cp -r /tmp/karte/* /var/www/html/
```
Danach im Netz `http://raspberrypi.local/` öffnen.

**Variante B: ohne Zusatzsoftware (Python ist auf dem Pi schon da)**
```bash
cd dist && python3 -m http.server 8080       # Aufruf: http://raspberrypi.local:8080/
```
Als Dienst, der beim Booten startet (`/etc/systemd/system/karteneditor.service`, Pfad und Benutzer anpassen):
```ini
[Unit]
Description=Karteneditor
After=network.target

[Service]
WorkingDirectory=/home/pi/karte
ExecStart=/usr/bin/python3 -m http.server 8080
User=pi
Restart=always

[Install]
WantedBy=multi-user.target
```
```bash
sudo systemctl enable --now karteneditor
```

**Direkt auf dem Pi bauen:** geht mit Node 18 oder neuer (`node -v` prüfen, die Version aus `apt` ist oft zu alt, dann NodeSource oder nvm nutzen). Auf einem Pi 3 oder Zero dauert `npm install` einige Minuten, besser auf dem Laptop bauen und `dist/` kopieren.

Gut zu wissen:
- Die Seite funktioniert aus jedem Unterordner und über http im Heimnetz. Ein https-Zertifikat ist nicht nötig.
- Karten liegen im Browser des jeweiligen Geräts (IndexedDB), nicht auf dem Pi. Zum Teilen oder Sichern "Speichern" (JSON) nutzen und die Datei auf dem Pi oder per Cloud ablegen.
- Läuft der Browser auf dem Pi selbst: Ein Pi 4 oder 5 mit 4 GB reicht. Auf kleineren Modellen sind sehr große Karten und "PNG Karte" (bis 50 Megapixel) speicherhungrig, dort besser "PNG Ansicht" nutzen.
- Getestet ist die Auslieferung aus einem Unterordner mit einem normalen Webserver, nicht auf echter Pi-Hardware.

## Tests und CI

```bash
npm run dev                # Terminal 1
npm i --no-save playwright # einmalig, falls nicht vorhanden
npm run test:e2e           # Terminal 2: über 130 Prüfungen im Browser (Chromium)
```

Der Test deckt Zoom, Terrain, Sprites, Linien, Texte, Undo/Redo, Gruppen und Sperren, Vorlagen, Export, Pinch-Zoom per Touch, die Handy-Ansicht und einen Autosave von mehreren MB ab.
`.github/workflows/ci.yml` führt Build und Test bei jedem Push aus. `.github/workflows/pages.yml` veröffentlicht den Standard-Branch als statische Seite, sobald in den Repository-Einstellungen unter *Pages* die Quelle "GitHub Actions" gewählt ist.

## Assets

Sprites: 234 eigene Sprites (CC0) als hochdetaillierte Vektorgrafiken (`public/sprites/*.svg`) mit Material-Texturen (Laub, Rinde, Gras, Sand, Schnee, Putz, Holz, Stein), feiner Körnung und weichem Schatten. Erzeugt von `tools/make_sprites.py`, `tools/spritelib_buildings.py` und `tools/make_sprites_ext.py` (50 Wohnhäuser in fünf Kulturen, 35 Läden, Hütten, Wahrzeichen, Tannen und Waldflächen, Berge, Drachen, Schiffe …). Grundbestand: Berge, Hügel, Dünen, Laub-, Nadel-, Schnee-, Palm- und tote Bäume, Kaktus, Sumpf, Dorf, Burg, Turm, Mauer, Kirche, Mühle, Häuser, Zelt, Ruine, Brücke, Leuchtturm, Schiff, Seeschlange, Drache, Kompass. Kein Fremd-Asset im Repository, Details in [ASSETS.md](ASSETS.md).
Eigene Sprites ergänzt man in `tools/make_sprites_ext.py` und baut sie mit `tools/build_sprites.sh` (Vektorzeichnung → `public/sprites`, schreibt auch `src/sprites.json` mit Name, Gruppe und Zoombereich). Wer fertige PNGs hat, legt sie direkt in `public/sprites` und trägt sie in `src/sprites.json` ein.

**Verzierungen:** Gras, Blumen, Farn, Pilze, Felsbrocken, Sandriffel, Schneewehen, Schilf, Wellen, Strudel und mehr (20 Motive, Gruppe *Verzierungen*) gehören zum Hintergrund: Sie erscheinen ab etwa 45 % Zoom von selbst auf dem passenden Untergrund (Land, Wald, Gebirge, Wüste, Schnee, Sumpf, offenes Meer), blenden weich ein und sind in Export und Speicherstand immer an derselben Stelle (`src/decor.ts`). Unter *Ebenen* lassen sie sich ausschalten. Dieselben Motive kannst du als normale Sprites platzieren und verschieben.

**Weiches Zoomen:** Objekte, Linien und Beschriftungen blenden an ihren Zoomgrenzen über etwa ±25 % Zoom ein und aus. Das Mausrad zoomt mit Nachlauf.

**Bodentextur:** Das Terrain bekommt je Untergrund eine eigene Oberfläche: gesprenkeltes Gras mit Halmstrichen, dunkle Kronen-Flecken im Wald, Gesteinsschichten und Risse im Gebirge, Windrippeln im Sand, Verwehungen und Glitzern im Schnee, trübe Pfützen im Sumpf. Das Meer hat eine kachelbare Wellen- und Dünungstextur. Alles liegt in Weltkoordinaten, Chunks schließen also nahtlos an, und Export und Bildschirm sehen gleich aus.

**Inspiration (nur Ideen, kein Code übernommen):** der Stadtaufbau (Marktplatz, Tore, Ringstraße) orientiert sich am Look von watabous *Medieval Fantasy City Generator* (https://github.com/watabou/TownGeneratorOS) und an den Straßennetzen von Azgaars *Fantasy Map Generator* (MIT).

## Grenzen

- Der Stadtgenerator erzeugt eine plausible, aber keine exakt berechnete Stadt: Häuser stehen entlang von Straßen und sind Sprites, keine Grundstücksflächen. Sehr kleine Gebiete bekommen wenige Objekte.
- Die Sprites sind eigene Arbeit und Geschmackssache. Wer andere will, tauscht die SVGs aus.

- Terrain hat eine feste Auflösung von 4 Weltenheiten pro Zelle. Bei sehr starkem Zoom bleibt die Küste weich, aber nicht feiner.
- Sehr große Pinselstriche bei weitem Zoom erscheinen zuerst als grobe Vorschau und werden dann in Etappen fein gerendert.
- Getestet ist in Chromium (auch mit Touch-Eingabe und Handy-Fenster). Firefox und Safari sind nicht automatisch getestet.
- Safari und Handys begrenzen die Größe von Canvas-Bildern. Der Export weicht dann automatisch auf eine kleinere Auflösung aus.
