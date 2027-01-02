<script lang="ts">
  import { bytesToHex } from '../lib/hash';
  import { deriveKey, DEMO_ACCOUNT_PATH, isValidMnemonic, miscopyWord, mnemonicFromEntropy, receivingAddresses, seedFromMnemonic } from '../lib/wallet';

  /** Öffentlich bekanntes Lehrbuchbeispiel (Mastering Bitcoin), nie für echtes Geld. */
  const ORIGINAL = mnemonicFromEntropy('0c1e24e5917779d297e14d45f14e1a1a');
  const ADDRESS_COUNT = 3;

  let words = $state.raw(ORIGINAL);
  let mistakes = $state(0);
  let noticed = $state(0);
  let passphrase = $state('');
  let view = $state<'owner' | 'shop'>('owner');

  /** Stelle des falsch abgeschriebenen Worts; -1, wenn der Satz stimmt. */
  const wrongIndex = $derived(words.findIndex((w, i) => w !== ORIGINAL[i]));
  const valid = $derived(isValidMnemonic(words));
  const account = $derived(valid ? deriveKey(seedFromMnemonic(words, passphrase), DEMO_ACCOUNT_PATH) : null);
  /** Adressen entstehen in beiden Ansichten nur aus dem erweiterten öffentlichen Schlüssel. */
  const addresses = $derived(
    account ? receivingAddresses(account.publicExtendedKey, ADDRESS_COUNT) : [],
  );
  const privateKeys = $derived.by(() => {
    if (!account || view !== 'owner') return [];
    const receive = account.deriveChild(0);
    return addresses.map((_, i) => bytesToHex(receive.deriveChild(i).privateKey!));
  });

  const short = (text: string) => `${text.slice(0, 8)}…${text.slice(-6)}`;

  function miscopy() {
    // Immer vom richtigen Satz aus, damit genau ein Wort falsch ist.
    words = miscopyWord(ORIGINAL);
    mistakes++;
    if (!valid) noticed++;
  }

  function copyCorrectly() {
    words = ORIGINAL;
  }

  function reset() {
    copyCorrectly();
    mistakes = 0;
    noticed = 0;
    passphrase = '';
    view = 'owner';
  }
</script>

