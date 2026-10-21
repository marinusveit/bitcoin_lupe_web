import { SATOSHI_PER_BTC } from '../block';
import { reverseHex, sha256dHex } from '../hash';
import { outpointKey, parseOutpoint } from '../transaction';
import type { Tx, TxInput, TxOutput, UtxoEntry, UtxoSet } from './types';

/** Kanonische Serialisierung: feste Feldreihenfolge, ohne `txid`. */
export function serializeTx(tx: Omit<Tx, 'txid'>): string {
  return JSON.stringify({
    inputs: tx.inputs.map((i) => ({ txid: i.txid, vout: i.vout })),
    outputs: tx.outputs.map((o) => ({ value: o.value, address: o.address })),
    coinbase: tx.coinbase ?? null,
  });
}

/** TxID in Anzeige-Reihenfolge wie bei Bitcoin: sha256d mit umgedrehter Byte-Reihenfolge. */
export function computeTxid(tx: Omit<Tx, 'txid'>): string {
  return reverseHex(sha256dHex(serializeTx(tx)));
}

export function makeTx(inputs: TxInput[], outputs: TxOutput[], coinbase?: string): Tx {
  const body: Omit<Tx, 'txid'> = coinbase === undefined ? { inputs, outputs } : { inputs, outputs, coinbase };
  return { txid: computeTxid(body), ...body };
}

export { outpointKey, parseOutpoint };

export function isCoinbase(tx: Tx): boolean {
  return tx.inputs.length === 0;
}

export function sumOutputs(tx: Tx): number {
  return tx.outputs.reduce((s, o) => s + o.value, 0);
}

/** Gebühr = Inputs minus Outputs; setzt voraus, dass alle Inputs in `utxo` liegen. */
export function txFee(tx: Tx, utxo: UtxoSet): number {
  let inSum = 0;
  for (const i of tx.inputs) inSum += utxo[outpointKey(i.txid, i.vout)]?.value ?? 0;
  return inSum - sumOutputs(tx);
}

/** Menge der Outpoints, die Transaktionen im Mempool bereits ausgeben. */
export function mempoolSpent(mempool: Record<string, Tx>): Set<string> {
  const spent = new Set<string>();
  for (const tx of Object.values(mempool)) for (const i of tx.inputs) spent.add(outpointKey(i.txid, i.vout));
  return spent;
}

/** Höhe des Blocks, in dem ausgegeben wird, und Reifefrist für Coinbase-Outputs in Blöcken. */
export interface Maturity {
  height: number;
  blocks: number;
}

/** Erste Blockhöhe, in der ein Output ausgegeben werden darf (0 für alles außer Coinbase-Outputs). */
export function spendableFrom(out: UtxoEntry, maturityBlocks: number): number {
  return out.coinbaseHeight === undefined ? 0 : out.coinbaseHeight + maturityBlocks;
}

/**
 * Prüft eine normale Transaktion gegen eine UTXO-Menge. Liefert `null` bei Erfolg,
 * sonst eine deutsche Fehlermeldung. `spent` enthält zusätzlich gesperrte Outpoints,
 * `maturity` prüft die Coinbase-Reife (ohne Angabe nicht geprüft).
 */
