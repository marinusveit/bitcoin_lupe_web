# Backlog bitcoin_lupe_web

Offene Blöcke, so beschrieben, dass eine neue Session ohne Rückfrage starten kann. Erledigte Blöcke löschen.

## Braucht Marinus (Entscheidungen)

- **Nullen-Hervorhebung vereinheitlichen?** MiningDemo, BlockDemo und KettenDemo markieren führende Nullen mit einer lokalen Klasse `.z` (fetter Farbtext, in KettenDemo rot bei ungültig); `global.css` hat `.nullen` (farbig hinterlegter Block, in HashHero). Eine Klasse für alle wäre weniger CSS, ändert aber die Optik einer der beiden Seiten. Umfang: 15 LOC.
- **HashHero-Suche in den Web Worker?** `HashHero.svelte` sucht die Nonce weiter im Hauptthread (jetzt über `mineText` mit Midstate, im Mittel 4096 Hashes). Die AGENTS-Regel verlangt den Worker; `HashHero.test.ts` erwartet das Ergebnis aber synchron nach dem Klick und jsdom hat keinen Worker. Für den Worker muss der Test auf `await` umgestellt werden (Teständerung, deshalb Freigabe). Umfang: 30 LOC plus Test.
- **Nur in Tests genutzte Lib-Funktionen behalten?** `retarget`, `difficulty`, `wif`, `negate` und fünf weitere in `src/lib` haben keinen Verwender außer ihren Tests (Liste: Simplify-Bericht 25.09.2026, Abschnitt D; `hammingDistanceHex` nutzen inzwischen HashDemo und LawinenDemo). Behalten, wenn `src/lib` als Fachbibliothek zur Bachelorarbeit gedacht ist.

- **Coinbase-Reife im Simulator: 100 Blöcke oder Spielwert?** Seit 21.10.2026 gilt 100 wie in Bitcoin (`coinbaseMaturity` in `src/lib/sim/presets.ts`). Folge: Der Haken „Unehrlich“ bleibt im Normalbetrieb rund 100 Blöcke gesperrt (bei 20 Ticks/s etwa 5 Minuten), die Sperre nennt den Block. (a) 100 lassen, Bitcoin-treu (Empfehlung); (b) Spielwert 10, passend zur Halbierung alle 20 Blöcke. Umfang (b): 1 Zeile plus Text in `docs/SIMULATOR.md`.

## Offene Vorschläge aus dem Simplify-Lauf vom 21.10.2026 (nicht umgesetzt: Verhaltens- oder Texteingriff, oder Nutzen zu klein für einen Lauf)

- Simulator: zweiter Zähler `dataVersion`, der nur bei Ereignissen oder Mutationen steigt, damit Knotentafel, Kettenansicht und Kennzahlen nicht jeden Tick neu rechnen (gemessen etwa 1,3 ms UI je Tick, 90 % der Ticks ohne Ereignis). Braucht einen Test, dass stille Zustandsänderungen nur in Ticks mit Ereignis vorkommen. Umfang: 8 LOC plus Test.
- `Knotentafel.svelte`/`Kettenansicht.svelte`: Blockteil in ein eigenes `$derived` mit billigem Schlüssel (Tip, Blockanzahl), wie `Kettenuebersicht.svelte`. Umfang: 15 LOC.
- `mining-client.ts`: Worker-Fehler als `{ status: 'error', message }` statt Rejection, dann brauchen KettenDemo und MiningDemo keinen eigenen `.catch`. Umfang: 20 LOC.
- `buildPayment` nennt bei jeder Sperre „unbestätigte Beträge“; mit Coinbase-Reife könnte der Grund je Outpoint mitkommen (betrifft Meldungstexte, mit dem Block `buildPayment` oben bündeln). Umfang: 40 LOC.
- `attackBlocker` prüft auch den laufenden Angriff, `MinerListe.svelte` verliert `busyBy` (Texte bleiben wörtlich). Umfang: 15 LOC.
- `minerName(world, id)` in `components/sim/helpers.ts` für Knotentafel, Kettenübersicht und Kettenansicht. Umfang: 12 LOC.
- `mining.worker.ts`: `mine` und `mineText` teilen eine Abschnittsschleife. Umfang: 30 LOC umgebaut.
- `merkle.ts`: `proofFromLevels` exportieren, MerkleDemo rechnet Geschwister nicht selbst. Umfang: 15 LOC.
- Sim-Exporte ohne Verwender außerhalb ihrer Datei (`makeEmitter`, `linkLatency`, `broadcast`, `produceBlock`, `replayChain`, `goPrivate` u. a., Liste im Simplify-Bericht) auf modulintern stellen. Umfang: 20 Zeilen berührt.

## Offene Vorschläge aus dem Review vom 25.09.2026 (nicht umgesetzt, weil Verhaltens- oder Schnittstellenänderung)

- `buildPayment` in `src/lib/sim/tx.ts` mit Dust-Option und `parseBtcAmount` in `src/lib`, damit TransaktionsDemo und TxFormular dieselbe Regel nutzen (heute rundet TxFormular still). Seed-Tests in `world.test.ts` müssen grün bleiben. Umfang: 60 LOC.
- `verifyTx(utxos, tx)` in `src/lib/transaction.ts` (validateTx plus Skriptausführung je Input), TransaktionsDemo ruft nur noch auf. Umfang: 40 LOC.
- `checkHeaderPow(header)` in `src/lib/block.ts`, BlockDemo prüft Wertebereiche nicht mehr selbst. Umfang: 40 LOC.
- `ScriptStep.consumed` in `src/lib/script.ts`, damit SkriptDemo bei OP_EQUALVERIFY nicht den Vorschritt lesen muss. Umfang: 20 LOC.
- `NetzwerkDemo.svelte` streichen und in `07-netzwerk.mdx` direkt `Simulator compact` einbinden. Umfang: 10 LOC.
