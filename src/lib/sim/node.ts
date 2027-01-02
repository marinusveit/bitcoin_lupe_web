import type { Block, ChainNode, FullNode, SimParams, Tx, UtxoEntry, UtxoSet } from './types';
import { hashHeader, hexLeadingZeroBits, merkleRoot, nextDifficulty, subsidy } from './block';
import { applyTx, computeTxid, isCoinbase, mempoolSpent, outpointKey, shortHash, spendableFrom, sumOutputs, txFee, validateTx, type Lock, type Locks, type Maturity } from './tx';

export type ChainState = Pick<FullNode, 'mempool' | 'blocks' | 'work' | 'tip' | 'utxo' | 'txIndex' | 'orphans'>;

/** Kettenzustand eines Knotens, der nur den Genesis-Block kennt. */
export function initChainState(genesis: Block): ChainState {
  const { utxo, txIndex } = replayChain({ [genesis.hash]: genesis }, genesis.hash);
  return {
    mempool: {},
    blocks: { [genesis.hash]: genesis },
    work: { [genesis.hash]: genesis.difficulty },
    tip: genesis.hash,
    utxo,
    txIndex,
    orphans: {},
  };
}

/** Kopie des Kettenzustands (Blöcke werden geteilt, sie sind unveränderlich). */
export function copyChainState(src: ChainState): ChainState {
  return {
    mempool: { ...src.mempool },
    blocks: { ...src.blocks },
    work: { ...src.work },
    tip: src.tip,
    utxo: { ...src.utxo },
    txIndex: { ...src.txIndex },
    orphans: {},
  };
}

/** Hashes von Genesis bis `tip`. */
export function chainHashes(blocks: Record<string, Block>, tip: string): string[] {
  const out: string[] = [];
  let cur: Block | undefined = blocks[tip];
  while (cur) {
    out.push(cur.hash);
    if (cur.height === 0) break;
    cur = blocks[cur.prevHash];
  }
  return out.reverse();
}

/** Beste Kette eines Knotens von Genesis bis zum Tip. */
export function bestChain(node: ChainNode): Block[] {
  return chainHashes(node.blocks, node.tip).map((h) => node.blocks[h]!);
}

/** Baut UTXO-Menge und Tx-Index ab Genesis bis `tip` neu auf. */
function replayChain(
  blocks: Record<string, Block>,
  tip: string,
): { utxo: UtxoSet; txIndex: Record<string, string> } {
  const utxo: UtxoSet = {};
  const txIndex: Record<string, string> = {};
  for (const hash of chainHashes(blocks, tip)) {
    const block = blocks[hash]!;
    for (const tx of block.txs) {
      applyTx(utxo, tx, block.height);
      txIndex[tx.txid] = hash;
    }
  }
  return { utxo, txIndex };
}

/** UTXO-Menge nach Block `hash` (schnell, wenn `hash` der Tip ist). */
export function utxoAfter(node: ChainState, hash: string): UtxoSet {
  return hash === node.tip ? { ...node.utxo } : replayChain(node.blocks, hash).utxo;
}

/**
 * Prüft Block-Inhalt gegen die UTXO-Menge nach seinem Vorgänger. Liefert `null` oder eine
 * deutsche Fehlermeldung. `utxo` wird dabei fortgeschrieben.
 */
export function checkBlockTxs(block: Block, utxo: UtxoSet, params: SimParams): string | null {
  const [coinbase, ...rest] = block.txs;
  if (!coinbase || !isCoinbase(coinbase)) return 'Erste Transaktion ist keine Coinbase';
  if (coinbase.txid !== computeTxid(coinbase)) return 'TxID der Coinbase passt nicht';
  if (rest.length > params.maxTxPerBlock) return `Mehr als ${params.maxTxPerBlock} Transaktionen im Block`;
  for (const o of coinbase.outputs) {
    if (!Number.isSafeInteger(o.value) || o.value < 0) return 'Coinbase-Wert darf nicht negativ sein';
  }
  let fees = 0;
  const maturity: Maturity = { height: block.height, blocks: params.coinbaseMaturity };
  for (const tx of rest) {
    if (isCoinbase(tx)) return 'Mehr als eine Coinbase im Block';
    const err = validateTx(tx, utxo, undefined, maturity);
    if (err) return `Transaktion ${shortHash(tx.txid)} ungültig: ${err}`;
    fees += txFee(tx, utxo);
    applyTx(utxo, tx);
  }
  if (sumOutputs(coinbase) > subsidy(block.height, params) + fees) {
    return 'Coinbase ist größer als Blockbelohnung plus Gebühren';
  }
  applyTx(utxo, coinbase, block.height);
  return null;
}

