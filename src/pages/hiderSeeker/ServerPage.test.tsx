// @vitest-environment jsdom
import { screen, within, fireEvent, waitFor } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

describe('ServerPage', () => {
  it('HSUI-182: connected server', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    expect(await screen.findByRole('heading', { name: 'Server 1' })).toBeTruthy();
    expect(screen.getByText('HEAT · ERR ■ SEEK ■')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBe(1);
    expect(within(screen.getByRole('table')).getAllByRole('row').length).toBe(8);
  });

  it('HSUI-182: connected to another server', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/0');
    expect(await screen.findByRole('heading', { name: 'Server 0' })).toBeTruthy();
    expect(screen.getByText('HEAT ■ ERR · SEEK ·')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBe(0);
    expect(screen.getByText("Connect to see this server's metrics.")).toBeTruthy();
    expect(screen.getByText('On it: hider 1')).toBeTruthy();
    expect(screen.getByRole('link', { name: '#0' }).getAttribute('href')).toBe('/hs/m1/goals/0');
    // HSUI-240: nothing about the server alice is on, and no connection buttons
    expect(screen.queryByText(/connected to server/)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Go to server 1' })).toBeNull();
    // Only the Main menu button (milestone 27): no move buttons
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Main menu']);
    expect(screen.queryByRole('link', { name: 'Act on this server' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Remove server (1 LOA)' }).getAttribute('href')).toBe('/hs/m1/servers/0/remove');
  });

  it('HSUI-241: links on the connected server go to its own pages', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    expect(await screen.findByRole('heading', { name: 'Server 1' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Act on this server' }).getAttribute('href')).toBe('/hs/m1/servers/1/actions');
    expect(screen.getByRole('link', { name: 'Remove server (1 LOA)' }).getAttribute('href')).toBe('/hs/m1/servers/1/remove');
  });

  it('HSUI-242: after a move, Back returns to the server page', async () => {
    const notConnected = { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, server_id: null } };
    stubFetch({ '/intents': { status: 'APPLIED' }, '/views/hider/latest': notConnected, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/0');
    fireEvent.click(await screen.findByRole('button', { name: 'Connect (uses 1 of 4 team connections)' }));
    const back = await screen.findByRole('link', { name: 'Back' });
    expect(back.getAttribute('href')).toBe('/hs/m1/servers/0');
  });

  it('HSUI-182: Connect when not connected', async () => {
    const notConnected = { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, server_id: null } };
    const fetchFn = stubFetch({ '/views/hider/latest': notConnected, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/0');
    expect(await screen.findByRole('heading', { name: 'Server 0' })).toBeTruthy();
    const connectButton = screen.getByRole('button', { name: 'Connect (uses 1 of 4 team connections)' });
    expect(connectButton).toBeTruthy();
    // Check that button is not disabled by checking if it has the disabled attribute
    expect(connectButton.hasAttribute('disabled')).toBe(false);
    
    fireEvent.click(connectButton);
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    await waitFor(() => expect(calls.some(([, init]) => init?.method === 'POST')).toBe(true));
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(String(post[1]!.body)).intent).toEqual({ type: 'CONNECT', server_id: 0 });
  });

  it('HSUI-183: as a spectator', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/servers/3');
    expect(await screen.findByRole('heading', { name: 'Server 3' })).toBeTruthy();
    expect(screen.getByText('HEAT · ERR · SEEK ·')).toBeTruthy();
    expect(within(screen.getByRole('table')).getAllByRole('row').length).toBe(8);
    // Only the Main menu button (milestone 27): no move buttons
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Main menu']);
    expect(screen.queryByRole('link', { name: 'Remove server (1 LOA)' })).toBeNull();
    expect(screen.queryByText('Only hiders in this match can see this page.')).toBeNull();
  });

  it('HSUI-185: match over server', async () => {
    const completedView = { ...HIDER_VIEW, phase: 'COMPLETE' };
    stubFetch({ '/views/hider/latest': completedView, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    expect(await screen.findByRole('heading', { name: 'Server 1' })).toBeTruthy();
    expect(screen.getByText('No moves: the match is over.')).toBeTruthy();
    // Only the Main menu button (milestone 27): no move buttons
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Main menu']);
  });

  it('HS-361: Server page shows "you are here" and teammates based on connected_server_ids - server 3', async () => {
    // Create a view with connected_server_ids [1, 3] 
    const viewWithMultipleConnections = {
      ...HIDER_VIEW,
      self: {
        ...HIDER_VIEW.self,
        connected_server_ids: [1, 3]
      },
      team: [
        { hider_id: 1, account: 'bob', connected_server_ids: [3] }
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithMultipleConnections, '/matches/m1': MATCH });
    
    // Test server 3 page - should show "On it: You" 
    renderAt('alice', '/hs/m1/servers/3');
    expect(await screen.findByRole('heading', { name: 'Server 3' })).toBeTruthy();
    expect(screen.getByText('On it: You')).toBeTruthy();
  });

  it('HS-361: Server page shows "you are here" and teammates based on connected_server_ids - server 2', async () => {
    // Create a view with connected_server_ids [1, 3] 
    const viewWithMultipleConnections = {
      ...HIDER_VIEW,
      self: {
        ...HIDER_VIEW.self,
        connected_server_ids: [1, 3]
      },
      team: [
        { hider_id: 1, account: 'bob', connected_server_ids: [3] }
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithMultipleConnections, '/matches/m1': MATCH });
    
    // Test server 2 page - should show "On it: nobody you know of"
    renderAt('alice', '/hs/m1/servers/2');
    expect(await screen.findByRole('heading', { name: 'Server 2' })).toBeTruthy();
    expect(screen.getByText('On it: nobody you know of')).toBeTruthy();
  });

  it('HS-361: Server page shows "you are here" and teammates based on connected_server_ids - server 3 with teammate', async () => {
    // Create a view with connected_server_ids [1, 3] 
    const viewWithMultipleConnections = {
      ...HIDER_VIEW,
      self: {
        ...HIDER_VIEW.self,
        connected_server_ids: [1, 3]
      },
      team: [
        { hider_id: 1, account: 'bob', connected_server_ids: [3] }
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithMultipleConnections, '/matches/m1': MATCH });
    
    // Test server 3 page with teammate - should show teammate
    renderAt('alice', '/hs/m1/servers/3');
    expect(await screen.findByRole('heading', { name: 'Server 3' })).toBeTruthy();
    expect(screen.getByText('On it: hider 1')).toBeTruthy();
  });
});
