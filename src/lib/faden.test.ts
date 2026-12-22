import { describe, expect, it } from 'vitest';
import { accepts, afterPayment, blockHash, checkBlocks, hasTarget, payCoinTo, sealBlock, START_UTXO } from './faden';

function chain() {
  const b1 = sealBlock({ nr: 1, prevHash: 'keiner', text: 'Du zahlst Bob 2 BTC' });
  const b2 = sealBlock({ nr: 2, prevHash: blockHash(b1), text: 'Carol zahlt Dan 1 BTC' });
  return [b1, b2];
}

describe('Spielfaden', () => {
  it('nimmt die erste Zahlung an und lehnt dieselben 2 BTC beim zweiten Mal ab', () => {
    const bob = payCoinTo('bob');
    expect(accepts(START_UTXO, bob)).toBe(true);
    expect(accepts(afterPayment(START_UTXO, bob), payCoinTo('carol'))).toBe(false);
  });

  it('findet eine Zahl, mit der der Fingerabdruck zwei Nullen hat', () => {
    const [b1] = chain();
    expect(blockHash(b1!)).toMatch(/^00/);
    expect(hasTarget(blockHash(b1!))).toBe(true);
  });

  it('bricht nach einer Änderung in Block 1 den Verweis in Block 2', () => {
    const [b1, b2] = chain();
    expect(checkBlocks([b1!, b2!]).map((c) => c.linkOk)).toEqual([true, true]);
    expect(checkBlocks([{ ...b1!, text: 'Du zahlst dir selbst 2 BTC' }, b2!]).map((c) => c.linkOk)).toEqual([true, false]);
  });
});
