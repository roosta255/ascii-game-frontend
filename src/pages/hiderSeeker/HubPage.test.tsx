// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

describe('HubPage', () => {
  it('HSUI-171: a hider sees the status line, Hub, menu and no table', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    expect(screen.getByText(/Team reward 1 \/ 3/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Last result' })).toBeTruthy();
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
    // Check that the new stacked header lines are present instead of old single line
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    // Verify initial fetch was called
    expect(fetchMock).toHaveBeenCalledTimes(2); // One for /matches/m1, one for /views/hider/latest
    
    // Find the "Last result" link and click it
    const lastResultLink = screen.getByRole('link', { name: 'Last result' });
    expect(lastResultLink).toBeTruthy();
    
    // Click the link to navigate to result page
    lastResultLink.click();
    
    // Wait a bit for any potential additional fetches
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Verify that no additional fetch to /matches/m1 occurred
    // The fetch mock should still have only the initial two calls
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('HSUI-175: a spectator sees the watching status line and the Hub', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('Watching')).toBeTruthy();
    
    expect(screen.getByText('m1, ACTIVE, tick 17, revision 11')).toBeTruthy();
    expect(screen.queryByText(/Team reward/)).toBeNull();
    expect(screen.queryAllByRole('table').length).toBe(0);
  });

  it('HSUI-330: navigation menu displays a "Navigation:" heading with correct structure', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    
    // Check that Navigation heading exists
    expect(await screen.findByText('Navigation:')).toBeTruthy();
    
    // Check that the menu contains a ul with li items in correct order for hiders
    const ul = screen.getByRole('list');
    const listItems = ul.querySelectorAll('li');
    
    // Should have 11 items (Hub, Player, Team, Goals, Rack, Intranet, Modifiers, Events, Last result, Json, Main Menu)
    expect(listItems.length).toBe(11);
    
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
      'Events',
      'Last result',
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
    expect(links[7].getAttribute('href')).toBe('/hs/m1/events');
    expect(links[8].getAttribute('href')).toBe('/hs/m1/result');
    expect(links[9].getAttribute('href')).toBe('/hs/m1/json');
    expect(links[10].getAttribute('href')).toBe('/hs'); // Main Menu
  });

  it('HSUI-330: navigation menu displays correct structure for spectators', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1');
    
    // Check that Navigation heading exists
    expect(await screen.findByText('Navigation:')).toBeTruthy();
    
    // Check that the menu contains a ul with li items in correct order for spectators
    const ul = screen.getByRole('list');
    const listItems = ul.querySelectorAll('li');
    
    // Should have 8 items (Hub, Player, Team, Intranet, Modifiers, Events, Json, Main Menu)
    expect(listItems.length).toBe(8);
    
    // Check the order of links
    const linkNames = Array.from(listItems).map(item => item.textContent?.trim());
    expect(linkNames).toEqual([
      'Hub',
      'Player', 
      'Team',
      'Intranet',
      'Modifiers',
      'Events',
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
    expect(links[5].getAttribute('href')).toBe('/hs/m1/events');
    expect(links[6].getAttribute('href')).toBe('/hs/m1/json');
    expect(links[7].getAttribute('href')).toBe('/hs'); // Main Menu
  });
});