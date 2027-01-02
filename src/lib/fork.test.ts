import { describe, expect, it } from 'vitest';
import { addBlock, blockCount, emptyFork, looseTip, orphanCount, type RuleChange } from './fork';

/** n = aktualisierter Miner findet den Block, a = nicht aktualisierter. */
const run = (change: RuleChange, finds: string) =>
  [...finds].reduce((state, f) => addBlock(state, change, f === 'n'), emptyFork());

describe('fork: Regeländerung als Kettenmodell', () => {
  it('Hard Fork mit neuer Mehrheit: zwei Ketten, die alte läuft getrennt weiter', () => {
    const s = run('hard', 'nnannnann');
    expect(s).toEqual({ strict: 2, branches: [{ base: 0, length: 7 }], split: true });
    expect(orphanCount(s)).toBe(0);
  });

  it('Hard Fork mit neuer Minderheit: neue Knoten wechseln zur alten Kette zurück', () => {
    const s = run('hard', 'naa');
    expect(s.split).toBe(false);
    expect(orphanCount(s)).toBe(1);
  });

  it('Soft Fork mit neuer Mehrheit: der Block des alten Miners verwaist', () => {
    const s = run('soft', 'nann');
    expect(s).toEqual({ strict: 3, branches: [{ base: 1, length: 1 }], split: false });
  });

  it('Soft Fork mit neuer Minderheit: die Kette bleibt gespalten', () => {
    const s = run('soft', 'aanaa');
    expect(s.split).toBe(true);
    expect([s.strict, looseTip(s)]).toEqual([1, 4]);
  });

  it('bei Gleichstand bleibt die lockere Gruppe auf ihrem Zweig; später zweigt sie neu ab', () => {
    expect(run('soft', 'an').split).toBe(true);
    const s = run('soft', 'anna');
    expect(s.branches).toEqual([{ base: 0, length: 1 }, { base: 2, length: 1 }]);
    expect(blockCount(s)).toBe(4);
  });
});
