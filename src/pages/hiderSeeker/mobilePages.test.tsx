// @vitest-environment jsdom
import { screen, within, fireEvent } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

const MOVE_RESULT = { status: 'APPLIED', rule_outcome: 'ACCEPTED', ticks_advanced: 0, tick: 17, pending_applied: [] };

function rackRows() {
  return within(screen.getByRole('table')).getAllByRole('row');
}

function postedIntent(fetchFn: ReturnType<typeof stubFetch>) {
  const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
  const post = calls.find(([, init]) => init?.method === 'POST')!;
  expect(post[0]).toContain('/api/v1/matches/m1/intents');
  return JSON.parse(String(post[1]!.body)).intent;
}

describe('mobile-width pages', () => {
  it('HSUI-270: no in-match page shows the "Hider-Seeker" heading', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByRole('list', { name: 'Event log' });
    expect(screen.queryByText('Hider-Seeker')).toBeNull();
  });

  it('HSUI-271: the rack has one column; each server shows its full name, then its lights, then its buttons', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 1');
    const rows = rackRows();
    expect(rows.length).toBe(17);
    expect(within(rows[0]).getAllByRole('columnheader').length).toBe(1);
    expect(screen.queryByText('Occupancy')).toBeNull();
    for (const row of rows.slice(1)) {
      expect(within(row).getAllByRole('cell').length).toBe(1);
    }
    expect(rows[1].textContent).toBe('Server 0HEAT ■ ERR · SEEK ·Connect (4 connections available)Remove server (1 LOA available)');
    expect(rows[2].textContent).toBe('Server 1HEAT · ERR ■ SEEK ■OpenDisconnectRemove server (1 LOA available)');
    expect(rows[3].textContent).toBe('Server 2: empty');
    expect(within(rows[1]).getByRole('link', { name: 'Server 0' }).getAttribute('href')).toBe('/hs/m1/servers/0');
    expect(rows[2].textContent).not.toContain('YOU');
    expect(rows[1].textContent).not.toContain('+1');
  });


  it('HS-360: a connected hider can still Connect to the servers it is not on', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 1');
    expect(screen.queryAllByRole('button', { name: /^Connect \(\d+ connections available\)$/ }).length).toBe(2);
    expect(screen.getAllByRole('button', { name: 'Open' }).length).toBe(1);
    expect(screen.getAllByRole('button', { name: 'Disconnect' }).length).toBe(1);
  });

  it('HSUI-272: Connect connects a disconnected hider to that server', async () => {
    const off = { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, server_id: null, connected_server_ids: [] } };
    const fetchFn = stubFetch({ '/views/hider/latest': off, '/intents': MOVE_RESULT, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 3');
    const rows = rackRows();
    expect(screen.getAllByRole('button', { name: /^Connect \(\d+ connections available\)$/ }).length).toBe(3);
    expect(screen.queryByRole('button', { name: 'Open' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Disconnect' })).toBeNull();
    fireEvent.click(within(rows[4]).getByRole('button', { name: /^Connect \(\d+ connections available\)$/ }));
    expect(await screen.findByText('APPLIED: 0 ticks advanced, now tick 17.')).toBeTruthy();
    expect(postedIntent(fetchFn)).toEqual({ type: 'CONNECT', server_id: 3 });
  });

  it('HSUI-272: Connect is disabled with no free team connections', async () => {
    const off = { ...HIDER_VIEW, team_connections: 0, self: { ...HIDER_VIEW.self, server_id: null, connected_server_ids: [] } };
    stubFetch({ '/views/hider/latest': off, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 3');
    for (const button of screen.getAllByRole('button', { name: /^Connect \(\d+ connections available\)$/ })) {
      expect(button.hasAttribute('disabled')).toBe(true);
    }
  });

  it('HSUI-273: Open opens the server the hider is on', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }));
    expect(await screen.findByText('On it: You')).toBeTruthy();
  });

  it('HSUI-274: Disconnect disconnects the hider', async () => {
    const fetchFn = stubFetch({ '/views/hider/latest': HIDER_VIEW, '/intents': MOVE_RESULT, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
    expect(await screen.findByText('APPLIED: 0 ticks advanced, now tick 17.')).toBeTruthy();
    expect(postedIntent(fetchFn)).toEqual({ type: 'DISCONNECT', server_id: 1 });
  });

  it('HSUI-275: a hider who cannot move gets no Connect or Disconnect, but can still Open', async () => {
    const over = { ...HIDER_VIEW, phase: 'COMPLETE' };
    stubFetch({ '/views/hider/latest': over, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 1');
    expect(screen.queryByRole('button', { name: /^Connect \(\d+ connections available\)$/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Disconnect' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy();
  });

  it('HSUI-275: a spectator sees names and lights but no buttons', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/rack');
    await screen.findByText('Server 1');
    expect(rackRows()[2].textContent).toBe('Server 1HEAT · ERR · SEEK ·');
    expect(screen.queryAllByRole('button', { name: /^(Connect|Open|Disconnect)$/ }).length).toBe(0);
  });

  it('HSUI-276: Goals lists only open goals: requirements, rewards and Complete (FE-301)', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/goals');
    await screen.findByText('Team reward 1 / 3');
    const rows = rackRows();
    expect(rows.map((row) => row.textContent)).toEqual([
      'RequirementsRewards', 'S0 CPU >= 401 reward pointComplete (6 AP available)', 'S1 NETWORK >= 31 reward pointComplete (6 AP available)',
    ]);
    expect(screen.queryByText('ID')).toBeNull();
    expect(screen.queryByText('Status')).toBeNull();
    expect(screen.queryByText('Reward')).toBeNull();
    expect(screen.queryByText('at least 3 active servers')).toBeNull();
    expect(within(rows[2]).queryByRole('link')).toBeNull(); // owner 2026-12-05: Complete button, no link
  });

  it('HSUI-276: Goals says so when no goal is open', async () => {
    const done = { ...HIDER_VIEW, goals: HIDER_VIEW.goals.map((goal) => ({ ...goal, status: 'COMPLETED' })) };
    stubFetch({ '/views/hider/latest': done, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/goals');
    expect(await screen.findByText('No open goals.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('HSUI-277: the Player table has only Resource and Value columns', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/player');
    await screen.findByText('Resource');
    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual(['Resource', 'Value']);
    for (const row of within(screen.getByRole('table')).getAllByRole('row').slice(1)) {
      expect(within(row).getAllByRole('cell').length).toBe(2);
    }
    expect(screen.queryByText('Limit or regeneration')).toBeNull();
    expect(screen.queryByText('What spends it')).toBeNull();
  });
});