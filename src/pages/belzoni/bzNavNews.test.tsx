// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import { BZ_PAGE_REFRESH_MS } from '../../belzoni/useBzMatch';
import BelzoniMatchPage from './BelzoniMatchPage';
import BelzoniRoomPage from './BelzoniRoomPage';
import BelzoniExpeditionPage from './BelzoniExpeditionPage';
import BelzoniGoalsPage from './BelzoniGoalsPage';
import BelzoniModifiersPage from './BelzoniModifiersPage';

const RULESET = { resources: [{ name: 'COIN', class: 'LOOT', objective_value: 0.125 }], work_orders: [], object_kinds: [] };
const room = (id: number, hidden: boolean) => ({ id, hidden, kind: 'ENTRY_HALL', lock: 'NONE', flags: [],
  neighbors: [null, null, null, null, null, null], depot: id === 0, traits: [], knowledge: [], offered: [] });
const goal = (index: number) => ({ index, resource: 'COIN', count: 6, delivered: 0, met: false, met_turn: null });
const VIEW = {
  match_id: 'bz-1', phase: 'ACTIVE', outcome: 'NONE', revision: 9, turn: 3, host: 'alice', closed: false,
  audience: 'PLAYER', player: 0, entrance: 0, exit: 0,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  meters: { objective: 1.5, objective_threshold: 8, forfeit: 0.5, forfeit_threshold: 8,
    forfeit_per_turn: 0.125, forfeit_relief_per_objective: 1 },
  goals: [goal(0)], hidden_goals: 1, next_goal_turn: 31,
  team: { owned: { COIN: 4 }, available: { COIN: 4 } },
  rooms: [room(0, false), room(1, true)], objects: [], dropped: [], pillagers: [],
  modifiers: [{ modifier: 'GOAL_BONUS', title: 'Goal bonus', active: true, host: 'GOAL_REWARD', host_id: 0,
    activated_turn: 2, triggered_turn: 2, effects: null }],
  triggered_curses: [] as unknown[],
};
const NEW_ROOM = { rooms: [room(0, false), room(1, false)] };
const NEW_GOAL = { goals: [goal(0), goal(1)] };
const NEW_MODIFIER = { modifiers: [...VIEW.modifiers, { ...VIEW.modifiers[0], host_id: 1 }] };
const NEW_CURSE = { triggered_curses: [{ curse: 'BURIAL_WRATH', status: 'ACTIVE', charge: null, rooms: [0],
  triggered_turn: 2, effects: [] }] };

// Opens the page as the account, with the view the server gives now.
async function open(path: string, view: object, account = 'alice') {
  cleanup();
  serve(view);
  localStorage.setItem('currentAccount', account);
  render(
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
  await loaded();
}

function serve(view: object) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    new Response(JSON.stringify(url.includes('/ruleset') ? RULESET : view), { status: 200 })));
}

const loaded = () => waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
const link = (name: string) => within(screen.getByRole('list', { name: 'Navigation' })).getByRole('link', { name });
const marked = () => within(screen.getByRole('list', { name: 'Navigation' })).getAllByRole('listitem')
  .map((item) => item.textContent!).filter((text) => text.includes('*'));

