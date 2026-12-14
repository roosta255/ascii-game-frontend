// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW, HIDER_VIEW_NO_INTRANET, PUBLIC_VIEW_NO_INTRANET, HIDER_VIEW_WITH_INTRANET, PUBLIC_VIEW_WITH_INTRANET } from './testSupport';

describe('AllPages', () => {
  const routes = [
    '/hs/m1',
    '/hs/m1/rack',
    '/hs/m1/servers/0',
    '/hs/m1/servers/1',
    '/hs/m1/servers/0/remove',
    '/hs/m1/servers/1/actions',
    '/hs/m1/result',
    '/hs/m1/player',
    '/hs/m1/team',
    '/hs/m1/goals',
    '/hs/m1/goals/1',
    '/hs/m1/json',
    '/hs/m1/intranet'
  ];

  it('HSUI-221: there is no Move queue page or menu link', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/queue');
    expect(await screen.findByText('No such page.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Move queue' })).toBeNull();
  });

  it('Milestone 51: the Events page is gone', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/events');
    expect(await screen.findByText('No such page.')).toBeTruthy();
  });

  it('classic route is unreachable', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/classic');
    
    // Should not find any classic-specific text - wait for page to load
    // The classic route should fall back to the wildcard route which shows "No such page"
    expect(await screen.findByText(/No such page/i)).toBeTruthy();
  });

  routes.forEach((route) => {
    // Test with original fixtures (fields absent)
    it(`renders ${route} as alice with at most one table (original fixtures)`, async () => {
      stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
      renderAt('alice', route);
      
      expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
      expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
      expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
      expect(screen.getByText('LOA: 1')).toBeTruthy();
      expect(screen.getByText('Connected: S1')).toBeTruthy();
      expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    });

    it(`renders ${route} as a spectator with at most one table (original fixtures)`, async () => {
      stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
      renderAt('dave', route);
      
      expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
      expect(screen.getByText('Watching')).toBeTruthy();
      expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    });

    // Test with NO_INTRANET fixtures (fields null)
    it(`renders ${route} as alice with at most one table (NO_INTRANET)`, async () => {
      stubFetch({ '/views/hider/latest': HIDER_VIEW_NO_INTRANET, '/matches/m1': MATCH });
      renderAt('alice', route);
      
      expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
      expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
      expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
      expect(screen.getByText('LOA: 1')).toBeTruthy();
      expect(screen.getByText('Connected: S1')).toBeTruthy();
      expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    });

    it(`renders ${route} as a spectator with at most one table (NO_INTRANET)`, async () => {
      stubFetch({ '/views/public/latest': PUBLIC_VIEW_NO_INTRANET, '/matches/m1': MATCH });
      renderAt('dave', route);
      
      expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
      expect(screen.getByText('Watching')).toBeTruthy();
      expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    });

    // Test with WITH_INTRANET fixtures (fields set)
    it(`renders ${route} as alice with at most one table (WITH_INTRANET)`, async () => {
      stubFetch({ '/views/hider/latest': HIDER_VIEW_WITH_INTRANET, '/matches/m1': MATCH });
      renderAt('alice', route);
      
      expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
      expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
      expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
      expect(screen.getByText('LOA: 1')).toBeTruthy();
      expect(screen.getByText('Connected: S1')).toBeTruthy();
      expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    });

    it(`renders ${route} as a spectator with at most one table (WITH_INTRANET)`, async () => {
      stubFetch({ '/views/public/latest': PUBLIC_VIEW_WITH_INTRANET, '/matches/m1': MATCH });
      renderAt('dave', route);
      
      expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
      expect(screen.getByText('Watching')).toBeTruthy();
      expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    });

    // FE-431: as alice with the match over, in each of the three data shapes.
    ([
      ['fields absent', HIDER_VIEW],
      ['NO_INTRANET', HIDER_VIEW_NO_INTRANET],
      ['WITH_INTRANET', HIDER_VIEW_WITH_INTRANET],
    ] as const).forEach(([shape, base]) => {
      it(`renders ${route} as alice when the match is over (${shape})`, async () => {
        stubFetch({ '/views/hider/latest': { ...base, phase: 'COMPLETE' }, '/matches/m1': MATCH });
        renderAt('alice', route);
        expect(await screen.findByText('T17 — COMPLETE')).toBeTruthy();
        expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
      });
    });
  });
});