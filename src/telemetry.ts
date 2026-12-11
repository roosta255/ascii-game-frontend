// Browser telemetry v2 (ascii-game-backend docs/observability, job obs-2a).
//
// Events go into one in-memory batch per game and are sent to the backend's
// public POST /api/telemetry as {"game": G, "events": [...]}:
//   - {type:"error", kind}: js_error (uncaught errors, ErrorBoundary catches),
//     syntax (an uncaught SyntaxError), unhandled_rejection, network (a backend
//     fetch that throws) and api_error (a backend 5xx). At most 10 per kind
//     per minute, so a render loop that throws every frame can't flood it.
//   - {type:"action_rtt", seconds}: a turn request's round trip.
//   - {type:"vital", name, value}: INP and LCP in seconds, CLS unitless.
//   - {type:"frame", seconds}: the 95th-percentile frame time of 30 s.
//   - {type:"beacon_drops", count}: events lost by earlier failed sends.
// A batch is sent at 50 events, every 30 s, when the page is hidden, and
// before the first event of a different game. Events never carry messages,
// stack traces, URLs, match ids or accounts.

export type Game = 'puzzle_dungeon' | 'hider_seeker' | 'belzoni';
export type ErrorKind = 'js_error' | 'api_error' | 'syntax' | 'unhandled_rejection' | 'network';
export type VitalName = 'INP' | 'LCP' | 'CLS';

export type TelemetryEvent =
  | { type: 'error'; kind: ErrorKind }
  | { type: 'action_rtt'; seconds: number }
  | { type: 'vital'; name: VitalName; value: number }
  | { type: 'frame'; seconds: number }
  | { type: 'beacon_drops'; count: number };

const MAX_ERRORS_PER_WINDOW = 10;
const WINDOW_MS = 60_000;
export const MAX_BATCH_EVENTS = 50;
export const FLUSH_INTERVAL_MS = 30_000;
const MAX_FRAME_SECONDS = 2;
const MAX_DROP_COUNT = 1000;
// The backend (obs-1c) refuses a whole batch with a value past these.
const MAX_SECONDS = 60;
const MAX_CLS = 10;

/** The game the current page belongs to, from the router path. */
export function gameFromPath(pathname: string): Game {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.includes('hs')) return 'hider_seeker';
  if (segments.includes('belzoni')) return 'belzoni';
  return 'puzzle_dungeon';
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

/** True for a request to the game backend's /api, other than telemetry itself. */
export function isBackendApiUrl(url: string, apiBase: string): boolean {
  const prefix = `${apiBase}/api/`;
  if (!url.startsWith(prefix)) return false;
  return !url.startsWith(`${apiBase}/api/telemetry`);
}

/** True for a turn request: hider-seeker intents or puzzle-dungeon end_turn. */
export function isTurnUrl(url: string, apiBase: string): boolean {
  if (!isBackendApiUrl(url, apiBase)) return false;
  const path = url.slice(apiBase.length).split('?')[0];
  return /^\/api\/v1\/matches\/[^/]+\/intents$/.test(path) || /^\/api\/match\/[^/]+\/end_turn$/.test(path);
}

/** The 95th percentile of the samples (nearest rank), or null when empty. */
export function percentile95(samples: number[]): number | null {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
}

export interface TelemetryDeps {
  apiBase: string;
  /** Sends one batch body. Returns false (or a promise of false) when it was dropped. */
  send: (url: string, body: string) => boolean | void | Promise<boolean>;
  getGame: () => Game;
  now?: () => number;
}