export function validateTx(tx: Tx, utxo: UtxoSet, spent?: Set<string>, maturity?: Maturity): string | null {
  if (tx.txid !== computeTxid(tx)) return 'TxID passt nicht zum Inhalt';
  if (tx.inputs.length === 0) return 'Transaktion hat keine Inputs';
  if (tx.outputs.length === 0) return 'Transaktion hat keine Outputs';
  const seen = new Set<string>();
  let inSum = 0;
  for (const i of tx.inputs) {
    const key = outpointKey(i.txid, i.vout);
    if (seen.has(key)) return 'Input doppelt verwendet';
    seen.add(key);
    const out = utxo[key];
    if (!out) return `Input ${shortHash(i.txid)}:${i.vout} ist unbekannt oder schon ausgegeben`;
    if (spent?.has(key)) return `Input ${shortHash(i.txid)}:${i.vout} wird schon im Mempool ausgegeben`;
    if (maturity && maturity.height < spendableFrom(out, maturity.blocks)) {
      return `Input ${shortHash(i.txid)}:${i.vout} stammt aus der Coinbase von Block ${out.coinbaseHeight} und ist erst ab Block ${spendableFrom(out, maturity.blocks)} ausgebbar`;
    }
    inSum += out.value;
  }
  for (const o of tx.outputs) {
    if (!Number.isSafeInteger(o.value) || o.value <= 0) return 'Output-Wert muss größer als 0 sein';
  }
  if (sumOutputs(tx) > inSum) return 'Outputs sind größer als Inputs';
  return null;
}

/**
 * Wendet eine (bereits geprüfte) Transaktion auf die UTXO-Menge an. `height` ist die Höhe ihres
 * Blocks; Coinbase-Outputs ab Höhe 1 merken sie sich für die Reifefrist.
 */
export function applyTx(utxo: UtxoSet, tx: Tx, height = 0): void {
  for (const i of tx.inputs) delete utxo[outpointKey(i.txid, i.vout)];
  const coinbaseHeight = isCoinbase(tx) && height > 0 ? height : undefined;
  tx.outputs.forEach((o, vout) => {
    utxo[outpointKey(tx.txid, vout)] =
      coinbaseHeight === undefined ? { value: o.value, address: o.address } : { value: o.value, address: o.address, coinbaseHeight };
  });
}

/**
 * Baut eine Zahlung: wählt unverbrauchte Outputs von `fromAddress` (größte zuerst),
 * zahlt `amount` an `toAddress` und das Wechselgeld zurück.
 */
export function buildPayment(
  utxo: UtxoSet,
  locked: Set<string>,
  fromAddress: string,
  toAddress: string,
  amount: number,
  fee: number,
): { ok: true; tx: Tx } | { ok: false; error: string } {
  if (!Number.isSafeInteger(amount) || amount <= 0) return { ok: false, error: 'Betrag muss größer als 0 sein' };
  if (!Number.isSafeInteger(fee) || fee < 0) return { ok: false, error: 'Gebühr darf nicht negativ sein' };
  const candidates = Object.entries(utxo)
    .filter(([key, o]) => o.address === fromAddress && !locked.has(key))
    .sort(([ka, a], [kb, b]) => b.value - a.value || (ka < kb ? -1 : 1));
  const inputs: TxInput[] = [];
  let sum = 0;
  for (const [key, o] of candidates) {
    if (sum >= amount + fee) break;
    inputs.push(parseOutpoint(key));
    sum += o.value;
  }
  if (sum < amount + fee) {
    return {
      ok: false,
      error: `Guthaben reicht nicht: verfügbar ${formatBtc(sum)}, nötig ${formatBtc(amount + fee)} (unbestätigte Beträge sind in diesem Simulator erst ausgebbar, wenn die Zahlung in einem Block steht)`,
    };
  }
  const outputs: TxOutput[] = [{ value: amount, address: toAddress }];
  if (sum - amount - fee > 0) outputs.push({ value: sum - amount - fee, address: fromAddress });
  return { ok: true, tx: makeTx(inputs, outputs) };
}

export function btcToSats(btc: number): number {
  return Math.round(btc * SATOSHI_PER_BTC);
}

/** Formatiert Satoshi als BTC mit deutschem Dezimalkomma, z. B. „2,5 BTC“. */
export function formatBtc(sats: number): string {
  const text = (sats / SATOSHI_PER_BTC).toFixed(8).replace(/\.?0+$/, '').replace('.', ',');
  return `${text} BTC`;
}

export function shortHash(hash: string, len = 6): string {
  return `${hash.slice(0, len)}…`;
}
