// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import BelzoniMatchPage from './BelzoniMatchPage';
import BelzoniRoomPage from './BelzoniRoomPage';
import BelzoniPlayerPage from './BelzoniPlayerPage';
import BelzoniExpeditionPage from './BelzoniExpeditionPage';
import { finishedText, siteLine } from '../../belzoni/site';

// Belzoni milestone 29e: the dig site, investigating by torch or lamp, the
// tallies, and a finished match with nothing left to do.

const RULESET = {
  resources: [
    { name: 'TORCH', class: 'SUPPLY', objective_value: 0 },
    { name: 'AGGRESSIONS', class: 'TALLY', objective_value: 0 },
    { name: 'LOYALTY', class: 'TALLY', objective_value: 0 },
    { name: 'HOSTILITY', class: 'CALCULATED', objective_value: 0 },
  ],
  work_orders: [], object_kinds: [], work_groups: [],
};

const order = (name: string, blocked: string | null = null) => ({ work_order: name, group: null, free: { LABORER: 1 }, blocked });

const view = (orders: unknown[], extra: Record<string, unknown> = {}) => ({
  match_id: 'bz-1', phase: 'ACTIVE', outcome: 'NONE', revision: 9, turn: 3, host: 'alice', closed: false,
  audience: 'PLAYER', player: 0, entrance: 0, exit: null, seats: [{ player: 0, account: 'alice' }],
  site: { biome: 'EGYPTIAN_TOMB', conditions: ['CLOUDY', 'FALL', 'BELOW_GROUND', 'DAY'], daylight: false },
  meters: { objective: 1, objective_threshold: 8, forfeit: 0, forfeit_threshold: 8 },
  team: { owned: { TORCH: 5, AGGRESSIONS: 1.5, LOYALTY: 0, HOSTILITY: 2 }, available: { TORCH: 5, AGGRESSIONS: 1.5, LOYALTY: 0, HOSTILITY: 2 } },
  rooms: [{ id: 0, kind: 'ENTRANCE_HALL', hidden: false, lock: 'NONE', flags: [], neighbors: [null, null, null, null, null, null],
    depot: true, traits: [], knowledge: [], offered: [], orders }],
  objects: [], pillagers: [{ id: 0, type: 'LABORER', owner: 0, room: 0, command: 'IDLE', event: null, carry: [], flags: [] }],
  dropped: [], events: [], ...extra,
});

const OVER = { phase: 'COMPLETE', outcome: 'FORFEITED' };

