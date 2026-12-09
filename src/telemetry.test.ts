import { describe, expect, it, vi } from 'vitest';
import { createTelemetry, gameFromPath, isBackendApiUrl } from './telemetry';

const API = 'https://api.example.test';

function setup(now = () => 0) {
  const sent: { url: string; body: unknown }[] = [];
  const telemetry = createTelemetry({
    apiBase: API,
    send: (url, body) => sent.push({ url, body: JSON.parse(body) }),
    getGame: () => 'hider_seeker',
    now,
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
    // A segment must match exactly, not just start with "hs".
    expect(gameFromPath('/match/hsx')).toBe('puzzle_dungeon');
  });
});

describe('isBackendApiUrl', () => {
  it('tracks backend /api calls but not telemetry itself', () => {
    expect(isBackendApiUrl(`${API}/api/v1/matches`, API)).toBe(true);
    expect(isBackendApiUrl(`${API}/api/telemetry`, API)).toBe(false);
    expect(isBackendApiUrl('/labels/roles.json', API)).toBe(false);
    // Local dev: API_BASE is '' and calls go through the Vite proxy.
    expect(isBackendApiUrl('/api/matches', '')).toBe(true);
  });
});

describe('createTelemetry', () => {
  it('sends only game and kind to /api/telemetry', () => {
    const { telemetry, sent } = setup();
    telemetry.report('js_error');
    expect(sent).toEqual([{ url: `${API}/api/telemetry`, body: { game: 'hider_seeker', kind: 'js_error' } }]);
  });

  it('throttles each kind to 10 beacons per minute', () => {
    let t = 0;
    const { telemetry, sent } = setup(() => t);
    for (let i = 0; i < 25; i++) telemetry.report('js_error');
    telemetry.report('api_error');
    expect(sent.filter((s) => (s.body as { kind: string }).kind === 'js_error')).toHaveLength(10);
    expect(sent).toHaveLength(11);
    t = 60_000;
    expect(telemetry.report('js_error')).toBe(true);
  });

  it('never throws when sending fails', () => {
    const telemetry = createTelemetry({
      apiBase: API,
      send: () => {
        throw new Error('blocked');
      },
      getGame: () => 'puzzle_dungeon',
    });
    expect(() => telemetry.report('js_error')).not.toThrow();
  });

  it('wrapFetch reports 5xx and network failures for backend calls only', async () => {
    const { telemetry, sent } = setup();
    const fake = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/boom')) throw new TypeError('Failed to fetch');
      return new Response(null, { status: url.endsWith('/500') ? 500 : url.endsWith('/404') ? 404 : 200 });
    });
    const wrapped = telemetry.wrapFetch(fake as unknown as typeof fetch);

    await wrapped(`${API}/api/ok`);
    await wrapped(`${API}/api/404`);
    expect(sent).toHaveLength(0);

    const res = await wrapped(`${API}/api/500`);
    expect(res.status).toBe(500); // the app still sees the real response
    await expect(wrapped(`${API}/api/boom`)).rejects.toThrow('Failed to fetch');
    await wrapped('https://cdn.example.test/500');

    expect(sent.map((s) => (s.body as { kind: string }).kind)).toEqual(['api_error', 'api_error']);
  });

  it('wrapFetch ignores aborted requests', async () => {
    const { telemetry, sent } = setup();
    const aborting = (async () => {
      throw new DOMException('aborted', 'AbortError');
    }) as unknown as typeof fetch;
    await expect(telemetry.wrapFetch(aborting)(`${API}/api/x`)).rejects.toThrow('aborted');
    expect(sent).toHaveLength(0);
  });
});
