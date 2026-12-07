// @vitest-environment jsdom
import { screen, fireEvent, within } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

// Goal 1 is ready (as completable_goal_id says) and has a resource reward;
// alice has the 10 AP PAY_GOAL costs in these rules.
const VIEW = {
  ...HIDER_VIEW,
  self: { ...HIDER_VIEW.self, action_points: 10 },
  goals: [
    { ...HIDER_VIEW.goals[0], ready: false, resource_rewards: [] },
    { ...HIDER_VIEW.goals[1], ready: true, resource_rewards: [{ resource: 'CASH', distribution: 'SPLIT', amount: 30 }] },
    { ...HIDER_VIEW.goals[2], ready: false, resource_rewards: [] },
  ],
};

function bodyRows() {
  return within(screen.getByRole('table')).getAllByRole('row').slice(1);
}

function rowFor(requirement: string) {
  const row = bodyRows().find((r) => r.textContent?.includes(requirement));
  if (!row) throw new Error(`no row for ${requirement}`);
  return row;
}

describe('GoalsPage', () => {
  it('as alice (hider): open goals only, requirements and rewards, no links (FE-301)', async () => {
    stubFetch({ '/views/hider/latest': VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/goals');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    expect(await screen.findByText('Team reward 1 / 3')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBe(1);
    expect(bodyRows().length).toBe(2); // goal 2 is COMPLETED
    expect(within(screen.getByRole('table')).queryAllByRole('link').length).toBe(0);
    expect(rowFor('S1 NETWORK >= 3').textContent).toContain('1 reward point; Cash 30 split among all players');
    expect(rowFor('S0 CPU >= 40').textContent).toContain('1 reward point');
  });

  it('Complete on a ready goal sends PAY_GOAL with its goal_id (FE-301)', async () => {
    const fetchFn = stubFetch({ '/views/hider/latest': VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/goals');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    await screen.findByText('Team reward 1 / 3');
    const button = within(rowFor('S1 NETWORK >= 3')).getByRole('button', { name: 'Complete' }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    const calls = (fetchFn.mock.calls as unknown as [string, RequestInit | undefined][])
      .filter(([, init]) => init?.method === 'POST');
    expect(calls.length).toBe(1);
    const body = JSON.parse(String(calls[0][1]?.body));
    expect(body.play_mode).toBe('PLAY');
    expect(body.intent).toEqual({ type: 'PAY_GOAL', goal_id: 1 });
  });

  it('Complete is disabled on a goal that is not ready, and clicking it sends nothing (FE-301)', async () => {
    const fetchFn = stubFetch({ '/views/hider/latest': VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/goals');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    await screen.findByText('Team reward 1 / 3');
    const button = within(rowFor('S0 CPU >= 40')).getByRole('button', { name: 'Complete' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    const posts = (fetchFn.mock.calls as unknown as [string, RequestInit | undefined][])
      .filter(([, init]) => init?.method === 'POST');
    expect(posts.length).toBe(0);
  });

  it('Complete is disabled when the viewer cannot pay PAY_GOAL (FE-301)', async () => {
    stubFetch({ '/views/hider/latest': { ...VIEW, self: { ...VIEW.self, action_points: 0 } }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/goals');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    await screen.findByText('Team reward 1 / 3');
    const button = within(rowFor('S1 NETWORK >= 3')).getByRole('button', { name: 'Complete' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it('as a spectator', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/goals');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('Watching')).toBeTruthy();
    
    expect(await screen.findByText('Only hiders in this match can see this page.')).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBe(0);
  });
});