# dnd-map-creator

Open-Source-Karteneditor im Browser für mittelalterliche Fantasywelten (MIT-Lizenz).
Eine zusammenhängende Welt, stufenloser Zoom von Kontinent über Region bis Stadt.

```bash
npm install
npm run dev        # Entwicklungsserver
npm run build      # Typprüfung + Produktions-Build nach dist/
```

## Funktionen

| Bereich | Bedienung |
|---|---|
| Zoom | Mausrad (stufenlos, um den Mauszeiger), Schnellsprung Kontinent / Region / Stadt |
| Verschieben | Leertaste oder Mitteltaste gedrückt halten und ziehen, oder Werkzeug ✋ |
| Terrain | 🖌 Pinsel für Land, Wald, Gebirge; "Meer" radiert. Küsten werden glatt gerendert. |
| Linien | Fluss, Straße, Grenze: Klick setzt Punkte, Doppelklick oder Enter beendet, Esc bricht ab. Mit ↖ auswählen: Punkte ziehen, Doppelklick auf Punkt löscht ihn, Doppelklick auf die Linie fügt einen ein. |
| Sprites | 📍 Setzen, 🌲 Streuen (Ziehen). Ausgewählt: Q/E drehen, +/− skalieren, Entf löscht. |
| Beschriftungen | T Text, Stufe Kontinent / Region / Ort. Doppelklick ändert den Text, +/− die Größe. |
| Zoom-Sichtbarkeit | Sprites, Straßen und Beschriftungen erscheinen nur in ihrer Zoomstufe (z. B. Häuser erst in der Stadt, Beschriftung "Kontinent" nur weit draußen). |
| Undo/Redo | Strg+Z, Strg+Y oder Strg+Umschalt+Z; ein Pinselstrich ist ein Schritt |
| Speichern/Laden | JSON (`format: dnd-map-creator`, `version: 1`). Beim Laden wird geprüft, bevor die Karte ersetzt wird. |
| PNG-Export | "PNG Ansicht": aktueller Ausschnitt in doppelter Auflösung. "PNG Karte": die ganze Karte (bis 4096 px). Sichtbar ist, was bei dieser Zoomstufe sichtbar wäre. |

Tastenkürzel Werkzeuge: H bewegen, V auswählen, B Pinsel, P setzen, X streuen, L Linie, T Text.

## Tests

```bash
npm run dev                # Terminal 1
npm i --no-save playwright # einmalig, falls nicht vorhanden
npm run test:e2e           # Terminal 2: prüft Zoom, Terrain, Undo, Sprites, Linien, Texte, Speichern/Laden, PNG
```

## Assets

Sprites: Kenney, *RTS Pack: Medieval* (CC0). Lizenzen und Prüfdaten in [ASSETS.md](ASSETS.md).
Eigene Sprites ergänzt man in `src/sprites.ts` (Bild in `public/sprites/`, Eintrag mit Größe und Zoombereich).

## Grenzen

- Die Welt ist unbegrenzt, Terrain wird in 1024×1024-Einheiten-Blöcken nur dort gespeichert, wo gemalt wurde.
- Das Terrain hat eine feste Auflösung (8 Einheiten pro Zelle). Bei sehr starkem Zoom bleibt die Küste weich, aber nicht feiner.
- Medieval RTS enthält keine Bergsymbole, als Gebirge dienen Felsmassive.
