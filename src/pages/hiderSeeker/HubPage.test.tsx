// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

describe('HubPage', () => {
  it('HSUI-171: a hider sees the status line, Hub, menu and no table', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    expect(await screen.findByRole('list', { name: 'Event log' })).toBeTruthy();
    expect(screen.getByText(/Team reward 1 \/ 3/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Last result' })).toBeNull(); // milestone 51: no Result page
    expect(screen.queryAllByRole('table').length).toBe(0);
  });

  it('HSUI-172: lobby remains unchanged for hub route when phase is LOBBY', async () => {
    stubFetch({ '/matches/m1': { ...MATCH, phase: 'LOBBY' } });
    renderAt('alice', '/hs/m1');
    expect(await screen.findByText('Match m1, lobby')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBe(0);
  });

  it('HSUI-172: lobby remains unchanged for rack route when phase is LOBBY', async () => {
    stubFetch({ '/matches/m1': { ...MATCH, phase: 'LOBBY' } });
    renderAt('alice', '/hs/m1/rack');
    expect(await screen.findByText('Match m1, lobby')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBe(0);
  });

  it('HSUI-174: ensure only one poll occurs when navigating from hub to result', async () => {
    const fetchMock = stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    
    // Wait for the page to fully load and show the content
    await screen.findByRole('list', { name: 'Event log' });
    
    // Verify initial fetch was called
    // One for /matches/m1, one for /views/hider/latest (milestone 59: the view link is fetched once, not polled)
    expect(fetchMock.mock.calls.filter(([url]) => !String(url).includes('/view-link')).length).toBe(2);
    
    // Milestone 51: the Result page is gone, so navigate to the Player page
    const playerLink = screen.getByRole('link', { name: 'Player' });
    expect(playerLink).toBeTruthy();
    playerLink.click();
    
    // Wait a bit for any potential additional fetches
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Verify that no additional fetch to /matches/m1 occurred
    // The fetch mock should still have only the initial two calls
    expect(fetchMock.mock.calls.filter(([url]) => !String(url).includes('/view-link')).length).toBe(2);
  });

  it('HSUI-175: a spectator sees the watching status line and the Hub', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1');
    expect(await screen.findByRole('list', { name: 'Event log' })).toBeTruthy();
    expect(screen.getByText('m1, ACTIVE, tick 17, revision 11')).toBeTruthy();
    expect(screen.queryByText(/Team reward/)).toBeNull();
    expect(screen.queryAllByRole('table').length).toBe(0);
  });

  it('HSUI-590: a hider sees a view link to its shared view', async () => {
    const fetchMock = stubFetch({ '/view-link': { path: '/api/v1/matches/m1/shared-view/alice/abc' },
                                  '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    const link = await screen.findByRole('link', { name: 'view' });
    expect(link.getAttribute('href')).toBe('/api/v1/matches/m1/shared-view/alice/abc');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toContain('/api/v1/matches/m1/view-link?account=alice');
  });

  it('HSUI-591: a spectator sees no view link and asks for none', async () => {
    const fetchMock = stubFetch({ '/view-link': { path: '/api/v1/matches/m1/shared-view/dave/abc' },
                                  '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1');
    expect(await screen.findByRole('list', { name: 'Event log' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'view' })).toBeNull();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/view-link'))).toBe(false);
  });

  it('HSUI-330: navigation menu displays a "Navigation:" heading with correct structure', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    
    // Check that Navigation heading exists
    expect(await screen.findByText('Navigation:')).toBeTruthy();
    
    // Check that the menu contains a ul with li items in correct order for hiders
    const ul = screen.getByText('Navigation:').nextElementSibling as HTMLElement; // the event log is a list too
    const listItems = ul.querySelectorAll('li');
    
    // Should have 9 items (Hub, Player, Team, Goals, Rack, Intranet, Modifiers, Json, Main Menu)
    expect(listItems.length).toBe(9);
    
    // Check the order of links
    const linkNames = Array.from(listItems).map(item => item.textContent?.trim());
    expect(linkNames).toEqual([
      'Hub',
      'Player', 
      'Team',
      'Goals',
      'Rack',
      'Intranet',
      'Modifiers',
      'Json',
      'Main Menu'
    ]);
    
    // Check that each link has the correct href
    const links = ul.querySelectorAll('a');
    expect(links[0].getAttribute('href')).toBe('/hs/m1');
    expect(links[1].getAttribute('href')).toBe('/hs/m1/player');
    expect(links[2].getAttribute('href')).toBe('/hs/m1/team');
    expect(links[3].getAttribute('href')).toBe('/hs/m1/goals');
    expect(links[4].getAttribute('href')).toBe('/hs/m1/rack');
    expect(links[5].getAttribute('href')).toBe('/hs/m1/intranet');
    expect(links[6].getAttribute('href')).toBe('/hs/m1/modifiers');
    expect(links[7].getAttribute('href')).toBe('/hs/m1/json');
    expect(links[8].getAttribute('href')).toBe('/hs'); // Main Menu
  });

  it('HSUI-330: navigation menu displays correct structure for spectators', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1');
    
    // Check that Navigation heading exists
    expect(await screen.findByText('Navigation:')).toBeTruthy();
    
    // Check that the menu contains a ul with li items in correct order for spectators
    const ul = screen.getByText('Navigation:').nextElementSibling as HTMLElement; // the event log is a list too
    const listItems = ul.querySelectorAll('li');
    
    // Should have 7 items (Hub, Player, Team, Intranet, Modifiers, Json, Main Menu)
    expect(listItems.length).toBe(7);
    
    // Check the order of links
    const linkNames = Array.from(listItems).map(item => item.textContent?.trim());
    expect(linkNames).toEqual([
      'Hub',
      'Player', 
      'Team',
      'Intranet',
      'Modifiers',
      'Json',
      'Main Menu'
    ]);
    
    // Check that each link has the correct href
    const links = ul.querySelectorAll('a');
    expect(links[0].getAttribute('href')).toBe('/hs/m1');
    expect(links[1].getAttribute('href')).toBe('/hs/m1/player');
    expect(links[2].getAttribute('href')).toBe('/hs/m1/team');
    expect(links[3].getAttribute('href')).toBe('/hs/m1/intranet');
    expect(links[4].getAttribute('href')).toBe('/hs/m1/modifiers');
    expect(links[5].getAttribute('href')).toBe('/hs/m1/json');
    expect(links[6].getAttribute('href')).toBe('/hs'); // Main Menu
  });
});