describe('Belzoni navigation asterisks (milestone 62b)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-990: the first load has no asterisk', async () => {
    await open('/bz/bz-1/expedition', VIEW);
    expect(marked()).toEqual([]);
  });

  it.each([
    ['an unhidden room', NEW_ROOM, ['Rooms *']],
    ['a new goal', NEW_GOAL, ['Goals *']],
    ['a new modifier', NEW_MODIFIER, ['Modifiers *']],
    ['a new triggered curse', NEW_CURSE, ['Modifiers *']],
    ['a new room that is still hidden', { rooms: [...VIEW.rooms, room(2, true)] }, []],
  ])('FE-991: %s marks its entry only', async (_what, change, expected) => {
    await open('/bz/bz-1/expedition', VIEW);
    await open('/bz/bz-1/expedition', { ...VIEW, ...change });
    expect(marked()).toEqual(expected);
  });

  it('FE-991: the asterisk comes with a poll and stays over the next one', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await open('/bz/bz-1/expedition', VIEW);
    serve({ ...VIEW, ...NEW_ROOM });
    await act(() => vi.advanceTimersByTimeAsync(BZ_PAGE_REFRESH_MS));
    expect(marked()).toEqual(['Rooms *']);
    await act(() => vi.advanceTimersByTimeAsync(BZ_PAGE_REFRESH_MS));
    expect(marked()).toEqual(['Rooms *']);
  });

  it('FE-992: the asterisk is outside the link and has the title New', async () => {
    await open('/bz/bz-1/expedition', VIEW);
    await open('/bz/bz-1/expedition', { ...VIEW, ...NEW_GOAL });
    expect(link('Goals').textContent).toBe('Goals');
    const asterisk = screen.getByTitle('New');
    expect(asterisk.textContent).toBe(' *');
    expect(link('Goals').nextElementSibling).toBe(asterisk);
  });

  it('FE-993: opening Goals removes its asterisk for good, and the one on Rooms stays', async () => {
    await open('/bz/bz-1/expedition', VIEW);
    await open('/bz/bz-1/expedition', { ...VIEW, ...NEW_GOAL, ...NEW_ROOM });
    expect(marked()).toEqual(['Rooms *', 'Goals *']);
    fireEvent.click(link('Goals'));
    await loaded();
    await waitFor(() => expect(marked()).toEqual(['Rooms *']));
    fireEvent.click(link('Expedition'));
    await loaded();
    await waitFor(() => expect(marked()).toEqual(['Rooms *']));
  });

  it.each([['/bz/bz-1', NEW_ROOM], ['/bz/bz-1/modifiers', NEW_MODIFIER]])(
    'FE-993: %s opens its own entry', async (path, change) => {
      await open('/bz/bz-1/expedition', VIEW);
      await open(path, { ...VIEW, ...change });
      expect(marked()).toEqual([]);
      await open('/bz/bz-1/expedition', { ...VIEW, ...change });
      expect(marked()).toEqual([]);
    });

  it.each(['0', '9'])("FE-993: the page of room %s does not open Rooms", async (id) => {
    await open(`/bz/bz-1/rooms/${id}`, VIEW);
    await open(`/bz/bz-1/rooms/${id}`, { ...VIEW, ...NEW_ROOM });
    expect(marked()).toEqual(['Rooms *']);
  });

  it('FE-994: the lobby stores nothing, so the started match marks nothing', async () => {
    await open('/bz/bz-1/expedition', { ...VIEW, phase: 'LOBBY', rooms: [], goals: [], modifiers: [] });
    await open('/bz/bz-1/expedition', VIEW);
    expect(marked()).toEqual([]);
  });

  it('FE-994: a closed match marks nothing', async () => {
    await open('/bz/bz-1/expedition', VIEW);
    await open('/bz/bz-1/expedition', { ...VIEW, ...NEW_GOAL, closed: true });
    expect(marked()).toEqual([]);
    await open('/bz/bz-1/expedition', { ...VIEW, ...NEW_GOAL });
    expect(marked()).toEqual(['Goals *']); // and stored nothing
  });

  it('FE-995: each account and match has its own state, spectators too', async () => {
    const spectator = { ...VIEW, audience: 'SPECTATOR', player: null };
    await open('/bz/bz-1/expedition', VIEW);
    await open('/bz/bz-1/expedition', { ...spectator, ...NEW_GOAL }, 'carol');
    expect(marked()).toEqual([]);
    await open('/bz/bz-2/expedition', { ...VIEW, ...NEW_GOAL });
    expect(marked()).toEqual([]);
    await open('/bz/bz-1/expedition', { ...VIEW, ...NEW_GOAL });
    expect(marked()).toEqual(['Goals *']);
    await open('/bz/bz-1/expedition', { ...spectator, ...NEW_GOAL, ...NEW_ROOM }, 'carol');
    expect(marked()).toEqual(['Rooms *']);
  });
});
