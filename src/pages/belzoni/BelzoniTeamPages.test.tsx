// @vitest-environment jsdom
import { render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import BelzoniMatchPage from './BelzoniMatchPage';
import BelzoniRoomPage from './BelzoniRoomPage';
import BelzoniExpeditionPage from './BelzoniExpeditionPage';
import BelzoniGoalsPage from './BelzoniGoalsPage';
import BelzoniModifiersPage from './BelzoniModifiersPage';
import { curseEffectText, modifierLines } from '../../belzoni/expeditionRows';

const RULESET = {
  resources: [
    { name: 'CASH', class: 'CURRENCY', objective_value: 0 },
    { name: 'COIN', class: 'LOOT', objective_value: 0.125 },
    { name: 'MUMMY', class: 'LOOT', objective_value: 1 },
    { name: 'TORCH', class: 'SUPPLY', objective_value: 0 },
  ],
  work_orders: [{ name: 'PICK_LOCK', title: 'Pick lock' }, { name: 'PRY_OPEN', title: 'Pry open' }],
  object_kinds: [{ name: 'CHEST', title: 'Chest' }],
};

const zeros = { CASH: 0, COIN: 0, MUMMY: 0, TORCH: 0 };
const VIEW = {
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
  modifiers: [
    { modifier: 'GOAL_BONUS', title: 'Goal bonus', active: true, host: 'GOAL_REWARD', host_id: 0, activated_turn: 2, triggered_turn: 2,
      effects: [{ kind: 'OBJECTIVE', scope: 'ALL_ROOMS_IN_MASK', subject: null, amount: 1, delay_turns: 0 }] },
    { modifier: 'SECRET', title: 'Secret', active: true, host: 'OBJECT_ACTIVE', host_id: 4, activated_turn: 3, triggered_turn: null,
      effects: null },
  ],
  triggered_curses: [
    { curse: 'BURIAL_WRATH', status: 'ACTIVE', charge: null, rooms: [0, 3], triggered_turn: 2,
      effects: [{ kind: 'PILLAGER_FLAG', scope: 'ROOM_PILLAGERS', subject: 'CURSED_WRATH', amount: 0.125, delay_turns: 0 },
                { kind: 'FORFEIT', scope: 'TRIGGERING_PILLAGER', subject: null, amount: 0.5, delay_turns: 1 }] },
  ],
};

function stub(view: unknown) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    new Response(JSON.stringify(url.includes('/ruleset') ? RULESET : view), { status: 200 })));
}

