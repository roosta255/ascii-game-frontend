// @vitest-environment jsdom
import { screen, within, fireEvent } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

const MOVE_RESULT = { status: 'APPLIED', rule_outcome: 'ACCEPTED', ticks_advanced: 0, tick: 17, pending_applied: [] };

describe('RackPage', () => {
  it('as alice', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    expect(await screen.findByRole('list', { name: 'Event log' })).toBeTruthy();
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
    
    // HSUI-310: no Build buttons; one Add server button below the table
    expect(screen.queryByRole('button', { name: 'Build (1 LOA)' })).toBeNull();
    expect(within(table).queryByRole('button', { name: 'Add server (1 LOA available)' })).toBeNull();
    const addButton = screen.getByRole('button', { name: 'Add server (1 LOA available)' });
    expect(addButton.hasAttribute('disabled')).toBe(false);
    expect(table.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Queue' })).toBeNull();
  });

  it('HSUI-311: Add server builds a server in the lowest free slot and shows the result', async () => {
    const fetchFn = stubFetch({ '/views/hider/latest': HIDER_VIEW, '/intents': MOVE_RESULT, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 1');
    fireEvent.click(screen.getByRole('button', { name: 'Add server (1 LOA available)' }));
    expect(await screen.findByText('APPLIED: 0 ticks advanced, now tick 17.')).toBeTruthy();
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    expect(post[0]).toContain('/api/v1/matches/m1/intents');
    const body = JSON.parse(String(post[1]!.body));
    expect(body.intent).toEqual({ type: 'ADD_SERVER' });
    expect(body.play_mode).toBe('PLAY');
  });

  it('HSUI-311: Add server is disabled with no LOA', async () => {
    const noLoa = { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, loa: 0 } };
    stubFetch({ '/views/hider/latest': noLoa, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 1');
    expect(screen.getByRole('button', { name: 'Add server (0 LOA available)' }).hasAttribute('disabled')).toBe(true);
  });

  it('as a spectator', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/rack');
    expect(await screen.findByRole('list', { name: 'Event log' })).toBeTruthy();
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
    const addButton = screen.queryByText('Add server (1 LOA available)');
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
    expect(screen.queryByRole('button', { name: 'Add server (1 LOA available)' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Build (1 LOA)' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Queue' })).toBeNull();
  });

  it('HS-360: shows correct buttons for multiple connections', async () => {
    // Create a view with connected_server_ids [0, 2] and three active servers (ids 0, 1, 2)
    const viewWithMultipleConnections = {
      ...HIDER_VIEW,
      self: {
        ...HIDER_VIEW.self,
        connected_server_ids: [0, 2]
      },
      servers: [
        { server_id: 0, lights: { heat: true, errors: false, seeker_connected: false }, metrics: null, history: [] },
        { server_id: 1, lights: { heat: false, errors: true, seeker_connected: true }, metrics: null, history: [] },
        { server_id: 2, lights: { heat: false, errors: false, seeker_connected: false }, metrics: null, history: [] }
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithMultipleConnections, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    
    // Wait for the table to be rendered
    await screen.findByRole('table');
    
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    
    // Check that row 0 (server 0) shows Open and Disconnect buttons
    const server0Row = rows[1]; // Index 1 because index 0 is header
    expect(server0Row.textContent).toContain('Server 0');
    const openButton0 = within(server0Row).getByRole('button', { name: 'Open' });
    const disconnectButton0 = within(server0Row).getByRole('button', { name: 'Disconnect' });
    expect(openButton0).toBeTruthy();
    expect(disconnectButton0).toBeTruthy();
    
    // Check that row 1 (server 1) shows Connect button
    const server1Row = rows[2];
    expect(server1Row.textContent).toContain('Server 1');
    const connectButton1 = within(server1Row).getByRole('button', { name: /^Connect \(\d+ connections available\)$/ });
    expect(connectButton1).toBeTruthy();
    
    // Check that row 2 (server 2) shows Open and Disconnect buttons
    const server2Row = rows[3];
    expect(server2Row.textContent).toContain('Server 2');
    const openButton2 = within(server2Row).getByRole('button', { name: 'Open' });
    const disconnectButton2 = within(server2Row).getByRole('button', { name: 'Disconnect' });
    expect(openButton2).toBeTruthy();
    expect(disconnectButton2).toBeTruthy();
  });

  it('HS-360: Disconnect sends correct server_id in request body', async () => {
    // Create a view with connected_server_ids [0, 2] and three active servers (ids 0, 1, 2)
    const viewWithMultipleConnections = {
      ...HIDER_VIEW,
      self: {
        ...HIDER_VIEW.self,
        connected_server_ids: [0, 2]
      },
      servers: [
        { server_id: 0, lights: { heat: true, errors: false, seeker_connected: false }, metrics: null, history: [] },
        { server_id: 1, lights: { heat: false, errors: true, seeker_connected: true }, metrics: null, history: [] },
        { server_id: 2, lights: { heat: false, errors: false, seeker_connected: false }, metrics: null, history: [] }
      ]
    };
    
    const fetchFn = stubFetch({ '/views/hider/latest': viewWithMultipleConnections, '/intents': MOVE_RESULT, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    
    // Wait for the table to be rendered
    await screen.findByRole('table');
    
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    
    // Click Disconnect button on server 2 (row 3)
    const disconnectButton = within(rows[3]).getByRole('button', { name: 'Disconnect' });
    fireEvent.click(disconnectButton);
    
    // Check that the request body contains the correct server_id
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(String(post[1]!.body));
    expect(body.intent).toEqual({ type: "DISCONNECT", server_id: 2 });
  });

  it('Milestone 51: Remove server on a rack row removes that server and stays on the rack', async () => {
    const fetchFn = stubFetch({ '/views/hider/latest': HIDER_VIEW, '/intents': MOVE_RESULT, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 3');
    const row = screen.getByRole('link', { name: 'Server 3' }).closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Remove server (1 LOA available)' }));
    expect(await screen.findByText('APPLIED: 0 ticks advanced, now tick 17.')).toBeTruthy();
    expect(screen.getByText('Server 3')).toBeTruthy(); // still the rack
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(String(post[1]!.body)).intent).toEqual({ type: 'REMOVE_SERVER', server_id: 3 });
  });

  it('Milestone 51: Remove server is disabled with no LOA', async () => {
    const noLoa = { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, loa: 0 } };
    stubFetch({ '/views/hider/latest': noLoa, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/rack');
    await screen.findByText('Server 3');
    const buttons = screen.getAllByRole('button', { name: 'Remove server (0 LOA available)' });
    expect(buttons.length).toBe(3);
    for (const button of buttons) {
      expect(button.hasAttribute('disabled')).toBe(true);
    }
  });
});
