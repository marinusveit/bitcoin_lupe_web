import { describe, expect, it } from 'vitest';
import { parseBtcAmount, parsePayment } from './payment';

describe('Betragsregel', () => {
  it.each([
    ['2,5', 250_000_000],
    ['2.5', 250_000_000],
    [' 0,00000001 ', 1],
    ['0,29', 29_000_000],
    ['21000000', 2_100_000_000_000_000],
    ['-1', -100_000_000],
  ])('liest „%s“ als %i Satoshi', (text, sats) => {
    expect(parseBtcAmount(text)).toEqual({ ok: true, sats });
  });

  it.each([
    ['', /Zahl wie 2,5/],
    ['1e3', /Zahl wie 2,5/],
    ['1.000', /Tausenderpunkt/],
    ['0,000000015', /1 Satoshi = 0,00000001 BTC/],
    ['99999999999', /zu groß/],
  ])('lehnt „%s“ mit Grund ab', (text, error) => {
    expect(parseBtcAmount(text)).toEqual({ ok: false, error: expect.stringMatching(error) });
  });

  it('verlangt einen Betrag über 0 und erlaubt die Gebühr 0', () => {
    expect(parsePayment('1', '0')).toEqual({ ok: true, amount: 100_000_000, fee: 0 });
    expect(parsePayment('0', '0,1')).toMatchObject({ ok: false, error: expect.stringMatching(/Betrag größer als 0/) });
    expect(parsePayment('1', '-0,1')).toMatchObject({ ok: false, error: expect.stringMatching(/Gebühr muss 0 oder größer/) });
  });
});
