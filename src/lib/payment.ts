import { SATOSHI_PER_BTC } from './block';

/** Gelesener Betrag in Satoshi oder eine deutsche Meldung, warum die Eingabe keiner ist. */
export type ParsedAmount = { ok: true; sats: number } | { ok: false; error: string };

/**
 * Liest einen BTC-Betrag streng: Ziffern, optional Komma oder Punkt mit höchstens 8 Nachkommastellen.
 * Tausenderpunkte, Hex, Exponenten und Bruchteile eines Satoshi werden abgelehnt statt still umgedeutet.
 */
export function parseBtcAmount(text: string): ParsedAmount {
  const fail = (error: string): ParsedAmount => ({ ok: false, error });
  const t = text.trim();
  if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) {
    return fail('Bitte ohne Tausenderpunkt eingeben und Nachkommastellen mit Komma abtrennen, z. B. 2,5.');
  }
  const m = /^(-?)(\d+)(?:[.,](\d+))?$/.exec(t);
  if (!m) return fail('Bitte eine Zahl wie 2,5 eingeben.');
  const frac = m[3] ?? '';
  if (frac.length > 8) return fail('Höchstens 8 Nachkommastellen: Der kleinste Betrag ist 1 Satoshi = 0,00000001 BTC.');
  const sats = Number(m[2]) * SATOSHI_PER_BTC + Number(frac.padEnd(8, '0'));
  if (!Number.isSafeInteger(sats)) return fail('Diese Zahl ist zu groß.');
  return { ok: true, sats: m[1] ? -sats : sats };
}

/** Liest Betrag und Gebühr einer Zahlung: Der Betrag muss größer als 0 sein, die Gebühr darf 0 sein. */
export function parsePayment(
  amountText: string,
  feeText: string,
): { ok: true; amount: number; fee: number } | { ok: false; error: string } {
  const amount = parseBtcAmount(amountText);
  const fee = parseBtcAmount(feeText);
  if (!amount.ok) return { ok: false, error: `Betrag: ${amount.error}` };
  if (!fee.ok) return { ok: false, error: `Gebühr: ${fee.error}` };
  if (amount.sats <= 0) return { ok: false, error: 'Gib einen Betrag größer als 0 ein, z. B. 2,5.' };
  if (fee.sats < 0) return { ok: false, error: 'Die Gebühr muss 0 oder größer sein.' };
  return { ok: true, amount: amount.sats, fee: fee.sats };
}

/**
 * Wählt Outputs (größte zuerst), bis `need` Satoshi gedeckt sind. `change` ist das Wechselgeld,
 * negativ, wenn alle Outputs zusammen nicht reichen.
 */
export function selectCoins<T extends { value: number }>(
  coins: [key: string, out: T][],
  need: number,
): { chosen: [key: string, out: T][]; change: number } {
  const chosen: [string, T][] = [];
  let sum = 0;
  for (const coin of [...coins].sort(([ka, a], [kb, b]) => b.value - a.value || (ka < kb ? -1 : 1))) {
    if (sum >= need) break;
    chosen.push(coin);
    sum += coin[1].value;
  }
  return { chosen, change: sum - need };
}
