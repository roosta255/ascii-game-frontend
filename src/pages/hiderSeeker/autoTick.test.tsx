// @vitest-environment jsdom
import { screen, fireEvent, act } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';
import { AUTO_TICK_MS } from '../../hiderSeeker/HsMatchContext';
import { createHsClient } from '../../hiderSeeker/hsApi';

const ADVANCED = { advanced: true, status: 'APPLIED', rule_outcome: 'ACCEPTED', ticks_advanced: 1, tick: 18, revision: 12 };

type Calls = [string, RequestInit | undefined][];

function autoTickCalls(fetchFn: ReturnType<typeof stubFetch>) {
  return (fetchFn.mock.calls as unknown as Calls).filter(([url]) => url.includes('/auto-tick'));
}

async function waitTicks(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('auto-advance', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // Clear localStorage before each test
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('HSUI-280: autoTick posts the account to /auto-tick', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ advanced: false }), { status: 200 }));
    const client = createHsClient('http://api', fetchFn, () => 'k');
    const response = await client.autoTick('m1', 'alice');
    expect(response.status).toBe(200);
    const [url, init] = (fetchFn.mock.calls as unknown as Calls)[0];
    expect(url).toBe('http://api/api/v1/matches/m1/auto-tick');
    expect(init!.method).toBe('POST');
    expect(JSON.parse(String(init!.body))).toEqual({ account: 'alice' });
  });

  it('HSUI-281: the Player page has an Auto-advance toggle, OFF to start', async () => {
    const fetchFn = stubFetch({ '/auto-tick': ADVANCED, '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/player');
    const button = await screen.findByRole('button', { name: 'Auto-advance: OFF' });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    await waitTicks(AUTO_TICK_MS * 2);
    expect(autoTickCalls(fetchFn).length).toBe(0);
  });

  it('HSUI-282: while ON, the client asks for a tick every 10 seconds, and stops when turned OFF', async () => {
    const fetchFn = stubFetch({ '/auto-tick': ADVANCED, '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/player');
    fireEvent.click(await screen.findByRole('button', { name: 'Auto-advance: OFF' }));
    const on = screen.getByRole('button', { name: 'Auto-advance: ON' });
    expect(on.getAttribute('aria-pressed')).toBe('true');

    await waitTicks(AUTO_TICK_MS - 100);
    expect(autoTickCalls(fetchFn).length).toBe(0);
    await waitTicks(100);
    expect(autoTickCalls(fetchFn).length).toBe(1);
    await waitTicks(AUTO_TICK_MS);
    expect(autoTickCalls(fetchFn).length).toBe(2);
    const [url, init] = autoTickCalls(fetchFn)[0];
    expect(url).toContain('/api/v1/matches/m1/auto-tick');
    expect(JSON.parse(String(init!.body))).toEqual({ account: 'alice' });

    fireEvent.click(screen.getByRole('button', { name: 'Auto-advance: ON' }));
    await waitTicks(AUTO_TICK_MS * 2);
    expect(autoTickCalls(fetchFn).length).toBe(2);
  });

  it('HSUI-283: auto-advance keeps running on other pages of the match', async () => {
    const fetchFn = stubFetch({ '/auto-tick': ADVANCED, '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/player');
    fireEvent.click(await screen.findByRole('button', { name: 'Auto-advance: OFF' }));
    fireEvent.click(screen.getByRole('link', { name: 'Rack' }));
    await screen.findByText('Server 1');
    await waitTicks(AUTO_TICK_MS);
    expect(autoTickCalls(fetchFn).length).toBe(1);
  });

  it('HSUI-284: an error answer turns auto-advance OFF and shows the message', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      if (url.includes('/auto-tick')) {
        return new Response(JSON.stringify({ error: 'MATCH_NOT_ACTIVE', message: 'The match is not active' }), { status: 409 });
      }
      const body = url.includes('/views/hider/latest') ? HIDER_VIEW : MATCH;
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchFn);
    renderAt('alice', '/hs/m1/player');
    fireEvent.click(await screen.findByRole('button', { name: 'Auto-advance: OFF' }));
    await waitTicks(AUTO_TICK_MS);
    expect(await screen.findByText('The match is not active')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Auto-advance: OFF' })).toBeTruthy();
    await waitTicks(AUTO_TICK_MS * 2);
    expect((fetchFn.mock.calls as unknown as Calls).filter(([url]) => url.includes('/auto-tick')).length).toBe(1);
  });

  it('HSUI-285: no toggle once the match is over, and spectators get none', async () => {
    stubFetch({ '/views/hider/latest': { ...HIDER_VIEW, phase: 'COMPLETE' }, '/matches/m1': MATCH });
    const { unmount } = renderAt('alice', '/hs/m1/player');
    await screen.findByText('Resource');
    expect(screen.queryByRole('button', { name: /Auto-advance/ })).toBeNull();
    unmount();

    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/player');
    await screen.findByText('T17 ACTIVE │ WATCHING');
    expect(screen.queryByRole('button', { name: /Auto-advance/ })).toBeNull();
  });

  it('HSUI-286: the Pass time page and its menu link are gone', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/pass');
    expect(await screen.findByText('No such page.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Pass time' })).toBeNull();
  });

  // FE-300 tests
  it('FE-300: Auto-advance setting is saved in browser per match and persists across unmount/remount', async () => {
    const fetchFn = stubFetch({ '/auto-tick': ADVANCED, '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    
    // Turn ON auto-advance
    renderAt('alice', '/hs/m1/player');
    fireEvent.click(await screen.findByRole('button', { name: 'Auto-advance: OFF' }));
    const onButton = screen.getByRole('button', { name: 'Auto-advance: ON' });
    expect(onButton).toBeTruthy();
    
    // Unmount and remount for same match
    const { unmount } = renderAt('alice', '/hs/m1/player');
    await screen.findByRole('button', { name: 'Auto-advance: ON' });
    const onButton2 = screen.getByRole('button', { name: 'Auto-advance: ON' });
    expect(onButton2).toBeTruthy();
    unmount();
    
    // Turn OFF auto-advance
    renderAt('alice', '/hs/m1/player');
    fireEvent.click(await screen.findByRole('button', { name: 'Auto-advance: ON' }));
    const offButton = screen.getByRole('button', { name: 'Auto-advance: OFF' });
    expect(offButton).toBeTruthy();
    
    // Unmount and remount for same match
    const { unmount: unmount2 } = renderAt('alice', '/hs/m1/player');
    await screen.findByRole('button', { name: 'Auto-advance: OFF' });
    const offButton2 = screen.getByRole('button', { name: 'Auto-advance: OFF' });
    expect(offButton2).toBeTruthy();
    unmount2();
    
    // Load different match ID and assert it's OFF
    renderAt('alice', '/hs/m2/player');
    await screen.findByRole('button', { name: 'Auto-advance: OFF' });
    const offButton3 = screen.getByRole('button', { name: 'Auto-advance: OFF' });
    expect(offButton3).toBeTruthy();
  });

  it('FE-300: Auto-advance OFF is saved when turned off by error answer', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      if (url.includes('/auto-tick')) {
        return new Response(JSON.stringify({ error: 'MATCH_NOT_ACTIVE', message: 'The match is not active' }), { status: 409 });
      }
      const body = url.includes('/views/hider/latest') ? HIDER_VIEW : MATCH;
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchFn);
    
    // Turn ON auto-advance
    renderAt('alice', '/hs/m1/player');
    fireEvent.click(await screen.findByRole('button', { name: 'Auto-advance: OFF' }));
    const onButton = screen.getByRole('button', { name: 'Auto-advance: ON' });
    expect(onButton).toBeTruthy();
    
    // Trigger error to turn it off
    await waitTicks(AUTO_TICK_MS);
    expect(await screen.findByText('The match is not active')).toBeTruthy();
    const offButton = screen.getByRole('button', { name: 'Auto-advance: OFF' });
    expect(offButton).toBeTruthy();
    
    // Unmount and remount for same match - should still be OFF
    const { unmount } = renderAt('alice', '/hs/m1/player');
    await screen.findByRole('button', { name: 'Auto-advance: OFF' });
    const offButton2 = screen.getByRole('button', { name: 'Auto-advance: OFF' });
    expect(offButton2).toBeTruthy();
    unmount();
  });
});
