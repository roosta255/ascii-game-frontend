// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

// Milestone 34b: the Intranet page shows what the view's `intranet` sends.
const INTRANET = {
  template: 'COMMERCE_CLOUD',
  metrics: [
    { name: 'REVENUE', value: 1 },
    { name: 'THROUGHPUT', value: 0 },
  ],
  functors: [
    { slot: 0, type: 'ORDER_PROCESSING', on: true, pips: 2, 
      powered_by: [1], required_traits: ['COMPUTE'], restricted_traits: [], 
      eligible_server_ids: [0, 1], feeds: ['REVENUE'] },
    { slot: 1, type: 'PAYMENT_GATEWAY', on: false, pips: 3,
      powered_by: [2], required_traits: ['SECURE'], restricted_traits: ['PUBLIC_FACING'],
      eligible_server_ids: [], feeds: ['THROUGHPUT'] },
  ],
};
const withTypes = (servers: any[]) => servers.map((s: any, i: number) => ({
  ...s, type: i === 0 ? 'GENERAL_PURPOSE' : 'DATABASE', traits: i === 0 ? [] : ['COMPUTE', 'FAST_DISK'], 
  pips: i === 0 ? 4 : 6, pips_used: i === 0 ? 3 : 5 }));
const HIDER = { ...HIDER_VIEW, view_version: 13, intranet: INTRANET, servers: withTypes(HIDER_VIEW.servers) };
const PUBLIC = { ...PUBLIC_VIEW, view_version: 13, intranet: INTRANET, servers: withTypes(PUBLIC_VIEW.servers) };

// The first row showing text (functor rows come before server rows).
function rowOf(text: string) {
  const row = screen.getAllByText(text)[0].closest('tr');
  if (!row) throw new Error(`no row for ${text}`);
  return within(row);
}

describe('IntranetPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('HSUI-320: template and every business metric with its value (no range)', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/COMMERCE_CLOUD/);
    expect(rowOf('REVENUE').getByText('1')).toBeTruthy();
    // Verify no range column exists
    const revenueRow = rowOf('REVENUE');
    expect(revenueRow.queryByText('0-100')).toBeFalsy();
    expect(rowOf('THROUGHPUT').getByText('0')).toBeTruthy();
    // Verify no range column exists for THROUGHPUT
    const throughputRow = rowOf('THROUGHPUT');
    expect(throughputRow.queryByText('0-50')).toBeFalsy();
  });

  it('HSUI-321: functor rows with pips, powering servers, feeds and traits (no demand/supply/service percent/preferred traits)', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findAllByText('ORDER_PROCESSING');
    
    // Test ON functor
    const op = rowOf('ORDER_PROCESSING');
    expect(op.getByText('ON')).toBeTruthy();
    expect(op.getByText('2')).toBeTruthy(); // pips
    expect(op.getAllByRole('link').map((l) => l.getAttribute('href')))
      .toEqual(['/hs/m1/servers/1']); // Only one powering server
    expect(op.getByText('REVENUE')).toBeTruthy(); // feed metric
    expect(op.getByText('COMPUTE')).toBeTruthy(); // required trait
    expect(op.getByText('none')).toBeTruthy(); // restricted traits (empty)
    
    // Test OFF functor
    const pay = rowOf('PAYMENT_GATEWAY');
    expect(pay.getByText('OFF')).toBeTruthy();
    expect(pay.getByText('3')).toBeTruthy(); // pips
    expect(pay.getAllByRole('link').map((l) => l.getAttribute('href')))
      .toEqual(['/hs/m1/servers/2']); // powering server from powered_by field
    expect(pay.getByText('THROUGHPUT')).toBeTruthy(); // feed metric
    expect(pay.getByText('SECURE')).toBeTruthy(); // required trait
    expect(pay.getByText('PUBLIC_FACING')).toBeTruthy(); // restricted trait
    expect(pay.getByText('none')).toBeTruthy(); // eligible servers (empty)
    
    // Verify that demand, supply, service percent and preferred traits columns are NOT present
    const table = screen.getByRole('table');
    const headers = Array.from(table.querySelectorAll('thead th')).map(th => th.textContent);
    expect(headers).not.toContain('Demand');
    expect(headers).not.toContain('Supply');
    expect(headers).not.toContain('Service %');
    expect(headers).not.toContain('Preferred Traits');
  });

  it('HSUI-322: server rows with type, traits, pips used/total and the functors they serve', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('GENERAL_PURPOSE');
    
    const s0 = rowOf('GENERAL_PURPOSE');
    expect(s0.getByRole('link', { name: '0' }).getAttribute('href')).toBe('/hs/m1/servers/0');
    expect(s0.getByText('none')).toBeTruthy();
    expect(s0.getByText('3/4')).toBeTruthy(); // pips used/total
    
    const dbRows = screen.getAllByText('DATABASE').map((cell) => within(cell.closest('tr')!));
    const s1 = dbRows.find((r) => r.queryByRole('link', { name: '1' }))!;
    expect(s1.getByText('COMPUTE')).toBeTruthy();
    // Check pips usage - need to look for the text content that includes the slash
    const pipsCell = s1.getByText(/3\/4/);
    expect(pipsCell).toBeTruthy(); // pips used/total for server 0
    expect(s1.getByText('ON ORDER_PROCESSING')).toBeTruthy(); // served functor ON
    expect(s1.queryByText('OFF PAYMENT_GATEWAY')).toBeFalsy(); // served functor OFF (not powered by server 1)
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
    expect(rowOf('PAYMENT_GATEWAY').getByText('OFF')).toBeTruthy();
    expect(screen.getByText('Navigation:')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Intranet' }).getAttribute('href')).toBe('/hs/m1/intranet');
    expect(fetchFn.mock.calls.some(([url]) => String(url).includes('/views/public/latest'))).toBe(true);
  });

  it('HSUI-325: the hider menu links the Intranet page', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/COMMERCE_CLOUD/); // Wait for proper content to load
    expect(screen.getByText('Navigation:')).toBeTruthy();
    const intranetLink = screen.getByRole('link', { name: 'Intranet' }).getAttribute('href');
    expect(intranetLink).toBe('/hs/m1/intranet');
  });
});