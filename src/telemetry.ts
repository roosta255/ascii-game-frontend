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

// New telemetry event types
export type TelemetryEvent =
  | { type: 'error'; kind: 'unhandled_rejection' | 'syntax' | 'js_error' | 'network' | 'api_error' }
  | { type: 'action_rtt'; seconds: number }
  | { type: 'vital'; name: string; value: number }
  | { type: 'frame'; seconds: number }
  | { type: 'beacon_drops'; count: number };

// In-memory batch object keyed by the current game identifier
const batches: Record<string, TelemetryEvent[]> = {};
let currentGame: string | null = null;
let flushTimer: number | null = null;
let frameSampleTimer: number | null = null;
let frameSamples: number[] = [];
let beaconDropCount = 0;

// Turn request URL patterns
const TURN_REQUEST_PATTERNS = [
  /\/api\/v1\/matches\/[^\/]+\/intents$/,
  /\/api\/match\/[^\/]+\/end_turn$/
];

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
      const url = urlOf(input);
      
      // Measure RTT for turn requests
      let startTime: number | null = null;
      if (TURN_REQUEST_PATTERNS.some(pattern => pattern.test(url))) {
        startTime = now();
      }
      
      try {
        const response = await fetchFn(input, init);
        
        // Report RTT for turn requests
        if (startTime !== null && response.ok) {
          const rtt = (now() - startTime) / 1000; // Convert to seconds
          addEventToBatch({ type: 'action_rtt', seconds: rtt });
        }
        
        if (tracked && response.status >= 500) report('api_error');
        return response;
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === 'AbortError';
        if (tracked && !aborted) {
          // Report network error for failed requests
          addEventToBatch({ type: 'error', kind: 'network' });
          report('api_error');
        }
        throw err;
      }
    };
  }

  // Add an event to the current batch
  function addEventToBatch(event: TelemetryEvent): void {
    if (currentGame === null) {
      currentGame = deps.getGame();
    }
    
    if (!batches[currentGame]) {
      batches[currentGame] = [];
    }
    
    batches[currentGame].push(event);
    
    // Flush batch when it reaches 50 events
    if (batches[currentGame].length >= 50) {
      flushBatch(currentGame, deps.apiBase);
    }
  }

  return { report, wrapFetch, addEventToBatch };
}

let active: ReturnType<typeof createTelemetry> | null = null;

/** Reports a client error from code that caught it itself (e.g. ErrorBoundary). */
export function reportClientError(kind: ErrorKind = 'js_error'): void {
  active?.report(kind);
}

// Flush the batch for a specific game
function flushBatch(game: string, apiBase: string): void {
  if (!batches[game] || batches[game].length === 0) return;
  
  const events = batches[game];
  delete batches[game];
  
  // Add beacon drop count if there were any drops
  if (beaconDropCount > 0) {
    events.push({ type: 'beacon_drops', count: beaconDropCount });
    beaconDropCount = 0;
  }
  
  const body = JSON.stringify({ game, events });
  
  // Send using navigator.sendBeacon with fallback to fetch
  let sentSuccessfully = false;
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    sentSuccessfully = navigator.sendBeacon(`${apiBase}/api/telemetry`, body);
  }
  
  if (!sentSuccessfully) {
    // Fallback to fetch with keepalive
    void fetch(`${apiBase}/api/telemetry`, { 
      method: 'POST', 
      body, 
      keepalive: true,
      mode: 'no-cors'
    }).catch(() => {
      // Count this as a drop
      beaconDropCount += events.length;
    });
  }
}

// Flush all batches (used for visibility change and game changes)
function flushAllBatches(apiBase: string): void {
  for (const game in batches) {
    flushBatch(game, apiBase);
  }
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
  
  // Set up error listeners
  window.addEventListener('error', (event) => {
    if (active) {
      // Report as a js_error for regular errors
      active.addEventToBatch({ type: 'error', kind: 'js_error' });
      
      // Also check for syntax errors specifically
      if (event.error instanceof SyntaxError) {
        active.addEventToBatch({ type: 'error', kind: 'syntax' });
      }
    }
  });
  
  window.addEventListener('unhandledrejection', () => {
    if (active) {
      // Report as unhandled_rejection for promise rejections
      active.addEventToBatch({ type: 'error', kind: 'unhandled_rejection' });
    }
  });
  
  // Set up fetch wrapper
  window.fetch = telemetry.wrapFetch(window.fetch.bind(window));
  
  // Set up batch flushing timers
  if (typeof window !== 'undefined') {
    // Flush every 30 seconds
    flushTimer = window.setInterval(() => {
      flushAllBatches(apiBase);
    }, 30_000);
    
    // Flush on visibility change to hidden
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushAllBatches(apiBase);
      }
    });
    
    // Set up frame sampling
    function sampleFrame() {
      if (document.visibilityState === 'visible') {
        const start = performance.now();
        requestAnimationFrame(() => {
          const duration = Math.min((performance.now() - start) / 1000, 2); // Cap at 2s
          frameSamples.push(duration);
        });
      }
      frameSampleTimer = requestAnimationFrame(sampleFrame);
    }
    
    if (typeof requestAnimationFrame !== 'undefined') {
      frameSampleTimer = requestAnimationFrame(sampleFrame);
    }
    
    // Periodically compute and report frame percentile every 30 seconds
    setInterval(() => {
      if (frameSamples.length > 0) {
        // Sort samples
        const sorted = [...frameSamples].sort((a, b) => a - b);
        
        // Calculate 95th percentile
        const index = Math.floor(sorted.length * 0.95);
        const percentile = sorted[Math.min(index, sorted.length - 1)];
        
        // Add frame event to batch
        if (active) {
          active.addEventToBatch({ type: 'frame', seconds: percentile });
        }
        
        // Clear samples for next interval
        frameSamples = [];
      }
    }, 30_000);
    
    // Set up route change listener to flush on game changes
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;
    
    function handleRouteChange() {
      flushAllBatches(apiBase);
    }
    
    if (typeof history.pushState === 'function') {
      history.pushState = function(...args) {
        const result = originalPushState.apply(this, args);
        handleRouteChange();
        return result;
      };
    }
    
    if (typeof history.replaceState === 'function') {
      history.replaceState = function(...args) {
        const result = originalReplaceState.apply(this, args);
        handleRouteChange();
        return result;
      };
    }
    
    window.addEventListener('popstate', handleRouteChange);
  }
}

// Export for testing
export { batches, currentGame, flushBatch, flushAllBatches, frameSamples, beaconDropCount };