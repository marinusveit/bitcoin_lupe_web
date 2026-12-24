# Backlog bitcoin_lupe_web

Offene Blöcke, so beschrieben, dass eine neue Session ohne Rückfrage starten kann. Erledigte Blöcke löschen.

## Braucht Marinus (Entscheidungen)

- **Nullen-Hervorhebung vereinheitlichen?** MiningDemo, BlockDemo und KettenDemo markieren führende Nullen mit einer lokalen Klasse `.z` (fetter Farbtext, in KettenDemo rot bei ungültig); `global.css` hat `.nullen` (farbig hinterlegter Block, in HashHero). Eine Klasse für alle wäre weniger CSS, ändert aber die Optik einer der beiden Seiten. Umfang: 15 LOC.
- **HashHero-Suche in den Web Worker?** `HashHero.svelte` sucht die Nonce weiter im Hauptthread (jetzt über `mineText` mit Midstate, im Mittel 4096 Hashes). Die AGENTS-Regel verlangt den Worker; `HashHero.test.ts` erwartet das Ergebnis aber synchron nach dem Klick und jsdom hat keinen Worker. Für den Worker muss der Test auf `await` umgestellt werden (Teständerung, deshalb Freigabe). Umfang: 30 LOC plus Test.
- **Nur in Tests genutzte Lib-Funktionen behalten?** `retarget`, `difficulty`, `wif`, `negate` und fünf weitere in `src/lib` haben keinen Verwender außer ihren Tests (Liste: Simplify-Bericht 25.09.2026, Abschnitt D; `hammingDistanceHex` nutzen inzwischen HashDemo und LawinenDemo). Behalten, wenn `src/lib` als Fachbibliothek zur Bachelorarbeit gedacht ist.

- **Coinbase-Reife im Simulator: 100 Blöcke oder Spielwert?** Seit 21.10.2026 gilt 100 wie in Bitcoin (`coinbaseMaturity` in `src/lib/sim/presets.ts`). Folge: Der Haken „Unehrlich“ bleibt im Normalbetrieb rund 100 Blöcke gesperrt (bei 20 Ticks/s etwa 5 Minuten), die Sperre nennt den Block. (a) 100 lassen, Bitcoin-treu (Empfehlung); (b) Spielwert 10, passend zur Halbierung alle 20 Blöcke. Umfang (b): 1 Zeile plus Text in `docs/SIMULATOR.md`.

## Offen, braucht eine Teständerung (Stand 24.12.2026)

- `startDishonestAttack` baut die Meldung „Es läuft schon ein Angriff von …“ selbst, `attackBlocker` kennt denselben Fall mit eigenem Text. Ein gemeinsamer Text spart 5 Zeilen, ändert aber den Wortlaut, den `world.test.ts` (Abschnitt Haken „Unehrlich“) zweimal festhält. Umfang: 8 LOC plus 2 Testzeilen.
- `TxFormular.svelte` leitet „Deine 50 BTC stecken in einer Zahlung …“ selbst her, obwohl `buildPayment` den Sperrgrund je Betrag nennt. Den Sonderfall zu streichen spart 9 Zeilen, `Simulator.test.ts` hält den Satz aber fest, und er ist für Schüler verständlicher. Umfang: 10 LOC plus 1 Testzeile.

## Offen, gefunden im Review vom 24.12.2026

- Hashrate-Feld in `MinerListe.svelte`: Leere und negative Eingaben werden still übergangen, das Feld zeigt sie weiter an; Werte über 100 werden trotz `max="100"` übernommen. Bereich prüfen, Meldung zeigen, Feld zurücksetzen. Umfang: 15 LOC plus Test.

## Geprüft und verworfen am 24.12.2026 (nicht erneut vorschlagen)

- Billiger Änderungsschlüssel für den Blockgraphen in `Knotentafel.svelte`/`Kettenansicht.svelte`: gemessen kein Gewinn (Median 0,30 zu 0,30 ms je Tick), seit die Ansichten nur nach Ticks mit Ereignis neu rechnen.
- `verifyTx`: einziger Aufrufer ist TransaktionsDemo, die Funktion verschiebt 6 Zeilen und bringt mehr Code als sie spart.
- `checkHeaderPow`: einziger Aufrufer ist BlockDemo, dessen Prüfungen Meldungen je Eingabefeld sind und damit in die Oberfläche gehören.
- `ScriptStep.consumed`: ersetzt in SkriptDemo zwei Zeilen durch ein Feld, das jeder Opcode füllen müsste.
- `NetzwerkDemo.svelte` streichen: die Datei hat 5 Zeilen, der Umbau ändert für Besucher nichts.
- Dust-Regel im Simulator: Er kennt keine Weiterleitungsregel für kleine Beträge; TransaktionsDemo behält ihre Grenze von 546 Satoshi. Betragsregel und Münzauswahl teilen beide über `src/lib/payment.ts`.
