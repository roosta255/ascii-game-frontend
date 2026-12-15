// @vitest-environment jsdom
import { screen, within, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW, HIDER_VIEW_WITH_INTRANET, PUBLIC_VIEW_WITH_INTRANET, HIDER_VIEW_NO_INTRANET, PUBLIC_VIEW_NO_INTRANET } from './testSupport';

// Since FE-453 the functor names in the Serving line are links, so the line
// is found by its whole text content (the innermost element that has it).
const servingLine = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text && !Array.from(el.children).some((c) => c.textContent === text);

describe('ServerPage', () => {
  // Test helper to create a server with intranet fields
  const SERVER_INTRANET = {
    type: 'DATABASE',
    traits: ['COMPUTE', 'FAST_DISK'],
    pips: 4,
    pips_used: 2,
    functor_slots: [0, 1]
  };
  
  const INTRANET = {
    template: 'COMMERCE_CLOUD',
    metrics: [
      { name: 'REVENUE', value: 1 },
      { name: 'THROUGHPUT', value: 0 },
    ],
    functors: [
      { slot: 0, type: 'ORDER_PROCESSING', on: true, pips: 2, server_ids: [1],
        powered_by: [1], required_traits: ['COMPUTE'], restricted_traits: [],
        eligible_server_ids: [0, 1], feeds: ['REVENUE'] },
      { slot: 1, type: 'PAYMENT_GATEWAY', on: false, pips: 3, server_ids: [1],
        powered_by: [], required_traits: ['SECURE'], restricted_traits: ['PUBLIC_FACING'],
        eligible_server_ids: [], feeds: ['THROUGHPUT'] },
    ],
  };
  
  const withTypes = (servers: any[]) => servers.map((s: any) => ({ ...s, ...SERVER_INTRANET }));
  const HIDER_WITH_INTRANET = { ...HIDER_VIEW, view_version: 14, intranet: INTRANET, servers: withTypes(HIDER_VIEW.servers) };
  const PUBLIC_WITH_INTRANET = { ...PUBLIC_VIEW, view_version: 14, intranet: INTRANET, servers: withTypes(PUBLIC_VIEW.servers) };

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
    // HS-360: a hider on another server can still connect to this one
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Connect (4 connections available)', 'Remove server (1 LOA available)']);
    expect(screen.queryByRole('button', { name: 'Act on this server' })).toBeNull();
  });

  it('HSUI-241: links on the connected server go to its own pages', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    expect(await screen.findByRole('heading', { name: 'Server 1' })).toBeTruthy();
    
    // Check that the buttons are now rendered instead of links
    const actButton = screen.getByRole('button', { name: 'Act on this server' });
    expect(actButton).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove server (1 LOA available)' })).toBeTruthy();
  });

  it('Milestone 51: after a move the server page stays, with the result below it', async () => {
    const notConnected = { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, server_id: null, connected_server_ids: [] } };
    stubFetch({ '/intents': { status: 'APPLIED', ticks_advanced: 0, tick: 17 }, '/views/hider/latest': notConnected, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/0');
    fireEvent.click(await screen.findByRole('button', { name: 'Connect (4 connections available)' }));
    expect(await screen.findByText('APPLIED: 0 ticks advanced, now tick 17.')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Server 0' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Back' })).toBeNull();
  });

  it('HSUI-182: Connect when not connected', async () => {
    const notConnected = { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, server_id: null, connected_server_ids: [] } };
    const fetchFn = stubFetch({ '/views/hider/latest': notConnected, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/0');
    expect(await screen.findByRole('heading', { name: 'Server 0' })).toBeTruthy();
    const connectButton = screen.getByRole('button', { name: 'Connect (4 connections available)' });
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
    // No move buttons (Main Menu is a link since milestone 33)
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByText('Only hiders in this match can see this page.')).toBeNull();
  });

  it('HSUI-185: match over server', async () => {
    const completedView = { ...HIDER_VIEW, phase: 'COMPLETE' };
    stubFetch({ '/views/hider/latest': completedView, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    expect(await screen.findByRole('heading', { name: 'Server 1' })).toBeTruthy();
    expect(screen.getByText('No moves: the match is over.')).toBeTruthy();
    // No move buttons (Main Menu is a link since milestone 33)
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('HS-361: the server page says "On it: You" on each server the hider is connected to', async () => {
    const view = {
      ...HIDER_VIEW,
      self: { ...HIDER_VIEW.self, connected_server_ids: [1, 3] },
      team: [{ hider_id: 1, account: 'bob', status: 'ACTIVE', server_id: 3, connected_server_ids: [3] }]
    };
    stubFetch({ '/views/hider/latest': view, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/3');
    expect(await screen.findByRole('heading', { name: 'Server 3' })).toBeTruthy();
    expect(screen.getByText('On it: You')).toBeTruthy();
  });

  it('HS-361: the server page says "On it: You" on each server the hider is connected to', async () => {
    const view = {
      ...HIDER_VIEW,
      self: { ...HIDER_VIEW.self, connected_server_ids: [1, 3] },
      team: [{ hider_id: 1, account: 'bob', status: 'ACTIVE', server_id: 3, connected_server_ids: [3] }]
    };
    stubFetch({ '/views/hider/latest': view, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/3');
    expect(await screen.findByRole('heading', { name: 'Server 3' })).toBeTruthy();
    expect(screen.getByText('On it: You')).toBeTruthy();
  });

  it('HS-361: the server page lists the teammates connected to it', async () => {
    const view = {
      ...HIDER_VIEW,
      self: { ...HIDER_VIEW.self, connected_server_ids: [1] },
      team: [{ hider_id: 1, account: 'bob', status: 'ACTIVE', server_id: 0, connected_server_ids: [0, 3] }]
    };
    stubFetch({ '/views/hider/latest': view, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/3');
    expect(await screen.findByRole('heading', { name: 'Server 3' })).toBeTruthy();
    expect(screen.getByText('On it: hider 1')).toBeTruthy();
  });

  // New tests for FE-332 requirement
  it('HSUI-332: the two server buttons are each on their own line', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    
    // Wait for the status line to appear (this is what other tests do)
    await screen.findByRole('list', { name: 'Event log' });
    
    const actButton = await screen.findByRole('button', { name: 'Act on this server' });
    const removeButton = screen.getByRole('button', { name: 'Remove server (1 LOA available)' });
    // Each button sits in its own block, so they never share a line.
    expect(actButton.parentElement?.tagName).toBe('DIV');
    expect(removeButton.parentElement?.tagName).toBe('DIV');
    expect(actButton.parentElement).not.toBe(removeButton.parentElement);
  });

  it('HSUI-332: Act on this server opens Server actions', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByRole('list', { name: 'Event log' })).toBeTruthy();
    
    fireEvent.click(await screen.findByRole('button', { name: 'Act on this server' }));
    expect(await screen.findByRole('columnheader', { name: 'Visible effect' })).toBeTruthy();
  });

  it('Milestone 51: Remove server removes this server without leaving the page', async () => {
    const fetchFn = stubFetch({ '/intents': { status: 'APPLIED', ticks_advanced: 0, tick: 17 }, '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    await screen.findByRole('list', { name: 'Event log' });
    fireEvent.click(await screen.findByRole('button', { name: 'Remove server (1 LOA available)' }));
    expect(await screen.findByText('APPLIED: 0 ticks advanced, now tick 17.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Remove server 1?' })).toBeNull();
    const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
    const post = calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(String(post[1]!.body)).intent).toEqual({ type: 'REMOVE_SERVER', server_id: 1 });
  });

  it('Milestone 51: Remove server is disabled with no LOA', async () => {
    stubFetch({ '/views/hider/latest': { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, loa: 0 } }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    const button = await screen.findByRole('button', { name: 'Remove server (0 LOA available)' });
    expect(button.hasAttribute('disabled')).toBe(true);
  });

  // New tests for FE-420 requirement
  it('FE-420: intranet lines appear with correct values when serving one ON and one OFF functor', async () => {
    stubFetch({ '/views/hider/latest': HIDER_WITH_INTRANET, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    
    // Wait for the heading to appear
    await screen.findByRole('heading', { name: 'Server 1' });
    
    // Check that intranet lines are present in correct order
    const lines = screen.queryAllByText(/^(Type:|Pips:|Traits:|Serving:)/);
    expect(lines.length).toBe(4);
    
    // Check the specific content
    expect(screen.getByText('Type: DATABASE')).toBeTruthy();
    expect(screen.getByText('Pips: 2 / 4')).toBeTruthy();
    expect(screen.getByText('Traits: Compute, Fast Disk')).toBeTruthy();
    expect(screen.getByText(servingLine('Serving: ORDER PROCESSING [ON], PAYMENT GATEWAY [OFF]'))).toBeTruthy();
    
    // Verify they appear before the lights line
    const heading = screen.getByRole('heading', { name: 'Server 1' });
    const lightsLine = screen.getByText('HEAT · ERR ■ SEEK ■');
    expect(heading.nextElementSibling).toBe(lines[0]); // Type comes right after the heading
    expect(lightsLine.previousSibling).toBe(lines[3]); // Last intranet line comes before lights line
  });

  it('FE-420: intranet lines show "Traits: None" and "Serving: None" when no traits or functors', async () => {
    const serverWithNoIntranet = {
      ...HIDER_WITH_INTRANET,
      servers: HIDER_WITH_INTRANET.servers.map((s: any) => 
        s.server_id === 1 ? { ...s, traits: [], functor_slots: [] } : s
      )
    };
    
    stubFetch({ '/views/hider/latest': serverWithNoIntranet, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    
    // Wait for the heading to appear
    await screen.findByRole('heading', { name: 'Server 1' });
    
    // Check that intranet lines are present with correct values
    expect(screen.getByText('Type: DATABASE')).toBeTruthy();
    expect(screen.getByText('Pips: 2 / 4')).toBeTruthy();
    expect(screen.getByText('Traits: None')).toBeTruthy();
    expect(screen.getByText('Serving: None')).toBeTruthy();
  });

  it('FE-420: intranet lines appear before lights line', async () => {
    stubFetch({ '/views/hider/latest': HIDER_WITH_INTRANET, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    
    // Wait for the heading to appear
    await screen.findByRole('heading', { name: 'Server 1' });
    
    // Verify intranet lines appear before lights line
    const lines = screen.queryAllByText(/^(Type:|Pips:|Traits:|Serving:)/);
    expect(lines.length).toBe(4);
    
    const lightsLine = screen.getByText('HEAT · ERR ■ SEEK ■');
    expect(lightsLine.previousSibling).toBe(lines[3]); // Last intranet line comes before lights line
  });

  it('FE-420: spectator view also shows intranet lines', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_WITH_INTRANET, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/servers/1');
    
    // Wait for the heading to appear
    await screen.findByRole('heading', { name: 'Server 1' });
    
    // Check that intranet lines are present in correct order
    const lines = screen.queryAllByText(/^(Type:|Pips:|Traits:|Serving:)/);
    expect(lines.length).toBe(4);
    
    // Check the specific content
    expect(screen.getByText('Type: DATABASE')).toBeTruthy();
    expect(screen.getByText('Pips: 2 / 4')).toBeTruthy();
    expect(screen.getByText('Traits: Compute, Fast Disk')).toBeTruthy();
    expect(screen.getByText(servingLine('Serving: ORDER PROCESSING [ON], PAYMENT GATEWAY [OFF]'))).toBeTruthy();
  });

  it('FE-420: no intranet lines when match has no intranet (type is null)', async () => {
    const noIntranetView = { ...HIDER_WITH_INTRANET, servers: HIDER_WITH_INTRANET.servers.map((s: any) => ({ ...s, type: null })) };
    
    stubFetch({ '/views/hider/latest': noIntranetView, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    
    // Wait for the heading to appear
    await screen.findByRole('heading', { name: 'Server 1' });
    
    // Check that intranet lines are NOT present
    expect(screen.queryByText('Type: DATABASE')).toBeNull();
    expect(screen.queryByText('Pips: 2 / 4')).toBeNull();
    expect(screen.queryByText('Traits: Compute, Fast Disk')).toBeNull();
    expect(screen.queryByText(servingLine('Serving: ORDER PROCESSING [ON], PAYMENT GATEWAY [OFF]'))).toBeNull();
    
    // Should still have lights line
    expect(screen.getByText('HEAT · ERR ■ SEEK ■')).toBeTruthy();
  });

  // FE-432: regressions for the milestone 42a crash (a missing or null `type`
  // must not be formatted; spectators have no hider view).
  it('FE-432: a server with no intranet fields renders without intranet lines (hider)', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    expect(await screen.findByRole('heading', { name: 'Server 1' })).toBeTruthy();
    expect(screen.getByText('HEAT · ERR ■ SEEK ■')).toBeTruthy();
    expect(screen.queryByText(/^Type:/)).toBeNull();
  });

  it('FE-432: a server with no intranet fields renders without intranet lines (spectator)', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/servers/1');
    expect(await screen.findByRole('heading', { name: 'Server 1' })).toBeTruthy();
    expect(screen.getByText('HEAT · ERR · SEEK ·')).toBeTruthy();
    expect(screen.queryByText(/^Type:/)).toBeNull();
  });

  it('FE-432: null intranet fields render no intranet lines, hider and spectator', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW_NO_INTRANET, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    expect(await screen.findByRole('heading', { name: 'Server 1' })).toBeTruthy();
    expect(screen.queryByText(/^Type:/)).toBeNull();
    cleanup();
    stubFetch({ '/views/public/latest': PUBLIC_VIEW_NO_INTRANET, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/servers/1');
    expect(await screen.findByRole('heading', { name: 'Server 1' })).toBeTruthy();
    expect(screen.queryByText(/^Type:/)).toBeNull();
  });

  it('FE-432: with the match over, the four intranet lines still appear', async () => {
    stubFetch({ '/views/hider/latest': { ...HIDER_VIEW_WITH_INTRANET, phase: 'COMPLETE' }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    expect(await screen.findByText('Type: DATABASE')).toBeTruthy();
    expect(screen.getByText('Pips: 2 / 4')).toBeTruthy();
    expect(screen.getByText('Traits: Compute, Fast Disk')).toBeTruthy();
    expect(screen.getByText(servingLine('Serving: ORDER PROCESSING [ON], PAYMENT GATEWAY [OFF]'))).toBeTruthy();
  });

  it('FE-432: a spectator with intranet data sees what the server serves', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW_WITH_INTRANET, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/servers/1');
    expect(await screen.findByText(servingLine('Serving: ORDER PROCESSING [ON], PAYMENT GATEWAY [OFF]'))).toBeTruthy();
  });

  it('FE-432: a server with a type but no intranet in the view serves None', async () => {
    stubFetch({ '/views/hider/latest': { ...HIDER_VIEW_WITH_INTRANET, intranet: null }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    expect(await screen.findByText('Type: DATABASE')).toBeTruthy();
    expect(screen.getByText('Serving: None')).toBeTruthy();
  });

  it('FE-432: a functor slot missing from the intranet is left out of Serving', async () => {
    const onlySlot0 = { ...HIDER_VIEW_WITH_INTRANET.intranet, functors: [HIDER_VIEW_WITH_INTRANET.intranet.functors[0]] };
    stubFetch({ '/views/hider/latest': { ...HIDER_VIEW_WITH_INTRANET, intranet: onlySlot0 }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    expect(await screen.findByText(servingLine('Serving: ORDER PROCESSING [ON]'))).toBeTruthy();
  });
  // FE-453: Test that functor links have correct hrefs
  it('FE-453: Server page renders functor names as links with correct hrefs', async () => {
    stubFetch({ '/views/hider/latest': HIDER_WITH_INTRANET, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/servers/1');
    
    // Wait for the heading to appear
    await screen.findByRole('heading', { name: 'Server 1' });
    
    // Check that the links have correct hrefs
    const firstLink = screen.getByRole('link', { name: 'ORDER PROCESSING [ON]' });
    expect(firstLink.getAttribute('href')).toBe('/hs/m1/intranet?functor=0');
    
    const secondLink = screen.getByRole('link', { name: 'PAYMENT GATEWAY [OFF]' });
    expect(secondLink.getAttribute('href')).toBe('/hs/m1/intranet?functor=1');
  });
});