function show(path: string, body: unknown) {
  const fetchFn = vi.fn(async (url: string, _init?: RequestInit) =>
    new Response(JSON.stringify(url.includes('/ruleset') ? RULESET : url.includes('/auto-turn') ? {} : body), { status: 200 }));
  vi.stubGlobal('fetch', fetchFn);
  localStorage.setItem('currentAccount', 'alice');
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/bz/:matchId" element={<BelzoniMatchPage />} />
          <Route path="/bz/:matchId/rooms/:roomId" element={<BelzoniRoomPage />} />
          <Route path="/bz/:matchId/player" element={<BelzoniPlayerPage />} />
          <Route path="/bz/:matchId/expedition" element={<BelzoniExpeditionPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
  return fetchFn;
}

describe('Belzoni dig site (milestone 29e)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('BZ-2950: siteLine names the site, its conditions and a lack of daylight', () => {
    expect(siteLine(view([]))).toBe('Dig site: Egyptian Tomb · Cloudy, Fall, Below Ground, Day · no daylight');
    expect(siteLine({ site: { biome: 'CAVE', conditions: ['CLEAR', 'DAY'], daylight: true } })).toBe('Dig site: Cave · Clear, Day');
    expect(siteLine({ site: { biome: 'CAVE', conditions: [], daylight: true } })).toBe('Dig site: Cave');
    expect(siteLine({})).toBe('');
  });

  it('BZ-2950: the match and expedition pages show the site line', async () => {
    show('/bz/bz-1', view([]));
    expect(await screen.findByText(siteLine(view([])))).toBeTruthy();
  });

  it('BZ-2951: a bright room has a plain Investigate exits button', async () => {
    show('/bz/bz-1', view([order('INVESTIGATE_EXITS')]));
    expect(await screen.findByRole('button', { name: 'Investigate exits' })).toBeTruthy();
  });

  it('BZ-2951: a dark room has one button, for the first light that can be used, and it sends that order', async () => {
    const fetchFn = show('/bz/bz-1', view([order('INVESTIGATE_EXITS_TORCH', 'MISSING_ITEMS'), order('INVESTIGATE_EXITS_LAMP')]));
    fireEvent.click(await screen.findByRole('button', { name: 'Investigate exits (Lamp)' }));
    expect(screen.queryByRole('button', { name: 'Investigate exits (Torch)' })).toBeNull();
    const form = screen.getByRole('form', { name: 'Investigate exits (Lamp) form' });
    fireEvent.change(within(form).getByRole('combobox'), { target: { value: 'LABORER' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Start' }));
    const post = await vi.waitFor(() => {
      const call = fetchFn.mock.calls.find(([url, init]) => init?.method === 'POST' && !url.includes('/auto-turn'));
      expect(call).toBeTruthy();
      return call!;
    });
    expect(JSON.parse(String(post[1]!.body)).command.work_order).toBe('INVESTIGATE_EXITS_LAMP');
  });

  it('BZ-2951: a hidden dark room offers Investigate with a torch', async () => {
    const dark = view([order('INVESTIGATE_TORCH'), order('INVESTIGATE_LAMP')]);
    Object.assign(dark.rooms[0], { hidden: true, kind: null, lock: null, depot: null });
    show('/bz/bz-1', dark);
    expect(await screen.findByRole('button', { name: 'Investigate (Torch)' })).toBeTruthy();
  });

  it('BZ-2951: without a torch or a lamp the button is disabled and says why', async () => {
    show('/bz/bz-1', view([order('INVESTIGATE_EXITS_TORCH', 'MISSING_ITEMS'), order('INVESTIGATE_EXITS_LAMP', 'MISSING_ITEMS')]));
    const button = await screen.findByRole('button', { name: 'Investigate exits' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByText('too dark: needs a torch or a lamp')).toBeTruthy();
  });

  it('BZ-2951: a torch-lit investigation under way shows as in progress', async () => {
    show('/bz/bz-1', view([order('INVESTIGATE_EXITS_TORCH', 'TARGET_BUSY'), order('INVESTIGATE_EXITS_LAMP', 'TARGET_BUSY')]));
    expect(await screen.findByText('Investigate exits in progress...')).toBeTruthy();
  });

  it('BZ-2952: a finished match says so and has no action buttons', async () => {
    expect(finishedText(view([]))).toBe('');
    expect(finishedText(view([], OVER))).toBe('The match is over: Forfeited. No more actions.');
    show('/bz/bz-1', view([], OVER));
    expect(await screen.findByText('The match is over: Forfeited. No more actions.')).toBeTruthy();
    expect(screen.queryAllByRole('button').length).toBe(0);
  });

  it('BZ-2952: the room page of a finished match offers nothing, even if the view still lists orders', async () => {
    show('/bz/bz-1/rooms/0', view([order('INVESTIGATE_EXITS')], OVER));
    expect(await screen.findByText('The match is over: Forfeited. No more actions.')).toBeTruthy();
    expect(screen.getByText('No actions: the match is over.')).toBeTruthy();
    expect(screen.queryAllByRole('button').length).toBe(0);
  });

  it('BZ-2952: the player page of a finished match disables its options', async () => {
    show('/bz/bz-1/player', view([], OVER));
    expect(await screen.findByText('The match is over: Forfeited. No more actions.')).toBeTruthy();
    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(boxes.length).toBe(4);
    for (const box of boxes) expect(box.disabled).toBe(true);
  });

  it('BZ-2953: the expedition page lists the tallies under Standing, not in the depot', async () => {
    show('/bz/bz-1/expedition', view([]));
    const standing = await screen.findByRole('table', { name: 'Standing' });
    expect(within(standing).getAllByTestId('tally-card').map((c) => c.textContent)).toEqual(['Aggressions: 1.5', 'Loyalty: 0']);
    expect(screen.getAllByTestId('calculated-card').map((c) => c.textContent)).toEqual(['Hostility: 2']);
    expect(screen.getAllByTestId('depot-card').map((c) => c.textContent)).toEqual(['Torch: 5 (5 free)']);
    expect(screen.getByText(siteLine(view([])))).toBeTruthy();
  });
});
