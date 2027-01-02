<script lang="ts">
  import { addBlock, blockCount, emptyFork, isStrict, looseTip, orphanCount, type RuleChange } from '../lib/fork';
  import { fmtPercent } from '../lib/format';

  const START_SHARE = 0.8;
  const BATCH = 20;
  const MAX_BLOCKS = 100;

  // SVG-Maße in viewBox-Einheiten (1:1 in Pixeln)
  const STEP = 34;
  const SIZE = 22;
  const TOP = 8;
  const BOTTOM = 62;

  let change = $state<RuleChange>('hard');
  /** Anteil der Rechenleistung, der die neuen Regeln schon anwendet. */
  let share = $state(START_SHARE);
  let fork = $state.raw(emptyFork());
  let track: HTMLDivElement | undefined = $state();

  const total = $derived(blockCount(fork));
  const full = $derived(total >= MAX_BLOCKS);
  const orphans = $derived(orphanCount(fork));
  const tip = $derived(looseTip(fork));
  /** Obere Reihe: strenge Gruppe. Beim Hard Fork sind das die alten Knoten, beim Soft Fork die neuen. */
  const strictIsNew = $derived(isStrict(change, true));
  const strictName = $derived(strictIsNew ? 'neuen' : 'alten');
  const looseName = $derived(strictIsNew ? 'alten' : 'neuen');
  const width = $derived((Math.max(fork.strict, tip) + 1) * STEP + SIZE);

  /** Block 0 ist der letzte gemeinsame Block vor der Regeländerung. */
  const x = (height: number) => height * STEP + 2;
  const mid = (y: number) => y + SIZE / 2;
  const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

  function mine(count: number) {
    let next = fork;
    for (let i = 0; i < count && blockCount(next) < MAX_BLOCKS; i++) next = addBlock(next, change, Math.random() < share);
    fork = next;
  }

  const clear = () => (fork = emptyFork());

  function choose(next: RuleChange) {
    change = next;
    clear();
  }

  function reset() {
    share = START_SHARE;
    choose('hard');
  }

  /** Neue Blöcke erscheinen rechts, die Spur scrollt mit. */
  $effect(() => {
    void fork;
    if (track) track.scrollLeft = track.scrollWidth;
  });
</script>

