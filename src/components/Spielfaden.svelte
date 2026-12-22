<script lang="ts">
  import { onDestroy, tick, type Snippet } from 'svelte';
  import {
    accepts, afterPayment, blockHash, blockPrefix, checkBlocks, FADEN_ZEROS, hasTarget, payCoinTo, sealBlock, START_UTXO,
    type FadenBlock,
  } from '../lib/faden';
  import { leadingZeroHexDigits } from '../lib/block';
  import { fmtNumber } from '../lib/format';
  import { sha256Hex } from '../lib/hash';
  import { motionAllowed } from '../lib/ui';

  interface Props {
    /** Text unter „Genauer“ je Schritt und die Links am Ende; aus Astro, damit Links den Basis-Pfad bekommen. */
    genauer1?: Snippet;
    genauer2?: Snippet;
    genauer3?: Snippet;
    genauer4?: Snippet;
    weiter?: Snippet;
    /** Nur für die Typprüfung: Astro übergibt benannte Slots als Kinder. */
    children?: Snippet;
  }
  let { genauer1, genauer2, genauer3, genauer4, weiter }: Props = $props();

  const TITEL = ['Schick Bob 2 Bitcoin', 'Bring die Zahlung ins Kassenbuch', 'Gib dieselben 2 Bitcoin noch einmal aus', 'Fälsch das Kassenbuch'];
  const KURZ = ['Senden', 'Block finden', 'Doppelt ausgeben', 'Fälschen'];
  const LETZTER = TITEL.length;
  /** Nach so vielen Versuchen von Hand übernimmt der Hauptknopf die Suche mit dem Computer. */
  const VON_HAND = 3;
  const HOP_MS = 650;

  const zahlung = { nr: 1, prevHash: 'keiner', text: 'Du zahlst Bob 2 BTC' };
  const GEFAELSCHT = 'Du zahlst dir selbst 2 BTC';

  /** 1 bis 4, danach 5 = Abschluss. */
  let schritt = $state(1);
  let phase = $state<'bereit' | 'laeuft' | 'fertig'>('bereit');

  // Schritte 1 und 3: Die Nachricht wandert in Etappen durch das Netz; `weg` zählt sie als Kommazahl.
  let weg = $state(0);
  // Schritt 2: probierte Zahlen
  let nonce = $state<number | null>(null);
  let versuche = $state(0);
  // Schritt 4
  let kette = $state<FadenBlock[]>([]);

  let raf = 0;
  let takt: ReturnType<typeof setInterval> | undefined;
  let kopf = $state<HTMLElement>();
  let kasten = $state<HTMLElement>();

  function stopp() {
    if (raf) cancelAnimationFrame(raf);
    if (takt) clearInterval(takt);
    raf = 0;
    takt = undefined;
  }
  onDestroy(stopp);

  const RECHNER = [
    { id: 'r1', x: 112, y: 44, hop: 1 },
    { id: 'r2', x: 112, y: 156, hop: 1 },
    { id: 'r3', x: 182, y: 100, hop: 2 },
    { id: 'r4', x: 252, y: 44, hop: 2 },
    { id: 'r5', x: 252, y: 156, hop: 2 },
  ];
  const LINIEN = [
    { x1: 34, y1: 100, x2: 112, y2: 44, hop: 0 },
    { x1: 34, y1: 100, x2: 112, y2: 156, hop: 0 },
    { x1: 112, y1: 44, x2: 182, y2: 100, hop: 1 },
    { x1: 112, y1: 44, x2: 252, y2: 44, hop: 1 },
    { x1: 112, y1: 156, x2: 252, y2: 156, hop: 1 },
    { x1: 182, y1: 100, x2: 252, y2: 156, hop: null },
  ];
  const zuBob = { x1: 252, y1: 44, x2: 326, y2: 44, hop: 2 };
  const zuCarol = { x1: 252, y1: 156, x2: 326, y2: 156, hop: null };

  const bezahlt = payCoinTo('bob');
  /** Prüfung wie im Simulator: Vor der ersten Zahlung gehören die 2 BTC dir, danach nicht mehr. */
  const angenommen = $derived(
    schritt === 1 ? accepts(START_UTXO, bezahlt) : accepts(afterPayment(START_UTXO, bezahlt), payCoinTo('carol')),
  );
  /** Abgelehnte Zahlungen gibt ein Rechner nicht weiter, sie kommen nur bis zur ersten Reihe. */
  const etappen = $derived(angenommen ? 3 : 1);
  const linien = $derived(schritt === 1 ? [...LINIEN, zuBob] : [...LINIEN, zuBob, zuCarol]);
  const punkte = $derived(
    phase === 'laeuft'
      ? linien.flatMap((l) => {
          if (l.hop === null || l.hop >= etappen || weg < l.hop || weg >= l.hop + 1) return [];
          const p = weg - l.hop;
          return [{ x: l.x1 + (l.x2 - l.x1) * p, y: l.y1 + (l.y2 - l.y1) * p }];
        })
      : [],
  );

  const hash = $derived(nonce === null ? null : sha256Hex(blockPrefix(zahlung) + nonce));
  const treffer = $derived(hash !== null && hasTarget(hash));
  const pruefung = $derived(checkBlocks(kette));

  /** Eine Nachricht läuft los; ohne Bewegung steht sofort das Ergebnis da. */
  function senden() {
    if (!motionAllowed()) {
      weg = etappen;
      phase = 'fertig';
      return;
    }
    phase = 'laeuft';
    const t0 = performance.now();
    const bild = (jetzt: number) => {
      weg = Math.min(etappen, Math.max(0, (jetzt - t0) / HOP_MS));
      if (weg >= etappen) {
        raf = 0;
        phase = 'fertig';
      } else raf = requestAnimationFrame(bild);
    };
    raf = requestAnimationFrame(bild);
  }

  function probiere() {
    nonce = nonce === null ? 100 + Math.floor(Math.random() * 900) : nonce + 1;
    versuche += 1;
    if (treffer) phase = 'fertig';
  }

  /** Sichtbare Suche in kleinen Portionen; sie wird langsam schneller, damit niemand lange wartet. */
  function sucheMitComputer() {
    if (!motionAllowed()) {
      const fund = sealBlock(zahlung, (nonce ?? 0) + 1);
      nonce = fund.nonce;
      versuche += fund.tries;
      phase = 'fertig';
      return;
    }
    phase = 'laeuft';
    let portion = 2;
    takt = setInterval(() => {
      for (let i = 0; i < portion && !treffer; i++) probiere();
      portion = Math.min(40, portion * 1.04);
      if (treffer) stopp();
    }, 40);
  }

  function faelschen() {
    kette = kette.map((b) => (b.nr === 1 ? { ...b, text: GEFAELSCHT } : b));
    phase = 'fertig';
  }

  function baueKette() {
    const b1: FadenBlock = { ...zahlung, nonce: nonce ?? sealBlock(zahlung).nonce };
    const b2 = sealBlock({ nr: 2, prevHash: blockHash(b1), text: 'Carol zahlt Dan 1 BTC' });
    const b3 = sealBlock({ nr: 3, prevHash: blockHash(b2), text: 'Eva zahlt Finn 3 BTC' });
    kette = [b1, b2, b3];
  }

  /** Neuer Schritt: Kopf in den Blick und in den Fokus, damit auch der Screenreader ihn vorliest. */
  async function zeigeKopf() {
    await tick();
    kopf?.focus({ preventScroll: true });
    if (kasten && kasten.getBoundingClientRect().top < 0) kasten.scrollIntoView?.({ block: 'start' });
  }

  function naechster() {
    schritt += 1;
    weg = 0;
    phase = 'bereit';
    if (schritt === 4) baueKette();
    void zeigeKopf();
  }

  function zuruecksetzen() {
    stopp();
    schritt = 1;
    phase = 'bereit';
    weg = 0;
    nonce = null;
    versuche = 0;
    kette = [];
    void zeigeKopf();
  }

  const knopf = $derived.by(() => {
    if (phase === 'fertig') return schritt === LETZTER ? 'Fertig, was war das?' : 'Weiter';
    if (schritt === 1) return '2 Bitcoin an Bob senden';
    if (schritt === 2) return versuche < VON_HAND ? 'Eine Zahl probieren' : 'Computer probieren lassen';
    if (schritt === 3) return 'Dieselben 2 Bitcoin an Carol senden';
    return 'Block 1 heimlich ändern';
  });

  function handeln(e: MouseEvent) {
    // Der Knopf wechselt nach der Handlung seine Aufgabe: Der zweite Klick eines Doppelklicks zählt dann nicht.
    if (phase === 'laeuft' || (e.detail > 1 && !(schritt === 2 && phase === 'bereit' && versuche < VON_HAND))) return;
    if (phase === 'fertig') naechster();
    else if (schritt === 2) versuche < VON_HAND ? probiere() : sucheMitComputer();
    else if (schritt === 4) faelschen();
    else senden();
  }

  // Das Ergebnis macht den Kasten höher: Der Knopf für den nächsten Schritt soll im Bild bleiben.
  let hauptknopf = $state<HTMLElement>();
  $effect(() => {
    if (phase === 'fertig') hauptknopf?.scrollIntoView?.({ block: 'nearest' });
  });

  const genauer = $derived([genauer1, genauer2, genauer3, genauer4][schritt - 1]);
