// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import BelzoniGoalsPage from './BelzoniGoalsPage';

const RULESET = {
  resources: [
    { name: 'CASH', class: 'CURRENCY', objective_value: 0 },
    { name: 'COIN', class: 'LOOT', objective_value: 0.125 },
    { name: 'MUMMY', class: 'LOOT', objective_value: 1 },
    { name: 'TORCH', class: 'SUPPLY', objective_value: 0 },
    { name: 'WINE', class: 'SUPPLY', objective_value: 0 },
    { name: 'ENGINEER', class: 'LOOT', objective_value: 0 },
    { name: 'FIELD_NOTES', class: 'LOOT', objective_value: 0 },
  ],
  work_orders: [{ name: 'PICK_LOCK', title: 'Pick lock' }, { name: 'PRY_OPEN', title: 'Pry open' }],
  object_kinds: [{ name: 'CHEST', title: 'Chest' }],
};

const zeros = { CASH: 0, COIN: 0, MUMMY: 0, TORCH: 0, WINE: 0, ENGINEER: 0, FIELD_NOTES: 0 };
const VIEW_WITH_FACTIONS = {
  match_id: 'bz-1', phase: 'ACTIVE', outcome: 'NONE', revision: 9, turn: 3, host: 'alice', closed: false,
  audience: 'PLAYER', player: 0, entrance: 0, exit: 0,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  meters: { objective: 1.5, objective_threshold: 8, forfeit: 0.5, forfeit_threshold: 8,
    forfeit_per_turn: 0.125, forfeit_relief_per_objective: 1 },
  goals: [
    { index: 0, resource: 'COIN', count: 6, delivered: 6, met: true, met_turn: 2, faction: { title: 'Archaeologists' }, 
      extras: [{ name: 'WINE', amount: 2, met: false }, { name: 'PRIEST', amount: 1, met: true }], 
      rewards: [{ kind: 'RESOURCE', name: 'CASH', title: 'Cash', amount: 8 }, { kind: 'RESOURCE', name: 'ENGINEER', title: 'Engineer', amount: 1 }] },
    { index: 1, resource: 'MUMMY', count: 2, delivered: 1, met: false, met_turn: null, faction: null, extras: null, rewards: null },
  ],
  hidden_goals: 1, next_goal_turn: 31,
  team: { owned: { ...zeros, CASH: 20, COIN: 4 }, available: { ...zeros, CASH: 18, COIN: 4 } },
  rooms: [{ id: 0, kind: 'ENTRY_HALL', lock: 'NONE', flags: [], neighbors: [null, null, null, null, null, null],
    depot: true, traits: [], knowledge: [], offered: [] }],
  objects: [], dropped: [],
  pillagers: [
    { id: 0, type: 'DIGGER', owner: 0, room: 0, command: 'IDLE', carry: [{ kind: 'RESOURCE', id: 'COIN', amount: 2, state: 'HELD' }],
      flags: ['TIRED'], assessed_stats: { STRENGTH: 5, NERVE: 3 }, assessed_turn: 2 },
    { id: 1, type: 'PORTER', owner: 1, room: 0, command: 'HAUL', carry: [], flags: [], assessed_stats: null, assessed_turn: 0 },
    { id: 2, type: 'THIEF', owner: null, room: 0, command: 'IDLE', carry: [{ kind: 'OBJECT', id: 4, amount: 1, state: 'HELD' }],
      flags: [], assessed_stats: null, assessed_turn: 0 },
  ],
  modifiers: [],
  triggered_curses: [],
  factions: [
    { faction: 'archaeologists', title: 'Archaeologists', text: 'They want to preserve the site.', points: 3 },
    { faction: 'priests', title: 'Priests', text: 'They want to protect the tomb.', points: 3 }
  ],
};

