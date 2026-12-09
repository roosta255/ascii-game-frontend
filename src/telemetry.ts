// Client error telemetry for the observability MVP
// (ascii-game-backend/docs/observability/README.md).
//
// Sends one tiny beacon per client failure to the backend's public
// POST /api/telemetry, which counts browser_errors_total{game, kind}:
//   - js_error:  uncaught errors, unhandled promise rejections, and render
//                errors caught by an ErrorBoundary
//   - api_error: backend fetches that fail at the network level or return 5xx
//
// The beacons carry only the game and the kind. They never include messages,
// stack traces, URLs or user data. Turns are counted on the server, so the
// client sends nothing for them.

export type Game = 'puzzle_dungeon' | 'hider_seeker' | 'belzoni';
export type ErrorKind = 'js_error' | 'api_error';

// At most this many beacons per kind per window, so a render loop that throws
// every frame can't flood the endpoint.
const MAX_BEACONS_PER_WINDOW = 10;
const WINDOW_MS = 60_000;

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

export interface TelemetryDeps {
  apiBase: string;
  send: (url: string, body: string) => void;
  getGame: () => Game;
  now?: () => number;
}

export function createTelemetry(deps: TelemetryDeps) {
  const now = deps.now ?? (() => Date.now());
  const windows: Record<ErrorKind, { start: number; count: number }> = {
    js_error: { start: -Infinity, count: 0 },
    api_error: { start: -Infinity, count: 0 },
  };

  function report(kind: ErrorKind): boolean {
    const w = windows[kind];
    const t = now();
    if (t - w.start >= WINDOW_MS) {
      w.start = t;
      w.count = 0;
    }
    if (w.count >= MAX_BEACONS_PER_WINDOW) return false;
    w.count += 1;
    try {
      deps.send(`${deps.apiBase}/api/telemetry`, JSON.stringify({ game: deps.getGame(), kind }));
    } catch {
      // Telemetry must never throw into the app.
    }
    return true;
  }

  /** Wraps fetch so backend calls that fail or return 5xx report api_error. */
  function wrapFetch(fetchFn: typeof fetch): typeof fetch {
    return async (input: RequestInfo | URL, init?: RequestInit) => {
      const tracked = isBackendApiUrl(urlOf(input), deps.apiBase);
      try {
        const response = await fetchFn(input, init);
        if (tracked && response.status >= 500) report('api_error');
        return response;
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === 'AbortError';
        if (tracked && !aborted) report('api_error');
        throw err;
      }
    };
  }

  return { report, wrapFetch };
}

let active: ReturnType<typeof createTelemetry> | null = null;

/** Reports a client error from code that caught it itself (e.g. ErrorBoundary). */
export function reportClientError(kind: ErrorKind = 'js_error'): void {
  active?.report(kind);
}

function beacon(url: string, body: string): void {
  // sendBeacon posts text/plain, a CORS "simple" request: no preflight, and it
  // survives page unload. Fall back to keepalive fetch where it's missing.
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    if (navigator.sendBeacon(url, body)) return;
  }
  void fetch(url, { method: 'POST', body, keepalive: true, mode: 'no-cors' }).catch(() => {});
}

/**
 * Installs the global listeners and the fetch wrapper. Call once at startup.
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
  window.addEventListener('error', () => telemetry.report('js_error'));
  window.addEventListener('unhandledrejection', () => telemetry.report('js_error'));
  window.fetch = telemetry.wrapFetch(window.fetch.bind(window));
}
