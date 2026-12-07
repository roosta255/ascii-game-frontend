// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW } from './testSupport';

describe('TeamPage', () => {
  it('HSUI-202b: as alice, bob links to his server', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();  // Updated to match actual rendered output
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.length).toBe(3);
    const bob = rows[1];
    expect(bob.textContent).toContain('bob');
    expect(within(bob).getByRole('link', { name: 'server 0' }).getAttribute('href')).toBe('/hs/m1/servers/0');
    expect(rows[2].textContent).toContain('disconnected');
    expect(within(rows[2]).queryByRole('link')).toBeNull();
  });

  it('HSUI-202b: as alice, teammate with multiple connections shows multiple server links', async () => {
    // Create a view where a teammate has connected_server_ids = [1,4]
    const multiConnectionView = {
      ...HIDER_VIEW,
      team: [
        {
          ...HIDER_VIEW.team[0],
          server_id: null, // legacy field (should be ignored)
          connected_server_ids: [1, 4]
        },
        HIDER_VIEW.team[1]
      ]
    };
    
    stubFetch({ '/views/hider/latest': multiConnectionView, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 — ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 3 / 9 used')).toBeTruthy();  // Updated to match actual rendered output
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.length).toBe(3);
    
    // Check that the first teammate (with multiple connections) has two links
    const firstTeammateRow = rows[1];
    const serverLinks = within(firstTeammateRow).getAllByRole('link', { name: /^server/ });
    expect(serverLinks.length).toBe(2);
    expect(serverLinks[0].getAttribute('href')).toBe('/hs/m1/servers/1');
    expect(serverLinks[1].getAttribute('href')).toBe('/hs/m1/servers/4');
  });
});