/** Vollständige Blockprüfung. Der Vorgänger muss bekannt sein. */
export function checkBlock(node: ChainState, block: Block, params: SimParams): string | null {
  const parent = node.blocks[block.prevHash];
  if (!parent) return 'Vorgängerblock unbekannt';
  if (block.height !== parent.height + 1) return 'Höhe passt nicht zum Vorgänger';
  if (hashHeader(block.prevHash, block.merkleRoot, block.nonce, block.height) !== block.hash) {
    return 'Blockhash passt nicht zum Inhalt';
  }
  if (hexLeadingZeroBits(block.hash) < params.displayZeroBits) {
    return `Hash hat weniger als ${params.displayZeroBits} führende Nullbits`;
  }
  if (merkleRoot(block.txs.map((t) => t.txid)) !== block.merkleRoot) return 'Merkle-Root stimmt nicht';
  const expected = nextDifficulty(parent, (h) => node.blocks[h], params);
  if (Math.abs(expected - block.difficulty) > 1e-9 * expected) return 'Difficulty stimmt nicht';
  return checkBlockTxs(block, utxoAfter(node, block.prevHash), params);
}

/** Aus dem Mempool entfernte Transaktion mit der Meldung der Prüfung gegen die neue Kette. */
export interface DroppedTx {
  tx: Tx;
  error: string;
}

export type ChainUpdate =
  | { kind: 'none' }
  | { kind: 'extend'; dropped: DroppedTx[] }
  | { kind: 'reorg'; discarded: Block[]; dropped: DroppedTx[] };

/** Nimmt einen geprüften Block auf und wechselt die beste Kette, falls er mehr Arbeit hat. */
export function addBlock(node: ChainState, block: Block, params: SimParams): ChainUpdate {
  node.blocks[block.hash] = block;
  node.work[block.hash] = (node.work[block.prevHash] ?? 0) + block.difficulty;
  // Gleichstand: der zuerst gesehene Tip bleibt.
  if (node.work[block.hash]! <= node.work[node.tip]!) return { kind: 'none' };
  if (block.prevHash === node.tip) {
    for (const tx of block.txs) {
      applyTx(node.utxo, tx, block.height);
      node.txIndex[tx.txid] = block.hash;
      delete node.mempool[tx.txid];
    }
    node.tip = block.hash;
    return { kind: 'extend', dropped: pruneMempool(node) };
  }
  const oldChain = chainHashes(node.blocks, node.tip);
  const newChain = chainHashes(node.blocks, block.hash);
  let fork = 0;
  while (fork < oldChain.length && oldChain[fork] === newChain[fork]) fork++;
  const discarded = oldChain.slice(fork).map((h) => node.blocks[h]!);
  const { utxo, txIndex } = replayChain(node.blocks, block.hash);
  node.utxo = utxo;
  node.txIndex = txIndex;
  node.tip = block.hash;
  // Blockreihenfolge, Eltern vor Kindern: Eine Transaktion darf das Rückgeld einer
  // vorher zurückgelegten ausgeben (wie Bitcoin Core bei einer Reorganisation).
  const candidates = [...discarded.flatMap((b) => b.txs.filter((t) => !isCoinbase(t))), ...Object.values(node.mempool)];
  node.mempool = {};
  const work: UtxoSet = { ...node.utxo };
  const maturity = nextBlockMaturity(node, params);
  const dropped: DroppedTx[] = [];
  for (const tx of candidates) {
    if (knowsTx(node, tx.txid)) continue;
    const error = validateTx(tx, work, undefined, maturity);
    if (error === null) {
      node.mempool[tx.txid] = tx;
      applyTx(work, tx);
    } else {
      dropped.push({ tx, error });
    }
  }
  return { kind: 'reorg', discarded, dropped };
}

/**
 * UTXO-Menge plus alle Outputs der Transaktionen `txs`, zum Nachschlagen von Beträgen und Gebühren.
 * Nach einer Reorganisation kann der Mempool Ketten enthalten (ein Kind gibt Rückgeld seines Elternteils aus).
 */
export function withPendingOutputs(utxo: UtxoSet, txs: Tx[]): UtxoSet {
  const view: UtxoSet = { ...utxo };
  for (const tx of txs) tx.outputs.forEach((o, vout) => (view[outpointKey(tx.txid, vout)] = o));
  return view;
}

/** Entfernt Mempool-Transaktionen, deren Inputs weder unverbraucht noch Outputs früherer Mempool-Transaktionen sind. */
function pruneMempool(node: ChainState): DroppedTx[] {
  const dropped: DroppedTx[] = [];
  if (Object.keys(node.mempool).length === 0) return dropped;
  const work: UtxoSet = { ...node.utxo };
  for (const tx of Object.values(node.mempool)) {
    if (tx.inputs.some((i) => !work[outpointKey(i.txid, i.vout)])) {
      delete node.mempool[tx.txid];
      dropped.push({ tx, error: 'Input ist unbekannt oder schon ausgegeben' });
    } else {
      applyTx(work, tx);
    }
  }
  return dropped;
}

/** Reifeprüfung für Transaktionen im nächsten Block nach dem Tip (so prüft auch der Mempool). */
function nextBlockMaturity(node: ChainState, params: SimParams): Maturity {
  return { height: node.blocks[node.tip]!.height + 1, blocks: params.coinbaseMaturity };
}

