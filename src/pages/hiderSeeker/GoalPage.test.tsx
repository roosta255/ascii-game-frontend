// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';
import { rewardText } from '../../hiderSeeker/rewardText';

describe('GoalPage', () => {
  it('as alice (hider) for goal 0', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/goals/0');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    // Wait for the status line
    expect(await screen.findByText('Pay goal now completes goal 1')).toBeTruthy();
    
    // Check that there is at most one table
    expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
    
    // Check that the requirements table contains a row with "unknown (not connected)"
    const table = screen.getByRole('table');
    const rows = table.querySelectorAll('tr');
    let foundUnknownRow = false;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].textContent?.includes('unknown (not connected)')) {
        foundUnknownRow = true;
        break;
      }
    }
    expect(foundUnknownRow).toBe(true);
  });

  it('as alice (hider) for goal 1 - FE-303: lists the same rewards as the Goals table', async () => {
    const goal = { ...HIDER_VIEW.goals[1], ready: true, reward_modifier: null,
      resource_rewards: [{ resource: 'CASH', distribution: 'COMPLETER', amount: 20 }] };
    const view = { ...HIDER_VIEW, goals: [HIDER_VIEW.goals[0], goal, HIDER_VIEW.goals[2]] };
    stubFetch({ '/views/hider/latest': view, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/goals/1');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    expect(await screen.findByText(`Rewards: ${rewardText(goal)}`)).toBeTruthy();
    expect(rewardText(goal)).toBe('1 reward point; Cash 20 to the player who completes it');
  });

  it('as a spectator', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/goals/0');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('Watching')).toBeTruthy();
    
    // Wait for the hider-only message
    expect(await screen.findByText('Only hiders in this match can see this page.')).toBeTruthy();
    
    // Check that there is at most one table
    expect(screen.queryAllByRole('table').length).toBeLessThanOrEqual(1);
  });
});