// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import Spielfaden from './Spielfaden.svelte';

const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

async function bisSchritt3() {
  await klick('2 Bitcoin an Bob senden');
  await klick('Weiter');
  // Ein Zufallstreffer von Hand ist möglich (1 zu 256 je Versuch); dann heißt der Knopf schon „Weiter“.
  for (let i = 0; i < 4 && !screen.queryByRole('button', { name: 'Weiter' }); i++) await klick(/probieren/);
  expect(screen.getByText(/Treffer nach/)).toBeTruthy();
  await klick('Weiter');
}

describe('Spielfaden', () => {
  afterEach(cleanup);

  it('zeigt nach einem Klick, dass die Zahlung ohne Bank angekommen ist', async () => {
    render(Spielfaden);
    await klick('2 Bitcoin an Bob senden');
    expect(screen.getByText('Angekommen.')).toBeTruthy();
  });

  it('lässt doppeltes Ausgeben und Fälschen scheitern und endet mit einem Satz', async () => {
    render(Spielfaden);
    await bisSchritt3();
    await klick('Dieselben 2 Bitcoin an Carol senden');
    expect(screen.getByText('Abgelehnt.')).toBeTruthy();
    await klick('Weiter');
    expect(screen.queryByText(/passt nicht mehr/)).toBeNull();
    await klick('Block 1 heimlich ändern');
    expect(screen.getByText(/passt nicht mehr/)).toBeTruthy();
    await klick(/Fertig/);
    expect(screen.getByText(/ein Kassenbuch, das viele Rechner gemeinsam führen/)).toBeTruthy();
  });

  it('steht nach „Zurücksetzen“ wieder am Anfang', async () => {
    render(Spielfaden);
    await bisSchritt3();
    await klick('Zurücksetzen');
    expect(screen.getByRole('button', { name: '2 Bitcoin an Bob senden' })).toBeTruthy();
  });

  it('überspringt mit dem zweiten Klick eines Doppelklicks keinen Schritt', async () => {
    render(Spielfaden);
    await klick('2 Bitcoin an Bob senden');
    await fireEvent.click(screen.getByRole('button', { name: 'Weiter' }), { detail: 2 });
    expect(screen.getByRole('heading', { name: /Schick Bob/ })).toBeTruthy();
  });
});