export function createTelemetry(deps: TelemetryDeps) {
  const now = deps.now ?? (() => Date.now());
  const windows = new Map<ErrorKind, { start: number; count: number }>();
  let batch: TelemetryEvent[] = [];
  let batchGame: Game | null = null;
  let drops = 0;
  const vitals = new Map<VitalName, number>();
  let frames: number[] = [];

  function addDrops(count: number) {
    drops = Math.min(MAX_DROP_COUNT, drops + count);
  }

  function flush(): void {
    if (batch.length === 0 || batchGame === null) return;
    // The drops event rides along only while the batch has room under the
    // backend's 50-event limit; otherwise it waits for the next batch.
    const carried = drops > 0 && batch.length < MAX_BATCH_EVENTS ? drops : 0;
    const events = carried > 0 ? [{ type: 'beacon_drops', count: carried } as TelemetryEvent, ...batch] : batch;
    const lost = batch.length + carried;
    const body = JSON.stringify({ game: batchGame, events });
    batch = [];
    drops -= carried;
    try {
      const result = deps.send(`${deps.apiBase}/api/telemetry`, body);
      if (result === false) {
        addDrops(lost);
      } else if (result instanceof Promise) {
        result.then((ok) => { if (!ok) addDrops(lost); }, () => addDrops(lost));
      }
    } catch {
      addDrops(lost);  // telemetry must never throw into the app
    }
  }

  function add(event: TelemetryEvent): void {
    const game = deps.getGame();
    if (batchGame !== null && game !== batchGame) flush();
    batchGame = game;
    batch.push(event);
    if (batch.length >= MAX_BATCH_EVENTS) flush();
  }

  /** Adds an error event, at most 10 per kind per minute. Returns false when capped. */
  function report(kind: ErrorKind): boolean {
    const t = now();
    let w = windows.get(kind);
    if (!w || t - w.start >= WINDOW_MS) {
      w = { start: t, count: 0 };
      windows.set(kind, w);
    }
    if (w.count >= MAX_ERRORS_PER_WINDOW) return false;
    w.count += 1;
    add({ type: 'error', kind });
    return true;
  }

  /** Wraps fetch: turn requests add action_rtt; backend 5xx and throws add errors. */
  function wrapFetch(fetchFn: typeof fetch): typeof fetch {
    return async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = urlOf(input);
      const tracked = isBackendApiUrl(url, deps.apiBase);
      const turn = isTurnUrl(url, deps.apiBase);
      const start = now();
      try {
        const response = await fetchFn(input, init);
        if (turn) add({ type: 'action_rtt', seconds: Math.min(MAX_SECONDS, Math.max(0, (now() - start) / 1000)) });
        if (tracked && response.status >= 500) report('api_error');
        return response;
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === 'AbortError';
        if (tracked && !aborted) report('network');
        throw err;
      }
    };
  }

  /** Remembers the latest value of a vital; sent by flushVitals (page hidden). */
  function recordVital(name: VitalName, value: number): void {
    if (Number.isFinite(value) && value >= 0) vitals.set(name, Math.min(value, name === 'CLS' ? MAX_CLS : MAX_SECONDS));
  }

  function flushVitals(): void {
    for (const [name, value] of vitals) add({ type: 'vital', name, value });
    vitals.clear();
  }

  /** One frame duration in seconds, capped at 2 s. */
  function frameSample(seconds: number): void {
    if (Number.isFinite(seconds) && seconds >= 0) frames.push(Math.min(seconds, MAX_FRAME_SECONDS));
  }

  /** Adds the window's p95 frame time as one event, then starts a new window. */
  function frameSummary(): void {
    const p95 = percentile95(frames);
    frames = [];
    if (p95 !== null) add({ type: 'frame', seconds: p95 });
  }

  return {
    report, wrapFetch, add, flush, recordVital, flushVitals, frameSample, frameSummary,
    pending: () => batch.length,
  };
}

let active: ReturnType<typeof createTelemetry> | null = null;

/** Reports a client error from code that caught it itself (e.g. ErrorBoundary). */
export function reportClientError(kind: ErrorKind = 'js_error'): void {
  active?.report(kind);
}

function beacon(url: string, body: string): boolean | Promise<boolean> {
  // sendBeacon posts text/plain, a CORS "simple" request: no preflight, and it
  // survives page unload. Fall back to keepalive fetch where it's missing or refuses.
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    if (navigator.sendBeacon(url, body)) return true;
  }
  return fetch(url, { method: 'POST', body, keepalive: true, mode: 'no-cors' }).then(() => true, () => false);
}

function observe(type: string, onEntries: (entries: PerformanceEntry[]) => void, extra: Record<string, unknown> = {}) {
  try {
    if (typeof PerformanceObserver === 'undefined') return;
    new PerformanceObserver((list) => onEntries(list.getEntries())).observe({ type, buffered: true, ...extra });
  } catch {
    // Entry type not supported by this browser.
  }
}

function installVitals(telemetry: ReturnType<typeof createTelemetry>) {
  observe('largest-contentful-paint', (entries) => {
    const last = entries[entries.length - 1];
    if (last) telemetry.recordVital('LCP', last.startTime / 1000);
  });
  let cls = 0;
  observe('layout-shift', (entries) => {
    for (const entry of entries as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
      if (!entry.hadRecentInput) cls += entry.value;
    }
    telemetry.recordVital('CLS', cls);
  });
  let inp = 0;
  observe('event', (entries) => {
    for (const entry of entries) inp = Math.max(inp, entry.duration);
    telemetry.recordVital('INP', inp / 1000);
  }, { durationThreshold: 40 });
}

/**
 * Installs the global listeners, the fetch wrapper, the vitals observers, the
 * frame sampler and the flush timer. Call once at startup.
 * apiBase defaults to the build's API_BASE global (vite.config.js `define`).
 */
export function installTelemetry(apiBase: string = API_BASE): void {
  if (active || typeof window === 'undefined') return;
  const telemetry = createTelemetry({
    apiBase,
    send: beacon,
    getGame: () => gameFromPath(window.location.pathname),
  });
  active = telemetry;

  window.addEventListener('error', (event) =>
    telemetry.report(event.error instanceof SyntaxError ? 'syntax' : 'js_error'));
  window.addEventListener('unhandledrejection', () => telemetry.report('unhandled_rejection'));
  window.fetch = telemetry.wrapFetch(window.fetch.bind(window));
  installVitals(telemetry);

  let lastFrame: number | null = null;
  const tick = (t: number) => {
    if (lastFrame !== null) telemetry.frameSample((t - lastFrame) / 1000);
    lastFrame = t;
    window.requestAnimationFrame(tick);
  };
  if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(tick);

  window.setInterval(() => {
    telemetry.frameSummary();
    telemetry.flush();
  }, FLUSH_INTERVAL_MS);
  document.addEventListener('visibilitychange', () => {
    lastFrame = null;  // rAF pauses while hidden; don't count the gap as a frame
    if (document.visibilityState === 'hidden') {
      telemetry.flushVitals();
      telemetry.frameSummary();
      telemetry.flush();
    }
  });
}
