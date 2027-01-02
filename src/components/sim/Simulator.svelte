<script lang="ts">
  import { onMount, tick as rendered } from 'svelte';
  import { createWorld, setHashrate, stats, step, PRESETS, type PresetName, type World } from '../../lib/sim';
  import { fmtNumber } from '../../lib/format';
  import { prefersReducedMotion } from '../../lib/ui';
  import type { Highlight } from './helpers';
  import Steuerung from './Steuerung.svelte';
  import Netzkarte from './Netzkarte.svelte';
  import Knotentafel from './Knotentafel.svelte';
  import TxFormular from './TxFormular.svelte';
  import MinerListe from './MinerListe.svelte';
  import Kennzahlen from './Kennzahlen.svelte';
  import Kettenuebersicht from './Kettenuebersicht.svelte';
  import Protokoll from './Protokoll.svelte';
  import Aufgaben from './Aufgaben.svelte';
  import { AUFGABEN, aufgabeErledigt, GUIDED_SEED, GUIDED_SPEED, STARK, type AufgabenStand } from './aufgaben';

  interface Props {
    /** Kurzfassung für Kapitel: nur Karte, Start/Pause, Tempo, Tx-Formular und Protokoll. */
    compact?: boolean;
    /** Beginnt mit den Aufgaben und zeigt nur, was sie brauchen; „Frei“ schaltet auf den vollen Simulator um. */
    guided?: boolean;
  }
  let { compact = false, guided = false }: Props = $props();

  /** 10 statt 12 Nullbits: Nonce-Suche ~4 ms statt ~15 ms je Blockfund. */
  const ZERO_BITS = 10;
  /**
   * Startwert im Kapitel (Normalbetrieb, 10 Nullbits): erster Block in Tick 18, dann 62, ab Tick 64 eine
   * Gabelung (M1 und M3 finden Block 2), die in Tick 144 per Reorganisation endet. Der Zufall hängt nur
   * an Seed und Tick, nicht am Senden. Der volle Simulator startet mit 1.
   */
  const COMPACT_SEED = 54;
  const startSeed = () => (compact ? COMPACT_SEED : guided ? GUIDED_SEED.normal : 1);

  let preset: PresetName = $state('normal');
  let seed = $state(startSeed());
  // Die Welt ist ein großes, von der Engine mutiertes Objekt. Sie bleibt ohne Proxy
  // ($state.raw); `version` und `tick` sagen den Ansichten, wann sie neu rechnen müssen.
  let world: World = $state.raw(makeWorld('normal', startSeed()));
  /**
   * Steigt nach jeder Änderung und jedem Tick mit Ereignis. In Ticks ohne Ereignis ändern sich nur Uhr und
   * Nachrichten (Test „stille Ticks“ in world.test.ts), dann rechnen nur Karte und Tick-Anzeige über `tick` neu.
   */
  let version = $state(0);
  let tick = $state(0);
  let running = $state(false);
  let speed = $state(5);
  /**
   * Bei „Bewegung reduzieren“ gleiten die Nachrichten nicht, sondern springen je Tick eine Stufe weiter.
   * Sie stehen dann auf der Mitte der Verbindung, weil die Knoten sie an den Enden verdecken.
   */
  const reduceMotion = prefersReducedMotion();
  const restFrac = reduceMotion ? 0.5 : 0;
  /** Anteil des laufenden Ticks (0 bis 1) für die Bewegung der Nachrichten. */
  let frac = $state(restFrac);
  // Im Kapitel gibt es keine Knotentafel, also auch keine Auswahl (k7-10).
  const startSelection = () => (compact ? null : 'alice');
  let selectedId: string | null = $state(startSelection());
  let highlight: Highlight = $state(null);
  let stepMs = $state(0);

  // --- Geführter Einstieg ---
  let modus = $state<'aufgaben' | 'frei'>(startModus());
  let aufgabeNr = $state(0);
  let erledigt = $state(false);
  let stand = $state.raw<AufgabenStand>({ sent: null, strongFrom: null });
  const gefuehrt = $derived(modus === 'aufgaben');
  /** Miner-Kette unten erst zeigen, wenn eine Aufgabe von ihr handelt. */
  const mitKette = $derived(!compact && (!gefuehrt || aufgabeNr >= 3));

  function startModus() {
    return guided && !compact ? 'aufgaben' : 'frei';
  }

  function ladeAufgabenWelt(p: 'normal' | 'attack') {
    preset = p;
    seed = GUIDED_SEED[p];
    selectedId = START_SELECTION[p];
    reset();
  }

  function aufgabeStarten() {
    const id = AUFGABEN[aufgabeNr]!;
    if (id === 'staerke') {
      stand = { ...stand, strongFrom: stats(world).height };
      setHashrate(world, STARK.minerId, STARK.hashrate);
      touch();
    }
    speed = GUIDED_SPEED[id];
    running = true;
  }

  let karte = $state<HTMLElement>();

  /** Am Handy liegt das Formular weit unter der Karte: Nach dem Senden kommt sie ins Bild, damit man die Zahlung laufen sieht. */
  function zeigeKarte() {
    const lage = karte?.getBoundingClientRect();
    if (!lage?.height || lage.bottom > 120) return; // schon im Bild oder gar nicht gezeichnet
    karte!.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function gesendet(txid: string, to: string) {
    if (!gefuehrt) {
      zeigeKarte();
      return;
    }
    stand = { ...stand, sent: { txid, to } };
    aufgabeStarten();
  }

  function naechsteAufgabe() {
    aufgabeNr += 1;
    erledigt = false;
    if (AUFGABEN[aufgabeNr] === 'angriff') ladeAufgabenWelt('attack');
  }

  function aufgabenVonVorn() {
    aufgabeNr = 0;
    erledigt = false;
    stand = { sent: null, strongFrom: null };
    ladeAufgabenWelt('normal');
  }

  let schalter = $state<HTMLElement>();

  async function wechsleModus(m: 'aufgaben' | 'frei') {
    if (m === modus) return;
    running = false;
    speed = 5;
    modus = m;
    if (m === 'aufgaben') aufgabenVonVorn();
    await rendered();
    // „Frei weiterspielen“ verschwindet mit den Aufgaben; der Fokus geht auf den aktiven Schalter.
    if (document.activeElement === document.body) schalter?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }

  /** Nach jedem Tick prüfen; ist die Aufgabe geschafft, hält die Zeit an, damit man in Ruhe lesen kann. */
  function pruefeAufgabe() {
    if (!gefuehrt || erledigt || !aufgabeErledigt(AUFGABEN[aufgabeNr]!, world, stand)) return;
    erledigt = true;
    running = false;
    frac = restFrac;
  }

  function makeWorld(p: PresetName, s: number): World {
    return createWorld(p, s, { displayZeroBits: ZERO_BITS });
  }

  function touch() {
    version += 1;
    tick = world.tick;
  }

  function doStep() {
    const t = performance.now();
    const events = step(world);
    const d = performance.now() - t;
    stepMs = stepMs === 0 ? d : stepMs * 0.9 + d * 0.1;
    tick = world.tick;
    if (events.length > 0) version += 1;
  }

  function stepOnce() {
    doStep();
    frac = restFrac;
  }

  /** Neue Welt im Zustand „Start“: angehalten, ohne Hervorhebung. */
  function reset() {
    running = false;
    world = makeWorld(preset, seed);
    frac = restFrac;
    highlight = null;
    if (selectedId && !world.nodes[selectedId]) selectedId = startSelection();
    touch();
  }

  /** Knoten, der beim Laden eines Szenarios ausgewählt ist: im Angriff das Opfer, bei der Gabelung ein Knoten mit Kettenansicht. */
  const START_SELECTION: Record<PresetName, string> = { normal: 'alice', fork: 'n1', attack: PRESETS.attack.attack!.victimId };

  function loadPreset(p: PresetName) {
    preset = p;
    selectedId = START_SELECTION[p];
    reset();
  }

  /** Wer mit einem Szenario kommt, bekommt genau eine Aufgabe dazu statt der allgemeinen Liste. */
  const AUFTRAG: Partial<Record<PresetName, string>> = {
    fork: 'Drück auf Start und beobachte, wann sich die Kette gabelt und welcher Zweig gewinnt.',
    attack: 'Drück auf Start und zähl mit: Wie viele Bestätigungen sieht Bob, bevor seine Zahlung verschwindet? Seine Anzeige steht rechts, am Handy unter der Karte.',
  };

  // Szenariotext im Erklärkasten, Zahlen aus presets.ts.
  const szenario = $derived.by(() => {
    void version;
    const spec = PRESETS[preset];
    const miners = spec.nodes.filter((n) => n.kind === 'miner');
    const name = (id: string) => spec.nodes.find((n) => n.id === id)?.name ?? id;
    const rates = miners.map((m) => fmtNumber(m.hashrate, 3));
    if (preset === 'fork') {
      const slow = Math.max(...spec.links.map((l) => l.latencyTicks));
      return {
        titel: 'Gleichzeitiger Fund',
        text: `Das Netz besteht aus zwei Hälften mit je einem Miner (${miners.map((m) => m.name).join(' und ')}, Hashrate je ${rates[0]}). Die Hälften sind nur über zwei langsame Verbindungen verbunden, eine Nachricht braucht dort ${slow} Schritte. Finden beide Miner kurz nacheinander einen Block, gabelt sich die Kette, bis ein weiterer Block einen Zweig vorn liegen lässt.`,
      };
    }
    if (preset === 'attack' && spec.attack) {
      const total = miners.reduce((sum, m) => sum + m.hashrate, 0);
      const attacker = miners.find((m) => m.id === spec.attack!.attackerId);
      const share = attacker ? Math.round((attacker.hashrate / total) * 100) : 0;
      const victim = name(spec.attack.victimId);
      const conf = world.params.attackConfirmations;
      return {
        titel: 'Double Spend',
        text: `${name(spec.attack.attackerId)} hat ${share} % der Rechenleistung. Er zahlt ${victim} öffentlich ${fmtNumber(spec.attack.amount, 3)} BTC und baut heimlich eine Kette, in der dieselben Coins an ihn selbst gehen; veröffentlichen will er sie erst, wenn die Zahlung an ${victim} ${conf} ${conf === 1 ? 'Bestätigung' : 'Bestätigungen'} hat, denn erst dann liefert ${victim} die Ware.`,
      };
    }
    // Hier die aktuellen Miner, denn Aufgaben und Regler ändern sie.
    const jetzt = Object.values(world.nodes).flatMap((n) => (n.kind === 'miner' ? [fmtNumber(n.hashrate, 3)] : []));
    return {
      titel: 'Normalbetrieb',
      text: `${jetzt.length} Miner mit den Hashraten ${jetzt.join(', ').replace(/, ([^,]*)$/, ' und $1')} rechnen um die Wette, alle Verbindungen sind schnell. Gabelungen kommen deshalb nur selten vor.`,
    };
  });

  function toggleHighlight(h: Highlight) {
    highlight = h && highlight && h.kind === highlight.kind && h.id === highlight.id ? null : h;
  }

  // Takt über setInterval (läuft auch in Hintergrund-Tabs weiter, dort gedrosselt),
  // Bewegung der Nachrichten über requestAnimationFrame.
  let lastStepAt = 0;
  $effect(() => {
    if (!running) return;
    const interval = 1000 / speed;
    lastStepAt = performance.now();
    const id = setInterval(() => {
      doStep();
      lastStepAt = performance.now();
      pruefeAufgabe();
    }, interval);
    return () => clearInterval(id);
  });

  // Szenario aus der Adresse vorwählen, z. B. /simulator/?szenario=fork (Links aus den Kapiteln).
  const SZENARIEN: readonly PresetName[] = ['normal', 'fork', 'attack'];
  onMount(() => {
    if (compact) return;
    const wanted = new URLSearchParams(window.location.search).get('szenario');
    const match = SZENARIEN.find((name) => name === wanted);
    if (!match) return;
    // Links aus den Kapiteln meinen ein bestimmtes Szenario, nicht die Aufgaben.
    if (gefuehrt) {
      modus = 'frei';
      seed = 1;
      loadPreset(match);
    } else if (match !== preset) loadPreset(match);
  });

  // Die Bildschleife läuft nur, solange die Simulation läuft, und bei „Bewegung reduzieren“ gar nicht.
  $effect(() => {
    if (!running || reduceMotion) return;
    let raf = 0;
    const frame = (now: number) => {
      frac = Math.min(1, Math.max(0, (now - lastStepAt) / (1000 / speed)));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  });
</script>

<div class="sim" class:compact class:gefuehrt data-step-ms={stepMs.toFixed(2)}>
  {#if guided && !compact}
    <div class="switch modus" bind:this={schalter} role="group" aria-label="Art zu spielen">
      <button type="button" aria-pressed={gefuehrt} onclick={() => wechsleModus('aufgaben')}>Mit Aufgaben</button>
      <button type="button" aria-pressed={!gefuehrt} onclick={() => wechsleModus('frei')}>Frei, mit allen Reglern</button>
    </div>
  {/if}
  {#if gefuehrt}
    <Aufgaben
      {world}
      {version}
      nr={aufgabeNr}
      {erledigt}
      {running}
      {stand}
      onaction={aufgabeStarten}
      onnext={naechsteAufgabe}
      ontoggle={() => (running = !running)}
      onreset={aufgabenVonVorn}
      onfree={() => wechsleModus('frei')}
    >
      {#snippet formular()}
        <TxFormular {world} {version} onmutate={touch} onsent={gesendet} einfach />
      {/snippet}
    </Aufgaben>
  {:else if !compact}
    <aside class="callout erklaerung" aria-label="Szenario und Aufgaben">
      <p class="szenario"><strong>Szenario {szenario.titel}:</strong> {szenario.text}</p>
      <div class="aufgaben-block">
        <p class="aufgaben-titel">Probier es aus:</p>
        {#if AUFTRAG[preset]}
        <p>{AUFTRAG[preset]}</p>
        {:else}
        <ul class="aufgaben">
          <li>Sende Alice → Bob und verfolge den Punkt.</li>
          <li>Gib einem Miner die doppelte Hashrate.</li>
          <li>Starte das Szenario „Double Spend“ und beobachte Bobs Bestätigungen.</li>
        </ul>
        {/if}
      </div>
      <!-- Zugeklappt, damit Start-Knopf und Karte beim Laden im Bild sind (sim-09). -->
      <details class="klein siehst">
        <summary>Was du hier siehst</summary>
        <p>
          Die Karte zeigt ein kleines Bitcoin-Netz: Wallets (Kreise) schicken Zahlungen an Knoten (Sechsecke), und die
          Knoten reichen jede Nachricht an ihre Nachbarn weiter. Orange Punkte sind Transaktionen, blaue Punkte sind
          Blöcke. Miner (Sechsecke mit Balken für ihre Rechenleistung) finden zufällig neue Blöcke, und unten siehst du,
          wie daraus eine Kette wird, die sich manchmal kurz gabelt. Das Netz passt die Schwierigkeit (Difficulty) alle
          {world.params.retargetInterval} Blöcke so an, dass im Mittel alle {world.params.targetBlockTicks} Schritte ein Block
          entsteht (bei Bitcoin: alle 2016 Blöcke auf 10 Minuten). Die Schwierigkeit zählt hier relativ zum Start; anders als
          bei Bitcoin kann sie auch unter 1 fallen, wenn Rechenleistung wegfällt.
        </p>
        <dl class="woerter">
          <div><dt>Hashrate</dt><dd>So schnell rechnet ein Miner. Doppelte Hashrate heißt: Er findet im Mittel doppelt so viele Blöcke.</dd></div>
          <div><dt>Schwierigkeit (Difficulty)</dt><dd>So schwer ist es gerade, einen Block zu finden.</dd></div>
          <div><dt>Höhe</dt><dd>Nummer des neuesten Blocks. Der allererste heißt Genesis und hat die Nummer 0.</dd></div>
          <div><dt>Mempool</dt><dd>Warteraum für Zahlungen, die noch in keinem Block stehen. Tx ist die Abkürzung für Transaktion, also Zahlung.</dd></div>
          <div><dt>UTXO</dt><dd>Ein Betrag, den sein Besitzer noch nicht ausgegeben hat. Alle zusammen ergeben sein Guthaben.</dd></div>
          <div><dt>Double Spend</dt><dd>Der Versuch, dieselben Bitcoin zweimal auszugeben.</dd></div>
        </dl>
      </details>
    </aside>
  {/if}

  {#if !gefuehrt}
  <Steuerung
    {compact}
    {running}
    bind:speed
    {preset}
    bind:seed
    {tick}
    ontoggle={() => (running = !running)}
    onstep={stepOnce}
    onreset={reset}
    onpreset={loadPreset}
  />

  {#if compact}<Kennzahlen {world} {version} {compact} />{/if}
  {/if}

  <!-- Nur für das Kapitel-Raster ab 820 px ein eigener Kasten, sonst display: contents. -->
  <div class="seite">
    <div class="main">
      <div class="karte-spalte" bind:this={karte}>
        <Netzkarte
          {world}
          {version}
          {tick}
          {frac}
          compact={compact || gefuehrt}
          einfach={gefuehrt}
          selectedId={gefuehrt ? (aufgabeNr === 1 || aufgabeNr === 2 ? 'alice' : null) : selectedId}
          {highlight}
          onselect={(id) => (selectedId = id)}
        />
      </div>
      {#if !compact && !gefuehrt}
        <div class="tafel-spalte">
          <Knotentafel {world} {version} {selectedId} {highlight} onhighlight={toggleHighlight} />
        </div>
      {/if}
    </div>

    {#if !gefuehrt}
    <!-- Erst das Netz, dann die Zahlen: So steht die Karte direkt unter dem Startknopf. -->
    {#if !compact}<Kennzahlen {world} {version} {compact} />{/if}
    <div class="unten">
      <div class="formulare">
        <TxFormular {world} {version} onmutate={touch} onsent={gesendet} />
        {#if !compact}
          <MinerListe {world} {version} onmutate={touch} onselect={(id) => (selectedId = id)} />
        {/if}
      </div>
      <Protokoll {world} {version} limit={compact ? 10 : 50} {highlight} onhighlight={toggleHighlight} />
    </div>
    {/if}
  </div>

  {#if mitKette}
    <Kettenuebersicht {world} {version} {highlight} onhighlight={toggleHighlight} />
  {/if}
</div>

<style>
  .sim {
    /* Miner-Farben: kategoriale Tokens aus global.css (hell und dunkel dort definiert). Kein Miner trägt
       Grün (--ok), Rot (--danger) oder Orange (--accent = Transaktionen). Beschriftungen stehen in --fg auf
       einer 16 bis 22 % getönten Fläche, daher reicht der Kontrast in beiden Themen ohne eigene Schriftfarbe. */
    --miner-1: var(--cat-1);
    --miner-2: var(--cat-2);
    --miner-3: var(--cat-4);
    --miner-4: var(--cat-3);
    --miner-5: var(--cat-5);
    --miner-6: var(--cat-6);
    --msg-tx: var(--accent);
    --msg-block: var(--info);
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    margin: 1.5rem 0;
  }
  .erklaerung {
    margin: 0;
  }
  .erklaerung p {
    margin-bottom: 0.5em;
  }
  .aufgaben-titel {
    font-weight: 600;
  }
  .aufgaben {
    margin: 0;
    padding-left: 1.2rem;
  }
  .siehst {
    margin-top: 0.4rem;
  }
  .siehst p {
    margin: 0.3rem 0 0;
  }
  .woerter {
    margin: 0.8rem 0 0;
    display: grid;
    gap: 0.4rem;
  }
  .woerter dt {
    font-weight: 600;
  }
  .woerter dd {
    margin: 0;
  }
  .modus {
    align-self: flex-start;
  }

  .seite {
    display: contents;
  }
  .main,
  .unten {
    display: grid;
    gap: 1rem;
    grid-template-columns: minmax(0, 1fr);
  }
  .formulare {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0;
  }
  .karte-spalte,
  .tafel-spalte {
    min-width: 0;
  }

  @container (min-width: 860px) {
    /* Szenario links, Aufgaben rechts daneben, „Was du hier siehst“ darunter über die volle Breite. */
    .erklaerung {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
      column-gap: 1.5rem;
      align-items: start;
    }
    .erklaerung .siehst {
      grid-column: 1 / -1;
    }
    .sim:not(.compact, .gefuehrt) .main {
      grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
      align-items: start;
    }
    .unten {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      align-items: start;
    }
  }
  /* Mobil (Karte einspaltig): Start und Pause direkt über der Karte, die übrigen Regler darunter, Erklärkasten oben
     (Pflichtenheft Layout/Mobil). Nur visuell per order, compact bleibt unverändert. */
  @container (max-width: 859.98px) {
    .sim:not(.compact, .gefuehrt) .modus {
      order: -4;
    }
    .sim:not(.compact, .gefuehrt) .erklaerung {
      order: -3;
    }
    .sim:not(.compact, .gefuehrt) > :global(.steuerung) {
      display: contents;
    }
    .sim:not(.compact, .gefuehrt) > :global(.steuerung > .lauf) {
      order: -2;
    }
    .sim:not(.compact, .gefuehrt) > :global(.steuerung > .regler) {
      display: flex;
    }
    .sim:not(.compact, .gefuehrt) .main {
      order: -1;
    }
  }
  /* Aufgaben breit: Aufgabe links, Karte rechts daneben, damit Handlung und Folge zusammen im Bild sind. */
  @media (min-width: 900px) {
    .gefuehrt {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
      align-items: start;
    }
    .gefuehrt > .modus,
    .gefuehrt > :global(.uebersicht) {
      grid-column: 1 / -1;
      justify-self: start;
    }
    .gefuehrt > :global(.uebersicht) {
      justify-self: stretch;
    }
  }
  @container (min-width: 620px) and (max-width: 819.98px) {
    .compact .unten {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
      align-items: start;
    }
  }
  /* Kapitel-Fassung breit (k7-05, ux-19): Karte links, „Neue Transaktion“ und „Ereignisse“ rechts untereinander,
     damit der Punkt auf der Karte und der Weg der Zahlung gleichzeitig zu sehen sind. */
  @container (min-width: 820px) {
    .compact .seite {
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(16rem, 1fr);
      gap: 1rem;
      align-items: start;
    }
  }
</style>