/** Warum ein Output im nächsten Block nicht ausgebbar ist (`spent` = Outpoints in unbestätigten Zahlungen), sonst `null`. */
function lockOf(key: string, out: UtxoEntry, spent: Set<string>, { height, blocks }: Maturity): Lock | null {
  if (spent.has(key)) return { kind: 'pending' };
  const from = spendableFrom(out, blocks);
  return height < from ? { kind: 'immature', from } : null;
}

/** Alle Outpoints, die im nächsten Block nicht ausgebbar sind, mit Grund. */
export function outpointLocks(node: ChainState, params: SimParams, spent: Set<string>): Locks {
  const maturity = nextBlockMaturity(node, params);
  const locks: Locks = new Map();
  for (const [key, o] of Object.entries(node.utxo)) {
    const lock = lockOf(key, o, spent, maturity);
    if (lock) locks.set(key, lock);
  }
  return locks;
}

/**
 * Ausgebbares Guthaben einer Adresse für den nächsten Block nach derselben Regel wie `outpointLocks`.
 * `pending` steckt in unbestätigten Zahlungen, `nextMature` ist der früheste Block, ab dem ein unreifer Output ausgebbar wird (Infinity, wenn es keinen gibt).
 */
export function spendableOf(
  node: ChainState,
  address: string,
  params: SimParams,
  spent: Set<string>,
): { sum: number; pending: number; nextMature: number } {
  const maturity = nextBlockMaturity(node, params);
  let sum = 0;
  let pending = 0;
  let nextMature = Infinity;
  for (const [key, o] of Object.entries(node.utxo)) {
    if (o.address !== address) continue;
    const lock = lockOf(key, o, spent, maturity);
    if (!lock) sum += o.value;
    else if (lock.kind === 'pending') pending += o.value;
    else nextMature = Math.min(nextMature, lock.from);
  }
  return { sum, pending, nextMature };
}

/** Prüft eine Transaktion für den Mempool. `null` = gültig. */
export function checkMempoolTx(node: ChainState, tx: Tx, params: SimParams): string | null {
  if (isCoinbase(tx)) return 'Coinbase darf nicht einzeln verschickt werden';
  return validateTx(tx, node.utxo, mempoolSpent(node.mempool), nextBlockMaturity(node, params));
}

/**
 * Wählt bis zu `max` Mempool-Transaktionen nach Gebühr (absteigend) und prüft sie nacheinander
 * gegen `utxo` und die Coinbase-Reife im Block, der entsteht.
 */
export function selectTransactions(
  candidates: Tx[],
  utxo: UtxoSet,
  max: number,
  maturity: Maturity,
): { txs: Tx[]; fees: number } {
  if (candidates.length === 0) return { txs: [], fees: 0 };
  const view = withPendingOutputs(utxo, candidates);
  const withFee = candidates
    .map((tx) => ({ tx, fee: txFee(tx, view) }))
    .sort((a, b) => b.fee - a.fee || (a.tx.txid < b.tx.txid ? -1 : 1));
  const work = { ...utxo };
  const txs: Tx[] = [];
  let fees = 0;
  // Mehrere Durchläufe, damit ein Kind nach seinem Elternteil noch Platz findet.
  let rest = withFee.map((c) => c.tx);
  let progress = true;
  while (progress && txs.length < max) {
    progress = false;
    const later: Tx[] = [];
    for (const tx of rest) {
      if (txs.length >= max || validateTx(tx, work, undefined, maturity) !== null) {
        later.push(tx);
        continue;
      }
      fees += txFee(tx, work);
      applyTx(work, tx);
      txs.push(tx);
      progress = true;
    }
    rest = later;
  }
  return { txs, fees };
}

export interface Balance {
  /** Summe der UTXOs in der besten Kette (Satoshi). */
  confirmed: number;
  /** Änderung durch Mempool-Transaktionen (Satoshi, kann negativ sein). */
  unconfirmed: number;
}

/** Guthaben je Adresse aus Sicht eines Knotens. */
export function balances(node: ChainState): Record<string, Balance> {
  const out: Record<string, Balance> = {};
  const get = (a: string): Balance => (out[a] ??= { confirmed: 0, unconfirmed: 0 });
  for (const o of Object.values(node.utxo)) get(o.address).confirmed += o.value;
  const work: UtxoSet = { ...node.utxo };
  for (const tx of Object.values(node.mempool)) {
    for (const i of tx.inputs) {
      const prev = work[outpointKey(i.txid, i.vout)];
      if (prev) get(prev.address).unconfirmed -= prev.value;
    }
    for (const o of tx.outputs) get(o.address).unconfirmed += o.value;
    applyTx(work, tx);
  }
  return out;
}

/** Kennt der Knoten die Transaktion (im Mempool oder in der besten Kette)? */
export function knowsTx(node: ChainState, txid: string): boolean {
  return Boolean(node.mempool[txid] || node.txIndex[txid]);
}

/** Anzahl Bestätigungen einer Transaktion in der besten Kette (0 = unbestätigt oder unbekannt). */
export function confirmations(node: ChainState, txid: string): number {
  const hash = node.txIndex[txid];
  if (!hash) return 0;
  return node.blocks[node.tip]!.height - node.blocks[hash]!.height + 1;
}
