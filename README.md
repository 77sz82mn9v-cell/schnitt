# SCHNITT · Schnittmuster-Archiv

Ein privates Schnittmuster-Archiv im Stil eines Modemagazins, als App für den Home-Bildschirm (Web-App über GitHub Pages).

**Adresse:** https://77sz82mn9v-cell.github.io/schnitt/

Die Seite ist für Suchmaschinen gesperrt (`noindex`). Trotzdem gilt: Wer den Link oder dieses Repo kennt, kann alles lesen, auch die Maße. Das ist so gewollt (entschieden am 22.12.2026).

## Auf dem iPhone installieren

1. Die Adresse oben in **Safari** öffnen.
2. Auf **Teilen** tippen. Je nach iOS-Version liegt Teilen hinter dem Knopf **„…“**.
3. **„Zum Home-Bildschirm“** wählen, dann **„Hinzufügen“**.

Danach öffnet sich SCHNITT wie eine eigene App, mit eigenem Icon und ohne Safari-Leisten. Nach dem ersten Öffnen funktioniert sie auch ohne Internet.

Die App auf dem Home-Bildschirm hat **eigenen Speicher**. Haken, die du vorher in Safari gesetzt hast, sind dort nicht drin. Am besten zuerst installieren und dann in der App abhaken.

## Was die App kann

- **Übersicht** mit Suche und Filtern (Art, In Arbeit, Fertig). Jedes Teil öffnet eine eigene Seite.
- **Ansehen vor Herunterladen:** PDFs und Bilder öffnen sich in der App. „Herunterladen“ öffnet auf dem iPhone das Teilen-Menü („In Dateien sichern“, „Drucken“ …) und lädt am Computer direkt herunter.
- **Nähstatus** (Geplant → Papierschnitt fertig → Zugeschnitten → Am Nähen → Fertig) mit Datum.
- **Material-Checkliste** pro Teil.
- **Frühere Fassungen:** Ersetzte Dateien bleiben abrufbar.
- **Wissen:** Erklärbilder zum Nachschlagen.
- **Meine Maße** und, pro Teil, die **Passform** (Körpermaß + Weite = fertiges Maß).
- **Bild ändern:** eigenes Foto statt der Illustration.
- **Offline:** App, Schnitte und Bilder liegen nach dem ersten Öffnen auf dem Gerät.

Nähstatus, Material-Haken und eigene Fotos speichert **nur das jeweilige Gerät**: `localStorage` und `IndexedDB`, nicht im Repo. Alles andere steht in `data.json` und kommt über dieses Repo.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `index.html`, `app.css`, `app.js` | die App |
| `data.json` | alle Inhalte: `pieces`, `wissen`, `masse` |
| `files/<id>/` | Schnittmuster-Dateien pro Teil (PDF, PNG) |
| `img/` | Titelbilder der Teile |
| `wissen/` | Erklärbilder |
| `sw.js` | Offline-Speicher (Service Worker) |
| `manifest.webmanifest`, `icons/` | Name, Icon und Startverhalten der App |
| `lib/` | PDF-Ansicht (pdf.js 3.11.174, Apache-2.0, siehe `lib/PDFJS_LICENSE.txt`) |
| `fonts/` | Bodoni Moda und Jost (SIL Open Font License, siehe `fonts/OFL-*.txt`) |

## Pflege durch Claude

Änderungswünsche kommen über den Chat. Ein Chat mit Zugriff auf dieses Repo setzt sie um und pusht auf `main`. GitHub Pages baut die Seite dann in ein bis zwei Minuten neu. Die App holt neue Inhalte beim Öffnen und wenn sie aus dem Hintergrund zurückkommt (höchstens einmal pro Minute).

### Neues Teil eintragen

1. Dateien nach `files/<id>/` legen. `<id>` besteht nur aus Kleinbuchstaben, Ziffern und `-`, zum Beispiel `longsleeve`.
2. Ein Titelbild als `img/<id>.jpg` ablegen (Hochformat 4:5, etwa 1200 × 1500).
3. In `data.json` unter `pieces` einen Eintrag ergänzen. `nr` ist die nächste freie Nummer.
4. Lokal testen, committen, auf `main` pushen.

### Datei ersetzen (neue Fassung)

