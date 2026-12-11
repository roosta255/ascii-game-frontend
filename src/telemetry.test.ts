// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
  createTelemetry, gameFromPath, isBackendApiUrl, isTurnUrl, percentile95,
  type Game, type TelemetryEvent,
} from './telemetry';

const API = 'https://api.example.test';

interface Sent { url: string; game: Game; events: TelemetryEvent[] }

function setup(opts: { now?: () => number; game?: () => Game; send?: (body: string) => boolean | void | Promise<boolean> } = {}) {
  const sent: Sent[] = [];
  const telemetry = createTelemetry({
    apiBase: API,
    send: (url, body) => {
      sent.push({ url, ...JSON.parse(body) });
      return opts.send ? opts.send(body) : true;
    },
    getGame: opts.game ?? (() => 'hider_seeker'),
    now: opts.now ?? (() => 0),
  });
  return { telemetry, sent };
}

describe('gameFromPath', () => {
  it('maps router paths to games', () => {
    expect(gameFromPath('/ascii-game-frontend/hs/abc/server')).toBe('hider_seeker');
    expect(gameFromPath('/hs')).toBe('hider_seeker');
    expect(gameFromPath('/ascii-game-frontend/match/xyz')).toBe('puzzle_dungeon');
    expect(gameFromPath('/ascii-game-frontend/')).toBe('puzzle_dungeon');
    expect(gameFromPath('/belzoni/1')).toBe('belzoni');
    expect(gameFromPath('/match/hsx')).toBe('puzzle_dungeon');
  });
});

describe('isBackendApiUrl / isTurnUrl', () => {
  it('tracks backend /api calls but not telemetry itself', () => {
    expect(isBackendApiUrl(`${API}/api/v1/matches`, API)).toBe(true);
    expect(isBackendApiUrl(`${API}/api/telemetry`, API)).toBe(false);
    expect(isBackendApiUrl('/labels/roles.json', API)).toBe(false);
    expect(isBackendApiUrl('/api/matches', '')).toBe(true);
  });

  it('knows the two turn routes', () => {
    expect(isTurnUrl(`${API}/api/v1/matches/m1/intents`, API)).toBe(true);
    expect(isTurnUrl(`${API}/api/match/m1/end_turn`, API)).toBe(true);
    expect(isTurnUrl('/api/match/m1/end_turn', '')).toBe(true);
    expect(isTurnUrl(`${API}/api/v1/matches/m1`, API)).toBe(false);
    expect(isTurnUrl(`${API}/api/v1/matches/m1/intents/x`, API)).toBe(false);
    expect(isTurnUrl('https://cdn.example.test/api/match/m1/end_turn', API)).toBe(false);
  });
});

describe('batching (OBS-200)', () => {
  it('sends nothing until a flush and never an empty batch', () => {
    const { telemetry, sent } = setup();
    telemetry.flush();
    expect(sent).toHaveLength(0);
    telemetry.report('js_error');
    expect(sent).toHaveLength(0);
    telemetry.flush();
    expect(sent).toEqual([{ url: `${API}/api/telemetry`, game: 'hider_seeker', events: [{ type: 'error', kind: 'js_error' }] }]);
    telemetry.flush();
    expect(sent).toHaveLength(1);
  });

  it('flushes on its own at 50 events', () => {
    const { telemetry, sent } = setup();
    for (let i = 0; i < 49; i++) telemetry.add({ type: 'frame', seconds: 0.016 });
    expect(sent).toHaveLength(0);
    telemetry.add({ type: 'frame', seconds: 0.016 });
    expect(sent).toHaveLength(1);
    expect(sent[0].events).toHaveLength(50);
    expect(telemetry.pending()).toBe(0);
  });

  it('flushes the old game before the first event of a new one', () => {
    let game: Game = 'hider_seeker';
    const { telemetry, sent } = setup({ game: () => game });
    telemetry.report('js_error');
    game = 'puzzle_dungeon';
    telemetry.report('api_error');
    expect(sent).toEqual([{ url: `${API}/api/telemetry`, game: 'hider_seeker', events: [{ type: 'error', kind: 'js_error' }] }]);
    telemetry.flush();
    expect(sent[1]).toMatchObject({ game: 'puzzle_dungeon', events: [{ type: 'error', kind: 'api_error' }] });
  });
});

