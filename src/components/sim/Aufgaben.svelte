<script lang="ts">
  import { tick as rendered, type Snippet } from 'svelte';
  import { confirmations, chainNodeOf, leadText, PRESETS, stats, type World } from '../../lib/sim';
  import { AUFGABEN, findersSince, sentConfirmations, STARK, type AufgabenStand } from './aufgaben';

  interface Props {
    world: World;
    version: number;
    /** Index in AUFGABEN. */
    nr: number;
    erledigt: boolean;
    running: boolean;
    stand: AufgabenStand;
    /** Startet die Handlung der Aufgabe (bei „senden“ übernimmt das Formular). */
    onaction: () => void;
    onnext: () => void;
    ontoggle: () => void;
    onreset: () => void;
    onfree: () => void;
    /** Formular der Aufgabe „senden“. */
    formular: Snippet;
  }
  let { world, version, nr, erledigt, running, stand, onaction, onnext, ontoggle, onreset, onfree, formular }: Props = $props();

  const id = $derived(AUFGABEN[nr]!);
  const letzte = $derived(nr === AUFGABEN.length - 1);
  /** Hat die Handlung begonnen? Dann stehen statt des Hauptknopfs nur Pause und Zurücksetzen da. */
  let begonnen = $state(false);
  let kopf = $state<HTMLElement>();

  const minerName = (minerId: string) => world.nodes[minerId]?.name ?? minerId.toUpperCase();
  const angreiferAnteil = (() => {
    const miners = PRESETS.attack.nodes.filter((n) => n.kind === 'miner');
    const total = miners.reduce((s, m) => s + m.hashrate, 0);
    return Math.round((miners.find((m) => m.id === PRESETS.attack.attack!.attackerId)!.hashrate / total) * 100);
  })();

  const TITEL = {
    start: 'Setz das Netz in Gang',
    senden: 'Schick jemandem Geld',
    warten: 'Warte auf den nächsten Block',
    staerke: 'Mach einen Miner stärker',
    angriff: 'Betrüge mit der Mehrheit',
  };
  const KNOPF = {
    start: 'Netz starten',
    senden: '',
    warten: 'Weiterlaufen lassen',
    staerke: `${STARK.minerId.toUpperCase()} viel stärker machen`,
    angriff: 'Betrug starten',
  };

  const empfaenger = $derived(world.nodes[stand.sent?.to ?? 'bob']?.name ?? 'Bob');

  /** Bob aus Sicht seines Knotens, und der Stand der geheimen Kette. */
  const angriff = $derived.by(() => {
    void version;
    const a = world.attack;
    if (!a) return null;
    const node = chainNodeOf(world, a.victimId);
    return { status: a.status, conf: node ? confirmations(node, a.publicTx.txid) : 0, lead: leadText(a.z), seen: a.victimConfAtRelease ?? 0 };
  });

  const bestaetigungen = (n: number) => `${n} ${n === 1 ? 'Bestätigung' : 'Bestätigungen'}`;

  const lage = $derived.by(() => {
    void version;
    if (id === 'staerke' && stand.strongFrom !== null) {
      const f = findersSince(world, stand.strongFrom);
      return `Neue Blöcke: ${f.length} von ${STARK.blocks}, davon ${f.filter((m) => m === STARK.minerId).length} von ${minerName(STARK.minerId)}.`;
    }
    if (id === 'angriff' && angriff) {
      if (angriff.status === 'released') return 'M3 zeigt seine geheime Kette. Die anderen Rechner vergleichen …';
      return `Bobs Zahlung: ${bestaetigungen(angriff.conf)}. Geheime Kette von M3: ${angriff.lead}.`;
    }
    if (id === 'warten') return 'Die Zahlung wartet bei allen Rechnern auf einen Block …';
    if (id === 'senden') return 'Der orange Punkt ist deine Zahlung. Er wandert von Rechner zu Rechner …';
    return 'Die Miner suchen den ersten Block …';
  });

  const ergebnis = $derived.by(() => {
    void version;
    if (!erledigt) return null;
    if (id === 'start') {
      const h = stats(world).height;
      const wer = findersSince(world, h - 1)[0]!;
      return { kurz: `${minerName(wer)} hat Block ${h} gefunden.`, text: 'Der blaue Punkt hat ihn zu allen anderen getragen. Jetzt steht er bei jedem Rechner im Kassenbuch.' };
    }
    if (id === 'senden') return { kurz: 'Alle Rechner kennen deine Zahlung.', text: 'Die Zahl 1 im orangen Kreis heißt: Hier wartet eine Zahlung. Im Kassenbuch steht sie noch nicht.' };
    if (id === 'warten') {
      const c = sentConfirmations(world, stand);
      return { kurz: 'Deine Zahlung steht im Kassenbuch.', text: `${empfaenger} sieht ${bestaetigungen(c)}: So viele Blöcke gibt es ab dem mit deiner Zahlung. Mit jedem weiteren wird sie sicherer.` };
    }
    if (id === 'staerke') {
      const f = findersSince(world, stand.strongFrom ?? 0);
      const n = f.filter((m) => m === STARK.minerId).length;
      return { kurz: `${minerName(STARK.minerId)} fand ${n} von ${f.length} Blöcken.`, text: 'Wer mehr rechnet, trifft öfter. Sicher ist der nächste Treffer trotzdem nie, es bleibt ein Glücksspiel.' };
    }
    if (angriff?.status === 'succeeded')
      return { kurz: 'Der Betrug ist gelungen.', text: `Bob hatte schon ${bestaetigungen(angriff.seen)} gesehen, jetzt ist seine Zahlung weg. Deshalb ist es wichtig, dass niemand mehr als die Hälfte der Rechenleistung hat.` };
    return { kurz: 'Der Betrug ist gescheitert.', text: 'Auch mit der Mehrheit kann ein einzelner Versuch schiefgehen. Auf lange Sicht holt M3 die anderen aber ein.' };
  });

  // Verschwindet der gerade gedrückte Knopf, landet der Fokus auf der Seite; dann bekommt ihn der nächste Knopf.
  let leiste = $state<HTMLElement>();
  $effect(() => {
    void [erledigt, begonnen, stand.sent];
    if ((begonnen || erledigt || stand.sent) && document.activeElement === document.body) {
      leiste?.querySelector('button')?.focus({ preventScroll: true });
    }
  });

  function handeln() {
    begonnen = true;
    onaction();
  }

  async function fokus() {
    await rendered();
    kopf?.focus({ preventScroll: true });
    // Auf dem Handy steht der Knopf im Bild, der Kopf vielleicht nicht.
    const top = kopf?.getBoundingClientRect().top ?? 0;
    if (top < 60) kopf?.scrollIntoView?.({ block: 'start' });
  }

  function weiter() {
    begonnen = false;
    onnext();
    void fokus();
  }

  function vonVorn() {
    begonnen = false;
    onreset();
    void fokus();
  }
