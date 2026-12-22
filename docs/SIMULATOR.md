# Netzwerk-Simulator: Spezifikation

Ziel: Schüler sehen ein kleines Bitcoin-Netzwerk arbeiten. Wallets senden Coins, Transaktionen
verbreiten sich über das Peer-to-Peer-Netz, Miner konkurrieren, Blöcke verbreiten sich, Ketten
gabeln sich und finden wieder zusammen, Guthaben ändern sich. Zwei Lehrszenarien kommen dazu:
gleichzeitiger Blockfund (Fork) und Double Spend mit Mehrheit der Rechenleistung (51 %).

## Aufteilung
- `src/lib/sim/` Engine, framework-frei, deterministisch (seedbarer Zufall), tickbasiert, mit Vitest-Tests.
- `src/components/sim/` Svelte-5-Oberfläche (SVG), eingebunden auf `src/pages/simulator.astro` mit `client:only="svelte"`.

## Modell (Engine)
- **World**: `tick`, `nodes`, `links`, `messagesInFlight`, `log`, `params`, `rng`.
- **Knoten** `{ id, name, kind: 'wallet' | 'full' | 'miner', peers: id[], pos: {x,y} }`.
  - *Wallet*: hängt an genau einem Full Node oder Miner (`via`), besitzt eine Adresse (Label, z. B. `alice`),
    Guthaben = Summe der UTXOs auf diese Adresse in der besten Kette ihres Knotens. Kennt bestätigte
    und unbestätigte Beträge getrennt.
  - *Full Node*: `mempool: Map<txid, Tx>`, `blocks: Map<hash, Block>`, `tip: hash`, UTXO-Menge der besten
    Kette (bei Toy-Größe nach jeder Kettenänderung ab Genesis neu berechnen ist erlaubt), validiert
    Transaktionen und Blöcke nach den vereinfachten Regeln unten, leitet Neues an alle Peers außer dem
    Absender weiter.
  - *Miner*: Full Node plus `hashrate: number`, `dishonest: boolean`, `privateChain` (nur bei dishonest).
- **Links** `{ a, b, latencyTicks }`; Nachrichten `{ kind: 'tx' | 'block', payload, from, to, arrivesAt }`.
- **Transaktion**: vereinfachtes UTXO-Modell aus `src/lib/transaction.ts`, sobald vorhanden; bis dahin eigenes
  Minimalmodell mit gleichen Feldern (`inputs[{txid, vout}]`, `outputs[{value, address}]`). `txid` = sha256d der
  kanonischen JSON-Serialisierung (via `@noble/hashes`), angezeigt mit umgedrehter Byte-Reihenfolge wie bei
  Bitcoin; die Merkle-Wurzel rechnet `src/lib/merkle.ts` (dieselbe Konvention wie Kapitel 2). Gebühr = Inputs minus Outputs. Coinbase hat keinen Input.
- **Block** `{ height, prevHash, txs, merkleRoot, nonce, minerId, timestampTick, hash }`. `hash` = sha256d über
  `prevHash|merkleRoot|nonce|height`. Beim Fund sucht der Miner tatsächlich eine Nonce, deren Hash die
  Anzeige-Schwierigkeit erfüllt (Standard 12 führende Nullbits, damit sichtbar Nullen vorne stehen und die
  Suche unter 10 ms bleibt). Die *Zeit* bis zum Fund kommt nicht aus dieser Suche, sondern aus dem Zufall unten.
- **Mining-Zufall**: je Tick und Miner Bernoulli mit
  `p = hashrate / params.difficulty`; `params.difficulty` wird alle `retargetInterval` Blöcke (Standard 10) so
  angepasst, dass im Mittel alle `targetBlockTicks` (Standard 60) ein Block entsteht: neue Difficulty =
  alte × (tatsächliche Ticks / erwartete Ticks)⁻¹, begrenzt auf Faktor 4 wie in Bitcoin.
- **Blockbelohnung**: `subsidy(height)` = 50 BTC halbiert alle `halvingInterval` Blöcke (Standard 20, damit man
  es im Unterricht erlebt), plus Gebühren. Maximal `maxTxPerBlock` (Standard 5) Transaktionen, nach Gebühr sortiert.
- **Konsens**: beste Kette = größte kumulierte Arbeit (bei gleicher Difficulty = Höhe), Gleichstand: zuerst
  gesehen gewinnt. Bei Kettenwechsel (Reorganisation) wandern Transaktionen verwaister Blöcke zurück in den
  Mempool, sofern sie in der neuen Kette noch gültig sind; geprüft wird in Blockreihenfolge gegen eine
  Arbeitskopie der UTXO-Menge, deshalb kann der Mempool danach Ketten enthalten (Kind gibt Rückgeld des Elternteils aus).