describe('errors (OBS-201)', () => {
  it('accepts each kind and caps each at 10 per minute', () => {
    let t = 0;
    const { telemetry, sent } = setup({ now: () => t });
    for (const kind of ['js_error', 'api_error', 'syntax', 'unhandled_rejection', 'network'] as const) {
      expect(telemetry.report(kind)).toBe(true);
    }
    for (let i = 0; i < 20; i++) telemetry.report('js_error');
    telemetry.flush();
    const kinds = sent.flatMap((s) => s.events).map((e) => (e as { kind: string }).kind);
    expect(kinds.filter((k) => k === 'js_error')).toHaveLength(10);
    expect(new Set(kinds)).toEqual(new Set(['js_error', 'api_error', 'syntax', 'unhandled_rejection', 'network']));
    expect(telemetry.report('js_error')).toBe(false);
    t = 60_000;
    expect(telemetry.report('js_error')).toBe(true);
  });

  it('wrapFetch adds api_error for a backend 5xx and network for a throw, backend calls only', async () => {
    const { telemetry, sent } = setup();
    const fake = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/boom')) throw new TypeError('Failed to fetch');
      return new Response(null, { status: url.endsWith('/500') ? 500 : url.endsWith('/404') ? 404 : 200 });
    });
    const wrapped = telemetry.wrapFetch(fake as unknown as typeof fetch);
    await wrapped(`${API}/api/ok`);
    await wrapped(`${API}/api/404`);
    const res = await wrapped(`${API}/api/500`);
    expect(res.status).toBe(500);
    await expect(wrapped(`${API}/api/boom`)).rejects.toThrow('Failed to fetch');
    await wrapped('https://cdn.example.test/500');
    telemetry.flush();
    expect(sent[0].events).toEqual([{ type: 'error', kind: 'api_error' }, { type: 'error', kind: 'network' }]);
  });

  it('wrapFetch ignores aborted requests', async () => {
    const { telemetry } = setup();
    const aborting = (async () => { throw new DOMException('aborted', 'AbortError'); }) as unknown as typeof fetch;
    await expect(telemetry.wrapFetch(aborting)(`${API}/api/x`)).rejects.toThrow('aborted');
    expect(telemetry.pending()).toBe(0);
  });

  it('never throws when sending throws', () => {
    const telemetry = createTelemetry({
      apiBase: API,
      send: () => { throw new Error('blocked'); },
      getGame: () => 'puzzle_dungeon',
    });
    telemetry.report('js_error');
    expect(() => telemetry.flush()).not.toThrow();
  });
});

describe('action RTT (OBS-202)', () => {
  it('times both turn routes and nothing else', async () => {
    let t = 1000;
    const { telemetry, sent } = setup({ now: () => t });
    const fake = (async () => { t += 250; return new Response(null, { status: 200 }); }) as unknown as typeof fetch;
    const wrapped = telemetry.wrapFetch(fake);
    await wrapped(`${API}/api/v1/matches/m1/intents`, { method: 'POST' });
    await wrapped(`${API}/api/match/m1/end_turn`, { method: 'POST' });
    await wrapped(`${API}/api/v1/matches/m1`);
    telemetry.flush();
    expect(sent[0].events).toEqual([{ type: 'action_rtt', seconds: 0.25 }, { type: 'action_rtt', seconds: 0.25 }]);
    expect(JSON.stringify(sent)).not.toContain('m1');
  });

  it('caps a slow turn at the backend limit', async () => {
    let t = 0;
    const { telemetry, sent } = setup({ now: () => t });
    const slow = (async () => { t += 90_000; return new Response(null, { status: 200 }); }) as unknown as typeof fetch;
    await telemetry.wrapFetch(slow)(`${API}/api/match/m1/end_turn`);
    telemetry.flush();
    expect(sent[0].events).toEqual([{ type: 'action_rtt', seconds: 60 }]);
  });
});

