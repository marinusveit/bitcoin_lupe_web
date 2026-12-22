import { chainHashes, chainNodeOf, confirmations, isChainNode, knowsTx, referenceNode, stats, type PresetName, type World } from '../../lib/sim';

/**
 * Geführter Einstieg in den Simulator: fünf kleine Aufgaben. Hier steht nur, wann eine Aufgabe erledigt
 * ist und was dann passiert ist; Texte und Knöpfe stehen in Aufgaben.svelte.
 */
export type AufgabeId = 'start' | 'senden' | 'warten' | 'staerke' | 'angriff';
export const AUFGABEN: readonly AufgabeId[] = ['start', 'senden', 'warten', 'staerke', 'angriff'];

/** Welt je Aufgabe: Startwerte mit kurzem Ablauf (Normalbetrieb: Blöcke in Tick 13, 20, 54, 88; Angriff: Ausgang in Tick 126). */
export const GUIDED_SEED: Record<Exclude<PresetName, 'fork'>, number> = { normal: 19, attack: 12 };
/** Zeitschritte pro Sekunde: beim Zuschauen langsam, beim Warten schneller. */
export const GUIDED_SPEED: Record<AufgabeId, number> = { start: 5, senden: 4, warten: 10, staerke: 20, angriff: 8 };
/** Der Miner, den die vierte Aufgabe stärker macht. */
export const STARK = { minerId: 'm3', hashrate: 15, blocks: 5 };

/** Was die Aufgaben sich merken müssen. */
export interface AufgabenStand {
  /** Zuletzt gesendete Zahlung und ihr Empfänger. */
  sent: { txid: string; to: string } | null;
  /** Höhe der besten Kette, als der Miner stärker wurde. */
  strongFrom: number | null;
}

/** Finder der Blöcke über `fromHeight` in der besten Kette. */
export function findersSince(world: World, fromHeight: number): string[] {
  const ref = referenceNode(world);
  return chainHashes(ref.blocks, ref.tip)
    .map((h) => ref.blocks[h]!)
    .filter((b) => b.height > fromHeight)
    .map((b) => b.minerId);
}

export function sentConfirmations(world: World, stand: AufgabenStand): number {
  const node = stand.sent && chainNodeOf(world, stand.sent.to);
  return node ? confirmations(node, stand.sent!.txid) : 0;
}

export function aufgabeErledigt(id: AufgabeId, world: World, stand: AufgabenStand): boolean {
  switch (id) {
    case 'start': {
      const s = stats(world);
      return s.height >= 1 && s.consensus.kind === 'agreed';
    }
    case 'senden':
      return stand.sent !== null && Object.values(world.nodes).filter(isChainNode).every((n) => knowsTx(n, stand.sent!.txid));
    case 'warten':
      return sentConfirmations(world, stand) >= 1;
    case 'staerke':
      return stand.strongFrom !== null && findersSince(world, stand.strongFrom).length >= STARK.blocks;
    case 'angriff':
      return world.attack !== null && world.attack.status !== 'running' && world.attack.status !== 'released';
  }
}
