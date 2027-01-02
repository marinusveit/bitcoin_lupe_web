# Fremdreview Kapitel 9 und 10 (Astra medium, Codex-Privat, 02.01.2027)

Geprüfter Stand: 1f6ce50. Umgesetzt: 1 bis 13, 17, 18, 20 bis 23. Zu 19 stellt nur der Kommentar klar, dass
`receivingAddresses` für das Demokonto gilt, denn es gibt keinen anderen Aufrufer. Zu 11 nennt der Text die komprimierte
Darstellung nicht, das ist für Schüler ab 15 zu viel Detail. 14 bis 16 betreffen die Arbeit und stehen als k6b-01,
k6b-02 und k6a-05 in `../plan/AUFGABEN.md` A3.

## Bericht im Wortlaut

**Entscheidung zum Hard Fork:** Die Demo ist bei einer reinen Regellockerung korrekt. Die Aussage der Arbeit ist zu allgemein. Neue Knoten akzeptieren weiterhin die alte Kette und wechseln zurück, sobald diese mehr kumulierte Arbeit enthält. Dafür ist kein Softwarewechsel nötig. Bitcoin Cash verhinderte genau diesen Rückwechsel durch eine zusätzliche Regel. Der erste Fork-Block musste größer als 1 MB sein. [Bitcoin Developer Guide](https://developer.bitcoin.org/devguide/block_chain.html) · [Bitcoin-Cash-Spezifikation, REQ-3](https://github.com/bitcoincashorg/bitcoincash.org/blob/master/spec/uahf-technical-spec.md)

## A. Falsch oder irreführend im Web

1. **Hoch** · [10-updates-und-forks.mdx:7](../../src/content/kapitel/10-updates-und-forks.mdx:7) – „Sonst entstehen zwei Währungen“ widerspricht der eigenen Demo. Bereits die Blockfolge neu, alt, alt führt bei reiner Lockerung wieder zu einer gemeinsamen Kette. Vorschlag „Gelockerte Regeln können das Netz dauerhaft in zwei Währungen spalten.“

2. **Hoch** · [10-updates-und-forks.mdx:61](../../src/content/kapitel/10-updates-und-forks.mdx:61) – SegWit verlangt nicht generell eine Signatur. Bei P2WSH entscheidet das hinterlegte Skript, welche Bedingungen erfüllt sein müssen. Vorschlag „Die neuen Knoten prüfen zusätzlich die Ausgabebedingungen im Witness.“ [BIP 141](https://bips.dev/141/)

3. **Mittel** · [10-updates-und-forks.mdx:32](../../src/content/kapitel/10-updates-und-forks.mdx:32) – Die Auflösung verspricht bei zufälligen Blockfunden feste Ergebnisse. Auch bei 80 % können die neuen Hard-Fork-Miner zunächst zurückwechseln, bei 30 % vorübergehend vorne liegen. Vorschlag „Meistens“ und „auf Dauer“ ergänzen und ausdrücklich auf einzelne abweichende Versuche hinweisen.

4. **Mittel** · [10-updates-und-forks.mdx:42](../../src/content/kapitel/10-updates-und-forks.mdx:42) – Bitcoin Cash erscheint unmittelbar nach der Demo als Beispiel einer bloßen Lockerung. Seine zusätzliche Mindestgröße des Fork-Blocks erklärt gerade, warum die kleinere Kette unabhängig bleiben konnte. Vorschlag diese Besonderheit in einem Satz nennen. [UAHF-Spezifikation](https://github.com/bitcoincashorg/bitcoincash.org/blob/master/spec/uahf-technical-spec.md)

5. **Mittel** · [10-updates-und-forks.mdx:67–72](../../src/content/kapitel/10-updates-und-forks.mdx:67) – BIP 9 misst signalisierende Blöcke und keine Minerzahl oder garantierte Durchsetzung. Außerdem zählen nur entsprechend aktualisierte Knoten, und beim ursprünglichen BIP 9 hat die Fristprüfung Vorrang vor der Schwelle. Vorschlag „Die Knoten mit der neuen Software zählen die Signale je Abschnitt. Ist die Frist noch nicht abgelaufen, reichen 1916 Blöcke.“ [BIP 9](https://bips.dev/9/)

6. **Mittel** · [10-updates-und-forks.mdx:84](../../src/content/kapitel/10-updates-und-forks.mdx:84) – BIP 91 verlangte keine Zustimmung von 80 % der Miner und trat nicht sofort nach Erreichen der Schwelle in Kraft. Erforderlich waren mindestens 269 von 336 Blöcken mit Bit 4, anschließend ein weiterer Abschnitt von 336 Blöcken. BIP 148 galt nur bis zum Lock-in von SegWit. Vorschlag diese Bedingungen knapp ergänzen. [BIP 91](https://bips.dev/91/) · [BIP 148](https://bips.dev/148/)

7. **Mittel** · [09-wallets.mdx:7,37,43,130](../../src/content/kapitel/09-wallets.mdx:7) – Die wiederholte Zusage, zwölf Wörter allein genügten zur Wiederherstellung, ist bei verwendeter Passphrase falsch. Außerdem muss die neue Wallet die passenden Ableitungspfade unterstützen. Vorschlag bereits im Kurztext „Mit den Wörtern und deiner eventuellen Passphrase kann eine kompatible Wallet deine Schlüssel wiederherstellen.“ [BIP 39](https://bips.dev/39/) · [BIP 44](https://bips.dev/44/)

8. **Mittel** · [09-wallets.mdx:47](../../src/content/kapitel/09-wallets.mdx:47) – Eine vergessene Passphrase bedeutet nicht automatisch sofortigen Verlust. Eine noch zugängliche Wallet kann weiterhin über die Schlüssel verfügen. Vorschlag „Brauchst du später eine Wiederherstellung und hast die Passphrase vergessen, kommst du mit den Wörtern allein nicht mehr an dein Geld.“

9. **Niedrig** · [09-wallets.mdx:27](../../src/content/kapitel/09-wallets.mdx:27) – „Mindestens 128 Bit“ lässt die Obergrenze und zulässigen Zwischenstufen offen, Englisch ist keine zwingende Vorgabe. BIP 39 erlaubt 128 bis 256 Bit in 32-Bit-Schritten und damit 12, 15, 18, 21 oder 24 Wörter. Vorschlag die zulässigen Wortzahlen nennen und „hier auf Englisch“ schreiben. [BIP 39](https://bips.dev/39/)

10. **Niedrig** · [WalletDemo.svelte:115](../../src/components/WalletDemo.svelte:115) – „Ohne gültigen Merksatz gibt es keine Schlüssel“ macht die Prüfsumme zur technischen Voraussetzung der Seed-Berechnung. BIP 39 trennt die beiden Verfahren ausdrücklich. Vorschlag „Diese Demo lehnt den Merksatz wegen seiner falschen Prüfsumme ab.“ [BIP 39](https://bips.dev/39/)

## B. Abweichungen von der Arbeit

11. **Mittel** · [09-wallets.mdx:54–57,89–98](../../src/content/kapitel/09-wallets.mdx:54) – Die mathematische Vertiefung lässt wesentliche Eingabeformate und die Gültigkeitsbedingungen für Schlüssel weg. Die Arbeit nennt in [06a_Wallets.tex:60–70](BitcoinUnterDerLupe_Latex/wt-token-tag-chapters/txt/06a_Wallets.tex:60) unter anderem den festen HMAC-Schlüssel, die komprimierte Darstellung und ungültige Sonderfälle. Vorschlag mindestens den festen HMAC-Schlüssel ergänzen und die Formeln als vereinfachte Darstellung kennzeichnen. [BIP 32](https://bips.dev/32/)

12. **Mittel** · [10-updates-und-forks.mdx:61](../../src/content/kapitel/10-updates-und-forks.mdx:61) – Die Arbeit verwendet in [06b_Protokoll_Updates.tex:79](BitcoinUnterDerLupe_Latex/wt-token-tag-chapters/txt/06b_Protokoll_Updates.tex:79) korrekt „gültiger Witness“. Die Verkürzung zu „gültiger Signatur“ verursacht Befund 2. Vorschlag die Formulierung der Arbeit wiederherstellen.

13. **Niedrig** · [09-wallets.mdx:76](../../src/content/kapitel/09-wallets.mdx:76) – Die Arbeit unterscheidet verschachteltes und natives SegWit sowie Taproot mit einem einzelnen Schlüssel. Im Web bleibt unklar, warum es zwei SegWit-Nummern gibt. Vorschlag die drei konkreten Adressarten in der Vertiefung nennen. [BIP 49](https://bips.dev/49/) · [BIP 84](https://bips.dev/84/) · [BIP 86](https://bips.dev/86/)

Die abweichende Hard-Fork-Modellierung ist eine **fachlich berechtigte Korrektur** der Arbeit. Das ausdrücklich erklärte Testnetz der Wallet-Demo ist ebenfalls eine sinnvolle Abweichung.

## C. Mögliche Fehler in der Arbeit selbst

14. **Hoch** · [06b_Protokoll_Updates.tex:65](BitcoinUnterDerLupe_Latex/wt-token-tag-chapters/txt/06b_Protokoll_Updates.tex:65) – Unveränderte Regeln beider Gruppen garantieren keine dauerhafte Trennung. Bei einer reinen Lockerung kann die alte Kette für beide Gruppen gültig bleiben und mehr Arbeit sammeln. Vorschlag die dauerhafte Trennung an gegenseitige Unvereinbarkeit oder das Fortbestehen des stärkeren neuen Zweigs knüpfen.

15. **Mittel** · [06b_Protokoll_Updates.tex:114](BitcoinUnterDerLupe_Latex/wt-token-tag-chapters/txt/06b_Protokoll_Updates.tex:114) – „Sobald“ suggeriert unmittelbar einsetzende BIP-91-Durchsetzung. Die eigenen Zahlen in Zeile 116 zeigen zwischen Schwellenfenster und Aktivierung noch 336 Blöcke. Vorschlag den Warteabschnitt ausdrücklich nennen. [BIP 91](https://bips.dev/91/)

16. **Mittel** · [06a_Wallets.tex:26–38,56](BitcoinUnterDerLupe_Latex/wt-token-tag-chapters/txt/06a_Wallets.tex:26) – Die Grafik markiert die optionale Passphrase im Gegensatz zu den anderen geheimen Werten nicht rot. Das kann den Eindruck erwecken, sie dürfe veröffentlicht werden. Vorschlag die verwendete Passphrase ebenfalls als geheim kennzeichnen und die Verlustbehauptung wie in Befund 8 präzisieren.

## D. Code, Tests und Bedienung

17. **Mittel** · [09-wallets.mdx:43](../../src/content/kapitel/09-wallets.mdx:43) · [WalletDemo.svelte:96–115](../../src/components/WalletDemo.svelte:96) – Die zweite Aufgabe verlangt, sich eine Adresse zu merken, nachdem der vorherige Schritt sie meistens ausgeblendet hat. Bei erkannter falscher Prüfsumme gibt es keine angezeigte Adresse zum Vergleich. Vorschlag zuerst die ursprüngliche Adresse merken lassen, dann den Abschreibfehler auslösen.

18. **Mittel** · [WalletDemo.svelte:18–25,99–110](../../src/components/WalletDemo.svelte:18) – Die Webshop-Ansicht berechnet weiterhin alle privaten Schlüssel und blendet sie nur aus. Der zugehörige [Test:51–56](../../src/components/WalletDemo.test.ts:51) prüft ausschließlich die angezeigten Ersatztexte. Vorschlag die private Ableitung an die Eigentümeransicht binden und den öffentlichen Berechnungsweg getrennt testen. Beim öffentlichen Lehrbuchbeispiel ist das kein tatsächlicher Schlüsselverlust.

19. **Mittel** · [wallet.ts:55–60](../../src/lib/wallet.ts:55) – `receivingAddresses` beschriftet jedes übergebene Konto mit dem fest eingebauten Pfad des ersten Demokontos. Bei Übergabe des öffentlichen Schlüssels des zweiten Kontos entstehen passende Adressen mit falschen Pfadangaben. Vorschlag Kontopfad als Parameter mitgeben oder die Funktion ausdrücklich auf das Demokonto begrenzen.

20. **Mittel** · [ForkDemo.svelte:91–92,145](../../src/components/ForkDemo.svelte:91) – Die automatisch nach rechts scrollende Grafik hat keinen ausdrücklich fokussierbaren Scrollbereich. Bei längeren Ketten können Tastaturnutzer je nach Browser ältere Blöcke nicht erreichen. Vorschlag `tabindex="0"`, eine zugängliche Bezeichnung und sichtbaren Fokus ergänzen.

21. **Niedrig** · [ForkDemo.svelte:92,119–120](../../src/components/ForkDemo.svelte:92) – Die Grafikbeschreibung zählt unten alle erzeugten Blöcke, der Status nennt dagegen die Höhe einschließlich gemeinsamer Vorgänger. Nach der Soft-Fork-Folge alt, neu, neu, alt stehen unten zwei Kästchen, während der Status drei Blöcke meldet. Vorschlag ausdrücklich „Höhe der Kette“ und „unten erzeugte Blöcke“ unterscheiden.

22. **Niedrig** · [WalletDemo.test.ts:40–48](../../src/components/WalletDemo.test.ts:40) – Der Passphrasentest würde auch bei vollständig verschwundenen Adressen bestehen, weil `some()` auf einer leeren Liste `false` liefert. Vorschlag vor dem Vergleich die Länge drei verlangen und nach dem Zurücksetzen zusätzlich Eingabefeld, Ansicht und Fehlerzähler prüfen.

23. **Niedrig** · [ForkDemo.test.ts:40–49](../../src/components/ForkDemo.test.ts:40) – Der Reglertest beweist lediglich das Leeren der Grafik. Eine Simulation, die trotz 30-%-Anzeige weiter mit 80 % arbeitet, bestünde ihn ebenfalls. Vorschlag denselben festgelegten Zufallswert zwischen beiden Schwellen vor und nach der Änderung verwenden und die Minergruppe prüfen.

## Geprüft und für richtig befunden

- **Wallet-Grundlagen:** 128 + 4 = 132 Bit, zwölf 11-Bit-Gruppen, 2048 Wörter, Index 96 für `army`, 512-Bit-Seed, 2048 PBKDF2-Runden und die Prüfsummenwahrscheinlichkeit von ungefähr 1/16 beim zufälligen Wortfehler.
- **Schlüsselbaum:** Die dargestellten normalen Ableitungsformeln im regulären Gültigkeitsbereich, die Trennung von Chain Code und Schlüssel, die gehärteten Ebenen, die fünf BIP-44-Pfadbestandteile sowie das Gap Limit von 20 Empfangsadressen. [BIP 32](https://bips.dev/32/) · [BIP 39](https://bips.dev/39/) · [BIP 43](https://bips.dev/43/) · [BIP 44](https://bips.dev/44/)
- **Wallet-Code:** Testnetzpfad `m/44'/1'/0'/0/i`, Testnetz-Versionsbytes, öffentliche Adressableitung, relative Ableitung aus dem Kontoschlüssel und die unveränderte Mainnet-Voreinstellung in [keys.ts:130–136](../../src/lib/keys.ts:130). Die BIP-32-Testvektoren stimmen mit der Spezifikation überein.
- **Fork-Modell:** Zuordnung der strengen und lockeren Gruppe, Gleichstand, Rückwechsel erst bei mehr Arbeit, erneute Abzweigungen und Zählung verwaister Blöcke. Unter den ausdrücklich angegebenen Modellannahmen ist [fork.ts](../../src/lib/fork.ts) konsistent.
- **Zahlen und Aktivierung:** 12,5 und 50 Minuten, 100.800 Minuten beziehungsweise zehn Wochen, die Schwellen 1916/2016 und 1815/2016, beide Startzeiten und Fristen sowie die Aktivierungshöhen 481.824 und 709.632 stimmen. Die archivierten [Blockdaten](BitcoinUnterDerLupe_Latex/wt-token-tag-chapters/quellen/blockstream2017.txt) habe ich unabhängig ausgezählt. Die Ergebnisse sind 284/336, 1440/2016 und 2016/2016. [BIP 9](https://bips.dev/9/) · [BIP 141](https://bips.dev/141/) · [BIP 341](https://bips.dev/341/)
- **Übersicht:** Die neuen Kapitelnummern, Zielpfade, Verbindungen und SVG-Abmessungen in [Bausteine.astro](../../src/components/Bausteine.astro) sind im Quelltext konsistent.

Reines Lesereview durchgeführt. Keine Dateien geändert, keine Commits, keine Testsuite und keinen Build gestartet. Die Bedienungsbefunde beruhen auf statischer Prüfung, ohne Browserlauf.