<div class="demo demo-card">
  <div class="switch" role="group" aria-label="Art der Regeländerung">
    <button type="button" aria-pressed={change === 'hard'} onclick={() => choose('hard')}>Regeln lockern</button>
    <button type="button" aria-pressed={change === 'soft'} onclick={() => choose('soft')}>Regeln verschärfen</button>
  </div>
  <p class="hint">
    {#if change === 'hard'}
      Hard Fork: Neue Miner bauen größere Blöcke. Alte Knoten lehnen sie ab, neue Knoten nehmen große und kleine an.
    {:else}
      Soft Fork: Neue Knoten lehnen Blöcke ab, die eine neue Regel verletzen. Alte Knoten kennen die Regel nicht und nehmen alle Blöcke an.
    {/if}
  </p>

  <label class="slider">
    <span><strong>{fmtPercent(share, 0)}</strong> der Rechenleistung nutzen schon die neuen Regeln</span>
    <input type="range" min="0.1" max="0.9" step="0.1" bind:value={share} oninput={clear} />
  </label>

  <div class="aktionen">
    <button type="button" class="primary" onclick={() => mine(1)} disabled={full}>Nächster Block</button>
    <button type="button" onclick={() => mine(BATCH)} disabled={full}>{BATCH} Blöcke</button>
    <button type="button" class="reset" onclick={reset}>Zurücksetzen</button>
  </div>

  <div class="legende">
    <span><span class="marke new"></span> von neuen Minern</span>
    <span><span class="marke old"></span> von alten Minern</span>
    <span><span class="marke lost"></span> verwaist</span>
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex: scrollbarer Bereich, muss per Tastatur erreichbar sein -->
  <div class="track" bind:this={track} tabindex="0" role="group" aria-label="Verlauf der Ketten">
    <svg {width} height="92" viewBox={`0 0 ${width} 92`} role="img" aria-label={`Obere Reihe: ${fork.strict} Blöcke der ${strictName} Miner. Untere Reihe: ${total - fork.strict} Blöcke der ${looseName} Miner, davon ${orphans} verwaist.`}>
      {#each range(fork.strict) as h (h)}
        <path d={`M${x(h - 1) + SIZE} ${mid(TOP)}H${x(h)}`} />
      {/each}
      {#each fork.branches as b (b.base)}
        <path d={`M${x(b.base) + SIZE} ${mid(TOP)}h6V${mid(BOTTOM)}H${x(b.base + 1)}`} />
        {#each range(b.length - 1) as i (i)}
          <path d={`M${x(b.base + i) + SIZE} ${mid(BOTTOM)}H${x(b.base + i + 1)}`} />
        {/each}
      {/each}
      <rect class="common" x={x(0)} y={TOP} width={SIZE} height={SIZE} rx="3" />
      {#each range(fork.strict) as h (h)}
        <rect class={strictIsNew ? 'new' : 'old'} x={x(h)} y={TOP} width={SIZE} height={SIZE} rx="3" />
      {/each}
      {#each fork.branches as b, n (b.base)}
        {#each range(b.length) as i (i)}
          <rect class={strictIsNew ? 'old' : 'new'} class:lost={!(fork.split && n === fork.branches.length - 1)} x={x(b.base + i)} y={BOTTOM} width={SIZE} height={SIZE} rx="3" />
        {/each}
      {/each}
    </svg>
  </div>

  <div class="status" aria-live="polite">
    {#if total === 0}
      <p>Links steht der letzte gemeinsame Block. Drücke „Nächster Block“.</p>
    {:else if fork.split}
      <p>
        <strong class="bad">Zwei Ketten.</strong> Die {strictName} Knoten folgen der oberen, die {looseName} der unteren. Seit der Änderung ist die obere
        Kette {fork.strict} {fork.strict === 1 ? 'Block' : 'Blöcke'} lang, die untere {tip}, gemeinsame Blöcke mitgezählt.
        Die {looseName} Knoten wechseln erst nach oben, wenn dort mehr Arbeit steckt. Die {strictName} wechseln nie nach unten.
      </p>
    {:else}
      <p><strong class="good">Eine Kette.</strong> Alle Knoten folgen der oberen Reihe.{#if orphans > 0}{' '}{orphans} {orphans === 1 ? 'Block' : 'Blöcke'} der {looseName} Miner {orphans === 1 ? 'ist' : 'sind'} verwaist, die Arbeit war umsonst.{/if}</p>
    {/if}
    {#if full}<p class="hint">Nach {MAX_BLOCKS} Blöcken ist hier Schluss. Setze zurück oder ändere den Regler.</p>{/if}
  </div>

  <details class="klein">
    <summary>Was hier vereinfacht ist</summary>
    <p class="hint">
      In der Demo steckt in jedem Block gleich viel Arbeit, und jeder Block der unteren Reihe verstößt gegen die Regeln der
      oberen. Im echten Netz baut ein alter Miner nach einem Soft Fork meist Blöcke, die auch die neuen Regeln einhalten.
      Niemand wechselt während des Versuchs die Software.
    </p>
  </details>
</div>

<style>
  .switch { justify-self: start; }
  .slider { display: grid; gap: 0.3rem; color: var(--fg); }
  .slider input { width: 100%; }
  .legende { display: flex; flex-wrap: wrap; gap: 0.2rem 1rem; font-size: 0.88rem; color: var(--fg-muted); }
  .marke { display: inline-block; width: 0.9rem; height: 0.9rem; vertical-align: -0.1rem; border: 2px solid; border-radius: var(--radius-sm); }
  .track { overflow-x: auto; padding: 0.4rem; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg-elevated); }
  svg { display: block; max-width: none; }
  path { fill: none; stroke: var(--fg-muted); stroke-width: 2; }
  rect { stroke-width: 2; }
  .common { fill: var(--bg-elevated); stroke: var(--fg-muted); }
  .new { fill: color-mix(in srgb, var(--info) 30%, var(--bg-elevated)); stroke: var(--info); }
  .old { fill: var(--border); stroke: var(--fg-muted); }
  .marke.new { background: color-mix(in srgb, var(--info) 30%, var(--bg-elevated)); border-color: var(--info); }
  .marke.old { background: var(--border); border-color: var(--fg-muted); }
  rect.lost { fill: var(--bg-elevated); stroke-dasharray: 4 3; }
  .marke.lost { border-style: dashed; border-color: var(--fg-muted); }
  .status { min-height: 5rem; }
  .status p { margin: 0 0 0.3rem; }
  .bad { color: var(--danger); }
  .good { color: var(--ok); }
</style>
