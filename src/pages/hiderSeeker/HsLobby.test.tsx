// @vitest-environment jsdom
import { screen, fireEvent } from '@testing-library/react';
import { renderAt, stubFetch } from './testSupport';

const LOBBY = { match_id: 'm1', phase: 'LOBBY', revision: 2, host: 'alice',
  hiders: [{ hider_id: 0, account: 'alice' }, { hider_id: 1, account: null }] };

describe('HsLobby', () => {
  it('Join posts the join and shows the refreshed lobby without reloading the page', async () => {
    const bodies: Record<string, unknown> = { '/join': { match_id: 'm1', revision: 3 }, '/matches/m1': LOBBY };
    const fetchFn = stubFetch(bodies);
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    renderAt('bob', '/hs/m1');
    expect(await screen.findByText('Hider 1: open')).toBeTruthy();

    bodies['/matches/m1'] = { ...LOBBY, revision: 3, hiders: [LOBBY.hiders[0], { hider_id: 1, account: 'bob' }] };
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));

    expect(await screen.findByText('Hider 1: bob')).toBeTruthy();
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    expect(post[0]).toContain('/api/v1/matches/m1/join');
    expect(reload).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
  });

  it('Start shows the error message when the start is refused', async () => {
    const fetchFn = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? new Response(JSON.stringify({ message: 'Not enough hiders' }), { status: 409 })
        : new Response(JSON.stringify(LOBBY), { status: 200 }));
    vi.stubGlobal('fetch', fetchFn);
    renderAt('alice', '/hs/m1');
    expect(await screen.findByText('Hider 1: open')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    expect(await screen.findByText('Not enough hiders')).toBeTruthy();
  });
});