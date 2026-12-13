# Assets und Lizenzen

Regel: nur Assets, die Weitergabe in einem öffentlichen Open-Source-Repository erlauben.
CC0 bevorzugt, CC-BY mit Namensnennung. Kein NC, kein ND, nichts ohne klare Lizenz.

## Im Repository

**Es steckt kein Fremd-Asset im Repository.** Alle 234 Sprites in `public/sprites/vector/*.svg` und `public/sprites/pixel/*.png` sind eigene Arbeit (Vektor- und Pixel-Look):
Die Vorlagen sind Vektorzeichnungen im selben Stil, erzeugt von `tools/make_sprites.py` (32 Grundsprites), `tools/spritelib_buildings.py` (parametrische Häuser) und `tools/make_sprites_ext.py` (restliche 202, darunter 20 Verzierungen: 50 Wohnhäuser in fünf Kulturen, 35 Läden, Hütten, Wahrzeichen wie Erzmagierturm, Burgen, Zwergenfestung, Weltenbaum, Tannen und Waldflächen, Berge, Hügel, Drachen, Schiffe, Wüsten- und Eisobjekte). Daraus macht `tools/pixelize.py` Pixel-Art (Verkleinern, harte Kanten, eine gemeinsame 64-Farben-Palette, dunkle Umrisse). Alles neu bauen: `tools/build_sprites.sh` (Python mit Pillow, Node mit playwright). Die Optik orientiert sich nur allgemein am Pixel-Art-Genre; es wurde kein fremdes Sprite-Paket verwendet oder nachgezeichnet.

| Werk | Autor | Lizenz | Stand |
|---|---|---|---|
| Sprites in `public/sprites/` und Generatoren in `tools/` | Projekt-Autoren | CC0 1.0 (zusätzlich wie der Code unter MIT nutzbar) | 2026-12-13 |

Auch das Terrain (Küstenlinie, Flachwasser, Wellenlinien) und die Linienstile werden im Code gezeichnet.

## Schrift

| Paket | Autor | URL | Lizenz | Geprüft |
|---|---|---|---|---|
| Pixelify Sans (Latin, 400 und 700, woff2) | The Pixelify Sans Project Authors | https://github.com/eifetx/Pixelify-Sans (Dateien aus npm `@fontsource/pixelify-sans` 5.3.1) | SIL Open Font License 1.1 (Weitergabe mit Lizenztext erlaubt), Kopie in `public/fonts/Pixelify-Sans-OFL.txt` | 2026-12-13, Lizenzdatei im Paket gelesen |

Die Schrift wird nur für Beschriftungen auf der Karte verwendet.

## Früher verwendet, entfernt

Kenney, *RTS Pack: Medieval* (CC0, https://kenney.nl/assets/medieval-rts) war in einer früheren Version enthalten
und wurde durch die eigenen Sprites ersetzt. Weder die Bilder noch die Lizenzkopie liegen noch im Repository.

## Geprüft, nicht verwendet

| Paket | Lizenz | Grund |
|---|---|---|
| Kenney, Map Pack (https://kenney.nl/assets/map-pack) | CC0 (Archiv und Seite geprüft, 2026-12-13) | Brettspiel-Stil mit Figuren und Pfadkacheln |
| Kenney, Tiny Town (https://kenney.nl/assets/tiny-town) | CC0 (Archiv und Seite geprüft, 2026-12-13) | 16x16-Pixelart, anderer Stil |
| Hexed Press, Fantasy Hex Map Icon Pack 2 | keine Lizenzangabe auf der Seite | ausgeschlossen |
| MonkeyBlood Design (Narrasil, Havenland, Myrklund) | laut Suchergebnis nur persönlicher Gebrauch | ausgeschlossen |

## Ungeprüft

- OpenGameArt, Cartography Pack: Seite lieferte HTTP 403, Lizenz nicht gelesen.
- K. M. Alexander, Fantasy Map Brushes: Seite nennt CC0, Einzelseiten der Sets nicht geprüft.

## Fremde Assets ergänzen

Nur nach Prüfung der Lizenz auf der Originalseite. Paket, Autor, URL, Lizenz und Prüfdatum hier eintragen,
bei CC-BY die Namensnennung ergänzen.
