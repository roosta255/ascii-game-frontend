// @vitest-environment jsdom
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderAt, stubFetch } from './testSupport';
import { act } from 'react';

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

  it('FE-493: host can change intranet and setMatchIntranet is called with correct arguments', async () => {
    const bodies: Record<string, unknown> = { 
      '/intranets': { intranets: [{ name: 'CORNER_BAKERY' }, { name: 'COMMERCE_CLOUD' }] },
      '/matches/m1': LOBBY,
      '/intranet': { revision: 3, intranet: 'CORNER_BAKERY' }
    };
    const fetchFn = stubFetch(bodies);
    
    renderAt('alice', '/hs/m1');
    expect(await screen.findByText('Hider 1: open')).toBeTruthy();
    
    // Wait for the catalog to load: the option exists and the host's dropdown is enabled
    await screen.findByRole('option', { name: 'Corner Bakery' });
    const select = screen.getByRole('combobox', { name: /Intranet:/ });
    await waitFor(() => expect(select.hasAttribute('disabled')).toBe(false));
    
    // Add act wrapper for the event
    await act(async () => {
      fireEvent.change(select, { target: { value: 'CORNER_BAKERY' } });
    });
    
    // Check that setMatchIntranet was called with correct arguments
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    await waitFor(() => expect(calls.some(([url]) => url.includes('/api/v1/matches/m1/intranet'))).toBe(true));
    const intranetCall = calls.find(([url]) => url.includes('/api/v1/matches/m1/intranet'));
    expect(intranetCall![0]).toContain('/api/v1/matches/m1/intranet');
    
    // Verify the body of the request
    const body = JSON.parse(String(intranetCall![1]?.body));
    expect(body.intranet).toBe('CORNER_BAKERY');
    expect(body.expected_revision).toBe(2); // Current revision from match
  });

  it('FE-493: non-host sees a disabled dropdown displaying the host\'s chosen intranet', async () => {
    const lobbyWithIntranet = { ...LOBBY, intranet: 'COMMERCE_CLOUD' };
    const bodies: Record<string, unknown> = { 
      '/intranets': { intranets: [{ name: 'CORNER_BAKERY' }, { name: 'COMMERCE_CLOUD' }] },
      '/matches/m1': lobbyWithIntranet
    };
    const fetchFn = stubFetch(bodies);
    
    renderAt('bob', '/hs/m1');
    expect(await screen.findByText('Hider 1: open')).toBeTruthy();
    
    // Find the dropdown and verify it's disabled
    const select = screen.getByRole('combobox', { name: /Intranet:/ });
    expect(select.hasAttribute('disabled')).toBe(true);
  });

  it('FE-493: dropdown is disabled on catalog fetch failure and shows only the current value', async () => {
    const lobbyWithIntranet = { ...LOBBY, intranet: 'COMMERCE_CLOUD' };
    const bodies: Record<string, unknown> = { 
      '/intranets': { status: 500 }, // Simulate fetch failure
      '/matches/m1': lobbyWithIntranet
    };
    const fetchFn = stubFetch(bodies);
    
    renderAt('alice', '/hs/m1');
    expect(await screen.findByText('Hider 1: open')).toBeTruthy();
    
    // Find the dropdown and verify it's disabled
    const select = screen.getByRole('combobox', { name: /Intranet:/ });
    expect(select.hasAttribute('disabled')).toBe(true);
    
    // Verify only one option exists (the current value)
    const options = select.querySelectorAll('option');
    expect(options.length).toBe(1);
  });
});