# QuizMiez

[![Website](https://img.shields.io/badge/Website-QuizMiez-2f6654)](https://adamsmp92.github.io/QuizMiez/)

Ein kleiner digitaler Vokabelkasten für Deutschlernende. Die Wortlisten sind nach
Wortart und Thema sortiert und liegen als CSV-Dateien vor.

Hinweis: Die Wortlisten sind als Lernmaterial gedacht. Vollständigkeit,
fachliche Korrektheit und Fehlerfreiheit der Übersetzungen werden nicht
garantiert.

## Aktueller Umfang

Das Dictionary enthält aktuell 78 Vokabellisten mit insgesamt 4104 Einträgen:

| Wortart | Listen | Einträge |
| --- | ---: | ---: |
| Nomen mit Artikel | 26 | 2378 |
| Verben | 26 | 873 |
| Adjektive | 26 | 853 |
| Gesamt | 78 | 4104 |

## Themen

Alle Wortarten sind nach diesen Themen organisiert:

**Basis-Alltag**

| Thema | Nomen | Verben | Adjektive | Gesamt |
| --- | ---: | ---: | ---: | ---: |
| Haus | 167 | 40 | 40 | 247 |
| Essen | 100 | 40 | 40 | 180 |
| Familie | 100 | 40 | 40 | 180 |
| Kleidung | 100 | 20 | 20 | 140 |
| Koerper | 100 | 20 | 20 | 140 |
| Gesundheit | 100 | 20 | 20 | 140 |

**Handlungsfähigkeit**

| Thema | Nomen | Verben | Adjektive | Gesamt |
| --- | ---: | ---: | ---: | ---: |
| Arbeit | 100 | 40 | 40 | 180 |
| Bewerbung | 100 | 40 | 40 | 180 |
| Behoerden | 100 | 20 | 20 | 140 |
| Finanzen | 100 | 20 | 20 | 140 |
| Verkehr | 100 | 20 | 20 | 140 |
| Einkaufen | 100 | 20 | 20 | 140 |

**Ausdruck**

| Thema | Nomen | Verben | Adjektive | Gesamt |
| --- | ---: | ---: | ---: | ---: |
| Gefuehle | 25 | 23 | 23 | 71 |
| Charakter | 25 | 23 | 23 | 71 |
| Kommunikation | 20 | 20 | 20 | 60 |
| Zeit | 25 | 23 | 23 | 71 |
| Wetter | 25 | 23 | 23 | 71 |
| Meinung | 25 | 23 | 23 | 71 |

**Interessen**

| Thema | Nomen | Verben | Adjektive | Gesamt |
| --- | ---: | ---: | ---: | ---: |
| Sport | 100 | 40 | 40 | 180 |
| Urlaub | 100 | 40 | 40 | 180 |
| Hobbys | 100 | 20 | 20 | 140 |
| Medien | 100 | 20 | 20 | 140 |
| Natur | 100 | 20 | 20 | 140 |
| Technik | 140 | 60 | 60 | 260 |
| Stadt | 100 | 40 | 40 | 180 |

Zum Thema Technik gehören auch Werkzeuge, Kraftfahrzeuge, Baustellen, Elektrik
und Mechanik.

**Berufssprache**

| Thema | Nomen | Verben | Adjektive | Gesamt |
| --- | ---: | ---: | ---: | ---: |
| Berufssprache | 226 | 158 | 138 | 522 |

## Struktur

```text
generators/
  dict_Nomen_*.py
  dict_Verben_*.py
  dict_Adjektive_*.py
  generate_all.sh

csv-files/
  dict_Nomen_*.csv
  dict_Verben_*.csv
  dict_Adjektive_*.csv

test.py
pruefung.py
iphone_test.py
build_web_dictionary.py
pixi.toml
```

Die Python-Dateien in `generators/` sind die Quellen. Die CSV-Dateien in
`csv-files/` sind die eigentlichen Vokabellisten für den Test.

## CSV-Dateien neu erzeugen

```bash
pixi run generate
```

Der Task führt `generators/generate_all.sh` aus und erzeugt alle CSV-Dateien neu.
Das Skript nutzt normales `python`, wenn Pandas verfügbar ist, und fällt sonst
auf `pixi run python` zurück.

## CSV-Dateien prüfen

```bash
pixi run validate
```

Der Validator prüft die Dictionary-Dateien auf grobe Plausibilität:

- gültiges Namensschema wie `dict_Nomen_Haus.csv`
- passende Generator-Datei
- mindestens zwei Spalten
- leere Einträge
- doppelte Fragen oder doppelte Wortpaare
- Nomen mit `the ...` und `der/die/das ...`
- Verben mit `to ...`
- Mindestanzahl pro Liste

## Manueller LanguageTool-Check

```bash
pixi run language-check
```

Dieser Developer-Check nutzt das lokal installierte `languagetool` CLI und
schreibt einen Report nach `validation_reports/languagetool_report.md`.
Standardmäßig werden nur typo-nahe LanguageTool-Regeln ausgewertet, damit kurze
Wörterbuch-Einträge nicht zu viele Grammatik-False-Positives erzeugen.

Für einen vollständigen LanguageTool-Report:

```bash
pixi run python language_check.py --all-rules
```

## Vokabeltest starten

```bash
pixi run test
```

Das Testprogramm zeigt alle CSV-Dateien aus `csv-files/` an. Danach kann eine
Liste per Nummer ausgewählt und die Anzahl der abzufragenden Wörter festgelegt
werden.

`test.py` enthält außerdem die gemeinsame Logik zum Laden, Abfragen und Loggen
eines einzelnen Vokabeltests. Das Prüfungsprogramm nutzt diese Funktionen und
startet mehrere normale Testläufe nacheinander.

## Einfacher iPhone-Test

```bash
python3 iphone_test.py
```

`iphone_test.py` nutzt nur die Python-Standardbibliothek und ist als einfache
Variante für Python-Apps auf iPhone oder iPad gedacht. Dafür müssen nur
`iphone_test.py` und der Ordner `csv-files/` auf dem Gerät liegen.

## QuizMiez im Browser

[QuizMiez](https://adamsmp92.github.io/QuizMiez/) von Dr. Michael P. Adams
öffnet direkt eine Schreibrunde mit zehn Wörtern. Über **Runde anpassen**
lassen sich die Einstellungen und die Rundengröße für jede Übung getrennt wählen.

- **[Vokabelquiz](https://adamsmp92.github.io/QuizMiez/#vokabelquiz)** –
  Beim Zurückwechseln öffnet sich der zuletzt gewählte Unterreiter.
  - **[Schreiben](https://adamsmp92.github.io/QuizMiez/#schreiben)** –
    Übersetzung eintippen und mit Enter prüfen. Bei deutschen Nomen gehört der
    Artikel zur Antwort. Ein zweites Enter führt zur nächsten Frage.
  - **[Karteikarten](https://adamsmp92.github.io/QuizMiez/#karteikarten)** –
    Mit **9** die Karte umdrehen. Danach mit **1** („Nicht Gewusst“) oder **2**
    („Gewusst“) bewerten. Die nächste Karte erscheint automatisch. Nicht
    gewusste Karten lassen sich am Ende der Runde wiederholen.
- **[Grammatikquiz](https://adamsmp92.github.io/QuizMiez/#grammatikquiz)** –
  Neun Übungen mit anklickbaren Antworten. Bei bestimmten Artikeln gilt
  **1** für „der“, **2** für „die“ und **3** für „das“. Bei Lückentexten
  wählst du mit **1** bis **4** eine der vier Antworten.
- **[Deutschlandquiz](https://adamsmp92.github.io/QuizMiez/#deutschlandquiz)** –
  Eine von vier Antworten anklicken oder mit den Tasten 1 bis 4 auswählen.
  Nach jeder Antwort erscheinen die Lösung und eine kurze Erklärung.
  Mit **8** oder einem Klick auf **Quelle** links neben **Weiter** öffnest du
  die Quelle zur aktuellen Frage in einem neuen Tab. Die erste Runde zieht
  zehn Fragen aus dem gesamten Fragenpool.
  Unter **Runde anpassen** lassen sich eine einzelne Kategorie und die
  Anzahl der Fragen wählen.
- **[Rechenquiz](https://adamsmp92.github.io/QuizMiez/#rechenquiz)** –
  Plus, Minus, Multiplizieren oder Dividieren mit ganzen Zahlen oder Brüchen
  üben. Jede neue Runde enthält zufällig erzeugte Aufgaben.

Beim **Schreiben**, im **Grammatikquiz** und im **Rechenquiz** kannst du nach
einer falschen Antwort oder „Weiß nicht“ auf **Korrigieren** tippen. Dieselbe
Aufgabe öffnet sich wieder und deine Eingabe bleibt erhalten. Du kannst sie
mehrmals ändern. Nur die letzte Antwort vor **Weiter** oder **Auswertung**
zählt. Im Grammatikquiz und Rechenquiz geht das Korrigieren auch mit der **8**.

Im Grammatikquiz, Deutschlandquiz und Rechenquiz führt **9** nach der Antwort
zur nächsten Aufgabe und nach der letzten Antwort zur Auswertung.

In der **Auswertung** aller Übungen startet **8** eine neue Runde mit
den bisherigen Einstellungen. Mit **9** wiederholst du ausschließlich
falsch beantwortete Aufgaben oder nicht gewusste Karten. Bei einer fehlerfreien
Runde bleibt **9** ohne Funktion. Die Zifferntasten funktionieren auch mit
einer Fernbedienung, wenn der Fernseher die Ziffern an den Browser weitergibt.

Mit **Quiztöne** unter der Farbauswahl schaltest du den Ton für alle
Quizbereiche ein oder aus. Bei einer richtigen Antwort miaut die QuizMiez
fröhlich, bei einer falschen ein wenig traurig. Bei Karteikarten hörst du
das Miau beim Bewerten mit „Gewusst“ oder „Nicht Gewusst“. Der Browser
merkt sich die Einstellung, wenn er lokale Speicherung erlaubt.

Unter der Aufgabe stehen fünf Designfarben zur Wahl. Die Auswahl gilt für
alle vier Quizbereiche. Der Browser speichert sie lokal, sofern er
das Speichern erlaubt. Bei bis zu 20 Aufgaben zeigt der violette Balken die
aktuelle Frage an. Grün steht für richtige Antworten, Orange für Fehler.

Beim Schreiben und bei den Karteikarten sind auch Wortart und Sprachrichtung
wählbar. Beim Moduswechsel bleibt jede Runde bis zum Neuladen der Seite erhalten.
Am Ende lassen sich Fehler gezielt wiederholen.

### Grammatikquiz

Über die Reiter wechselst du zwischen neun Übungen. Der Stand jeder Übung
bleibt bis zum Neuladen erhalten. Bei **Bestimmte Artikel** wählst du wie im
bisherigen Artikelquiz ein Thema aus dem Wörterbuch. Bei den acht anderen
Übungen wählst du **Leicht**, **Mittel**, **Schwer** oder **Alle Stufen**.
Ein Wechsel des Themas oder der Stufe startet die aktuelle Übung neu.
Über **Runde anpassen** kannst du auch die Rundengröße festlegen.

| Übung | Beispiel |
| --- | --- |
| Bestimmte Artikel | ___ Schlüssel |
| Unbestimmte Artikel | Ich sehe ___ Hund. |
| Pluralbildung | Ein Apfel – zwei ___ |
| Verbkonjugation | Meine Schwester ___ jeden Morgen zur Schule. |
| Steigerung | gut – besser – am ___ |
| Gegensätze | Das Gegenteil von „heiß“ ist ___. |
| Rechtschreibung | Am liebsten fahre ich mit dem ___. |
| Präpositionen und Fälle | Das Buch liegt auf ___ Tisch. |
| Adjektivendungen | Das ist ein ___ Haus. |

Die [480 Lückentexte](docs/grammar/) verteilen sich auf 20 Aufgaben je
Übung und Stufe. Die Reihenfolge der Aufgaben und Antworten wird gemischt.
Nach der Auswahl erscheint die Lösung direkt in der Lücke mit einer kurzen
Erklärung darunter. Bei der Rechtschreibung gelten die Schreibweisen in
Deutschland, einschließlich Groß- und Kleinschreibung.

### Rechenquiz

Die erste Runde startet mit zehn Divisionen im Zahlenbereich bis 10.
Über **Runde anpassen** wählst du 1 bis 100 Aufgaben, die Schwierigkeit und
den Zahlenbereich bis 10, 20, 50, 100 oder 1.000. Die Grenze gilt für den
Betrag der vorgegebenen Zahlen bzw. Zähler. Ergebnisse dürfen größer sein.

| Stufe | Ganze Zahlen | Brüche |
| --- | --- | --- |
| Leicht | Zweite Zahl bis 10, keine negativen Ergebnisse | Gleiche Nenner bis 10, keine negativen Ergebnisse |
| Mittel | Beide Zahlen ab 2, negative Differenzen möglich | Verschiedene Nenner bis 12, negative Differenzen möglich |
| Schwer | Mindestens eine negative Zahl | Verschiedene Nenner bis 20 und mindestens ein negativer Bruch |

Beim Dividieren und bei allen Bruchaufgaben stehen Zähler und Nenner
übereinander. Für ganze Ergebnisse gibst du unten eine **1** ein. Mit **±**
wechselst du das Vorzeichen. **OK** oder **Enter** wechselt vom Zähler zum
leeren Nenner und prüft anschließend die Antwort. Mit **↑** und **↓**
wechselst du zwischen den Feldern. **9** ist während der Eingabe eine Ziffer
und führt nach der Bewertung zur nächsten Aufgabe oder zur Auswertung.

Gleichwertige Brüche wie 6/8 und 3/4 zählen als richtig. Du siehst nach
der Bewertung die gekürzte Lösung. Dezimalzahlen und Nenner mit dem Wert
null kannst du ohne Punktverlust korrigieren. Die Rechenarten und Zahlenarten
behalten ihren Zwischenstand, bis du die Rundeneinstellungen änderst oder
die Seite neu lädst.

### Deutschlandquiz

Das Deutschlandquiz umfasst **1.600 Fragen in 14 Kategorien**. Unter
**Runde anpassen** kannst du eine Kategorie auswählen oder alle mischen.

| Kategorie | Fragen |
|---|---:|
| [Bundesländer](docs/quiz/bundeslaender.json) | 160 |
| [Städte](docs/quiz/staedte.json) | 80 |
| [Flüsse](docs/quiz/fluesse.json) | 80 |
| [Persönlichkeiten](docs/quiz/persoenlichkeiten.json) | 120 |
| [Inseln](docs/quiz/inseln.json) | 80 |
| [Berge](docs/quiz/berge.json) | 80 |
| [Sehenswürdigkeiten](docs/quiz/sehenswuerdigkeiten.json) | 80 |
| [Deutsche Geschichte](docs/quiz/geschichte.json) | 180 |
| [Europäische Hauptstädte](docs/quiz/europaeische_hauptstaedte.json) | 80 |
| [Pflanzen und Blumen](docs/quiz/pflanzen_und_blumen.json) | 80 |
| [Politik](docs/quiz/politik.json) | 280 |
| [Gesellschaft und Alltag](docs/quiz/gesellschaft_und_alltag.json) | 120 |
| [Kultur und Traditionen](docs/quiz/kultur_und_traditionen.json) | 100 |
| [Europa und EU](docs/quiz/europa_und_eu.json) | 80 |

Unter **Deutsche Geschichte** findest du auch Fragen zum Alltag der Römer,
Kelten und Germanen, zu ihren Begegnungen und zu archäologischen Funden.

Die Kategorie **Europäische Hauptstädte** enthält 50 Fragen zu Ländern und
ihren Hauptstädten. Sie umfasst die [Mitglieder des Europarats](https://www.coe.int/de/web/portal/members-states)
einschließlich der Türkei und der drei Staaten des Südkaukasus sowie Belarus,
Kosovo, Russland und die Vatikanstadt.

Weitere 30 Fragen behandeln Einwohnerzahlen. Jede nennt das Bezugsjahr.
Die Zahlen beziehen sich auf das Stadtgebiet, bei London auf die Region
Greater London. Für Schätzfragen sind die Antwortmöglichkeiten gerundet.

Bei **Pflanzen und Blumen** geht es um Wildblumen, Bäume, Nutzpflanzen
und ihre Lebensräume. Welche Pflanzen wachsen im Wattenmeer und welche
blühen auf dem Brocken?

Bei **Politik** lernst du Grundrechte, Wahlen und die Aufgaben von Gemeinden,
Ländern und Bund kennen.
Die historischen Fragen reichen bis ins Jahr 1900 zurück. Du ordnest
Kanzler, Präsidenten, Minister und die Regierungschefs der Länder ihren
Parteien, Ämtern und Amtszeiten zu.

**Gesellschaft und Alltag** greift Situationen aus Schule, Beruf und Familie
auf. Wer hilft bei Erziehungsfragen? Wie vergleichst du Preise im Supermarkt?

Bei **Kultur und Traditionen** geht es um Feiertage, Religionen, regionale
Bräuche und Handwerk, vom Martinsumzug bis zum Blaudruck.

**Europa und EU** behandelt die europäische Einigung, die Aufgaben der
EU-Organe und praktische Fragen zum Reisen, Arbeiten und Bezahlen in Europa.

Einige Themen kommen auch im Einbürgerungstest vor. Für die gezielte
Prüfungsvorbereitung gibt es den
[offiziellen Fragenkatalog des BAMF](https://oet.bamf.de/ords/oetut/f?p=514:1).

Jede Frage hat eine Lösung (`answer`), drei falsche Antworten (`distractors`),
eine Erklärung (`explanation`) und eine Quelle (`source`). Die Website lädt die
Listen direkt aus `docs/quiz/` und mischt die Antwortmöglichkeiten für jede Runde neu.

### Entwicklung und Veröffentlichung

Die statische Web-App liegt in `docs/`. Beim Push auf `main` ersetzt der
Pages-Workflow `?v=local` in `index.html` und `app.js` durch die Commit-ID.
So lädt der Browser nach einem Update die passenden Skripte, Stile, Töne und Daten.

Mit diesem Befehl wird `docs/dictionary.json` aus den CSV-Dateien erzeugt.

```bash
python3 build_web_dictionary.py
```

Lokal testen:

```bash
python3 -m http.server 8000 -d docs
```

Dann `http://localhost:8000` im Browser öffnen.

Die Tests für die Trainingslogik und die Dateiversionen laufen mit Node.js ohne zusätzliche Pakete.

```bash
node --test --test-concurrency=1 tests/*.test.mjs
```

## Prüfungsprogramm starten

```bash
pixi run pruefung
```

Das Prüfungsprogramm fragt eine längere Serie über mehrere Themen hinweg ab,
zum Beispiel 200 bis 500 Wörter. Dabei verteilt es die Wörter auf mehrere
passende CSV-Listen und startet pro Liste einen normalen `test.py`-Lauf. Die
Einzellogs landen weiterhin in `training_log/`.

Zusätzlich schreibt das Prüfungsprogramm eine Gesamtauswertung nach
`pruefungs_log/<lauf>/`:

- `alle_antworten.csv`
- `falsch_beantwortet.csv`
- `statistik_themen.csv`
- `statistik_wortarten.csv`
- `einzellaeufe.csv`
- `zusammenfassung.txt`

Beispiele:

```bash
pixi run pruefung --count 300 --topics Haus,Essen,Familie
pixi run pruefung --count 200 --word-types Nomen,Verben --no-reverse
pixi run pruefung --count 150 --topics Arbeit,Bewerbung --reverse
```
