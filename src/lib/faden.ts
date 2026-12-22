import { leadingZeroHexDigits, mineText, SATOSHI_PER_BTC } from './block';
import { sha256Hex } from './hash';
import { makeTx, outpointKey, validateTx } from './sim/tx';
import type { Tx, UtxoSet } from './sim/types';

/**
 * Fachlogik des Spielfadens auf der Startseite: ein sehr kleines Kassenbuch. Vereinfacht gegenüber
 * Bitcoin: einfaches SHA-256 über lesbaren Text statt HASH256 über den Header, zwei Nullen als Ziel,
 * keine Gebühr. Die Prüfung der doppelten Ausgabe ist dieselbe wie im Simulator (`validateTx`).
 */

/** So viele Null-Hexzeichen muss der Fingerabdruck eines Blocks vorne haben (im Mittel 256 Versuche). */
export const FADEN_ZEROS = 2;

export interface FadenBlock {
  nr: number;
  /** Fingerabdruck des Blocks davor, so wie er in diesem Block steht. */
  prevHash: string;
  text: string;
  nonce: number;
}

/** Alles, was im Block steht, bis auf die gesuchte Zahl; sie wird hinten angehängt. */
export function blockPrefix(block: Omit<FadenBlock, 'nonce'>): string {
  return `Block ${block.nr} | davor: ${block.prevHash} | ${block.text} | Zahl: `;
}

export function blockHash(block: FadenBlock): string {
  return sha256Hex(blockPrefix(block) + block.nonce);
}

export function hasTarget(hash: string): boolean {
  return leadingZeroHexDigits(hash) >= FADEN_ZEROS;
}

/** Sucht ab `startNonce` die nächste passende Zahl. */
export function sealBlock(block: Omit<FadenBlock, 'nonce'>, startNonce = 1): FadenBlock & { tries: number } {
  const result = mineText(blockPrefix(block), FADEN_ZEROS, { maxIterations: 1_000_000, startNonce });
  if (!result.found) throw new Error(`Block ${block.nr}: keine passende Zahl in ${result.iterations} Versuchen ab ${startNonce}`);
  return { ...block, nonce: result.nonce, tries: result.iterations };
}

/** Je Block der neu berechnete Fingerabdruck und ob der Verweis auf den Block davor noch stimmt. */
export function checkBlocks(blocks: FadenBlock[]): { hash: string; linkOk: boolean }[] {
  const hashes = blocks.map(blockHash);
  return blocks.map((b, i) => ({ hash: hashes[i]!, linkOk: i === 0 || b.prevHash === hashes[i - 1] }));
}

/** Dein Startguthaben: ein einziger, noch nicht ausgegebener Betrag von 2 BTC. */
const COIN = { txid: sha256Hex('Startguthaben'), vout: 0 };
const AMOUNT = 2 * SATOSHI_PER_BTC;
export const START_UTXO: UtxoSet = { [outpointKey(COIN.txid, COIN.vout)]: { value: AMOUNT, address: 'du' } };

/** Zahlung, die immer dieselben 2 BTC ausgibt, egal an wen. */
export function payCoinTo(address: string): Tx {
  return makeTx([COIN], [{ value: AMOUNT, address }]);
}

/** Bestand nach der Zahlung: der alte Betrag ist weg, der Empfänger hat einen neuen. */
export function afterPayment(utxo: UtxoSet, tx: Tx): UtxoSet {
  const next = { ...utxo };
  for (const i of tx.inputs) delete next[outpointKey(i.txid, i.vout)];
  tx.outputs.forEach((o, vout) => (next[outpointKey(tx.txid, vout)] = o));
  return next;
}

/** Nimmt ein Rechner die Zahlung an? */
export function accepts(utxo: UtxoSet, tx: Tx): boolean {
  return validateTx(tx, utxo) === null;
}