<div class="demo demo-card">
  <div class="callout achtung"><p><strong>Nur zum Üben.</strong> Dieser Merksatz steht in einem Lehrbuch, jeder kennt ihn. Benutze ihn nie für echtes Geld und tippe einen echten Merksatz nie in eine Webseite ein.</p></div>

  <ol class="words" aria-label="Merksatz">
    {#each words as word, i (i)}
      <li class:wrong={i === wrongIndex}><span class="nr">{i + 1}</span> {word}{#if i === wrongIndex}<span class="visually-hidden"> (falsch abgeschrieben)</span>{/if}</li>
    {/each}
  </ol>

  <div class="aktionen">
    <button type="button" class="primary" onclick={miscopy}>Ein Wort falsch abschreiben</button>
    <button type="button" onclick={copyCorrectly}>Richtig abschreiben</button>
    <button type="button" class="reset" onclick={reset}>Zurücksetzen</button>
  </div>

  <div class="status" aria-live="polite">
    {#if !valid}
      <p><strong class="bad">Prüfsumme falsch.</strong> Die Wallet merkt, dass etwas nicht stimmt, und öffnet sich nicht.</p>
    {:else if wrongIndex >= 0}
      <p><strong class="bad">Zufällig passt die Prüfsumme trotzdem.</strong> Die Wallet merkt nichts und öffnet sich, aber mit ganz anderen Adressen.</p>
    {:else if passphrase !== ''}
      <p><strong>Keine Fehlermeldung.</strong> Diese Passphrase öffnet eine andere Wallet mit anderen Adressen.</p>
    {:else}
      <p><strong class="good">Prüfsumme richtig.</strong> Aus diesen zwölf Wörtern entstehen immer dieselben Adressen.</p>
    {/if}
    {#if mistakes > 0}
      <p class="hint">Bisher {mistakes} Fehler beim Abschreiben, davon {noticed} bemerkt. Im Mittel fallen 15 von 16 auf.</p>
    {/if}
  </div>

  <label class="field">
    <span>Passphrase (freiwilliger Zusatz, hier etwas Ausgedachtes)</span>
    <input type="text" bind:value={passphrase} maxlength="40" spellcheck="false" autocomplete="off" autocapitalize="off" />
  </label>

  <div class="ansicht">
    <span id="wallet-ansicht">Wer schaut hin?</span>
    <div class="switch" role="group" aria-labelledby="wallet-ansicht">
      <button type="button" aria-pressed={view === 'owner'} onclick={() => (view = 'owner')}>Du</button>
      <button type="button" aria-pressed={view === 'shop'} onclick={() => (view = 'shop')}>Webshop</button>
    </div>
  </div>

  {#if account}
    <p class="hint">
      {#if view === 'owner'}
        Du hast den Merksatz und damit alle privaten Schlüssel. Du kannst das Geld ausgeben. Die Zeile über jeder Adresse ist ihr Pfad: Er sagt, an welcher Stelle der Wallet der Schlüssel sitzt.
      {:else}
        Merksatz und Passphrase oben kennt der Webshop nicht. Er hat nur den erweiterten öffentlichen Schlüssel <span class="hash">{short(account.publicExtendedKey)}</span>. Daraus kann er deine Adressen berechnen, aber nichts ausgeben.
      {/if}
    </p>
    <ul class="keys">
      {#each addresses as a, i (a.path)}
        <li>
          <span class="path hash">{a.path}</span>
          <span class="lbl">Adresse</span><span class="hash addr">{a.address}</span>
          <span class="lbl">Privater Schlüssel</span>
          {#if privateKeys[i]}<span class="hash">{short(privateKeys[i])}</span>{:else}<span class="unknown">kennt der Webshop nicht</span>{/if}
        </li>
      {/each}
    </ul>
  {:else}
    <p class="hint">Die Wallet lehnt den Merksatz ab und zeigt deshalb keine Adressen.</p>
  {/if}

  <details class="klein">
    <summary>Was hier vereinfacht ist</summary>
    <p class="hint">
      Die Demo rechnet wie eine echte Wallet, aber für das Testnetz, in dem Bitcoin nichts wert sind. Deshalb steht im Pfad
      1' statt 0', die Adressen beginnen mit m oder n statt mit 1 und der erweiterte öffentliche Schlüssel mit tpub statt
      mit xpub. Alles wird in deinem Browser berechnet.
    </p>
  </details>
</div>

<style>
  .callout { margin: 0; background: var(--bg-muted); font-size: 0.92rem; }
  .words { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.4rem; }
  .words li { padding: 0.3rem 0.5rem; border: 1px solid var(--border); border-radius: var(--radius-sm); font-family: var(--font-mono); font-size: 0.9rem; white-space: nowrap; }
  .words .nr { color: var(--fg-muted); font-size: 0.8em; }
  .words .wrong { border-color: var(--danger); color: var(--danger); font-weight: 700; }
  .status { min-height: 3.4rem; }
  .status p { margin: 0 0 0.3rem; }
  .bad { color: var(--danger); }
  .good { color: var(--ok); }
  .field { display: grid; gap: 0.3rem; }
  .field input { width: 100%; }
  .ansicht { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.9rem; }
  .keys { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
  .keys li { display: grid; grid-template-columns: 9rem minmax(0, 1fr); gap: 0.1rem 0.8rem; padding-top: 0.5rem; border-top: 1px solid var(--border); }
  .path { grid-column: 1 / -1; color: var(--fg-muted); }
  .lbl { font-size: 0.88rem; color: var(--fg-muted); }
  .addr { font-weight: 700; }
  .unknown { font-size: 0.9rem; color: var(--fg-muted); }
  @media (max-width: 560px) { .words { grid-template-columns: 1fr 1fr; } .keys li { grid-template-columns: minmax(0, 1fr); } .lbl { margin-top: 0.2rem; } }
</style>
