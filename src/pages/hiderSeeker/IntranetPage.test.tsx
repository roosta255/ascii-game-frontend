// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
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

// The card whose first line is exactly `firstLine`.
function cardOf(firstLine: string): HTMLElement {
  const line = screen.getAllByText((_, el) => el?.tagName === 'DIV' && el.textContent === firstLine)[0];
  const card = line.parentElement;
  if (!card) throw new Error(`no card for ${firstLine}`);
  return card;
}

describe('IntranetPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-413/FE-414: readable names, sections in order, no table', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    expect(screen.queryByRole('table')).toBeNull();
    const headings = screen.getAllByRole('heading').map(h => h.textContent);
    expect(headings).toEqual(['Template: Commerce Cloud', 'Business Metrics', 'Functors (2)', 'Active Servers (3)']);
    expect(screen.queryByText(/_/)).toBeNull();
  });

  it('FE-415: one line per metric, name left and value right', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    const revenue = (await screen.findByText('Revenue')).parentElement as HTMLElement;
    expect(within(revenue).getByText('1')).toBeTruthy();
    expect(revenue.style.display).toBe('flex');
    expect(revenue.style.justifyContent).toBe('space-between');
    const throughput = screen.getByText('Throughput').parentElement as HTMLElement;
    expect(within(throughput).getByText('0')).toBeTruthy();
  });

  it('FE-416: functor cards, ON and OFF, with their details', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');

    const on = cardOf('ORDER PROCESSING [ON]');
    expect(on.children[1].textContent).toBe('2 PIPS · S1 · Revenue');
    expect(within(on.children[1] as HTMLElement).getByRole('link', { name: 'S1' }).getAttribute('href')).toBe('/hs/m1/servers/1');
    const onDetails = on.querySelector('details') as HTMLElement;
    expect(within(onDetails).getByText('Show details')).toBeTruthy();
    expect(onDetails.textContent).toContain('Requires: Compute');
    expect(onDetails.textContent).toContain('Restricted: None');
    expect(onDetails.textContent).toContain('Eligible: S0, S1');

    const off = cardOf('PAYMENT GATEWAY [OFF]');
    expect(off.children[1].textContent).toBe('3 PIPS · no server · Throughput');
    const offDetails = off.querySelector('details') as HTMLElement;
    expect(offDetails.textContent).toContain('Requires: Secure');
    expect(offDetails.textContent).toContain('Restricted: Public Facing');
    expect(offDetails.textContent).toContain('Eligible: None');
  });

  it('FE-416: 1 PIP and feeds nothing', async () => {
    const one = { ...INTRANET, functors: [{ ...INTRANET.functors[0], pips: 1, feeds: [] }] };
    stubFetch({ '/views/hider/latest': { ...HIDER, intranet: one }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    expect(cardOf('ORDER PROCESSING [ON]').children[1].textContent).toBe('1 PIP · S1 · feeds nothing');
  });

  it('FE-417: server cards with their traits and served functors', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');

    const s1 = cardOf('S1 · DATABASE');
    expect(s1.children[1].textContent).toBe('2/4 PIPS · 2 FUNCTORS');
    expect(within(s1.children[0] as HTMLElement).getByRole('link', { name: 'S1' }).getAttribute('href')).toBe('/hs/m1/servers/1');
    const details = s1.querySelector('details') as HTMLElement;
    expect(within(details).getByText('Traits and assignments')).toBeTruthy();
    expect(details.textContent).toContain('Traits: Compute, Fast Disk');
    expect(within(details).getByText('ORDER PROCESSING [ON]')).toBeTruthy();
    expect(within(details).getByText('PAYMENT GATEWAY [OFF]')).toBeTruthy();

    const s0 = cardOf('S0 · GENERAL PURPOSE');
    expect(s0.children[1].textContent).toBe('0/3 PIPS · 0 FUNCTORS');
    const s0Details = s0.querySelector('details') as HTMLElement;
    expect(s0Details.textContent).toContain('Traits: None');
    expect(s0Details.textContent).toContain('Serving: None');
    expect(cardOf('S3 · DATABASE')).toBeTruthy();
  });

  it('FE-418: cards wrap long names and set no width or no-wrap', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    for (const first of ['ORDER PROCESSING [ON]', 'PAYMENT GATEWAY [OFF]', 'S0 · GENERAL PURPOSE', 'S1 · DATABASE']) {
      const style = cardOf(first).style;
      expect(style.overflowWrap).toBe('anywhere');
      expect(style.whiteSpace).toBe('');
      expect(style.width).toBe('');
      expect(style.fontSize).toBe('');
    }
  });

  it('HSUI-323: no intranet', async () => {
    stubFetch({ '/views/hider/latest': { ...HIDER, intranet: null }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    expect(await screen.findByText('The match has no intranet.')).toBeTruthy();
  });

  it('HSUI-324: a spectator sees the same intranet from the public view, and both menus link it', async () => {
    const fetchFn = stubFetch({ '/views/public/latest': PUBLIC, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/intranet');
    expect(await screen.findByText('Template: Commerce Cloud')).toBeTruthy();
    expect(cardOf('ORDER PROCESSING [ON]')).toBeTruthy();
    expect(screen.getByText('Navigation:')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Intranet' }).getAttribute('href')).toBe('/hs/m1/intranet');
    expect(fetchFn.mock.calls.some(([url]) => String(url).includes('/views/public/latest'))).toBe(true);
  });

  it('HSUI-325: the hider menu links the Intranet page', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    expect(screen.getByText('Navigation:')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Intranet' }).getAttribute('href')).toBe('/hs/m1/intranet');
  });
});