function renderAt(path: string) {
  localStorage.setItem('currentAccount', 'alice');
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/bz/:matchId" element={<BelzoniMatchPage />} />
          <Route path="/bz/:matchId/rooms/:roomId" element={<BelzoniRoomPage />} />
          <Route path="/bz/:matchId/expedition" element={<BelzoniExpeditionPage />} />
          <Route path="/bz/:matchId/goals" element={<BelzoniGoalsPage />} />
          <Route path="/bz/:matchId/modifiers" element={<BelzoniModifiersPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

const linesOf = (card: HTMLElement) => Array.from(card.children).map((line) => line.textContent);
const expectBoxed = (cards: HTMLElement[]) => cards.forEach((card) => {
  expect(card.style.border).toBe('1px solid rgb(68, 68, 68)'); // #444
  expect(card.style.borderRadius).toBe('4px');
});

describe('Belzoni navigation, Expedition, Goals and Modifiers (milestone 6f)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it.each(['/bz/bz-1', '/bz/bz-1/rooms/0', '/bz/bz-1/expedition', '/bz/bz-1/goals', '/bz/bz-1/modifiers'])(
    'FE-550: %s ends with the navigation bar', async (path) => {
      stub(VIEW);
      renderAt(path);
      await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
      const nav = screen.getByRole('list', { name: 'Navigation' });
      expect(nav.previousElementSibling!.textContent).toBe('Navigation:');
      expect(nav.nextElementSibling).toBeNull(); // last on the page
      const links = within(nav).getAllByRole('link');
      expect(links.map((l) => l.textContent)).toEqual(
        ['Rooms', 'Expedition', 'Goals', 'Modifiers', 'Player', 'Belzoni matches', 'Main Menu']);
      expect(links.map((l) => l.getAttribute('href'))).toEqual(
        ['/bz/bz-1', '/bz/bz-1/expedition', '/bz/bz-1/goals', '/bz/bz-1/modifiers', '/bz/bz-1/player', '/bz', '/']);
    });

  it('FE-551: the Expedition page shows the goal and loss meters, the depot and every pillager, boxed', async () => {
    stub(VIEW);
    renderAt('/bz/bz-1/expedition');
    await screen.findByText('Coin: 4 (4 free) · worth 0.125 objective each');
    expect(linesOf(screen.getByTestId('meters-card'))).toEqual(['Goal (objective): 1.5 / 8', 'Loss (forfeit): 0.5 / 8',
      'Forfeit +0.125 per turn', 'Forfeit -1 per objective point won']);
    const depot = screen.getAllByTestId('depot-card');
    expect(depot.map((c) => c.textContent)).toEqual(['Cash: 20 (18 free)', 'Coin: 4 (4 free) · worth 0.125 objective each']);
    const pillagers = screen.getAllByTestId('pillager-card');
    expectBoxed([...depot, ...pillagers, screen.getByTestId('meters-card')]);
    expect(linesOf(pillagers[0])).toEqual(['P0 Digger (you)', 'Command: Idle', 'Carrying: 2 Coin', 'Flags: Tired',
      'Stats (turn 2): Strength 5, Nerve 3', 'In room 0']);
    expect(linesOf(pillagers[1])[0]).toBe('P1 Porter (bob)');
    expect(linesOf(pillagers[2]).slice(0, 3)).toEqual(['P2 Thief (the team)', 'Command: Idle', 'Carrying: object #4']);
    expect(within(pillagers[0]).getByRole('link', { name: 'room 0' }).getAttribute('href')).toBe('/bz/bz-1/rooms/0');
  });

  it('FE-1950: a pillager on a task shows the task, its target and its progress', async () => {
    stub({
      ...VIEW,
      objects: [{ id: 4, kind: 'CHEST', room: 1 }],
      pillagers: [
        { ...VIEW.pillagers[0], command: 'WORK_EVENT', event: 0 },
        { ...VIEW.pillagers[1], command: 'WORK_EVENT', event: 1 },
        { ...VIEW.pillagers[2], event: null },
      ],
      events: [
        { slot: 0, serial: 1, work_order: 'PICK_LOCK', target_kind: 'ROOM', target_id: 2, stage: 'WORKING',
          owner: 0, workers: [0], progress: 1.5, required: 3, started_turn: 2 },
        { slot: 1, serial: 2, work_order: 'PRY_OPEN', target_kind: 'OBJECT', target_id: 4, stage: 'PROVISIONING',
          owner: 1, workers: [1], progress: 0, required: 2, started_turn: 3 },
      ],
    });
    renderAt('/bz/bz-1/expedition');
    await screen.findByText('Coin: 4 (4 free) · worth 0.125 objective each');
    const pillagers = screen.getAllByTestId('pillager-card');
    expect(linesOf(pillagers[0])).toContain('Task: Pick lock on room 2 (working, 1.5/3)');
    expect(within(pillagers[0]).getByRole('link', { name: 'room 2' }).getAttribute('href')).toBe('/bz/bz-1/rooms/2');
    expect(linesOf(pillagers[1])).toContain('Task: Pry open on object #4 (fetching items, 0/2)');
    expect(within(pillagers[1]).getByRole('link', { name: 'object #4' }).getAttribute('href')).toBe('/bz/bz-1/rooms/1');
    expect(linesOf(pillagers[2]).some((line) => line?.startsWith('Task:'))).toBe(false);
  });

  it('FE-1440: the Goals page boxes the win, the loss and each revealed goal, then the hidden count', async () => {
    stub(VIEW);
    renderAt('/bz/bz-1/goals');
    await screen.findByText('Goal 1: deliver 2 Mummy');
    const cards = screen.getAllByTestId('goal-card');
    expectBoxed(cards);
    expect(cards.map(linesOf)).toEqual([
      ['Win: pillage the tomb', 'Objective 1.5 / 8', 'Reaching it ends the match: Pillaged.'],
      ['Loss: forfeit the tomb', 'Forfeit 0.5 / 8', 'Reaching it ends the match: Forfeited.'],
      ['Goal 0: deliver 6 Coin', 'Delivered 6 / 6', 'Met on turn 2'],
      ['Goal 1: deliver 2 Mummy', 'Delivered 1 / 2', 'Not met yet'],
    ]);
    expect(screen.queryByText('Loot: Coin')).toBeNull();   // no ruleset-wide loot list (milestone 14d)
    expect(screen.getByText('1 more goal; the next is revealed on turn 31.')).toBeTruthy();
  });

  it('FE-1750: the Expedition page boxes each calculated resource apart from the depot', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(url.includes('/ruleset')
      ? { ...RULESET, resources: [...RULESET.resources, { name: 'FAVOR', class: 'CALCULATED', objective_value: 0 }] }
      : { ...VIEW, team: { owned: { ...VIEW.team.owned, FAVOR: 7 }, available: { ...VIEW.team.available, FAVOR: 7 } } }),
      { status: 200 })));
    renderAt('/bz/bz-1/expedition');
    expect(await screen.findByText('Favor: 7')).toBeTruthy();
    const calculated = screen.getAllByTestId('calculated-card');
    expectBoxed(calculated);
    expect(calculated.map((c) => c.textContent)).toEqual(['Favor: 7']);
    expect(screen.getAllByTestId('depot-card').map((c) => c.textContent))
      .toEqual(['Cash: 20 (18 free)', 'Coin: 4 (4 free) · worth 0.125 objective each']);
  });

  it('FE-1751: a hold-goal says how much the team holds; no calculated resources, no Calculated table', async () => {
    stub({ ...VIEW, goals: [{ index: 0, resource: 'FAVOR', kind: 'HOLD', count: 5, delivered: 0, held: 3, met: false, met_turn: null }] });
    const first = renderAt('/bz/bz-1/goals');
    expect(await screen.findByText('Goal 0: hold 5 Favor')).toBeTruthy();
    expect(screen.getByText('Held 3 / 5')).toBeTruthy();
    first.unmount();
    stub(VIEW);
    renderAt('/bz/bz-1/expedition');
    await screen.findByText('Coin: 4 (4 free) · worth 0.125 objective each');
    expect(screen.queryByRole('table', { name: 'Calculated' })).toBeNull();
    expect(curseEffectText({ kind: 'CALCULATED_RESOURCE', scope: 'ALL_ROOMS_IN_MASK', subject: 'FAVOR', amount: -0.5, delay_turns: 0 }))
      .toBe('Favor -0.5 per stack while active');
  });

  it('FE-2050: find-goals, hold ranges, hold timers and reward resources on the Goals page', async () => {
    stub({ ...VIEW, goals: [
      { index: 0, resource: 'COIN', kind: 'FIND', count: 5, delivered: 0, held: null, remaining: 2, found: 3,
        hold_max: null, hold_turns: null, reward_resources: [{ resource: 'CASH', amount: 5 }, { resource: 'TORCH', amount: 2 }],
        met: false, met_turn: null },
      { index: 1, resource: 'KEY', kind: 'HOLD', count: 2, delivered: 0, held: 3, remaining: 1, found: null,
        hold_max: 4, hold_turns: 3, reward_resources: [], met: false, met_turn: null },
      { index: 2, resource: 'TORCH', kind: 'HOLD', count: 1, delivered: 0, held: 6, remaining: 0, found: null,
        hold_max: null, hold_turns: 2, reward_resources: [{ resource: 'KEY', amount: 1 }], met: true, met_turn: 7 },
    ] });
    renderAt('/bz/bz-1/goals');
    await screen.findByText('Goal 0: find 5 more Coin');
    const cards = screen.getAllByTestId('goal-card');
    expect(linesOf(cards[2])).toEqual(['Goal 0: find 5 more Coin', 'Found 3 / 5', 'Reward: 5 Cash + 2 Torch', 'Not met yet']);
    expect(linesOf(cards[3])).toEqual(['Goal 1: hold 2-4 Key', 'Held 3 (2-4)', 'Turns in range left: 1 / 3', 'Not met yet']);
    expect(linesOf(cards[4])).toEqual(['Goal 2: hold 1 Torch', 'Held 6 / 1', 'Turns in range left: 0 / 2', 'Reward: 1 Key',
      'Met on turn 7']);
  });

  it('FE-1441: the Goals page says when every goal is revealed, and names several hidden goals', async () => {
    stub({ ...VIEW, hidden_goals: 0, next_goal_turn: null });
    const first = renderAt('/bz/bz-1/goals');
    expect(await screen.findByText('All goals revealed.')).toBeTruthy();
    first.unmount();
    stub({ ...VIEW, goals: [], hidden_goals: 2, next_goal_turn: 16 });
    renderAt('/bz/bz-1/goals');
    expect(await screen.findByText('2 more goals; the next is revealed on turn 16.')).toBeTruthy();
    expect(screen.getAllByTestId('goal-card')).toHaveLength(2);
  });

  it('FE-1550: the Modifiers page boxes each modifier in play, then each triggered curse; none says so', async () => {
    stub(VIEW);
    const first = renderAt('/bz/bz-1/modifiers');
    const table = await screen.findByRole('table', { name: 'Modifiers' });
    const cards = within(table).getAllByTestId('modifier-card');
    expect(cards.length).toBe(3);
    expectBoxed(cards);
    expect(linesOf(cards[0])).toEqual(['Goal bonus', 'Reward of goal 0', 'Active since turn 2', 'Objective +1']);
    expect(linesOf(cards[1])).toEqual(['Secret', 'On Object #4', 'Active since turn 3']);
    expect(linesOf(cards[2])).toEqual(['Burial Wrath: Active', 'Rooms: 0, 3', 'Last triggered on turn 2', 'Charges left: unlimited',
      'Cursed Wrath on every pillager in its rooms', 'Forfeit +0.5 after 1 turn']);
    first.unmount();
    stub({ ...VIEW, modifiers: [], triggered_curses: [] });
    renderAt('/bz/bz-1/modifiers');
    expect(await screen.findByText('No modifiers are in play.')).toBeTruthy();
  });
  it('FE-1551: a modifier names its object host; effect texts for OBJECTIVE and HOST_WORKERS', () => {
    const view = { objects: [{ id: 4, kind: 'CHEST' }] };
    expect(modifierLines(RULESET, view, VIEW.modifiers[1])).toEqual(['Secret', 'On Chest #4', 'Active since turn 3']);
    expect(curseEffectText({ kind: 'OBJECTIVE', scope: 'ALL_ROOMS_IN_MASK', subject: null, amount: 0.5, delay_turns: 0 }))
      .toBe('Objective +0.5');
    expect(curseEffectText({ kind: 'PILLAGER_STAT', scope: 'HOST_WORKERS', subject: 'MORALE', amount: 1, delay_turns: 0 }))
      .toBe('Morale +1 for the pillagers working it');
  });

  it('FE-1651: a running discovery timer in play names its object and the turn it fires', () => {
    const view = { objects: [{ id: 4, kind: 'CHEST' }] };
    const timer = { modifier: 'TICKING', title: 'Ticking', active: true, effects: null, host: 'OBJECT_TIMER', host_id: 4,
      activated_turn: 2, triggered_turn: null, fires_turn: 6 };
    expect(modifierLines(RULESET, view, timer)).toEqual(['Ticking', 'Timer on Chest #4', 'Active since turn 2', 'Fires on turn 6']);
  });

  it('FE-553: curse effect texts', () => {
    expect(curseEffectText({ kind: 'PILLAGER_STAT', scope: 'TRIGGERING_PILLAGER', subject: 'NERVE', amount: -1, delay_turns: 0 }))
      .toBe('Nerve -1 for the pillager who set it off');
    expect(curseEffectText({ kind: 'OBJECT_TRAIT', scope: 'ALL_ROOMS_IN_MASK', subject: null, amount: 0, delay_turns: 2 }))
      .toBe('a hidden trait on objects in its rooms after 2 turns');
  });

  it('FE-550: a lobby or closed match says so on these pages, with the navigation bar', async () => {
    stub({ ...VIEW, phase: 'LOBBY' });
    const first = renderAt('/bz/bz-1/goals');
    expect(await screen.findByText('The match has not started yet.')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Navigation' })).toBeTruthy();
    first.unmount();
    stub({ ...VIEW, closed: true });
    renderAt('/bz/bz-1/expedition');
    expect(await screen.findByText('This match is closed.')).toBeTruthy();
  });
});
