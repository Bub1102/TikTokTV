# TikTokTV 0.2.0

Unabhängige deutschsprachige TizenBrew-Test-App für Samsung Smart TVs, insbesondere UE43MU6179UXZG (2017, Tizen 3.0). Keine offizielle TikTok-App.

## Installation (nach Veröffentlichung)

1. TizenBrew öffnen, Module Manager, Add GitHub Module.
2. `Bub1102/TikTokTV` eingeben, sobald das öffentliche Repository verfügbar ist. Für eine unveränderliche Version kann die vollständige Commit-SHA angehängt werden: `Bub1102/TikTokTV@<commit-sha>`.
3. TikTokTV starten. Das Repository muss package.json direkt im Wurzelverzeichnis enthalten (nicht in einem zusätzlichen TikTokTV-Ordner).

## Erster Test

- OK: das Beispielvideo aus der offiziellen TikTok-Player-Dokumentation starten.
- Pfeile hoch/runter: vorheriger/nächster gespeicherter Clip.
- Pfeile links/rechts: Fokus im Menü bewegen; OK aktiviert die Schaltfläche.
- Link hinzufügen: vollständiger öffentlicher Videolink oder numerische Video-ID. Kurzlink zunächst auf Handy oder PC öffnen, dann den vollständigen Link übernehmen. Doppelte IDs werden nicht gespeichert; maximal 100 Clips.
- Zurück im Eingabedialog oder Abbrechen: Dialog schließen. Außerhalb des Dialogs bleibt die Zurück-Taste unter Kontrolle von TizenBrew.
- Gerätetest (MP4): lokales, fünf Sekunden langes synthetisches H.264-Testbild mit bewegten Farbbalken, ohne Ton. Wenn dies läuft, der TikTok-Player aber nicht, ist wahrscheinlich die externe Web-Wiedergabe das Problem (z.B. Browser, Netzwerk, CSP, Player-Unterstützung).

## Experimenteller Direkt-Test (0.2.0)
- TV-Dienst läuft nur auf 127.0.0.1:8098 und fragt beim expliziten Start die öffentliche TikTok-Videoseite einmal ab.
- Wenn die Seite öffentliche Wiedergabemetadaten (`playAddr`) für genau dieses Video enthält, übergibt der Dienst die HTTPS-Adresse an den nativen HTML5-Videoplayer. Keine Anmeldedaten, keine Umgehung von Zugriffssperren, keine Weiterleitung, kein MP4-Proxy.
- Das Beispielvideo ist bereits vorbereitet; bei anderen Clips ist ein vollständiger Videolink mit Nutzernamen nötig. IDs aus 0.1.0 ohne Nutzernamen müssen erneut als kompletter Link hinzugefügt werden.
- TikTok kann keine Metadaten oder nur eine für den Fernseher unbrauchbare Quelle liefern. Dann zeigt die App den Fehler an. Das ist keine garantierte Wiedergabe.
- `node tests/service.cjs` prüft die Dienstlogik mit simulierten Antworten. Reale TikTok-Anfrage und TV-Dienst-Integration sind noch nicht getestet.
- Für den lokalen Dienst können ein Kaltstart des TVs und die Installation über eine feste Commit-SHA erforderlich sein.

## Technische Grenzen

Der Host nutzt ES5, normale DOM-APIs und CSS Flexbox, kein modernes Framework. Samsung dokumentiert Chromium M47 für 2017/Tizen 3.0. Der eingebettete TikTok-Player ist dagegen aktueller Drittanbieter-Code und kann auf M47, in TizenBrew oder in einzelnen Regionen versagen. Das Beispielvideo kann ebenfalls nicht mehr verfügbar sein. Keine Browser- oder Sicherheitsumgehung. Kein Login, kein For-You-Feed, keine Suche, keine Kontoaktionen. Die App speichert Video-IDs und zugehörige öffentliche Nutzernamen lokal im Browser, wenn localStorage verfügbar ist. Beim Laden eines Clips verbindet sich der TV direkt mit TikTok; deren Datenschutzbedingungen gelten dort.

## Tests

- `node --check app/app.js` – JS-Syntax geprüft.
- `node tests/unit.cjs` – erfolgreich: Manifest, Navigation, Linkvalidierung, Duplikate, Speicherung, Absendersicherheit, simuliertes Playerprotokoll, Zeitüberschreitung und simulierte lokale Videosteuerung.
- `ffmpeg -v error -i app/test.mp4 -f null -` – lokale MP4-Dekodierung erfolgreich; H.264 Constrained Baseline, Level 3.0, 360×640, yuv420p.
- Optionaler Browser-Integrationstest: Playwright installieren, Chromium installieren und `node tests/browser.cjs` ausführen (ggf. CHROMIUM auf eine vorhandene Browserdatei setzen). Er verwendet einen simulierten TikTok-iframe. In der Entwicklungsumgebung nicht ausführbar, da kein funktionsfähiges Chromium-Binary vorhanden war.
- **Nicht getestet:** tatsächliche TikTok-Wiedergabe, TizenBrew-Einbindung, TV-Fernbedienung und Chromium 47 auf Hardware. Die Dateiprüfungen sind kein Hardware-Kompatibilitätsnachweis.

## Dokumentation

- TizenBrew Module: https://github.com/reisxd/TizenBrew/blob/main/docs/MODULES.md
- Samsung Web Engine: https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html
- TikTok Embed Player: https://developers.tiktok.com/docs/en/embed-player
