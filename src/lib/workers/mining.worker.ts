import { mineHeader, mineText, type MineResult, type TextMineResult } from '../block';
import type { MiningWorkerRequest, MiningWorkerResponse } from '../mining-client';

/**
 * Web Worker: mint in Abschnitten, meldet Fortschritt und reagiert zwischen den Abschnitten auf „stop“.
 * Ein Worker bedient alle Läufe der Seite; jeder Lauf hat eine `id`, gleichzeitige Läufe wechseln sich ab.
 */

interface WorkerScope {
  postMessage(message: MiningWorkerResponse): void;
  onmessage: ((event: MessageEvent<MiningWorkerRequest>) => void) | null;
}

const scope = self as unknown as WorkerScope;
/** Laufende Läufe; „stop“ entfernt die `id`, der nächste Abschnitt bricht dann ab. */
const active = new Set<number>();

// Abgabe zwischen Abschnitten über einen MessageChannel statt setTimeout(0): Verschachtelte Timer
// drosseln Browser auf mindestens 4 ms, Port-Nachrichten nicht. Stopp-Nachrichten kommen trotzdem dazwischen.
const channel = new MessageChannel();
const queue: (() => void)[] = [];
channel.port1.onmessage = () => queue.shift()?.();
function later(fn: () => void): void {
  queue.push(fn);
  channel.port2.postMessage(null);
}

/** Wiederholt `chunk` ab `startNonce`, bis ein Treffer da ist, die Nonces ausgehen oder „stop“ kommt. */
function run(id: number, startNonce: number, chunk: (nonce: number) => TextMineResult & Partial<MineResult>): void {
  let nonce = startNonce;
  let iterations = 0;
  // Zeit ab dem ersten Hash messen, damit das Laden des Workers die Rate nicht verfälscht.
  const t0 = performance.now();
  let zeroHist: number[] | undefined;
  const step = (): void => {
    if (!active.has(id)) return;
    const r = chunk(nonce);
    iterations += r.iterations;
    nonce = r.nextNonce;
    zeroHist = r.zeroHist?.map((c, z) => c + (zeroHist?.[z] ?? 0));
    const type = r.found ? 'found' : r.exhausted ? 'exhausted' : 'progress';
    scope.postMessage({ type, id, iterations, hash: r.hash, nonce: r.nonce, elapsedMs: performance.now() - t0, zeroHist });
    if (type === 'progress') later(step);
    else active.delete(id);
  };
  step();
}

scope.onmessage = (event) => {
  const msg = event.data;
  if (msg.type === 'stop') {
    active.delete(msg.id);
    return;
  }
  active.add(msg.id);
  if (msg.type === 'start') {
    const { header, target, chunkSize: maxIterations = 20_000 } = msg;
    run(msg.id, msg.startNonce ?? header.nonce, (startNonce) => mineHeader(header, { maxIterations, startNonce, target }));
  } else {
    // Demo-Variante: SHA-256 über `prefix + nonce`, Treffer bei `zeros` führenden Null-Hexzeichen.
    const { prefix, zeros, chunkSize: maxIterations = 5_000 } = msg;
    run(msg.id, msg.startNonce ?? 0, (startNonce) => mineText(prefix, zeros, { maxIterations, startNonce }));
  }
};