- **Validierung** (deutsche Fehlermeldungen): Tx: alle Inputs sind unverbrauchte UTXOs der besten Kette und
  nicht schon im Mempool ausgegeben, Summe Outputs ≤ Summe Inputs, Werte > 0. Block: prevHash bekannt,
  erste Tx ist Coinbase mit Wert ≤ subsidy + Gebühren, alle weiteren Tx gültig gegen die UTXO-Menge an dieser
  Stelle der Kette, Hash erfüllt Anzeige-Schwierigkeit, Merkle-Root stimmt.
- **Coinbase-Reife**: Outputs einer Coinbase aus Block `h` sind erst in einem Block der Höhe `h + coinbaseMaturity`
  (Standard 100 wie in Bitcoin Core, `COINBASE_MATURITY`) oder später ausgebbar; für den Mempool zählt die Höhe des
  nächsten Blocks (Tip + 1). Fehlermeldung: „Input … stammt aus der Coinbase von Block h und ist erst ab Block
  h + 100 ausgebbar“. Die Anfangsguthaben im Genesis-Block sind davon ausgenommen. Die UTXO-Menge merkt sich dafür
  bei Coinbase-Outputs die Blockhöhe. Zahlungen (`buildPayment`), `spendableBalance` und `attackBudget` zählen
  unreife Outputs nicht mit.
- **Angreifer-Modus**: ein Miner mit `dishonest = true` erhält eine Ziel-Transaktion (Double Spend): Er sendet
  öffentlich `Angreifer → Opfer`, mined privat ab dem Block davor eine Kette mit `Angreifer → Angreifer`, ohne
  seine Blöcke zu senden. Sobald seine private Kette länger ist als die öffentliche, sendet er alle Blöcke auf
  einmal; ehrliche Knoten reorganisieren. Die Engine meldet je Tick den Vorsprung (`z`) und ob der Angriff
  gelungen ist. Liegt die private Kette `attackGiveUpDeficit` (Standard 6) Blöcke oder mehr zurück, gibt der
  Angreifer auf (gleiche Regel wie `simulateRace` in `nakamoto.ts`: Aufgabe bei Rückstand ≥ Schwelle). Veröffentlicht wird erst, wenn die öffentliche Zahlung in der Sicht des Angreifers
  `attackConfirmations` (Standard 2) Bestätigungen hat; Kennzahl und Protokoll nennen den Wartegrund
  („läuft, Vorsprung 3 Blöcke, wartet, bis die Zahlung an Bob 2 Bestätigungen hat (aus seiner Sicht jetzt 0)“, `attackWaitText`;
  Vorsprung 0 heißt „Gleichstand“, `leadText`). Beim Veröffentlichen merkt sich die Engine die Bestätigungen aus
  Sicht des Opfers (`attack.victimConfAtRelease`); die Meldung „Angriff gelungen“ und Bobs Tafel nennen sie.
- **Haken „Unehrlich“** (`startDishonestAttack`): startet einen Double Spend gegen Bob mit `attackBudget`
  (bestätigtes, ausgebbares und nicht im Mempool gebundenes Guthaben des Miners minus Gebühr, höchstens der Betrag
  aus dem Preset `attack`, 10 BTC). Ohne Guthaben ist der Haken gesperrt, daneben steht „braucht Guthaben: erst einen
  Block finden“; hat der Miner nur unreife Blockbelohnungen, steht dort „braucht Guthaben: Blockbelohnung ab Block h
  ausgebbar“ (`attackBlocker`). Läuft schon ein Angriff (Status `running` oder `released`, z. B. im Szenario Double Spend), startet
  kein zweiter; der Haken des Angreifers ist gesetzt, die anderen sind gesperrt mit „es läuft schon ein Angriff von
  M3“. Haken abwählen beendet das Zurückhalten (`setDishonest(…, false)`); eine private Kette, die schon vorn liegt, wird dabei noch veröffentlicht. Ein unehrlicher Miner ohne Angriff
  (`setDishonest(…, true)`) bleibt in der Engine möglich, verhält sich aber wie ein ehrlicher, weil er ohne
  Wartebedingung sofort veröffentlicht; die Oberfläche bietet ihn deshalb nicht an.
