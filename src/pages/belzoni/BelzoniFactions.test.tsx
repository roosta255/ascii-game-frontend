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
// The shapes the backend sends (audience_views.cpp): a goal has the faction's
// name, `factions` has its title and points.
const VIEW_WITHOUT_FACTIONS = {
  match_id: 'bz-1', phase: 'ACTIVE', outcome: 'NONE', revision: 9, turn: 3, host: 'alice', closed: false,
  audience: 'PLAYER', player: 0, entrance: 0, exit: 0,
  seats: [{ player: 0, account: 'alice' }],
  meters: { objective: 1.5, objective_threshold: 8, forfeit: 0.5, forfeit_threshold: 8,
    forfeit_per_turn: 0.125, forfeit_relief_per_objective: 1 },
  goals: [
    { index: 0, resource: 'COIN', count: 6, delivered: 6, met: true, met_turn: 2 },
    { index: 1, resource: 'MUMMY', count: 2, delivered: 1, met: false, met_turn: null },
  ],
  hidden_goals: 1, next_goal_turn: 31,
  team: { owned: zeros, available: zeros },
  rooms: [{ id: 0, kind: 'ENTRY_HALL', lock: 'NONE', flags: [], neighbors: [null, null, null, null, null, null],
    depot: true, traits: [], knowledge: [], offered: [] }],
  objects: [], dropped: [], pillagers: [], modifiers: [], triggered_curses: [],
};

const VIEW_WITH_FACTIONS = {
  ...VIEW_WITHOUT_FACTIONS,
  goals: [
    { ...VIEW_WITHOUT_FACTIONS.goals[0], faction: 'CROWN', scale: 1, traits: ['GOLD'],
      reward_resources: [{ resource: 'CASH', amount: 8 }],
      extras: [
        { kind: 'ITEM', name: 'WINE', title: 'Wine', amount: 2, met: false },
        { kind: 'PILLAGER', name: 'PRIEST', title: 'Priest', amount: 1, met: true },
      ],
      rewards: [
        { kind: 'PILLAGER', name: 'ENGINEER', title: 'Engineer', amount: 1 },
        { kind: 'MODIFIER', name: 'FIELD_NOTES', title: 'Field notes', amount: 1 },
      ] },
    { ...VIEW_WITHOUT_FACTIONS.goals[1], faction: null, scale: 1, traits: [], reward_resources: [], extras: [], rewards: [] },
  ],
  factions: [
    { faction: 'CROWN', title: 'The Crown', text: 'The royal monarch, who buys gold.', points: 3 },
    { faction: 'MODENA', title: 'Modena', text: 'A university that collects antiques.', points: 0.5 },
  ],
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

  const cardLines = (card: HTMLElement) => Array.from(card.children).map((line) => line.textContent);

  it('FE-3190: the Factions table has one box per faction with its title, text and own favor', async () => {
    stub(VIEW_WITH_FACTIONS);
    renderGoals();
    const table = await screen.findByRole('table', { name: 'Factions' });
    expect(screen.getByRole('heading', { name: 'Factions' })).toBeTruthy();
    const goals = screen.getByRole('table', { name: 'Goals' });
    expect(goals.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(table).getAllByTestId('faction-card').map(cardLines)).toEqual([
      ['The Crown', 'The royal monarch, who buys gold.', 'Favor: 3'],
      ['Modena', 'A university that collects antiques.', 'Favor: 0.5'],
    ]);
  });

  it('FE-3191: a goal names its faction, its extras and all its rewards', async () => {
    stub(VIEW_WITH_FACTIONS);
    renderGoals();
    await screen.findByText('Goal 0: deliver 6 Coin');
    const cards = screen.getAllByTestId('goal-card');   // after the win and the loss box
    expect(cardLines(cards[2])).toEqual([
      'For The Crown', 'Goal 0: deliver 6 Coin', 'Delivered 6 / 6',
      'Also needs: 2 Wine (missing) + 1 Priest',
      'Reward: 8 Cash + 1 Engineer + 1 Field notes',
      'Met on turn 2',
    ]);
    expect(cardLines(cards[3])).toEqual(['Goal 1: deliver 2 Mummy', 'Delivered 1 / 2', 'Not met yet']);
  });

  it('FE-3190, FE-3191: a view without the new fields reads as before and has no Factions table', async () => {
    stub(VIEW_WITHOUT_FACTIONS);
    renderGoals();
    await screen.findByText('Goal 0: deliver 6 Coin');
    expect(screen.queryByRole('heading', { name: 'Factions' })).toBeNull();
    expect(screen.queryByRole('table', { name: 'Factions' })).toBeNull();
    const cards = screen.getAllByTestId('goal-card');
    expect(cardLines(cards[2])).toEqual(['Goal 0: deliver 6 Coin', 'Delivered 6 / 6', 'Met on turn 2']);
  });
});
