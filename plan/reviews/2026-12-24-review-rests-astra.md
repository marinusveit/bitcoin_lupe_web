# Review vom 24.12.2026

Geprüft mit `git diff 3d989e9...HEAD -- src` bis 7ed3403. Keine neue blockierende Regression gefunden. Beide folgenden Meldungen existierten bereits vor dem Diff. Die Reproduktionen prüfen die Engine direkt, die Anzeige folgt aus den genannten Svelte-Zweigen.

## P2 Fehlender Hinweis auf die ausstehende Zahlung von M3

`src/lib/sim/attack.ts:98,118`, `src/components/sim/MinerListe.svelte:37`. Im Szenario „Double Spend“ sofort bei M3 „Unehrlich“ ausschalten. Seine öffentliche Zahlung bleibt im Mempool. Die Oberfläche fordert einen eigenen Blockfund, obwohl die Bestätigung durch einen anderen Miner das Wechselgeld freigibt. Selbst mit Hashrate 0 hat M3 ab Tick 193 wieder 10 BTC Angriffsspielraum. Der Grund sollte auf die offene Zahlung verweisen, wenn ihr Wechselgeld reicht.

```sh
echo 'import {createWorld,setDishonest,attackBlocker,step,attackBudget,setHashrate} from "./src/lib/sim";const w=createWorld("attack");setDishonest(w,"m3",false);console.log(w.attack.status,Object.keys(w.nodes.m3.mempool).length,attackBlocker(w,"m3"));setHashrate(w,"m3",0);while(!attackBudget(w,"m3")&&w.tick<500)step(w);console.log(w.tick,attackBudget(w,"m3"))' | node_modules/.bin/esbuild --bundle --platform=node | node
```

```text
abandoned 1 braucht Guthaben: erst einen Block finden
193 1000000000
```

## P3 Formular verdeckt die Ablehnung und suggeriert Rückgeld

`src/components/sim/TxFormular.svelte:93,97`, `src/lib/sim/world.ts:134`. Im pausierten freien Spiel 49,9 BTC mit 0,1 BTC Gebühr von Alice an Bob senden. Erneut 1 BTC versuchen. Das Formular verweist auf Rückgeld, obwohl nur Bob einen Output erhält. Wählt man beim zweiten Versuch Alice als Empfängerin, überschreibt dieselbe Bedingung sogar den konkreten Fehler der Engine. Den Rückgeldhinweis an einen tatsächlichen Output binden und den Fehlergrund der Engine erhalten.

```sh
echo 'import {createWorld,sendTransaction,walletBalance,spendableBalance} from "./src/lib/sim";const w=createWorld("normal");sendTransaction(w,"alice","bob",4990000000);console.log(w.messagesInFlight[0].payload.outputs,walletBalance(w,"alice").confirmed,spendableBalance(w,"alice"),sendTransaction(w,"alice","alice",100000000).error)' | node_modules/.bin/esbuild --bundle --platform=node | node
```

```text
[ { value: 4990000000, address: 'bob' } ] 5000000000 0 Absender und Empfänger sind gleich
```

## Gegenproben und Nichtbefunde

1. In 710 stillen Ticks gab es keine Abweichung bei Knoten, Angriff, Verbindungen, Protokolllänge oder verfügbarem Guthaben aller Wallets. Szenariowechsel und geführte Hashrate rufen touch auf, die Aufgabenprüfung läuft nach jedem Intervall weiter (src/components/sim/Simulator.svelte:88,164,223).
2. Die strengere Eingabe weist im Simulator auch 1.234 als möglichen Tausenderpunkt zurück, 1,234 bleibt möglich. Bei gleichen Werten entscheidet in der TransaktionsDemo nun der Outpoint statt der Einfügereihenfolge, dadurch können Input und Transaktions-ID wechseln, die Beträge bleiben gleich. Die Reifeprüfung verwendet wie der Mempool die nächste Blockhöhe (src/lib/sim/node.ts:200).
3. Treffer, Stopp, parallele Läufe und Erschöpfung des Headerbereichs blieben in der Node-Probe getrennt. Text-Mining besitzt weiterhin keine 32-Bit-Grenze. Beim Absturz erhalten offene Läufe laut src/lib/mining-client.ts:84 jetzt Fehlerergebnisse, der nächste Lauf erzeugt einen neuen Worker. Einen echten Browserabsturz habe ich nicht ausgelöst.
4. Die Optimierung hängt daran, dass jede sichtbare Änderung ein Ereignis auslöst oder touch aufruft. Insbesondere liest pendingSpent auch Nachrichten. Bei der Zustellung einer bereits bekannten Zahlung hält der Mempool die Inputs weiter gesperrt oder die beste Kette hat sie verbraucht. Die Stichprobe garantiert dieses Verhalten für künftige Ereignisarten nicht.

### Zustandsvergleich mit Mineränderungen

```sh
echo 'import {createWorld,addMiner,removeNode,setHashrate,setDishonest,step,spendableBalance,sendTransaction} from "./src/lib/sim";for(const p of ["normal","fork","attack"]){const w=createWorld(p,19,{displayZeroBits:1});const id=addMiner(w).value;let n=0;const state=()=>JSON.stringify([w.nodes,w.attack,w.links,w.log.length,...Object.values(w.nodes).filter(x=>x.kind==="wallet").map(x=>spendableBalance(w,x.id))]);for(let i=0;i<300;i++){if(i===5)setHashrate(w,id,4);if(i===8)setDishonest(w,id,true);if(i===80)setDishonest(w,id,false);if(i===120)removeNode(w,id);if(i%25===0)sendTransaction(w,"alice","bob",100000000);const before=state();if(!step(w).length){n++;if(before!==state())throw Error(p+i)}}console.log(p,n)}' | node_modules/.bin/esbuild --bundle --platform=node | node
```

```text
normal 225
fork 234
attack 251
```

### Worker mit nachgebildetem Nachrichtenempfänger in Node

```sh
echo 'globalThis.self={postMessage:({id,type,iterations})=>console.log(id,type,iterations)};require("./src/lib/workers/mining.worker.ts");const send=data=>self.onmessage({data});for(const id of [1,2,3])send({id,type:id===2?"start":"start-text",header:{version:1,prevHash:"0".repeat(64),merkleRoot:"0".repeat(64),timestamp:1,nBits:0x1d00ffff,nonce:0},target:0n,prefix:"test",zeros:id===1?0:64,chunkSize:1,startNonce:4294967294});send({id:3,type:"stop"});setTimeout(()=>process.exit(),100)' | node_modules/.bin/esbuild --bundle --platform=node | node | head -6
```

```text
1 found 1
2 progress 1
3 progress 1
2 exhausted 2
```

## Tests

* `npx vitest run src/components/sim/Simulator.test.ts` meldete `8 passed (8)`.
* `npx vitest run src/components/KettenDemo.test.ts` meldete `3 passed (3)`, einschließlich gesperrtem Workerstart in jsdom.
* `npx vitest run src/lib/payment.test.ts` meldete `12 passed (12)`.

Kein Build, keine Gesamtsuite, kein Browserlauf. Nur dieser Bericht wurde angelegt.
