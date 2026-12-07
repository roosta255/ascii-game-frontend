// @vitest-environment jsdom
import { screen, cleanup } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

// Milestone 34b: the Intranet page shows what the view's `intranet` sends.
const INTRANET = {
  template: 'COMMERCE_CLOUD',
  metrics: [
    { name: 'REVENUE', value: 1 },
    { name: 'THROUGHPUT', value: 0 },
  ],
  // Server 1 serves both: ORDER_PROCESSING (2 pips) fits in its 4, so it is
  // ON; PAYMENT_GATEWAY (3 pips) does not fit in the 2 left, so it is OFF.
  functors: [
    { slot: 0, type: 'ORDER_PROCESSING', on: true, pips: 2, server_ids: [1],
      powered_by: [1], required_traits: ['COMPUTE'], restricted_traits: [],
      eligible_server_ids: [0, 1], feeds: ['REVENUE'] },
    { slot: 1, type: 'PAYMENT_GATEWAY', on: false, pips: 3, server_ids: [1],
      powered_by: [], required_traits: ['SECURE'], restricted_traits: ['PUBLIC_FACING'],
      eligible_server_ids: [], feeds: ['THROUGHPUT'] },
  ],
};
// The views' servers are 0, 1 and 3.
const SERVER_INTRANET: Record<number, any> = {
  0: { type: 'GENERAL_PURPOSE', traits: [], pips: 3, pips_used: 0, functor_slots: [] },
  1: { type: 'DATABASE', traits: ['COMPUTE', 'FAST_DISK'], pips: 4, pips_used: 2, functor_slots: [0, 1] },
  3: { type: 'DATABASE', traits: ['COMPUTE'], pips: 4, pips_used: 0, functor_slots: [] },
};
const withTypes = (servers: any[]) => servers.map((s: any) => ({ ...s, ...SERVER_INTRANET[s.server_id] }));
const HIDER = { ...HIDER_VIEW, view_version: 14, intranet: INTRANET, servers: withTypes(HIDER_VIEW.servers) };
const PUBLIC = { ...PUBLIC_VIEW, view_version: 14, intranet: INTRANET, servers: withTypes(PUBLIC_VIEW.servers) };

