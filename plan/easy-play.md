# Einfach losspielen

Fertig, wenn jemand ohne Vorwissen auf der Startseite in der ersten Minute etwas auslöst und danach in einem Satz sagen kann, was passiert ist. Unverändert bleiben: Fachlogik in `src/lib`, alle Kapitel und ihre Adressen, der freie Simulator, das Aussehen.

## Durchgang als Erstbesucher (22.12.2026, 390 px und 1280 px)

- **Startseite:** Der erste Kontakt ist ein Hashwert, nicht Geld. Man tippt etwas ein, sieht 64 Zeichen und weiß nicht, was das mit Bitcoin zu tun hat. „SHA-256“, „führende Null“ und „Miner“ stehen dort ohne Erklärung. Was man mit Bitcoin tun kann, steht nirgends.
- **Kapitel:** 1000 bis 2200 Wörter, auf dem Handy 8 bis 17 Bildschirme. Vor der ersten Demo liegen ein bis fünf Bildschirme Text. Kapitel 3 beginnt fast sofort mit der Kurvengleichung, Kapitel 8 mit Formeln, bevor klar ist, worum es geht.
- **Aufgaben in den Demos:** „Sag vorher“ steht direkt über der Auflösung, das Ergebnis ist also verraten. In Kapitel 4 und 7 stecken drei bis fünf Handlungen in einem Absatz.
- **Simulator:** Beim Laden sind rund 20 Bedienelemente und sieben Kennzahlen da. „Difficulty“, „Hashrate“, „Mempool“, „UTXO“ und „Genesis“ sind nicht erklärt. Nach „Start“ passiert auf der Karte zuerst nichts Sichtbares. Auf dem Handy liegt „Start“ unter der Karte und damit außerhalb des Bildes.

## Leitidee

Erst tun, dann verstehen, dann vertiefen. Jeder Schritt hat eine Handlung, eine sofort sichtbare Folge, einen Satz Erklärung und darunter „Genauer“ zum Aufklappen.

## Neuer Weg

1. **Startseite, vier Schritte:** 2 Bitcoin an Bob senden, selbst einen Block finden, dieselben Bitcoin noch einmal ausgeben (scheitert), das Kassenbuch fälschen (scheitert). Danach ein Satz, der alles zusammenfasst.
2. **Darunter:** was mit Bitcoin geht und was man wissen muss, dann die Kapitel als Fragen.
3. **Simulator, fünf Aufgaben:** Netz starten, Geld schicken, auf den Block warten, einen Miner stärker machen, Betrug mit 55 % der Rechenleistung. Es erscheint nur, was die Aufgabe braucht. „Frei“ zeigt alles wie bisher; Links mit `?szenario=` öffnen direkt den freien Modus.
4. **Kapitel:** oben die Frage und die Antwort in einfachen Worten, dazu ein Sprung zur ersten Demo. Aufgaben als kurze Schrittliste, Auflösung zugeklappt.

## Was bleibt, was in die Vertiefung wandert

- Bleibt: alle Demos, alle Kapiteltexte, alle Formeln.
- Aufklappbar: Kollisionen und die Größe von 2 hoch 256 (Kapitel 1), Kurvengleichung und Punktrechnung (Kapitel 3), Headerfelder, Target und der echte Genesis-Block (Kapitel 6), Rechnung zur Aufholjagd (Kapitel 8).
- Das Hash-Spiel der alten Startseite steht jetzt am Anfang von Kapitel 1.
- Die Grafik der Bausteine steht aufklappbar auf der Startseite.

## Vereinfachungen, die im Text stehen

- Startseite: keine Gebühr, kein Rückgeld, zwei Nullen statt rund zwanzig, ein Rechner statt vieler Miner, einfacher statt doppelter Hash.
- Simulator: Zeitschritte statt Minuten, wenige Knoten, Zahlung im Beispiel nach zwei Bestätigungen „sicher genug“.

## Einbettung

Alle internen Links und Bilder laufen über den Astro-`base` (`npx astro build --base /bitcoin/`). Bei `/` ist die Ausgabe wie bisher.
