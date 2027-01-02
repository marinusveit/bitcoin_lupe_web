// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import WalletDemo from './WalletDemo.svelte';

const addresses = (container: HTMLElement) => [...container.querySelectorAll('.addr')].map((e) => e.textContent);

describe('WalletDemo', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('meldet ein falsch abgeschriebenes Wort und zeigt nach der Korrektur wieder dieselben Adressen', async () => {
    const { container } = render(WalletDemo);
    const before = addresses(container);
    expect(before).toHaveLength(3);

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await fireEvent.click(screen.getByRole('button', { name: 'Ein Wort falsch abschreiben' }));
    expect(screen.getByText('Prüfsumme falsch.')).toBeTruthy();
    expect(screen.getByText(/Bisher 1 Fehler beim Abschreiben, davon 1 bemerkt/)).toBeTruthy();
    expect(addresses(container)).toEqual([]);

    await fireEvent.click(screen.getByRole('button', { name: 'Richtig abschreiben' }));
    expect(addresses(container)).toEqual(before);
  });

  it('öffnet eine fremde Wallet, wenn die Prüfsumme zum falschen Wort zufällig passt', async () => {
    const { container } = render(WalletDemo);
    const before = addresses(container);
    // Mit 0 wird aus „army“ das nächste Wort der Liste, und dessen Satz hat eine gültige Prüfsumme.
    vi.spyOn(Math, 'random').mockReturnValue(0);
    await fireEvent.click(screen.getByRole('button', { name: 'Ein Wort falsch abschreiben' }));
    expect(screen.getByText('Zufällig passt die Prüfsumme trotzdem.')).toBeTruthy();
    expect(addresses(container)).toHaveLength(3);
    expect(addresses(container)).not.toEqual(before);
  });

  it('öffnet mit Passphrase ohne Fehlermeldung eine andere Wallet, Zurücksetzen stellt alles wieder her', async () => {
    const { container } = render(WalletDemo);
    const before = addresses(container);
    await fireEvent.input(screen.getByRole('textbox'), { target: { value: 'Banane' } });
    expect(screen.getByText('Keine Fehlermeldung.')).toBeTruthy();
    expect(addresses(container)).toHaveLength(3);
    expect(addresses(container).some((a) => before.includes(a))).toBe(false);

    await fireEvent.click(screen.getByRole('button', { name: 'Zurücksetzen' }));
    expect(addresses(container)).toEqual(before);
  });

  it('zeigt dem Webshop dieselben Adressen, aber keinen privaten Schlüssel', async () => {
    const { container } = render(WalletDemo);
    const before = addresses(container);
    await fireEvent.click(screen.getByRole('button', { name: 'Webshop' }));
    expect(addresses(container)).toEqual(before);
    expect(screen.getAllByText('kennt der Webshop nicht')).toHaveLength(3);
  });
});
