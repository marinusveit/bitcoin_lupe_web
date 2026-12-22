import { describe, expect, it } from 'vitest';
import { btcToSats, createWorld, sendTransaction, setHashrate, step, stats, type World } from '../../lib/sim';
import { aufgabeErledigt, findersSince, GUIDED_SEED, STARK, type AufgabeId, type AufgabenStand } from './aufgaben';

function runUntilDone(id: AufgabeId, world: World, stand: AufgabenStand, max = 600): number {
  const start = world.tick;
  while (!aufgabeErledigt(id, world, stand)) {
    if (world.tick - start > max) throw new Error(`Aufgabe ${id} nach ${max} Ticks nicht erledigt`);
    step(world);
  }
  return world.tick - start;
}

describe('geführte Aufgaben', () => {
  it('sind im Normalbetrieb der Reihe nach in kurzer Zeit zu schaffen', () => {
    const world = createWorld('normal', GUIDED_SEED.normal, { displayZeroBits: 1 });
    const stand: AufgabenStand = { sent: null, strongFrom: null };
    expect(aufgabeErledigt('start', world, stand)).toBe(false);
    expect(runUntilDone('start', world, stand)).toBeLessThan(40);

    expect(aufgabeErledigt('senden', world, stand)).toBe(false);
    const res = sendTransaction(world, 'alice', 'bob', btcToSats(2));
    if (!res.ok) throw new Error(res.error);
    stand.sent = { txid: res.value, to: 'bob' };
    expect(runUntilDone('senden', world, stand)).toBeLessThan(20);
    expect(runUntilDone('warten', world, stand)).toBeLessThan(100);

    stand.strongFrom = stats(world).height;
    setHashrate(world, STARK.minerId, STARK.hashrate);
    expect(runUntilDone('staerke', world, stand)).toBeLessThan(300);
    expect(findersSince(world, stand.strongFrom).filter((m) => m === STARK.minerId).length).toBeGreaterThanOrEqual(3);
  });

  it('zeigen im Angriff mit 55 % einen gelungenen Betrug', () => {
    const world = createWorld('attack', GUIDED_SEED.attack, { displayZeroBits: 1 });
    expect(runUntilDone('angriff', world, { sent: null, strongFrom: null })).toBeLessThan(200);
    expect(world.attack?.status).toBe('succeeded');
  });
});
