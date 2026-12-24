import type { BlockHeader } from './block';

/** Auftrag für einen Mining-Lauf: Header-Mining oder vereinfachtes Text-Mining. */
type StartRequest =
  | { type: 'start'; header: BlockHeader; chunkSize?: number; startNonce?: number; target?: bigint }
  | { type: 'start-text'; prefix: string; zeros: number; chunkSize?: number; startNonce?: number };

/** Nachricht an den Mining-Worker: Lauf `id` starten oder stoppen. Mehrere Läufe dürfen gleichzeitig laufen. */
export type MiningWorkerRequest = (StartRequest & { id: number }) | { type: 'stop'; id: number };

/** Nachricht vom Mining-Worker: Fortschritt, Treffer oder alle Nonces erfolglos probiert. */
export interface MiningWorkerResponse {
  type: 'progress' | 'found' | 'exhausted';
  /** Lauf, zu dem die Nachricht gehört. */
  id: number;
  /** Bisher insgesamt probierte Nonces. */
  iterations: number;
  /** Treffer bzw. zuletzt probierter Hash (Anzeige-Hex). */
  hash: string;
  nonce: number;
  /** Reine Rechenzeit im Worker seit Beginn des Laufs in Millisekunden (ohne Start des Workers). */
  elapsedMs: number;
  /** Bisherige Verteilung der Hashes nach führenden Null-Hexzeichen (nur beim Header-Mining). */
  zeroHist?: number[];
}

/** Endergebnis eines Mining-Laufs. */
export type MiningOutcome =
  | { status: 'found' | 'exhausted'; iterations: number; hash: string; nonce: number; elapsedMs: number; zeroHist?: number[] }
  | { status: 'cancelled' }
  /** Worker nicht ladbar oder abgestürzt; `message` ist die deutsche Meldung für die Oberfläche. */
  | { status: 'error'; message: string };

/** Weitere Optionen für `startMining`. */
export interface StartMiningOptions {
  chunkSize?: number;
  startNonce?: number;
  /** Überschreibt das Ziel aus `header.nBits`. */
  target?: bigint;
}

/** Handle eines laufenden Mining-Laufs. */
export interface MiningHandle {
  promise: Promise<MiningOutcome>;
  cancel: () => void;
}

/** Startet Mining in einem Web Worker; `onProgress` erhält nach jedem Abschnitt den Zwischenstand. */
export function startMining(
  header: BlockHeader,
  onProgress: (progress: MiningWorkerResponse) => void,
  options: StartMiningOptions = {},
): MiningHandle {
  return runWorker({ type: 'start', header, ...options }, onProgress);
}

/**
 * Vereinfachtes Mining für Lehr-Demos: sucht eine Nonce, sodass SHA-256(prefix + nonce) mit
 * `zeros` Null-Hexzeichen beginnt. Läuft ebenfalls im Web Worker.
 */
export function startTextMining(
  prefix: string,
  zeros: number,
  onProgress: (progress: MiningWorkerResponse) => void,
  options: Pick<StartMiningOptions, 'chunkSize' | 'startNonce'> = {},
): MiningHandle {
  return runWorker({ type: 'start-text', prefix, zeros, ...options }, onProgress);
}

interface Run {
  onMessage: (msg: MiningWorkerResponse) => void;
  finish: (outcome: MiningOutcome) => void;
}

/** Ein gemeinsamer Worker für alle Läufe der Seite, erst beim ersten Lauf geladen. */
let sharedWorker: Worker | null = null;
let lastRunId = 0;
/** Offene Läufe; Nachrichten zu beendeten oder abgebrochenen Läufen werden ignoriert. */
const runs = new Map<number, Run>();

function getWorker(): Worker {
  if (sharedWorker) return sharedWorker;
  const worker = new Worker(new URL('./workers/mining.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<MiningWorkerResponse>) => runs.get(event.data.id)?.onMessage(event.data);
  worker.onerror = (event) => {
    // Nach einem Fehler ist der Zustand des Workers unklar: alle offenen Läufe abbrechen, beim nächsten Lauf neu laden.
    worker.terminate();
    if (sharedWorker === worker) sharedWorker = null;
    console.error('Mining-Worker abgestürzt', event.message, event.filename, event.lineno);
    const message = `Fehler im Mining-Worker: ${event.message || 'unbekannte Ursache'}`;
    for (const run of [...runs.values()]) run.finish({ status: 'error', message });
  };
  sharedWorker = worker;
  return worker;
}

function runWorker(request: StartRequest, onProgress: (progress: MiningWorkerResponse) => void): MiningHandle {
  const id = ++lastRunId;
  let worker: Worker;
  try {
    worker = getWorker();
  } catch (e) {
    // Etwa bei file:// oder gesperrten Workern.
    console.error('Mining-Worker startet nicht', e);
    const message = `Mining-Worker lässt sich nicht starten: ${e instanceof Error ? e.message : String(e)}`;
    return { promise: Promise.resolve({ status: 'error', message }), cancel: () => {} };
  }
  const promise = new Promise<MiningOutcome>((resolve) => {
    const finish = (outcome: MiningOutcome) => {
      if (runs.delete(id)) resolve(outcome);
    };
    runs.set(id, {
      finish,
      onMessage: (msg) => {
        onProgress(msg);
        if (msg.type === 'progress') return;
        const { type: status, iterations, hash, nonce, elapsedMs, zeroHist } = msg;
        finish({ status, iterations, hash, nonce, elapsedMs, zeroHist });
      },
    });
  });
  worker.postMessage({ ...request, id } satisfies MiningWorkerRequest);
  return {
    promise,
    cancel: () => {
      const run = runs.get(id);
      if (!run) return;
      worker.postMessage({ type: 'stop', id } satisfies MiningWorkerRequest);
      run.finish({ status: 'cancelled' });
    },
  };
}