- **API**: `createWorld(preset, seed)`, `step(world)` (ein Tick, mutiert und liefert Ereignisse), `sendTransaction(world,
  fromWallet, toWallet, amount)`, `addMiner` (fortlaufende ID über `world.nextMinerNo`, nie wiederverwendet; Platz
  mit mindestens 100 Einheiten Abstand zu allen Knoten), `removeNode`, `setHashrate`, `setDishonest`, `startDoubleSpend(world,
  attackerMinerId, victimWalletId, amount)`, `bestChain(node)`, `balances(node)`, `stats(world)`.
- **Presets**: `normal` (3 Wallets Alice 50 / Bob 20 / Carol 10 in der Genesis, 4 Full Nodes im Ring mit Querverbindung,
  3 Miner mit Hashrate 3/2/1), `fork` (zwei Miner mit gleicher Hashrate, hohe Latenz zwischen zwei Netzhälften),
  `attack` (Angreifer mit 55 % der Hashrate, Opfer Bob).
- **Ereignisse** (für Log und Animation): `{ tick, kind, text, nodeId?, txid?, blockHash? }` mit deutschen Texten wie
  „Alice sendet 2 BTC an Bob“, „Knoten 3 nimmt Transaktion a1b2… in den Mempool“, „Miner M1 findet Block 7 (0000f3…)“,
  „Knoten 2 wechselt auf längere Kette (Reorganisation, 1 Block verworfen)“.

### Tests (Vitest, deterministisch über Seed)
- Genesis: Guthaben Alice 50, Bob 20, Carol 10 auf jedem Knoten.
- Nach `sendTransaction(Alice→Bob 5)` und genug Ticks: Tx in jedem Mempool genau einmal, Bob unbestätigt +5.
- Ein Miner, Difficulty klein: nach 500 Ticks Höhe ≥ 3, Coinbase-Guthaben des Miners = Summe der Subsidies.
- Zwei Miner, erzwungener gleichzeitiger Fund (Test-Hook `forceBlock(minerId)` im selben Tick): Knoten sehen zwei
  Tipps gleicher Höhe; nach einem weiteren Block haben alle Knoten denselben Tip.
- Double-Spend-Test: Angreifer 60 % Hashrate, nach genügend Ticks ist die Opfer-Tx aus der besten Kette
  verschwunden und das Ereignis „Angriff gelungen“ geloggt; mit 30 % Hashrate und 2000 Ticks misslingt er in der Regel
  (Test mit festem Seed, der das zeigt).
- Retarget: mit Hashrate 6 und Zielintervall 60 liegt der Mittelwert der Blockabstände über 200 Blöcke zwischen 40 und 80 Ticks.
- Halving: Coinbase in Block 20 = 25 BTC.
- Coinbase-Reife: die Belohnung aus Block 1 ist im Mempool erst angenommen, wenn der Tip Höhe 100 hat (nächster
  Block 101); ein Block 100, der sie ausgibt, ist ungültig; `attackBudget` ist bis dahin 0. Genesis-Guthaben sind sofort ausgebbar.
- Aufgabe des Angreifers: bei Rückstand von genau `attackGiveUpDeficit` Blöcken gibt er auf.

## Geführter Einstieg (`guided`)
- `simulator.astro` startet mit Aufgaben (`Aufgaben.svelte`), Schalter „Mit Aufgaben“ / „Frei, mit allen Reglern“. Ein Link mit
  `?szenario=` öffnet direkt den freien Modus. Ohne `guided` (Tests, Kapitel 7) ändert sich nichts.
- Fünf Aufgaben: Netz starten, Geld schicken, auf den Block warten, M3 stärker machen, Betrug mit 55 %. Wann eine Aufgabe
  erledigt ist, entscheidet nur `aufgabeErledigt` in `aufgaben.ts` anhand der Welt. Danach hält die Zeit an, damit man lesen kann.
- Sichtbar ist nur, was die Aufgabe braucht: Aufgabe und Karte (ohne Höhen), das kurze Formular nur beim Senden, die Kettenübersicht ab Aufgabe 4.
- Startwerte `GUIDED_SEED`: Normalbetrieb 19 (Blöcke in Tick 13, 20, 54, 88), Angriff 12 (gelingt in Tick 126). Bei anderem
  Ausgang nennt der Ergebnistext das Scheitern.
- „Frei weiterspielen“ übernimmt die laufende Welt.