const VIEW_WITHOUT_FACTIONS = {
  match_id: 'bz-1', phase: 'ACTIVE', outcome: 'NONE', revision: 9, turn: 3, host: 'alice', closed: false,
  audience: 'PLAYER', player: 0, entrance: 0, exit: 0,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  meters: { objective: 1.5, objective_threshold: 8, forfeit: 0.5, forfeit_threshold: 8,
    forfeit_per_turn: 0.125, forfeit_relief_per_objective: 1 },
  goals: [
    { index: 0, resource: 'COIN', count: 6, delivered: 6, met: true, met_turn: 2 },
    { index: 1, resource: 'MUMMY', count: 2, delivered: 1, met: false, met_turn: null },
  ],
  hidden_goals: 1, next_goal_turn: 31,
  team: { owned: { ...zeros, CASH: 20, COIN: 4 }, available: { ...zeros, CASH: 18, COIN: 4 } },
  rooms: [{ id: 0, kind: 'ENTRY_HALL', lock: 'NONE', flags: [], neighbors: [null, null, null, null, null, null],
    depot: true, traits: [], knowledge: [], offered: [] }],
  objects: [], dropped: [],
  pillagers: [
    { id: 0, type: 'DIGGER', owner: 0, room: 0, command: 'IDLE', carry: [{ kind: 'RESOURCE', id: 'COIN', amount: 2, state: 'HELD' }],
      flags: ['TIRED'], assessed_stats: { STRENGTH: 5, NERVE: 3 }, assessed_turn: 2 },
    { id: 1, type: 'PORTER', owner: 1, room: 0, command: 'HAUL', carry: [], flags: [], assessed_stats: null, assessed_turn: 0 },
    { id: 2, type: 'THIEF', owner: null, room: 0, command: 'IDLE', carry: [{ kind: 'OBJECT', id: 4, amount: 1, state: 'HELD' }],
      flags: [], assessed_stats: null, assessed_turn: 0 },
  ],
  modifiers: [],
  triggered_curses: [],
};

function stub(view: unknown) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    new Response(JSON.stringify(url.includes('/ruleset') ? RULESET : view), { status: 200 })));
}

function renderGoals() {
  localStorage.setItem('currentAccount', 'alice');
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/bz/bz-1/goals']}>
        <Routes>
          <Route path="/bz/:matchId/goals" element={<BelzoniGoalsPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Belzoni Factions (milestone 31i)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-3190: Render a Factions table below the Goals table showing each faction\'s title, text, and favor', async () => {
    stub(VIEW_WITH_FACTIONS);
    renderGoals();
    await screen.findByText('Goal 0: deliver 6 Coin');
    
    // Check that the Factions heading and table are present
    expect(screen.getByRole('heading', { name: 'Factions' })).toBeTruthy();
    
    // Check that there's a table with label "Factions"
    const factionsTable = screen.getByRole('table', { name: 'Factions' });
    expect(factionsTable).toBeTruthy();
    
    // Check that each faction card is present
    const factionCards = screen.getAllByTestId('faction-card');
    expect(factionCards.length).toBe(2);
    
    // Check first faction content - need to be more specific since there are multiple "Favor: 3" 
    const firstFactionCard = factionCards[0];
    expect(within(firstFactionCard).getByText('Archaeologists')).toBeTruthy();
    expect(within(firstFactionCard).getByText('They want to preserve the site.')).toBeTruthy();
    expect(within(firstFactionCard).getByText('Favor: 3')).toBeTruthy();
    
    // Check second faction content
    const secondFactionCard = factionCards[1];
    expect(within(secondFactionCard).getByText('Priests')).toBeTruthy();
    expect(within(secondFactionCard).getByText('They want to protect the tomb.')).toBeTruthy();
    expect(within(secondFactionCard).getByText('Favor: 3')).toBeTruthy();
  });

  it('FE-3191: Render goal lines for faction, extras, and rewards with specific formatting', async () => {
    stub(VIEW_WITH_FACTIONS);
    renderGoals();
    await screen.findByText('Goal 0: deliver 6 Coin');
    
    // Find the goal cards
    const goalCards = screen.getAllByTestId('goal-card');
    
    // Check first goal (with faction, extras and rewards) - need to be more specific about which card
    const firstGoalCard = goalCards[2]; // The first actual goal (after win/loss)
    expect(within(firstGoalCard).getByText('For Archaeologists')).toBeTruthy();
    expect(within(firstGoalCard).getByText('Also needs: 2 WINE (missing) + 1 PRIEST')).toBeTruthy();
    expect(within(firstGoalCard).getByText('Reward: 8 Cash + 1 Engineer')).toBeTruthy();
    
    // Check second goal (without faction, extras or rewards)
    const secondGoalCard = goalCards[3]; // The second actual goal
    expect(within(secondGoalCard).queryByText('For ')).toBeNull();
    expect(within(secondGoalCard).queryByText('Also needs:')).toBeNull();
    expect(within(secondGoalCard).queryByText('Reward:')).toBeNull();
  });

  it('FE-3191: Goals without faction, extras or rewards render unchanged', async () => {
    stub(VIEW_WITHOUT_FACTIONS);
    renderGoals();
    await screen.findByText('Goal 0: deliver 6 Coin');
    
    // Check that no Factions heading or table is present
    expect(screen.queryByRole('heading', { name: 'Factions' })).toBeNull();
    expect(screen.queryByRole('table', { name: 'Factions' })).toBeNull();
    
    // Check that goal lines are unchanged (no faction, extras or rewards lines)
    expect(screen.queryByText('For ')).toBeNull();
    expect(screen.queryByText('Also needs:')).toBeNull();
    expect(screen.queryByText('Reward:')).toBeNull();
  });
});