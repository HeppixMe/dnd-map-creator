# Assets und Lizenzen

Regel: nur Assets, die Weitergabe in einem öffentlichen Open-Source-Repository erlauben.
CC0 bevorzugt, CC-BY mit Namensnennung. Kein NC, kein ND, nichts ohne klare Lizenz.

## Im Repository

Eigene Arbeit: `public/sprites/mountain.png` und `public/sprites/range.png` (Berg, Gebirgskette). Sie sind im Stil
und in der Palette der Kenney-Sprites gezeichnet, weil das Paket keine Berge enthält. Erzeugt mit
`tools/make_mountains.py`, freigegeben unter CC0 (wie der Rest des Projekts unter MIT nutzbar).

| Paket | Autor | URL | Lizenz | Prüfdatum |
|---|---|---|---|---|
| RTS Pack: Medieval | Kenney Vleugels (Kenney.nl) | https://kenney.nl/assets/medieval-rts | CC0 1.0 | 2026-12-13 |

Geprüft an zwei Stellen: auf der Originalseite ("CC0 License") und in der mitgelieferten
`License.txt` des heruntergeladenen Archivs (Kopie: `public/licenses/kenney-medieval-rts-License.txt`).
Die Lizenz verlangt keine Namensnennung, Kenney wird trotzdem genannt.

Verwendete Dateien (aus `PNG/Retina`, auf die sichtbare Fläche zugeschnitten, sonst unverändert),
abgelegt in `public/sprites/`:

| Sprite | Originaldatei |
|---|---|
| tree | Environment/medievalEnvironment_01.png |
| pine | Environment/medievalEnvironment_03.png |
| bush | Environment/medievalEnvironment_12.png |
| rock | Environment/medievalEnvironment_09.png |
| crag | Environment/medievalEnvironment_11.png |
| house | Structure/medievalStructure_17.png |
| cottage | Structure/medievalStructure_18.png |
| barn | Structure/medievalStructure_09.png |
| church | Structure/medievalStructure_04.png |
| windmill | Structure/medievalStructure_14.png |
| tower | Structure/medievalStructure_05.png |
| castle | Structure/medievalStructure_06.png |
| walls | Structure/medievalStructure_02.png |
| town | Structure/medievalStructure_20.png |

Hinweis: Die Dateinummern im Ordner Retina/Environment sind gegenüber "Default size" um eins
verschoben. Die Tabelle nennt die Nummern aus dem Retina-Ordner.

## Geprüft, nicht verwendet

| Paket | Lizenz | Grund |
|---|---|---|
| Kenney, Map Pack (https://kenney.nl/assets/map-pack) | CC0 (Archiv und Seite geprüft, 2026-12-13) | Brettspiel-Stil mit Figuren und Pfadkacheln, passt nicht zu Medieval RTS |
| Kenney, Tiny Town (https://kenney.nl/assets/tiny-town) | CC0 (Archiv und Seite geprüft, 2026-12-13) | 16x16-Pixelart, anderer Stil |
| Hexed Press, Fantasy Hex Map Icon Pack 2 | keine Lizenzangabe auf der Seite | ausgeschlossen |
| MonkeyBlood Design (Narrasil, Havenland, Myrklund) | laut Suchergebnis nur persönlicher Gebrauch | ausgeschlossen |

## Ungeprüft

- OpenGameArt, Cartography Pack: Seite lieferte HTTP 403, Lizenz nicht gelesen.
- K. M. Alexander, Fantasy Map Brushes: Seite nennt CC0, Einzelseiten der Sets nicht geprüft.

## Lücken

Flussmarken, Hügel und Wüsten-/Schneesymbole fehlen. Weitere Sprites bitte nur nach Lizenzprüfung ergänzen.