</script>

<section class="card aufgabe" aria-label="Aufgaben">
  <p class="zaehler">Aufgabe {nr + 1} von {AUFGABEN.length}</p>
  <h2 tabindex="-1" bind:this={kopf}>{TITEL[id]}</h2>
  {#if !erledigt}
    <p>
      {#if id === 'start'}
        Alice, Bob und Carol haben Bitcoin. Die grauen Sechsecke sind Rechner, die das Kassenbuch führen. Die bunten
        heißen Miner: Sie suchen neue Blöcke, also neue Seiten für das Buch.
      {:else if id === 'senden'}
        Du spielst Alice. Wähle, wer das Geld bekommt und wie viel.
      {:else if id === 'warten'}
        Stell dir vor, du kaufst etwas bei {empfaenger}. {empfaenger} sollte die Ware erst herausgeben, wenn die Zahlung im Kassenbuch steht. Dafür muss ein Miner einen Block finden.
      {:else if id === 'staerke'}
        Der Balken unter einem Miner zeigt, wie schnell er rechnet. M3 ist bisher der langsamste. Gib ihm 15-mal so viel
        Rechenleistung und zähl mit, wer die nächsten Blöcke findet.
      {:else}
        Neues Spiel: M3 hat jetzt {angreiferAnteil} % der Rechenleistung. Er kauft bei Bob für 10 BTC ein und baut heimlich eine zweite Kette,
        in der er das Geld behält. Bob liefert nach zwei Bestätigungen. Dann zeigt M3 seine Kette, sobald mehr Rechenarbeit in ihr steckt.
        Dieser Kette folgen alle.
      {/if}
    </p>
  {/if}

  {#if id === 'senden' && !erledigt && !stand.sent}{@render formular()}{/if}

  <p class="ergebnis" aria-live={erledigt || id !== 'angriff' ? 'polite' : 'off'}>
    {#if ergebnis}<strong>{ergebnis.kurz}</strong> {ergebnis.text}{:else if begonnen || running}{lage}{/if}
  </p>

  <div class="aktionen" bind:this={leiste}>
    {#if erledigt}
      {#if letzte}
        <button type="button" class="primary" onclick={onfree}>Frei weiterspielen</button>
      {:else}
        <button type="button" class="primary" onclick={weiter}>Nächste Aufgabe</button>
      {/if}
    {:else if !begonnen && id !== 'senden'}
      <button type="button" class="primary" onclick={handeln}>{KNOPF[id]}</button>
    {:else if begonnen || running || (id === 'senden' && stand.sent)}
      <button type="button" onclick={ontoggle}>{running ? 'Pause' : 'Weiter'}</button>
    {/if}
    {#if nr > 0 || begonnen}
      <button type="button" class="reset" onclick={vonVorn}>Zurücksetzen</button>
    {/if}
  </div>
</section>

<style>
  .aufgabe { padding: 0.8rem 1rem 1rem; }
  .zaehler { margin: 0; font-family: var(--font-mono); font-size: 0.8rem; color: var(--fg-muted); }
  h2 { margin: 0 0 0.3rem; font-size: 1.25rem; outline: none; scroll-margin-top: 5rem; }
  p { margin: 0 0 0.6rem; }
  .ergebnis:empty { display: none; }
</style>
