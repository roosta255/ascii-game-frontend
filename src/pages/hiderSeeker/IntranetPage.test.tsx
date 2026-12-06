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

    // ON functor: powered by server 1; its eligible servers are 0 and 1.
    const op = rowOf('ORDER_PROCESSING');
    expect(op.getByText('ON')).toBeTruthy();
    expect(op.getByText('2')).toBeTruthy(); // pips
    expect(op.getAllByRole('link').map((l) => l.getAttribute('href')))
      .toEqual(['/hs/m1/servers/1', '/hs/m1/servers/0', '/hs/m1/servers/1']); // powering, then eligible
    expect(op.getByText('REVENUE')).toBeTruthy(); // feed metric
    expect(op.getByText('COMPUTE')).toBeTruthy(); // required trait
    expect(op.getByText('none')).toBeTruthy(); // restricted traits (empty)

    // OFF functor: no server powers it and none could serve it.
    const pay = rowOf('PAYMENT_GATEWAY');
    expect(pay.getByText('OFF')).toBeTruthy();
    expect(pay.getByText('3')).toBeTruthy(); // pips
    expect(pay.queryAllByRole('link')).toHaveLength(0);
    expect(pay.getAllByText('none')).toHaveLength(2); // powering servers, eligible servers
    expect(pay.getByText('THROUGHPUT')).toBeTruthy(); // feed metric
    expect(pay.getByText('SECURE')).toBeTruthy(); // required trait
    expect(pay.getByText('PUBLIC_FACING')).toBeTruthy(); // restricted trait

    // Demand, supply, service percent and preferred traits are gone.
    const headers = screen.getAllByRole('table')
      .flatMap((table) => Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent ?? ''));
    for (const gone of ['Demand', 'Supply', 'Service %', 'Preferred Traits', 'Range']) {
      expect(headers.some((h) => h.includes(gone))).toBe(false);
    }
  });

  it('HSUI-322: server rows with type, traits, pips used/total and the functors they serve', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('GENERAL_PURPOSE');

    const s0 = rowOf('GENERAL_PURPOSE');
    expect(s0.getByRole('link', { name: '0' }).getAttribute('href')).toBe('/hs/m1/servers/0');
    expect(s0.getAllByText('none')).toHaveLength(2); // no traits, serves no functor
    expect(s0.getByText('0/3')).toBeTruthy(); // pips used/total

    const dbRows = screen.getAllByText('DATABASE').map((cell) => within(cell.closest('tr')!));
    const s1 = dbRows.find((r) => r.queryByRole('link', { name: '1' }))!;
    expect(s1.getByText('COMPUTE')).toBeTruthy();
    expect(s1.getByText('FAST_DISK')).toBeTruthy();
    expect(s1.getByText('2/4')).toBeTruthy();
    expect(s1.getByText('ON ORDER_PROCESSING')).toBeTruthy();
    expect(s1.getByText('OFF PAYMENT_GATEWAY')).toBeTruthy();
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