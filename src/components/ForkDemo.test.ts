// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import ForkDemo from './ForkDemo.svelte';

/** Legt die Blockfunde fest: Werte unter dem Anteil (Start 80 %) gehen an neue Miner. */
function fixRandom(values: number[]) {
  let i = 0;
  vi.spyOn(Math, 'random').mockImplementation(() => values[i++ % values.length]!);
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('ForkDemo', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('Hard Fork: nach 20 Blöcken mit neuer Mehrheit gibt es zwei Ketten', async () => {
    fixRandom([0.1, 0.1, 0.9, 0.1]);
    const { container } = render(ForkDemo);
    await click('20 Blöcke');
    expect(screen.getByText('Zwei Ketten.')).toBeTruthy();
    expect(container.querySelectorAll('rect.old')).toHaveLength(5);
    expect(container.querySelectorAll('rect.new')).toHaveLength(15);
    expect(container.querySelectorAll('rect.lost')).toHaveLength(0);
  });

  it('Soft Fork: dieselben Blockfunde ergeben eine Kette mit verwaisten Blöcken alter Miner', async () => {
    fixRandom([0.1, 0.1, 0.9, 0.1]);
    const { container } = render(ForkDemo);
    await click('Regeln verschärfen');
    await click('20 Blöcke');
    expect(screen.getByText('Zwei Ketten.')).toBeTruthy();
    await click('Nächster Block');
    expect(screen.getByText('Eine Kette.')).toBeTruthy();
    expect(container.querySelectorAll('rect.lost')).toHaveLength(5);
  });

  it('Regler ändert den Anteil der neuen Miner, Regler und Zurücksetzen beginnen von vorn', async () => {
    fixRandom([0.5]); // neuer Miner bei 80 %, alter bei 30 %
    const { container } = render(ForkDemo);
    await click('Nächster Block');
    expect(container.querySelectorAll('rect.new')).toHaveLength(1);
    await fireEvent.input(screen.getByRole('slider'), { target: { value: '0.3' } });
    expect(container.querySelectorAll('rect')).toHaveLength(1);
    await click('Nächster Block');
    expect(container.querySelectorAll('rect.old')).toHaveLength(1);
    await click('Zurücksetzen');
    expect(container.querySelectorAll('rect')).toHaveLength(1);
    expect(screen.getByText('80 %')).toBeTruthy();
  });
});