**Nie eine vorhandene Datei überschreiben.** Die App speichert Dateien offline unter ihrem Pfad und lädt einen bekannten Pfad nicht neu. Darum so vorgehen:

1. Die neue Datei unter neuem Pfad ablegen, zum Beispiel `files/<id>/f2/Name_A4.pdf`.
2. In `older` einen Eintrag anlegen: `{rev, date, change, files}`. Dabei sind `rev`, `date` und `change` die der alten Fassung und `files` die ersetzten alten Dateien.
3. In `files` den neuen Pfad eintragen, `rev` um 1 erhöhen, `change` (was ist neu) und `date` setzen.
4. Alte Dateien nie löschen. Sie bleiben unter „Frühere Fassungen“.

Bei neuen Titelbildern gilt dasselbe: neuer Dateiname statt Überschreiben.

### Felder eines Teils (`pieces`)

| Feld | Bedeutung |
|---|---|
| `id` | eindeutig, `a-z0-9-` |
| `nr` | laufende Nummer (die Übersicht sortiert absteigend) |
| `section` | `archiv` (Schnitt) oder `werkzeug` (unten im schwarzen Band, z. B. Testdruck) |
| `kind` | Art, z. B. `Tasche`, `Longsleeve`; daraus entstehen die Filter |
| `title`, `date` (`JJJJ-MM-TT`), `summary` | Titel, Datum, Kurztext |
| `facts` | Liste kurzer Eckdaten |
| `fit` | **Pflicht:** worauf der Schnitt beruht, z. B. „Ohne Körpermaße · Größe selbst gewählt“ oder „Nach deinen Maßen vom …“ |
| `image`, `imageNote` | Titelbild-Pfad und Hinweis (z. B. „Illustration“) |
| `files` | `[{label, note, src, name}]`. Die erste Datei bekommt den schwarzen „Ansehen“-Knopf, `name` ist der Download-Name |
| `rev`, `change`, `older` | Fassungen, siehe oben |
| `material` | `[{id, group, text, note}]`; `id` ist `a-z0-9-` und bleibt fest, weil die Haken daran hängen |
| `ease`, `easeNote` | Passform: `[{label, body, plus, done}]` in cm, also Körpermaß, Weite und fertiges Maß |

### Wissen (`wissen`)

`{id, nr, title, short, text, image, name}`: `image` ist der Pfad in `wissen/`, `name` der Download-Name, `short` das Wort in der Übersicht.

### Maße (`masse`)

`[{date, note, values: [{label, how, cm}]}]`, das neueste Datum steht oben.

**Nur echte, selbst gemessene Maße eintragen.** Gemessen wird mit Messanleitung, wenn das erste Kleidungsstück ansteht. Nie Standard-, Tabellen- oder geschätzte Maße eintragen. Bis dahin bleibt `masse` absichtlich leer.

### Technik-Hinweise

- **Updates kommen ohne Neuinstallieren:** Neue Inhalte erscheinen beim Öffnen oder Zurückwechseln. Neue App-Funktionen erscheinen, wenn die App einmal ganz geschlossen und neu geöffnet wird.
- **Gespeichertes nie umbenennen:** Der `localStorage`-Schlüssel `schnitt.progress.v1` (Nähstatus und Haken), die IndexedDB `schnitt` mit dem Speicher `photos` (eigene Fotos) und die `id`s von Teilen und Material-Punkten müssen gleich bleiben. Sonst sind Haken und Fotos nach einem Update weg.
- Icon und Name übernimmt das iPhone nur beim Hinzufügen zum Home-Bildschirm. Wer sie ändert, muss das vorher sagen: Für das neue Icon muss die App neu hinzugefügt werden, und beim Löschen können die Daten auf dem Gerät verloren gehen.
- Wenn sich etwas in `lib/`, `fonts/` oder `icons/` ändert, in `sw.js` die Nummer in `SHELL_CACHE` hochzählen.
- `index.html`, `app.css`, `app.js` und `data.json` holt die App immer zuerst aus dem Netz. Änderungen daran brauchen keine neue Nummer.
- Lokal testen mit einem beliebigen statischen Server, der das Repo unter `/schnitt/` ausliefert. Der Offline-Speicher läuft nur unter `https` oder `localhost`.
