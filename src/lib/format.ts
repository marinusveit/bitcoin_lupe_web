/** Zahl deutsch formatiert (Tausenderpunkt, Dezimalkomma), höchstens `digits` Nachkommastellen. */
export function fmtNumber(n: number, digits = 1): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: digits });
}

/** Anteil von 0 bis 1 als Prozentangabe; das geschützte Leerzeichen hält Zahl und Zeichen zusammen. */
export function fmtPercent(share: number, digits = 1): string {
  return `${fmtNumber(share * 100, digits)}\u00a0%`;
}
