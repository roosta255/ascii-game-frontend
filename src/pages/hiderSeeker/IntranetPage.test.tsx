// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

// Milestone 32b: the Intranet page shows what the view's `intranet` sends.
const INTRANET = {
  template: 'COMMERCE_CLOUD',
  business: {
    REVENUE: { value: 40, min: 0, max: 100 },
    THROUGHPUT: { value: 7, min: 0, max: 50 },
  },
  functors: [
    { slot: 0, type: 'ORDER_PROCESSING', state: 'OPERATIONAL', demand: 10, supply: 12, service_percent: 100,
      server_ids: [1], required_traits: ['COMPUTE'], restricted_traits: [], preferred_traits: ['FAST_DISK'],
      eligible_server_ids: [0, 1] },
    { slot: 1, type: 'PAYMENT_GATEWAY', state: 'UNAVAILABLE', demand: 4, supply: 0, service_percent: 0,
      server_ids: [], required_traits: ['SECURE'], restricted_traits: ['PUBLIC_FACING'], preferred_traits: [],
      eligible_server_ids: [] },
  ],
};
const withTypes = (servers: any[]) => servers.map((s: any, i: number) => ({
  ...s, type: i === 0 ? 'GENERAL_PURPOSE' : 'DATABASE', traits: i === 0 ? [] : ['COMPUTE', 'FAST_DISK'] }));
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

  it('HSUI-320: template and every business metric with its range', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/COMMERCE_CLOUD/);
    expect(rowOf('REVENUE').getByText('40')).toBeTruthy();
    expect(rowOf('REVENUE').getByText('0-100')).toBeTruthy();
    expect(rowOf('THROUGHPUT').getByText('0-50')).toBeTruthy();
  });

  it('HSUI-321: functor rows with servers, trait lists and eligible servers', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findAllByText('ORDER_PROCESSING');
    const op = rowOf('ORDER_PROCESSING');
    expect(op.getByText('OPERATIONAL')).toBeTruthy();
    expect(op.getByText('COMPUTE')).toBeTruthy();
    expect(op.getByText('FAST_DISK')).toBeTruthy();
    expect(op.getAllByRole('link').map((l) => l.getAttribute('href')))
      .toEqual(['/hs/m1/servers/1', '/hs/m1/servers/0', '/hs/m1/servers/1']);
    const pay = rowOf('PAYMENT_GATEWAY');
    expect(pay.getByText('UNAVAILABLE')).toBeTruthy();
    expect(pay.getByText('SECURE')).toBeTruthy();
    expect(pay.getByText('PUBLIC_FACING')).toBeTruthy();
    expect(pay.queryAllByRole('link')).toHaveLength(0);
    expect(pay.getAllByText('none').length).toBe(3);
  });

  it('HSUI-322: server rows with type, traits and the functors they serve', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('GENERAL_PURPOSE');
    const s0 = rowOf('GENERAL_PURPOSE');
    expect(s0.getByRole('link', { name: '0' }).getAttribute('href')).toBe('/hs/m1/servers/0');
    expect(s0.getByText('none')).toBeTruthy();
    const dbRows = screen.getAllByText('DATABASE').map((cell) => within(cell.closest('tr')!));
    const s1 = dbRows.find((r) => r.queryByRole('link', { name: '1' }))!;
    expect(s1.getByText('COMPUTE')).toBeTruthy();
    expect(s1.getByText('ORDER_PROCESSING')).toBeTruthy();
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
    expect(rowOf('PAYMENT_GATEWAY').getByText('UNAVAILABLE')).toBeTruthy();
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