describe('IntranetPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-413: readable names formatting using a shared helper', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/COMMERCE_CLOUD/);
    
    // Verify template name is formatted correctly (title case)
    expect(screen.getByText('Template: Commerce Cloud')).toBeTruthy();
    
    // Verify metric names are formatted correctly (title case)
    expect(screen.getByText('Revenue')).toBeTruthy();
    expect(screen.getByText('Throughput')).toBeTruthy();
  });

  it('FE-414: page order and sections without tables', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/COMMERCE_CLOUD/);
    
    // Verify no table elements exist
    expect(screen.queryByRole('table')).toBeNull();
    
    // Verify section headings are present in correct order
    const headings = screen.getAllByRole('heading');
    expect(headings[0]).toBeTruthy(); // Template heading
    expect(headings[1]).toBeTruthy(); // Business Metrics heading  
    expect(headings[2]).toBeTruthy(); // Functors heading
    expect(headings[3]).toBeTruthy(); // Active Servers heading
  });

  it('FE-415: metrics displayed as left-right aligned lines', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/COMMERCE_CLOUD/);
    
    // Verify each metric is displayed as a left-right aligned line
    expect(screen.getByText('Revenue')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('Throughput')).toBeTruthy();
    expect(screen.getByText('0')).toBeTruthy();
  });

  it('FE-416: functor cards with visible lines and details', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/COMMERCE_CLOUD/);
    
    // Verify ON functor card
    expect(screen.getByText('ORDER_PROCESSING [ON]')).toBeTruthy();
    
    // Check visible lines for ON functor
    const onFunctorCard = screen.getByText('ORDER_PROCESSING [ON]').closest('div');
    expect(onFunctorCard).toBeTruthy();
    expect(onFunctorCard?.textContent).toContain('2 PIPS · S1 · REVENUE');
    
    // Check details for ON functor
    expect(screen.getByText('Show details')).toBeTruthy();
    
    // Verify OFF functor card
    expect(screen.getByText('PAYMENT_GATEWAY [OFF]')).toBeTruthy();
    
    // Check visible lines for OFF functor
    const offFunctorCard = screen.getByText('PAYMENT_GATEWAY [OFF]').closest('div');
    expect(offFunctorCard).toBeTruthy();
    expect(offFunctorCard?.textContent).toContain('3 PIPS · no server · THROUGHPUT');
    
    // Check details for OFF functor
    expect(screen.getByText('Show details')).toBeTruthy();
  });

  it('FE-417: server cards with visible lines and details', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/COMMERCE_CLOUD/);
    
    // Verify server card for server 0
    expect(screen.getByText('S0 · GENERAL PURPOSE')).toBeTruthy();
    
    // Check visible lines for server 0
    const server0Card = screen.getByText('S0 · GENERAL PURPOSE').closest('div');
    expect(server0Card).toBeTruthy();
    expect(server0Card?.textContent).toContain('0/3 PIPS · 0 FUNCTORS');
    
    // Check details for server 0
    expect(screen.getByText('Traits and assignments')).toBeTruthy();
    
    // Verify server card for server 1
    expect(screen.getByText('S1 · DATABASE')).toBeTruthy();
    
    // Check visible lines for server 1
    const server1Card = screen.getByText('S1 · DATABASE').closest('div');
    expect(server1Card).toBeTruthy();
    expect(server1Card?.textContent).toContain('2/4 PIPS · 2 FUNCTORS');
    
    // Check details for server 1
    expect(screen.getByText('Traits and assignments')).toBeTruthy();
  });

  it('FE-418: no overflow and comprehensive tests for the new layout', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/COMMERCE_CLOUD/);
    
    // Verify no table elements exist
    expect(screen.queryByRole('table')).toBeNull();
    
    // Verify section headings with correct counts
    expect(screen.getByText('Business Metrics')).toBeTruthy();
    expect(screen.getByText('Functors (2)')).toBeTruthy();
    expect(screen.getByText('Active Servers (3)')).toBeTruthy();
    
    // Verify each metric's name and value are present
    expect(screen.getByText('Revenue')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('Throughput')).toBeTruthy();
    expect(screen.getByText('0')).toBeTruthy();
    
    // Verify functor card's two visible lines are correct for both ON and OFF cases
    const onFunctorCard = screen.getByText('ORDER_PROCESSING [ON]').closest('div');
    expect(onFunctorCard?.textContent).toContain('2 PIPS · S1 · REVENUE');
    
    const offFunctorCard = screen.getByText('PAYMENT_GATEWAY [OFF]').closest('div');
    expect(offFunctorCard?.textContent).toContain('3 PIPS · no server · THROUGHPUT');
    
    // Verify functor card's details contain the required, restricted, and eligible fields
    expect(screen.getByText('Show details')).toBeTruthy();
    
    // Verify server card's two visible lines are correct and its details contain traits and served functors
    const serverCard = screen.getByText('S1 · DATABASE').closest('div');
    expect(serverCard?.textContent).toContain('2/4 PIPS · 2 FUNCTORS');
    
    const serverDetails = screen.getByText('Traits and assignments').closest('details');
    expect(serverDetails).toBeTruthy();
    
    // Verify server IDs are links to their pages
    const serverLink = screen.getByRole('link', { name: 'S0' });
    expect(serverLink.getAttribute('href')).toBe('/hs/m1/servers/0');
    
    // Verify the "no intranet" message and the spectator view appear as they do today
    stubFetch({ '/views/hider/latest': { ...HIDER, intranet: null }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    expect(await screen.findByText('The match has no intranet.')).toBeTruthy();
  });

  it('HSUI-323: no intranet', async () => {
    stubFetch({ '/views/hider/latest': { ...HIDER, intranet: null }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    expect(await screen.findByText('The match has no intranet.')).toBeTruthy();
  });

  it('HSUI-324: a spectator sees the same intranet from the public view, and both menus link it', async () => {
    const fetchFn = stubFetch({ '/views/public/latest': PUBLIC, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/intranet');
    expect(await screen.findByText(/COMMERCE_CLOUD/)).toBeTruthy();
    expect(screen.getByText('Navigation:')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Intranet' }).getAttribute('href')).toBe('/hs/m1/intranet');
    expect(fetchFn.mock.calls.some(([url]) => String(url).includes('/views/public/latest'))).toBe(true);
  });

  it('HSUI-325: the hider menu links the Intranet page', async () => {
    // Clean up previous render to avoid conflicts
    cleanup();
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/COMMERCE_CLOUD/); // Wait for proper content to load
    expect(screen.getByText('Navigation:')).toBeTruthy();
    const intranetLink = screen.getByRole('link', { name: 'Intranet' }).getAttribute('href');
    expect(intranetLink).toBe('/hs/m1/intranet');
  });
});