describe('vitals (OBS-203)', () => {
  it('keeps the latest value of each vital and sends them once when flushed', () => {
    const { telemetry, sent } = setup();
    telemetry.recordVital('LCP', 1.2);
    telemetry.recordVital('LCP', 1.8);
    telemetry.recordVital('CLS', 0.05);
    telemetry.recordVital('INP', 0.2);
    telemetry.recordVital('INP', Number.NaN);
    telemetry.flushVitals();
    telemetry.flushVitals();
    telemetry.flush();
    expect(sent[0].events).toEqual([
      { type: 'vital', name: 'LCP', value: 1.8 },
      { type: 'vital', name: 'CLS', value: 0.05 },
      { type: 'vital', name: 'INP', value: 0.2 },
    ]);
  });
});

describe('frame time (OBS-204)', () => {
  it('percentile95 uses nearest rank', () => {
    expect(percentile95([])).toBeNull();
    expect(percentile95([0.5])).toBe(0.5);
    expect(percentile95(Array.from({ length: 100 }, (_, i) => i + 1))).toBe(95);
    expect(percentile95(Array.from({ length: 20 }, (_, i) => i + 1))).toBe(19);
  });

  it('adds one p95 event per window, caps samples at 2 s, and skips an empty window', () => {
    const { telemetry, sent } = setup();
    for (let i = 0; i < 19; i++) telemetry.frameSample(0.016);
    telemetry.frameSample(5);
    telemetry.frameSummary();
    telemetry.frameSummary();
    telemetry.flush();
    expect(sent[0].events).toEqual([{ type: 'frame', seconds: 0.016 }]);

    for (let i = 0; i < 100; i++) telemetry.frameSample(i < 50 ? 0.01 : 9);
    telemetry.frameSummary();
    telemetry.flush();
    expect(sent[1].events).toEqual([{ type: 'frame', seconds: 2 }]);
  });
});

describe('drops (OBS-205)', () => {
  it('counts the events of a refused send and reports them in the next batch', () => {
    let accept = false;
    const { telemetry, sent } = setup({ send: () => accept });
    telemetry.report('js_error');
    telemetry.report('syntax');
    telemetry.flush();
    accept = true;
    telemetry.report('network');
    telemetry.flush();
    expect(sent[1].events).toEqual([{ type: 'beacon_drops', count: 2 }, { type: 'error', kind: 'network' }]);
    telemetry.report('js_error');
    telemetry.flush();
    expect(sent[2].events).toEqual([{ type: 'error', kind: 'js_error' }]);
  });

  it('counts a fallback that rejects', async () => {
    let fail = true;
    const { telemetry, sent } = setup({ send: () => (fail ? Promise.resolve(false) : true) });
    telemetry.report('js_error');
    telemetry.flush();
    await Promise.resolve();
    fail = false;
    telemetry.report('api_error');
    telemetry.flush();
    expect(sent[1].events[0]).toEqual({ type: 'beacon_drops', count: 1 });
  });

  it('keeps a full batch at 50 and carries the drops to the next one', () => {
    let accept = false;
    const { telemetry, sent } = setup({ send: () => accept });
    telemetry.report('js_error');
    telemetry.flush();
    accept = true;
    for (let i = 0; i < 50; i++) telemetry.add({ type: 'frame', seconds: 0.01 });
    expect(sent[1].events).toHaveLength(50);
    expect(sent[1].events.some((e) => e.type === 'beacon_drops')).toBe(false);
    telemetry.report('network');
    telemetry.flush();
    expect(sent[2].events[0]).toEqual({ type: 'beacon_drops', count: 1 });
  });
});

describe('installTelemetry timers (OBS-200)', () => {
  it('flushes every 30 s and when the page is hidden', async () => {
    vi.useFakeTimers();
    const beacons: string[] = [];
    vi.stubGlobal('navigator', { ...navigator, sendBeacon: (_url: string, body: string) => { beacons.push(body); return true; } });
    const realFetch = window.fetch;
    try {
      const { installTelemetry, reportClientError } = await import('./telemetry');
      installTelemetry(API);
      reportClientError('js_error');
      expect(beacons).toHaveLength(0);
      vi.advanceTimersByTime(30_000);
      expect(beacons).toHaveLength(1);
      expect(JSON.parse(beacons[0]).events).toContainEqual({ type: 'error', kind: 'js_error' });

      reportClientError('js_error');
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      expect(beacons).toHaveLength(2);
    } finally {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      window.fetch = realFetch;
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
