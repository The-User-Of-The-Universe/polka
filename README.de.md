# Polka

**[0.1.50 · Polka verwenden](docs/0.1.50/de.md)**

[Überblick](#überblick) · [Funktionen](#funktionen) · [Installation](#installation) · [Lesezeichen](#lesezeichen) · [Suche](#suche) · [Sicherung](#sicherung) · [Titelbilder](#titelbilder) · [Plugins](#plugins) · [Hub](#polka-hub) · [Updates](#updates) · [English](README.md) · [Русский](README.ru.md)

**[0.1.49 · Titelbildpakete](docs/0.1.49/de.md)** · [Русский](docs/0.1.49/ru.md) · [English](docs/0.1.49/en.md) · [Deutsch](docs/0.1.49/de.md) · [Français](docs/0.1.49/fr.md) · [Italiano](docs/0.1.49/it.md) · [Español](docs/0.1.49/es.md) · [简体中文](docs/0.1.49/zh.md)

Wähle eines von 42 integrierten Titelbildern oder installiere weitere Pakete in der Erweiterung. Neue Sammlungen erscheinen beim Öffnen des Katalogs. Installierte Bilder funktionieren offline.

**[0.1.48 · Dateien und Ordner](docs/0.1.48/de.md)** · [Русский](docs/0.1.48/ru.md) · [English](docs/0.1.48/en.md) · [Deutsch](docs/0.1.48/de.md) · [Français](docs/0.1.48/fr.md) · [Italiano](docs/0.1.48/it.md) · [Español](docs/0.1.48/es.md) · [简体中文](docs/0.1.48/zh.md)

Ziehe Dateien oder Ordner aus dem Explorer in eine Gruppe. Polka erstellt Links mit Namen und Symbolen. Füge den Pfad manuell ein, falls Polka ihn nicht erkennt. Mit Polka Helper 1.1.1 kannst du unter Windows in Chrome und Firefox Ordner und unterstützte Dokumente aus Polka öffnen.

## Überblick

![Polka mit Wintermotiv, fünf Profilen und Gruppen für Arbeit, Cloud und Heimserver](docs/preview.de.png)

Polka ist eine Startseite für den Browser. Lege eigene Profile für die Arbeit, das Zuhause und deine Reisen an. So hast du die passenden Lesezeichen gleich zur Hand, wenn du einen neuen Tab öffnest.

**[Polka zu Firefox hinzufügen](https://addons.mozilla.org/firefox/addon/polka-new-tab-bookmarks/)**

**[Polka herunterladen](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip)** · [Als neuen Tab einrichten](#neuer-tab-in-chrome-und-edge) · [Versionshinweise](CHANGELOG.md) · [☕ Polka auf Ko-fi unterstützen](https://ko-fi.com/tuotu)

Öffne `polka.html`, um loszulegen. Lesezeichen, Profile und die lokale Suche funktionieren offline, ohne Konto oder Server. **Polka Hub und die Linux-Komponenten sind optional.**

## Funktionen

| Bereich | Möglichkeiten |
| --- | --- |
| Profile | Zwischen Profilen wechseln, Tabs umbenennen und verschieben, eigene Titelbilder und Farben auswählen. |
| Gruppen | Symbole, Emojis und Farben wählen, ein bis sechs Spalten einstellen und die Anzahl sichtbarer Zeilen begrenzen. Weitere Einträge erreichst du durch Scrollen. |
| Lesezeichen | Favoriten markieren und filtern, Links bearbeiten oder löschen, Adressen ausblenden und eigene Symbole verwenden. Für jeden Link lässt sich festlegen, ob er im aktuellen oder in einem neuen Tab geöffnet wird. |
| Reihenfolge | Einträge selbst anordnen oder nach Nutzungshäufigkeit in Polka sortieren. Nach dem Abschalten der Sortierung gilt wieder die manuelle Reihenfolge. |
| Import und Export | Ordner samt Unterordnern importieren, nach dem letzten Aufruf filtern und Duplikate überspringen. Alle Profile wieder als Browser-Lesezeichen speichern. |
| Suche | Im aktiven Profil oder mit Google, Bing oder Yandex suchen. Das Suchfeld bleibt beim Scrollen sichtbar. |
| Vorschau | Beim Verweilen mit der Maus Titel, Beschreibung und Bild anzeigen, sofern die Website sie bereitstellt. |
| Darstellung | Begrüssung, Uhrzeit und Schriftgrössen anpassen. Helles, dunkles oder Systemdesign wählen oder den Farbwechsel am Tageslicht ausrichten. |
| Sprachen | Englisch (Standard), Deutsch, Russisch, Französisch, Italienisch, Spanisch und vereinfachtes Chinesisch. |
| Daten | JSON-Sicherungen speichern, wiederherstellen oder automatisch aktualisieren. Eine persönliche HTML-Kopie herunterladen. |
| Zusatzfunktionen | Musik steuern, Nachrichten, Börsenkurse oder eigene Listen anzeigen und optional Linux-Messwerte abrufen. |

### Per Drag-and-drop sortieren

![Ein Lesezeichen wechselt die Gruppe, der Heimserver rückt in die Mitte und das Profil Fotografie nach vorne](docs/organize-de.gif)

Ziehe ein **Lesezeichen** an eine andere Stelle oder in eine andere Gruppe. Am **Gruppentitel** kannst du die ganze Gruppe verschieben, auch auf einen anderen Profil-Tab. Ziehe **Profile** am Namen in die gewünschte Reihenfolge. Die Linie zeigt die Einfügeposition.

### Profilfarbe und Status

Öffne **Einstellungen → Erscheinungsbild** und verschiebe den Regler **Farbton**. Die Änderung siehst du sofort. Ergänze den Namen eines Lesezeichens um einen Status in eckigen Klammern, etwa `Posteingang [Arbeit]`. Wenn du die Maus über den Eintrag bewegst, erscheinen anstelle des Status die Schaltflächen zum Bearbeiten, Löschen und Markieren als Favorit.

![Farbton des Profils ändern und dem Posteingang den Status Arbeit geben](docs/style-de.gif)

## Installation

### Lokale Startseite

1. Lade [polka.zip](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip) herunter und **entpacke das gesamte Archiv** in einen festen Ordner, etwa `Dokumente/polka`. Lass `covers/` neben `polka.html` liegen.
2. Öffne **polka.html** per Doppelklick. Wähle **Neu**, benenne die erste Gruppe und speichere dein erstes Lesezeichen.
3. Über den Pfeil neben **Neu** kannst du weitere Gruppen oder Profile anlegen, Lesezeichen importieren und Plugins hinzufügen.

### Neuer Tab in Chrome und Edge

1. Wenn du bereits die lokale Seite nutzt, erstelle zuerst eine [JSON-Sicherung](#sicherung). Die Erweiterung hat einen eigenen Speicher.
2. Öffne `chrome://extensions` oder `edge://extensions`. Deaktiviere andere Erweiterungen für neue Tabs.
3. Aktiviere den **Entwicklermodus**. Wähle **Entpackte Erweiterung laden** und öffne den entpackten Ordner mit der Datei `manifest.json`.
4. Öffne mit **Strg+T** oder **⌘T** einen Tab. Bestätige die Änderung, falls der Browser nachfragt. Stelle bei Bedarf deine JSON-Sicherung wieder her.

Hefte Polka an die Symbolleiste. Klicke auf einer HTTP- oder HTTPS-Seite auf das Polka-Symbol, prüfe den Titel und wähle Profil und Gruppe. Du kannst dabei eine Gruppe anlegen. Das aktive Profil bleibt unverändert.

Anleitungen für andere Browser findest du unter **Einstellungen → Hilfe → Polka in neuen Tabs öffnen**.

### Musik steuern

Starte einen Titel im Webplayer in einem anderen Tab. Wähle unter **Einstellungen → Musik** den Dienst und erlaube den Zugriff. Polka unterstützt Apple Music, YouTube Music, Yandex Music, Spotify und SoundCloud. Über den Dienstnamen im Titelbild wechselst du den Player oder schaltest die Steuerung aus.

Bewege die Maus über die Bedienelemente oder nutze die Tabulatortaste, um Titel, Dienst und Lautstärke einzublenden. Die Transparenz des geöffneten Bereichs lässt sich von 0 bis 100 % einstellen. Welche Tasten funktionieren, hängt vom Gerät und vom Webplayer ab. Änderungen am Player können die Steuerung beeinflussen. Sie funktioniert ohne Hub und steuert keine Apps auf anderen Geräten.

Wenn Chrome beim Beenden alle Websitedaten löscht, kannst du unter `chrome://settings/content/siteData` eine Ausnahme für den Musikdienst einrichten. Polka kopiert keine Cookies. Der Dienst kann eine erneute Anmeldung verlangen.

## Lesezeichen

### Import

Wähle **Neu ▾ → Lesezeichen importieren**. Erlaube der Erweiterung auf Nachfrage den Zugriff auf deine Lesezeichen. Alternativ kannst du eine HTML-Datei aus der Lesezeichenverwaltung öffnen. Wähle den Quellordner und die Zielgruppe und prüfe die Auswahl.

- Beziehe Unterordner ein. Wenn das Datum des letzten Aufrufs vorliegt, kannst du nach 30, 90, 180 oder 365 Tagen filtern. HTML-Dateien können dafür `LAST_VISIT` enthalten. Polka fordert keinen Zugriff auf den Browserverlauf an.
- Beim Vergleich von URLs ignoriert Polka Tracking-Parameter und die Reihenfolge der Abfrageparameter. Bei mehrfach vorhandenen neuen Links bevorzugt Polka den zuletzt geöffneten Eintrag, sofern das Datum bekannt ist.
- Den ursprünglichen Pfad siehst du beim Bearbeiten oder wenn du die Maus über den Link bewegst. Das Löschen in Polka lässt das Original im Browser bestehen.

### Mehrere Einträge verschieben oder löschen

Klicke auf das Symbol eines Links oder einer Gruppe, um den Eintrag auszuwählen oder abzuwählen. Mit **Strg+Klick** (Mac **⌘+Klick**) wählst du einzelne Links oder Gruppentitel aus. **Umschalt+Klick** erweitert die Auswahl auf einen Bereich sichtbarer Einträge. Ziehe die Auswahl in eine Gruppe oder auf ein Profil. Über **Verschieben** kannst du das Ziel auch direkt wählen. **Esc** hebt die Auswahl auf. Wenn du eine Gruppe löschst, entfernst du auch die durch Filter ausgeblendeten Links.

### Export

Wähle in Chrome oder Edge **Neu ▾ → In Browser-Lesezeichen exportieren**. Erlaube den Zugriff und wähle den Zielordner. Für jedes Profil entsteht ein Ordner mit Unterordnern für die Gruppen. Polka exportiert alle Linknamen und URLs, auch ausgeblendete Adressen. Plugin-Blöcke werden übersprungen.

- **Zusammenführen, vorhandene behalten** ist voreingestellt. Polka vergleicht URLs innerhalb des jeweiligen Gruppenordners.
- **Zusammenführen, Titel nach URL aktualisieren** übernimmt bei gleicher URL den Titel aus Polka.
- **Ordnerinhalt ersetzen** löscht nach einer zweiten Bestätigung **alle bisherigen Lesezeichen und Unterordner** im Zielordner, auch fremde Einträge. Nutze einen eigenen Ordner und sichere deine Lesezeichen vorher.

Der Export erfolgt einmalig. Dein Browser kann die Änderungen auf andere Geräte übertragen.

Im Beispiel legst du über **Neu ▾ → Neues Profil** das Profil „Reisen“ an. Wähle beim Import **Für jeden Ordner eine eigene Gruppe erstellen**. So entstehen die Gruppen „Karten“ und „Reiseführer“. Beim Export landen alle Profile im Ordner „Polka-Sicherung“.

![Neues Profil anlegen, Ordner als Gruppen importieren und alle Profile in die Browser-Lesezeichen exportieren](docs/bookmarks-de.gif)

## Suche

| Taste | Aktion |
| --- | --- |
| Alt+Umschalt+F | Polka mit aktivem Suchfeld öffnen (Mac Option+Umschalt+F). Unter `chrome://extensions/shortcuts` anpassbar. |
| `/` | Suchfeld aktivieren, wenn die Seite den Tastaturfokus hat. |
| `↑` / `↓` | Vorschlag auswählen. |
| Eingabetaste | Den ausgewählten Vorschlag oder die einzige passende URL öffnen. Bei keinem oder mehreren Treffern im Web suchen. |
| Strg+Enter | Mit **Gefundenes Lesezeichen mit Strg+Enter öffnen** den einzigen Treffer öffnen. Die Eingabetaste allein startet dann die Websuche. |
| Esc | Vorschläge schliessen. |

Der Pfeil im Suchfeld startet immer die Websuche. Bleibt der Fokus unter Windows in der Chrome-Adressleiste, wechsle mit **Strg+F6** zur Seite.

**Online-Vorschläge** aktivierst du für jede Suchmaschine einzeln. In der Erweiterung oder nach der Anmeldung am Hub wird die Eingabe dann ab zwei Zeichen an den Anbieter gesendet. Die lokale HTML-Seite schlägt passende Lesezeichen vor.

**Link-Vorschauen** sind anfangs deaktiviert. Nach dem Einschalten ruft Polka beim Verweilen mit der Maus nach 800 ms Metadaten und gegebenenfalls ein Bild ab. Die Verzögerung lässt sich auf 200 bis 5000 ms einstellen. Die Erweiterung fragt nach Zugriff auf HTTPS-Seiten. Offline oder bei blockierten Anfragen kann Polka lokale Informationen anzeigen. [Datenschutz und Netzwerkanfragen](PRIVACY.md)

## Sicherung

Polka speichert deine Sammlung im aktuellen Browser. **Erstelle eine Sicherung, bevor du den Ordner verschiebst, Websitedaten löschst oder zur Erweiterung wechselst.**

| Einstellungen → Daten & Sicherungen → JSON | Zweck |
| --- | --- |
| JSON-Sicherung speichern | Profile, Gruppen und Links in einer kompakten Datei sichern. |
| Aus JSON wiederherstellen | Eine Sammlung übertragen. Nach Bestätigung werden die aktuellen Daten ersetzt. |
| JSON automatisch speichern | In unterstützten Browsern die gewählte Datei nach Änderungen aktualisieren. |

### WebDAV in beide Richtungen

Die Erweiterung synchronisiert Profile, Titelbilder, Gruppen und Lesezeichen ohne Hub. Sprache, aktives Profil, Uhrzeit, Musik und Nutzungszähler bleiben lokal.

1. Sichere jeden Browser separat als JSON und trenne die automatische Dateispeicherung.
2. Erstelle in Nextcloud einen privaten Ordner. Ergänze die WebDAV-Adresse aus den Dateieinstellungen um den Ordnernamen, zum Beispiel `https://cloud.example/remote.php/dav/files/alex/Polka/`. Erstelle je Browser ein App-Passwort.
3. Öffne **Einstellungen → Daten und Sicherungen → WebDAV · Nextcloud**. Gib Ordneradresse, Benutzername und App-Passwort ein. Wähle **Verbinden und zusammenführen** und erlaube den Zugriff. Warte auf die Bestätigung und verbinde dann den zweiten Browser mit demselben Ordner.
4. Beim ersten Abgleich werden beide Sammlungen vereinigt. Alte Links können dadurch zurückkehren. Verwende bei Bedarf ein leeres Browserprofil. Bearbeite `polka-sync.json` nicht manuell. Erforderlich sind HTTPS, starke ETags und bedingte PUT-Anfragen.

Offline-Änderungen bleiben bis zum Abgleich lokal. Die sichtbare Seite prüft etwa jede Minute sowie bei Rückkehr und erneuter Verbindung. Bei gleichzeitiger Löschung und Bearbeitung bleibt die Änderung erhalten. Bei widersprüchlichen Lesezeichen bleiben beide Varianten, bei Profil- oder Gruppenfeldern gilt die Serverversion. Lade benötigte Sicherungen aus den letzten fünf gespeicherten Zuständen vor dem Trennen herunter. Beim Trennen werden die lokalen Verbindungsdaten und der Sicherungsverlauf gelöscht. Verwende einen vertrauenswürdigen Server mit Versionierung. [Datenschutz](PRIVACY.md)

JSON-Sicherungen enthalten Design, Profilfarben, Schriftgrößen, Begrüßung, Namen, Uhr, Transparenz des Players und gespeicherte Koordinaten. Bewahre die Datei privat auf. Kopiere verknüpfte Bilder auf jedem Gerät nach covers/ oder lade sie in Polka hoch, um sie in JSON einzubetten.

**Nextcloud und andere synchronisierte Ordner**. Lass die automatische Speicherung auf dem Hauptgerät aktiv. Sichere die lokalen Lesezeichen auf dem zweiten Gerät, warte auf die Synchronisierung und wähle **JSON schreibgeschützt verbinden**. Die Bestätigung ersetzt die lokale Sammlung. Polka prüft die Datei beim Öffnen, bei der Rückkehr zum Tab und alle 30 Sekunden, solange er sichtbar ist. Ein Profilwechsel unterbricht die Aktualisierung nicht. Lokale Änderungen pausieren den Abruf. Sichere sie separat, bevor du die Datei erneut verbindest.

**Vorhandene JSON-Datei verbinden** erlaubt Schreibzugriff. Nextcloud überträgt Änderungen mitunter verzögert. Es gibt keine automatische Zusammenführung. Verwende für jede gemeinsame Datei nur einen Browser mit Schreibzugriff.

**HTML herunterladen** erstellt eine persönliche Kopie mit deinen Lesezeichen. HTML und JSON können private URLs enthalten. Gib anderen für eine leere Installation das [offizielle Archiv](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip).

## Titelbilder

Klicke auf das Bildsymbol im Titelbild. Wähle eines von **42 Motiven, 22 aus der Schweiz und 20 aus Kanada** für alle Profile oder je ein eigenes Bild. Beim Profilwechsel blendet Polka zwischen den Bildern über, sofern der Browser dies unterstützt. Die Systemeinstellung für reduzierte Bewegung wird berücksichtigt.

Im Profil kannst du ein Symbol, ein Emoji und ein Titelbild auswählen. Über das Bildsymbol im Banner stellst du die Höhe für alle Profile ein. Jede Gruppe kann unabhängig vom Titelbild des Profils ein eigenes Bild aus einer der beiden Sammlungen verwenden.

Schütze eine Gruppe im Gruppenmenü mit einem eigenen Passwort von mindestens 4 Zeichen. Der Gruppenname bleibt sichtbar. Die Gruppe wird beim Profilwechsel, beim Neuladen oder nach fünf Minuten Inaktivität gesperrt. Suche und Export in Browser-Lesezeichen überspringen geschützte Links. In JSON, HTML und WebDAV bleiben sie verschlüsselt. Ältere Kopien können lesbare Links enthalten. Vergessene Passwörter lassen sich nicht wiederherstellen.

| Quelle | Inhalt der JSON-Datei |
| --- | --- |
| Galerie | Pfad zu einem mitgelieferten WebP-Bild. |
| Datei aus covers verwenden | Relativer Pfad wie `covers/mein-schnee.webp`. Kopiere das Bild auf jedes Gerät. |
| Eigenes Bild hochladen | Eingebettete Kopie des Bildes. Dadurch wächst die JSON-Datei. |

Für die lokale Seite oder die entpackte Erweiterung empfiehlt sich ein **WebP mit 1920 × 640 Pixeln** (3:1), möglichst unter 250 KB. Lass links Platz für die Begrüssung. Speichere das Bild in `covers/` neben `polka.html`. Verwende einen eigenen Dateinamen aus Kleinbuchstaben, Ziffern, Bindestrichen oder Unterstrichen. Lade die Erweiterung neu, wähle **Datei aus covers verwenden** und gib nur den Dateinamen ein. Behalte eigene Bilder beim Aktualisieren.

## Plugins

Wähle **Neu ▾ → Plugin-Block**. Verwende eine Vorlage oder importiere ein [JSON-Beispiel](polka/examples/). Lokale Listen funktionieren offline. Online-Blöcke aktualisieren sich nach deiner Freigabe im Hintergrund.

- **Nachrichten** unterstützen RSS, Atom und JSON Feed, etwa für Politik oder Finanzen. Füge die öffentliche HTTPS-Adresse eines Feeds ein oder ziehe den Link auf die Seite.
- **Aktien** zeigen für bis zu 20 Symbole Geldkurs, Briefkurs, letzten Kurs und Handelsvolumen, soweit der Anbieter diese Daten liefert.
- **Eigene Blöcke** können lokale Daten, vom Browser erreichbare Schnittstellen oder eine benannte Hub-Quelle nutzen. Bewahre geheime API-Schlüssel ausserhalb der Plugin-Dateien auf.

[Plugin-Anleitung und Datenformate](docs/PLUGINS.md)

## Polka Hub

**Polka Hub** ist ein optionaler Python-Dienst für Linux oder LXC. Alle fünf Minuten ruft er per SSH Messwerte von den ausgewählten Hosts ab. Ein kleines Skript auf jedem Host meldet CPU-Auslastung, Arbeitsspeicher, Speicherplatz und Laufzeit. Der Hub kann auch konfigurierte Feeds bereitstellen und Lesezugriff aus der Ferne ermöglichen.

[Hub unter Linux oder LXC installieren](hub/INSTALL.md) · [bootstrap-hub.sh herunterladen](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/bootstrap-hub.sh)

Ein grünes Häkchen unter **Einstellungen → Polka Hub** zeigt an, dass der Hub antwortet, auch ohne eingerichtete Hosts. Bewege die Maus über ein rotes Kreuz, um den Fehler zu sehen. Jeder Server hat einen eigenen Status. Halte die Verwaltung privat und nutze für entfernte Übersichten den [Lesezugriff per Token](docs/PLUGINS.md).

## Updates

Wenn eine neue Version verfügbar ist, zeigt **Was ist neu?** die Änderungen aller übersprungenen Versionen in deiner Sprache. **Alle Versionen** enthält die Einträge ab 0.1.0. Bereits installierte Änderungen kannst du offline nachlesen. Seit 0.1.32 merkt sich der Browser den Versionsstand. Du kannst einzelne Hinweise ausblenden oder Benachrichtigungen unabhängig von der täglichen Prüfung deaktivieren.

Polka sucht bei bestehender Internetverbindung einmal täglich nach Updates. Ein orangefarbenes **!** am Zahnrad weist auf eine neue Version hin. Die automatische Prüfung lässt sich abschalten. Eine manuelle Prüfung bleibt möglich.

Erstelle eine JSON-Sicherung, [lade das aktuelle Archiv herunter](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/polka.zip) und entpacke es in denselben Ordner. Bewahre deine eigenen Titelbilder auf. Lade die Erweiterung neu, ohne sie zu deinstallieren. [SHA-256-Prüfsummen](https://github.com/The-User-Of-The-Universe/polka/releases/latest/download/sha256sums.txt)

## Entwicklung

Die [Startseite](polka/) verwendet HTML, CSS und JavaScript. Node.js ab Version 22 dient zum Erstellen und Testen mit Playwright. Der Python-Dienst [Hub](hub/) läuft separat.

[Mitwirken](CONTRIBUTING.md) · [Release-Ablauf](docs/RELEASE.md) · [Datenschutz](PRIVACY.md) · [Änderungsprotokoll](CHANGELOG.md)

Für Polka wurde noch keine Open-Source-Lizenz gewählt. Bitte frage den Projektinhaber, bevor du den Code über bereits erteilte Rechte hinaus weitergibst oder veränderst.
