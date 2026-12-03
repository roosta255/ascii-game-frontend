// @vitest-environment jsdom
import { screen, within, fireEvent } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

const MOVE_RESULT = { status: 'APPLIED', rule_outcome: 'ACCEPTED', ticks_advanced: 0, tick: 17, pending_applied: [] };

describe('RackPage', () => {
  it('as alice', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    expect(await screen.findByText('T17 ACTIVE │ AP 6/10 │ CONN 4 free · 2 in use │ LOA 1 │ ON S1')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    
    // Check table has 17 rows (header + 16 slots)
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows.length).toBe(17);
    
    // Check server 1 row has correct light values
    const server1Row = rows[2]; // Index 2 because index 0 is header, 1 is server 0
    expect(server1Row.textContent).toContain('Server 1');
    expect(server1Row.textContent).toContain('HEAT ·');
    expect(server1Row.textContent).toContain('ERR ■');
    expect(server1Row.textContent).toContain('SEEK ■');
    
    // Check server 0 row has its full name
    const server0Row = rows[1];
    expect(server0Row.textContent).toContain('Server 0');
    
    // Check slot 2 is empty
    const emptySlotRow = rows[3];
    expect(emptySlotRow.textContent).toContain('Server 2');
    expect(emptySlotRow.textContent).toContain('empty');
    
    // Check link href for server 0
    const server0Link = within(server0Row).getByRole('link');
    expect(server0Link.getAttribute('href')).toBe('/hs/m1/servers/0');
    
    // HSUI-290: no Add server button; each empty slot has its own Build button
    expect(screen.queryByRole('button', { name: 'Add server (1 LOA)' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Build (1 LOA)' }).length).toBe(13);
    const buildButton = within(emptySlotRow).getByRole('button', { name: 'Build (1 LOA)' });
    expect(buildButton.hasAttribute('disabled')).toBe(false);
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Queue' })).toBeNull();
  });

  it('HSUI-291: Build builds a server in that empty slot and shows the result', async () => {
    const fetchFn = stubFetch({ '/views/hider/latest': HIDER_VIEW, '/intents': MOVE_RESULT, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 1');
    const slot2 = within(screen.getByRole('table')).getAllByRole('row')[3];
    fireEvent.click(within(slot2).getByRole('button', { name: 'Build (1 LOA)' }));
    expect(await screen.findByText('APPLIED: 0 ticks advanced, now tick 17.')).toBeTruthy();
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    expect(post[0]).toContain('/api/v1/matches/m1/intents');
    const body = JSON.parse(String(post[1]!.body));
    expect(body.intent).toEqual({ type: 'ADD_SERVER', server_id: 2 });
    expect(body.play_mode).toBe('PLAY');
  });

  it('HSUI-291: Build is disabled with no LOA', async () => {
    const noLoa = { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, loa: 0 } };
    stubFetch({ '/views/hider/latest': noLoa, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 1');
    for (const button of screen.getAllByRole('button', { name: 'Build (1 LOA)' })) {
      expect(button.hasAttribute('disabled')).toBe(true);
    }
  });

  it('as a spectator', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/rack');
    expect(await screen.findByText('T17 ACTIVE │ WATCHING')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    
    // Check table has 17 rows (header + 16 slots)
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows.length).toBe(17);
    
    // Check server 1 row has correct light values
    const server1Row = rows[2]; // Index 2 because index 0 is header, 1 is server 0
    expect(server1Row.textContent).toContain('Server 1');
    expect(server1Row.textContent).toContain('HEAT ·');
    expect(server1Row.textContent).toContain('ERR ·');
    expect(server1Row.textContent).toContain('SEEK ·');
    
    // Check slot 2 is empty
    const emptySlotRow = rows[3];
    expect(emptySlotRow.textContent).toContain('Server 2');
    expect(emptySlotRow.textContent).toContain('empty');
    
    // Check no occupancy column
    expect(server1Row.textContent).not.toContain('YOU');
    expect(server1Row.textContent).not.toContain('+1');
    
    // Check no add server or Build button
    const addButton = screen.queryByText('Add server (1 LOA)');
    expect(addButton).toBeNull();
    expect(screen.queryByRole('button', { name: 'Build (1 LOA)' })).toBeNull();
  });

  it('shows match over state correctly', async () => {
    const completeView = { ...HIDER_VIEW, phase: 'COMPLETE' };
    stubFetch({ '/views/hider/latest': completeView, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    
    // Wait for the component to finish loading and rendering
    // We need to wait for something that will be rendered when data is loaded
    await screen.findByRole('table');
    
    // Check table still exists
    const table = screen.getByRole('table');
    expect(table).toBeTruthy();
    
    // No move buttons once the match is over
    expect(screen.queryByRole('button', { name: 'Add server (1 LOA)' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Build (1 LOA)' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Queue' })).toBeNull();
  });
});