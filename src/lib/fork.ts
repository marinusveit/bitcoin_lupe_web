/**
 * Regeländerung im Netz als Kettenmodell. In beiden Fällen gibt es zwei Gruppen:
 * - die strenge Gruppe lehnt Blöcke der anderen ab und bleibt immer auf ihrer eigenen Kette
 *   (Hard Fork: alte Knoten, Soft Fork: neue Knoten),
 * - die lockere Gruppe hält alle Blöcke für gültig und folgt der Kette mit der meisten Arbeit.
 * Vereinfacht: Jeder Block der lockeren Gruppe verletzt die strengen Regeln, und jeder Block
 * zählt gleich viel Arbeit. Bei Gleichstand bleibt man auf der Kette, die man zuerst kannte.
 */

export type RuleChange = 'hard' | 'soft';

/** Zweig der lockeren Gruppe: `length` Blöcke, die hinter Block `base` der strengen Kette abzweigen. */
export interface LooseBranch {
  base: number;
  length: number;
}

export interface ForkState {
  /** Blöcke der strengen Kette seit der Regeländerung. */
  strict: number;
  /** Alle Zweige der lockeren Gruppe in zeitlicher Reihenfolge. */
  branches: LooseBranch[];
  /** Folgt die lockere Gruppe gerade ihrem letzten Zweig (sonst der strengen Kette)? */
  split: boolean;
}

export const emptyFork = (): ForkState => ({ strict: 0, branches: [], split: false });

/** Höhe des letzten lockeren Zweigs; 0, wenn es noch keinen gibt. */
export function looseTip(state: ForkState): number {
  const last = state.branches.at(-1);
  return last ? last.base + last.length : 0;
}

/** Gehört ein Miner zur strengen Gruppe? */
export function isStrict(change: RuleChange, updated: boolean): boolean {
  return change === 'soft' ? updated : !updated;
}

/** Hängt einen Block an, gefunden von einem aktualisierten oder nicht aktualisierten Miner. */
export function addBlock(state: ForkState, change: RuleChange, updated: boolean): ForkState {
  if (isStrict(change, updated)) {
    const strict = state.strict + 1;
    // Erst bei mehr Arbeit wechselt die lockere Gruppe; ihr Zweig ist dann verwaist.
    return { ...state, strict, split: state.split && strict <= looseTip(state) };
  }
  if (!state.split) return { ...state, branches: [...state.branches, { base: state.strict, length: 1 }], split: true };
  const last = state.branches.at(-1)!;
  return { ...state, branches: [...state.branches.slice(0, -1), { ...last, length: last.length + 1 }] };
}

/** Blöcke der lockeren Gruppe, die niemand mehr weiterführt. */
export function orphanCount(state: ForkState): number {
  const abandoned = state.split ? state.branches.slice(0, -1) : state.branches;
  return abandoned.reduce((sum, b) => sum + b.length, 0);
}

/** Zahl der Blöcke insgesamt. */
export function blockCount(state: ForkState): number {
  return state.strict + state.branches.reduce((sum, b) => sum + b.length, 0);
}