## Oberfläche (Svelte)
- **Netzkarte** (SVG, links): Knoten als Kreise (Wallet mit Anfangsbuchstabe, Full Node als Sechseck, Miner als
  Sechseck mit Hashrate-Balken), Links als Linien, Nachrichten als bewegte Punkte (Tx orange, Block blau) zwischen
  Absende- und Ankunftstick interpoliert und unter den Knoten gezeichnet. Bei „Bewegung reduzieren“ springen die
  Punkte je Tick (Mitte der Verbindung); die Bildschleife läuft nur, solange die Simulation läuft. Klick wählt einen
  Knoten aus (nicht in der Kapitelfassung, dort ohne Auswahl und ohne Hinweis darauf). Die Legende „langsame
  Verbindung“ steht nur da, wenn es eine gibt. Angreifer rot umrandet.
- **Steuerung** (Aktionsleiste, „Zurücksetzen“ rechtsbündig zuletzt): Start/Pause, Ein Tick, Tick-Zähler, „Tempo (Zeitschritte pro Sekunde)“ 1 bis 20, Szenario-Auswahl
  (Normalbetrieb, Gleichzeitiger Fund, Double Spend), Formular „Neue Transaktion“ (von, an, Betrag, Gebühr), Miner
  hinzufügen/entfernen, Hashrate je Miner, Schalter „unehrlich“.
- **Detailtafel** rechts für den gewählten Knoten: Wallet zeigt Guthaben bestätigt/unbestätigt und UTXO-Liste;
  Full Node und Miner zeigen Mempool, Kettenansicht (Blöcke als Chips mit Höhe und Kurz-Hash, Farbe je Miner,
  Gabelungen als Zweige), Statuszeile.
- **Kettenübersicht** unten: alle bekannten Blöcke als Graph (Block-DAG), beste Kette hervorgehoben, verwaiste Blöcke grau.
- **Kennzahlen**: Höhe, Difficulty, Gesamt-Hashrate, mittlerer Blockabstand, Coins im Umlauf, Anzahl Tx im Mempool,
  Einigkeit (`consensus`): „alle Knoten gleich“; „Block verbreitet sich (x von y Knoten)“ in neutraler Farbe, wenn
  Knoten nur hinterherhängen (ihr Tip liegt auf der besten Kette); „Gabelung“ in Warnfarbe, wenn ein Tip nicht auf
  der besten Kette liegt (z. B. zwei Blöcke gleicher Höhe).
- **Ereignisprotokoll**: letzte 50 Ereignisse mit Tick, neueste oben, klickbare Tx/Block-Kürzel heben das Element hervor.
  Weiterleitungen („übernimmt“, „nimmt … in den Mempool“) sind ausgeblendet, Haken „Weiterleitungen zeigen“; mit
  Weiterleitungen sagt die Live-Region nichts an.
- **Zurücksetzen** (auch Szenariowechsel und neuer Zufallswert): neue Welt, angehalten, Formularmeldung geleert.
  Neben dem Feld „Zufall“ steht sichtbar „Gleiche Zahl = gleicher Ablauf. Ändern startet neu.“
- **Szenarien**: Der Erklärkasten beginnt mit zwei bis drei Sätzen zum gewählten Szenario, Zahlen aus `presets.ts`
  (Normalbetrieb: Hashraten; Gleichzeitiger Fund: zwei Netzhälften, langsame Verbindungen mit Latenz; Double
  Spend: Anteil des Angreifers, Betrag, Wartebedingung, „Beobachte Bobs Bestätigungen rechts“). Beim Laden eines
  Szenarios ist ausgewählt: Normalbetrieb Alice, Gleichzeitiger Fund Knoten 1, Double Spend das Opfer Bob.
- **Startwert**: Der volle Simulator startet mit Seed 1. Die Kapitelfassung (`compact`, Kapitel 7) startet mit Seed 54:
  erster Block in Tick 18, dann 62, ab Tick 64 eine Gabelung (M1 und M3 finden Block 2), Reorganisation in Tick 144.
- Erklärkasten oben mit Szenariotext und drei Aufgaben; die Erklärung „Was du hier siehst“ ist zugeklappt (`details.klein`), damit Start und Karte beim Laden im Bild sind. Aufgaben („Sende Alice → Bob und verfolge den Punkt“,
  „Gib einem Miner die doppelte Hashrate“, „Starte das Szenario Double Spend und beobachte Bobs Bestätigungen“).
- Mobil: Karte oben, Tafeln darunter; keine horizontale Scrollleiste bei 360 px.
- Barrierefreiheit: alle Steuerelemente sind echte Buttons/Inputs mit Label, Live-Region für das Protokoll.