</script>

{#snippet abdruck(hex: string)}
  {@const n = leadingZeroHexDigits(hex)}
  <span class="hex">{#if n > 0}<span class="nullen">{hex.slice(0, n)}</span>{/if}{hex.slice(n, 12)}…</span>
{/snippet}

<section class="faden" aria-label="Bitcoin zum Ausprobieren" bind:this={kasten}>
  <ol class="schritte" aria-label="Fortschritt">
    {#each KURZ as name, i (name)}
      <li class:erledigt={schritt > i + 1} aria-current={schritt === i + 1 ? 'step' : undefined}>
        <span class="nr">{i + 1}</span> <span class="name">{name}</span>
      </li>
    {/each}
  </ol>

  {#if schritt <= LETZTER}
    <h2 tabindex="-1" bind:this={kopf}><span class="visually-hidden">Schritt {schritt} von {LETZTER}: </span>{TITEL[schritt - 1]}</h2>
    <p class="worum">
      {#if schritt === 1}
        Du hast 2 Bitcoin. Das ist Spielgeld, es kann nichts schiefgehen.
      {:else if schritt === 2}
        Das Kassenbuch besteht aus Blöcken, das sind Seiten voller Zahlungen. Aus jedem Block berechnet der Computer eine
        Zeichenfolge, seinen Fingerabdruck. Er muss mit zwei Nullen beginnen. Such eine Zahl, mit der das klappt.
      {:else if schritt === 3}
        Eine Datei kann man kopieren. Geht das auch mit Bitcoin? Schick Carol die 2 Bitcoin, die schon Bob bekommen hat.
      {:else}
        Inzwischen sind zwei Blöcke dazugekommen. Jeder Block merkt sich den Fingerabdruck des Blocks davor. Ändere in
        deiner Kopie Block 1 so, dass die 2 Bitcoin wieder dir gehören.
      {/if}
    </p>

    {#if schritt === 1 || schritt === 3}
      <svg class="netz" viewBox={schritt === 1 ? '0 12 360 168' : '0 12 360 190'} role="img" aria-label={schritt === 1 ? 'Du, fünf Rechner und Bob, miteinander verbunden' : 'Du, fünf Rechner, Bob und Carol, miteinander verbunden'}>
        {#each linien as l (`${l.x1}-${l.y1}-${l.x2}-${l.y2}`)}
          <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} class:aktiv={l.hop !== null && l.hop < etappen && weg > l.hop} />
        {/each}
        {#each punkte as p, i (i)}<circle class="geld" cx={p.x} cy={p.y} r="8" />{/each}
        {#each RECHNER as r (r.id)}
          {@const da = weg >= r.hop}
          <g transform="translate({r.x} {r.y})" class="rechner" class:ja={da && angenommen} class:nein={da && !angenommen}>
            <rect x="-17" y="-14" width="34" height="24" rx="3" />
            <path d="M-8 15H8" />
            {#if da}<text dy="4">{angenommen ? '✓' : '✕'}</text>{/if}
          </g>
        {/each}
        <g transform="translate(34 100)" class="person">
          <circle r="20" /><text dy="5">Du</text>
          <text class="stand" y="38">{schritt === 1 && weg === 0 ? '2 BTC' : '0 BTC'}</text>
        </g>
        <g transform="translate(326 44)" class="person" class:hat={schritt === 3 || weg >= 3}>
          <circle r="20" /><text dy="5">Bob</text>
          <text class="stand" y="38">{schritt === 3 ? '2 BTC' : weg >= 3 ? '+2 BTC' : '0 BTC'}</text>
        </g>
        {#if schritt === 3}
          <g transform="translate(326 156)" class="person">
            <circle r="20" /><text dy="4" class="lang">Carol</text>
            <text class="stand" y="38">0 BTC</text>
          </g>
        {/if}
      </svg>
      <p class="legende">Kästchen: Rechner im Bitcoin-Netz. BTC: Bitcoin.</p>
    {:else if schritt === 2}
      <div class="block" class:gut={treffer}>
        <p class="blocktitel">Block 1</p>
        <p>{zahlung.text}</p>
        <p>Zahl: <strong class="zahl">{nonce ?? '?'}</strong></p>
        <p class="abdruckzeile"><span>Fingerabdruck</span>{#if hash}{@render abdruck(hash)}{:else}<span class="hex leer">noch keiner</span>{/if}</p>
      </div>
    {:else}
      <ol class="kette">
        {#each kette as b, i (b.nr)}
          {@const p = pruefung[i]!}
          <li class="block" class:bruch={!p.linkOk} class:geaendert={i === 0 && phase === 'fertig'}>
            <p class="inhalt"><span class="blocktitel">Block {b.nr}</span> <span>{b.text}</span></p>
            {#if i > 0}
              <p class="abdruckzeile">
                <span>Block davor</span>{@render abdruck(b.prevHash)}
                {#if !p.linkOk}<strong class="fehler">✕ passt nicht mehr</strong>{/if}
              </p>
            {/if}
            <p class="abdruckzeile"><span>Fingerabdruck</span>{@render abdruck(p.hash)}</p>
          </li>
        {/each}
      </ol>
    {/if}

    <p class="folge" class:leer={schritt === 1 && phase === 'bereit'} aria-live="polite">
      {#if phase === 'laeuft'}
        {schritt === 2 ? 'Dein Computer probiert …' : 'Die Zahlung ist unterwegs …'}
      {:else if phase === 'fertig'}
        {#if schritt === 1}
          <strong>Angekommen.</strong> Fünf Rechner haben deine Zahlung geprüft und weitergegeben, ganz ohne Bank. Bob sieht sie jetzt. Im gemeinsamen Kassenbuch steht sie aber noch nicht.
        {:else if schritt === 2}
          <strong>Treffer nach {fmtNumber(versuche)} {versuche === 1 ? 'Versuch' : 'Versuchen'}.</strong> Deine Zahlung steht jetzt in Block 1. Dieses Suchen heißt Mining.
        {:else if schritt === 3}
          <strong>Abgelehnt.</strong> Im Kassenbuch steht, dass diese 2 Bitcoin schon ausgegeben sind. Das prüft jeder Rechner selbst, deshalb bekommt Carol nichts.
        {:else}
          <strong>Aufgeflogen.</strong> Block 1 hat einen neuen Fingerabdruck, Block 2 kennt noch den alten. Die anderen Rechner lehnen deine Kopie ab und behalten ihre.
        {/if}
      {:else if schritt === 2 && versuche > 0}
        Versuch {versuche}: kein Treffer. {versuche < VON_HAND ? 'Eine andere Zahl ergibt einen völlig anderen Fingerabdruck.' : 'Im Mittel braucht man 256 Versuche. Das kann dein Computer schneller.'}
      {/if}
    </p>

    <div class="aktionen">
      <button type="button" class="primary" bind:this={hauptknopf} onclick={handeln} aria-disabled={phase === 'laeuft'}>{knopf}</button>
      {#if schritt === 2 && phase === 'bereit' && versuche >= VON_HAND}
        <button type="button" onclick={probiere}>Noch eine von Hand</button>
      {/if}
      {#if schritt > 1 || phase !== 'bereit'}
        <button type="button" class="reset" onclick={zuruecksetzen}>Zurücksetzen</button>
      {/if}
    </div>

    {#if genauer && phase === 'fertig'}
      {#key schritt}
        <details class="klein genauer">
          <summary>Genauer</summary>
          <div>{@render genauer()}</div>
        </details>
      {/key}
    {/if}
  {:else}
    <h2 tabindex="-1" bind:this={kopf}>Das war Bitcoin</h2>
    <p class="fazit">
      Bitcoin ist ein Kassenbuch, das viele Rechner gemeinsam führen: Jeder prüft jede Zahlung selbst, neue Seiten kosten
      Rechenarbeit, und deshalb fällt Betrug auf.
    </p>
    <ul class="getan">
      <li>Du hast Geld ohne Bank verschickt.</li>
      <li>Du hast einen Block gefunden, das heißt Mining.</li>
      <li>Du konntest dieselben Bitcoin nicht zweimal ausgeben.</li>
      <li>Du konntest das Kassenbuch nicht unbemerkt ändern.</li>
    </ul>
    {@render weiter?.()}
    <div class="aktionen"><button type="button" class="reset" onclick={zuruecksetzen}>Noch einmal von vorn</button></div>
  {/if}
</section>

<style>
  .faden {
    max-width: 46rem;
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 1rem 1.2rem 1.2rem;
    scroll-margin-top: 4.5rem;
  }
  .schritte { list-style: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.4rem; margin: 0 0 1rem; padding: 0; font-size: 0.82rem; }
  .schritte li { border-top: 3px solid var(--border); padding-top: 0.3rem; color: var(--fg-muted); line-height: 1.25; }
  .schritte li.erledigt { border-color: var(--fg-muted); }
  .schritte li[aria-current] { border-color: var(--accent); color: var(--fg); font-weight: 600; }
  .nr { font-family: var(--font-mono); }
  h2 { margin: 0 0 0.4rem; outline: none; }
  .worum { margin: 0 0 0.8rem; }
  .netz { display: block; width: 100%; max-width: 32rem; height: auto; margin: 0 auto; font-family: var(--font-sans); }
  .netz line { stroke: var(--border); stroke-width: 2.5; }
  .netz line.aktiv { stroke: var(--accent); }
  .netz text { fill: var(--fg); text-anchor: middle; font-size: 14px; font-weight: 600; }
  .netz .lang { font-size: 12px; }
  .netz .stand { font-size: 13px; font-weight: 400; }
  .person circle { fill: var(--bg-muted); stroke: var(--fg); stroke-width: 2; }
  .person.hat circle { fill: var(--accent-soft); stroke: var(--accent); }
  .geld { fill: var(--accent); stroke: var(--bg-elevated); stroke-width: 2; }
  .rechner rect { fill: var(--bg-elevated); stroke: var(--fg-muted); stroke-width: 2; }
  .rechner path { stroke: var(--fg-muted); stroke-width: 2; }
  .rechner.ja rect { stroke: var(--ok); }
  .rechner.ja text { fill: var(--ok); }
  .rechner.nein rect { stroke: var(--danger); }
  .rechner.nein text { fill: var(--danger); }
  .legende { margin: 0.2rem 0 0; font-size: 0.85rem; color: var(--fg-muted); text-align: center; }
  .block { border: 1px solid var(--border); border-top: 3px solid var(--fg-muted); border-radius: var(--radius); padding: 0.6rem 0.8rem; background: var(--bg); min-width: 0; }
  .block p { margin: 0 0 0.25rem; }
  .block.gut { border-top-color: var(--ok); }
  .block.geaendert { border-top-color: var(--accent); }
  .block.bruch { border-color: var(--danger); }
  .blocktitel { font-weight: 600; }
  .inhalt { display: flex; flex-wrap: wrap; gap: 0 0.7rem; }
  .zahl { font-family: var(--font-mono); }
  .abdruckzeile { display: flex; flex-wrap: wrap; gap: 0 0.6rem; align-items: baseline; }
  .abdruckzeile > span:first-child { font-size: 0.85rem; color: var(--fg-muted); }
  .hex { font-family: var(--font-mono); font-size: 1.15rem; }
  .hex.leer { color: var(--fg-muted); font-size: 1rem; }
  .kette { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
  .kette .hex { font-size: 0.92rem; }
  .fehler { color: var(--danger); font-size: 0.9rem; }
  .folge { margin: 0.8rem 0; min-height: 4.8em; }
  .folge.leer { min-height: 0; margin: 0.4rem 0; }
  .getan { padding-left: 1.2rem; }
  .fazit { font-size: 1.1rem; }
  button.primary { scroll-margin: 1rem; padding: 0.65rem 1.2rem; }
  button[aria-disabled='true'] { opacity: 0.6; cursor: progress; }
  .genauer { margin-top: 0.9rem; }
  .genauer > div { padding-top: 0.4rem; font-size: 0.95rem; }
  .genauer > div :global(> :last-child) { margin-bottom: 0; }
  @media (min-width: 700px) {
    .kette { grid-template-columns: repeat(3, 1fr); }
    .kette .abdruckzeile, .inhalt { flex-direction: column; }
    .folge { min-height: 3.2em; }
  }
  @media (max-width: 480px) {
    .faden { padding: 0.8rem 0.9rem 1rem; }
    .schritte { font-size: 0.75rem; }
    .kette { gap: 0.4rem; }
    .kette .block { padding: 0.35rem 0.7rem; }
    .kette .block p { margin-bottom: 0; }
  }
</style>
