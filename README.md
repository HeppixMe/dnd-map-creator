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
| Terrain | B | Land, Wald, Gebirge malen, "Meer" radiert. Die Pinselgröße gilt am Bildschirm (`[` und `]`). |
| Sprites | S | Palette mit Vorschau. Einzeln setzen (mit Vorschau am Mauszeiger) oder streuen (X wechselt den Modus). |
| Linien | L | Fluss, Straße, Grenze. Klick setzt Punkte, Doppelklick oder Enter beendet, Esc bricht ab. Danach Punkte ziehen, Doppelklick fügt ein oder entfernt. |
| Text | T | Klick setzt einen Text, du tippst sofort. Stufe Kontinent, Region oder Ort bestimmt Größe und Zoombereich. |
| Radierer | E | Entfernt Sprites, Texte und Linien unter dem Ring. |

Weitere Kürzel: Strg+Z / Strg+Y (Rückgängig/Wiederholen), Strg+D (duplizieren), Entf, Pfeiltasten (feines Verschieben), Strg+S (speichern), `0` (ganze Karte zeigen), Mausrad (zoomen um den Mauszeiger).

- **Zoom:** Mausrad, Schaltflächen Kontinent / Region / Stadt, ±, ⤢ (ganze Karte). Objekte erscheinen nur in ihrer Zoomstufe. Unter "Ebenen" kannst du Ebenen ausblenden oder die Zoom-Sichtbarkeit abschalten.
- **Automatisch gesichert:** Die Karte wird im Browser zwischengespeichert und beim nächsten Öffnen wiederhergestellt.
- **Speichern/Öffnen:** JSON (`format: dnd-map-creator`, `version: 1`), wird beim Laden geprüft, bevor die Karte ersetzt wird.
- **PNG Karte:** die ganze Karte, **alle Objekte sichtbar** (unabhängig vom Zoom), so groß wie sinnvoll (bis 2-fach, maximal 8192 px Kantenlänge und 50 Megapixel). **PNG Ansicht:** der aktuelle Ausschnitt in doppelter Auflösung.

## Tests

```bash
npm run dev                # Terminal 1
npm i --no-save playwright # einmalig, falls nicht vorhanden
npm run test:e2e           # Terminal 2: über 60 Prüfungen im Browser
```

## Assets

Sprites: 22 eigene Vektorgrafiken (SVG, CC0) im einheitlichen Tusche-/Aquarell-Stil, erzeugt von `tools/make_sprites.py`. Kein Fremd-Asset im Repository, Details in [ASSETS.md](ASSETS.md).
Eigene Sprites ergänzt man im Generator `tools/make_sprites.py` (schreibt SVG und `src/sprites.json`) und in `src/sprites.ts` (Zoombereich).

## Grenzen

- Terrain hat eine feste Auflösung von 4 Weltenheiten pro Zelle. Bei sehr starkem Zoom bleibt die Küste weich, aber nicht feiner.
- Sehr große Pinselstriche bei weitem Zoom werden in Etappen gerendert, die Karte holt kurz nach.
- Der Autosave nutzt `localStorage` (ca. 5 MB). Bei sehr großen Karten bitte zusätzlich als Datei speichern.
