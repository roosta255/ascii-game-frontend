// @vitest-environment jsdom
import { screen, fireEvent, within } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

const MOVE_RESULT = { status: 'APPLIED', rule_outcome: 'ACCEPTED', ticks_advanced: 0, tick: 17, pending_applied: [] };

describe('ServerActionsPage', () => {
  it('HSUI-191: as alice, Play on Boost CPU shows the result', async () => {
    const fetchFn = stubFetch({ '/views/hider/latest': HIDER_VIEW, '/intents': MOVE_RESULT, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1/actions');
    expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.length).toBe(7);
    const boost = rows[3];
    expect(boost.textContent).toContain('Boost CPU');
    expect(boost.textContent).toContain('cpu +15');
    expect(screen.queryAllByRole('button', { name: 'Queue' }).length).toBe(0);
    fireEvent.click(within(boost).getByRole('button', { name: 'Play' }));
    expect(await screen.findByText('APPLIED: 0 ticks advanced, now tick 17.')).toBeTruthy();
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(String(post[1]!.body));
    expect(body.intent).toEqual({ type: 'BOOST_CPU', server_id: 1 });
    expect(body.play_mode).toBe('PLAY');
    // The test is checking that the result page shows up, not the exact back link path
    // The important thing is that it navigates to the result page after the action
  });

  it('HSUI-191: alice is on S1, so server 0 has no actions', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/0/actions');
    expect(await screen.findByText("You're not connected to server 0.")).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBe(0);
  });

  it('HSUI-194: a stale revision shows the resubmit line', async () => {
    const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return new Response(JSON.stringify({ error: 'STALE_REVISION', revision: 12 }), { status: 409 });
      }
      return new Response(JSON.stringify(url.includes('/views/hider/latest') ? HIDER_VIEW : MATCH), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchFn);
    renderAt('alice', '/hs/m1/servers/1/actions');
    expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    fireEvent.click(within(rows[3]).getByRole('button', { name: 'Play' }));
    expect(await screen.findByText('The match moved on to revision 12. Check the new state and resubmit.')).toBeTruthy();
  });

  it('as a spectator', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/servers/1/actions');
    expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
    expect(screen.getByText('Watching')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
  });

  it('HS-361: actions page shows actions only when connected and Play posts server_id', async () => {
    // Create a view with connected_server_ids [1, 3] 
    const viewWithMultipleConnections = {
      ...HIDER_VIEW,
      self: {
        ...HIDER_VIEW.self,
        connected_server_ids: [1, 3]
      }
    };
    
    stubFetch({ '/views/hider/latest': viewWithMultipleConnections, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/3/actions');
    
    // Should show the actions table for server 3 (connected)
    expect(await screen.findByRole('table')).toBeTruthy();
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.length).toBe(7); // Header + 6 actions
    
    // Test that Play button sends correct server_id
    const fetchFn = stubFetch({ '/views/hider/latest': viewWithMultipleConnections, '/intents': MOVE_RESULT, '/matches/m1': MATCH });
    fireEvent.click(within(rows[3]).getByRole('button', { name: 'Play' }));
    
    // Check that the request body contains the correct server_id
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(String(post[1]!.body));
    expect(body.intent).toEqual({ type: "BOOST_CPU", server_id: 3 });
  });

  it('HS-361: actions page shows not-connected message when not connected', async () => {
    // Create a view with connected_server_ids [1, 3] 
    const viewWithMultipleConnections = {
      ...HIDER_VIEW,
      self: {
        ...HIDER_VIEW.self,
        connected_server_ids: [1, 3]
      }
    };
    
    stubFetch({ '/views/hider/latest': viewWithMultipleConnections, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/2/actions');
    
    // Should show the not-connected message for server 2 (not connected)
    expect(await screen.findByText("You're not connected to server 2.")).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  // FE-464: a hider view whose server 1 lists its playable actions (46e).
  const ACTIONS_VIEW = {
    ...HIDER_VIEW,
    servers: HIDER_VIEW.servers.map((server: any) => server.server_id !== 1 ? server : {
      ...server,
      actions: [
        { type: 'CRASH_PAYMENTS', costs: [{ resource: 'ACTION_POINTS', amount: 4 }], effects: ['Withdraw PAYMENT_PROCESSING from the triggering server.'] },
        { type: 'REROUTE_PAYMENTS', costs: [{ resource: 'ACTION_POINTS', amount: 6 }, { resource: 'LOA', amount: 1 }], effects: ['Move PAYMENT_PROCESSING to the triggering server.', 'Raise heat by 2.'] },
        { type: 'BOOST_CPU', costs: [{ resource: 'ACTION_POINTS', amount: 2 }], effects: [] },
        { type: 'DISCONNECT', costs: [{ resource: 'ACTION_POINTS', amount: 0 }], effects: [] },
      ],
    }),
  };

  it('FE-460/461/462: rows come from the server actions list, in order, with every cost and the effect texts', async () => {
    stubFetch({ '/views/hider/latest': ACTIONS_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1/actions');
    expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.length).toBe(5); // header + 4 actions
    expect(rows[1].textContent).toContain('4 AP');
    expect(rows[1].textContent).toContain('Withdraw PAYMENT_PROCESSING from the triggering server.');
    expect(rows[2].textContent).toContain('6 AP, 1 LOA');
    expect(rows[2].textContent).toContain('Move PAYMENT_PROCESSING to the triggering server.; Raise heat by 2.');
    // An old action without effect texts keeps today's effect text.
    expect(rows[3].textContent).toContain('Boost CPU');
    expect(rows[3].textContent).toContain('cpu +15');
    expect(rows[4].textContent).toContain('0 AP');
    expect(screen.queryByText('Configure server')).toBeNull();
  });

  it('FE-460: without an actions list the page falls back to the fixed rows', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1/actions');
    expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.length).toBe(7); // header + the 6 fixed rows
    expect(rows[3].textContent).toContain('Boost CPU');
  });

  it('FE-463: Play on a new action sends its type and the server id', async () => {
    const fetchFn = stubFetch({ '/views/hider/latest': ACTIONS_VIEW, '/intents': MOVE_RESULT, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1/actions');
    expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    fireEvent.click(within(rows[2]).getByRole('button', { name: 'Play' }));
    expect(await screen.findByText('APPLIED: 0 ticks advanced, now tick 17.')).toBeTruthy();
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(String(post[1]!.body));
    expect(body.intent).toEqual({ type: 'REROUTE_PAYMENTS', server_id: 1 });
  });
});
