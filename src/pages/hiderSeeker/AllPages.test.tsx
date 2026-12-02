// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

describe('AllPages', () => {
  const routes = [
    '/hs/m1',
    '/hs/m1/rack',
    '/hs/m1/servers/0',
    '/hs/m1/servers/1',
    '/hs/m1/servers/0/remove',
    '/hs/m1/servers/1/actions',
    '/hs/m1/result',
    '/hs/m1/pass',
    '/hs/m1/player',
    '/hs/m1/team',
    '/hs/m1/goals',
    '/hs/m1/goals/1',
    '/hs/m1/events',
    '/hs/m1/json'
  ];

  it('HSUI-221: there is no Move queue page or menu link', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/queue');
    expect(await screen.findByText('No such page.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Move queue' })).toBeNull();
  });

  it('classic route is unreachable', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/classic');
    
    // Should not find any classic-specific text - wait for page to load
    // The classic route should fall back to the wildcard route which shows "No such page"
    expect(await screen.findByText(/No such page/i)).toBeTruthy();
  });

  routes.forEach((route) => {
    it(`renders ${route} as alice with at most one table`, async () => {
      stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
      renderAt('alice', route);
      
      expect(await screen.findByText('T17 ACTIVE │ AP 6/10 │ CONN 4 free · 2 in use │ LOA 1 │ ON S1')).toBeTruthy();
      expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    });

    it(`renders ${route} as a spectator with at most one table`, async () => {
      stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
      renderAt('dave', route);
      
      expect(await screen.findByText('T17 ACTIVE │ WATCHING')).toBeTruthy();
      expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    });
  });
});