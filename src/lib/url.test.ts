import { describe, expect, it } from 'vitest';
import { withBase } from './url';

describe('withBase', () => {
  it('stellt den Basis-Pfad voran, mit und ohne Schrägstrich am Ende', () => {
    expect(withBase('/simulator/', '/bitcoin/')).toBe('/bitcoin/simulator/');
    expect(withBase('/simulator/', '/bitcoin')).toBe('/bitcoin/simulator/');
    expect(withBase('/', '/bitcoin/')).toBe('/bitcoin/');
  });

  it('lässt Pfade ohne Basis, Anker und fremde Adressen unverändert', () => {
    expect(withBase('/simulator/', '/')).toBe('/simulator/');
    expect(withBase('#demo', '/bitcoin/')).toBe('#demo');
    expect(withBase('https://bitcoin.org/bitcoin.pdf', '/bitcoin/')).toBe('https://bitcoin.org/bitcoin.pdf');
  });
});
