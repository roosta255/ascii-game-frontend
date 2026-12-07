// @vitest-environment jsdom
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

describe('RemoveServerPage', () => {
  it('HSUI-184: as alice, Play removes server 0', async () => {
    const fetchFn = stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/0/remove');
    expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Remove server 0?' })).toBeTruthy();
    expect(screen.getByText('Costs 1 LOA (the team has 1).')).toBeTruthy();
    // Updated text for new behavior - connections close and return to pool, no relocation
    expect(screen.getByText('Connections on it close and return to the team pool.')).toBeTruthy();
    expect(screen.getByText('Goals 0 are cancelled.')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    await waitFor(() => expect(calls.some(([, init]) => init?.method === 'POST')).toBe(true));
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(String(post[1]!.body)).intent).toEqual({ type: 'REMOVE_SERVER', server_id: 0 });
  });

  it('HSUI-184: Play is disabled with no LOA', async () => {
    const noLoa = { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, loa: 0 } };
    stubFetch({ '/views/hider/latest': noLoa, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/0/remove');
    expect(await screen.findByRole('heading', { name: 'Remove server 0?' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play' }).hasAttribute('disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Queue' })).toBeNull();
  });

  it('HSUI-184: a spectator sees the hider-only line', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/servers/0/remove');
    expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
    expect(screen.getByText('Watching')).toBeTruthy();
    expect(screen.getByText('Only hiders in this match can see this page.')).toBeTruthy();
    // No move buttons (Main Menu is a link since milestone 33)
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('HSUI-184: RemoveServerPage displays correct text about connections closing and no relocation', async () => {
    // Create a view where server 0 has connections (occupancy is not empty)
    const viewWithConnections = {
      ...HIDER_VIEW,
      servers: HIDER_VIEW.servers.map(s => 
        s.server_id === 0 ? { ...s, lights: { ...s.lights, seeker_connected: true } } : s
      )
    };
    
    stubFetch({ '/views/hider/latest': viewWithConnections, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/0/remove');
    
    expect(await screen.findByRole('heading', { name: 'Remove server 0?' })).toBeTruthy();
    
    // Should contain the new text about connections closing
    expect(screen.getByText('Connections on it close and return to the team pool.')).toBeTruthy();
    
    // Should NOT contain relocation text (which was removed)
    expect(screen.queryByText('Everyone on it is moved to server')).toBeNull();
  });
});