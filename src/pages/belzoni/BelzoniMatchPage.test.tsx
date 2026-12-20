// @vitest-environment jsdom
import { render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import BelzoniMatchPage from './BelzoniMatchPage';
import { roomLines } from '../../belzoni/roomRows';

type Call = [string, RequestInit | undefined];

const LOBBY = { match_id: 'bz-1', phase: 'LOBBY', revision: 2, host: 'alice', closed: false,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }] };

const room = (id: number, kind: string, neighbors: (number | null)[], extra: Record<string, unknown> = {}) =>
  ({ id, kind, lock: 'NONE', flags: [], neighbors, depot: false, traits: [], ...extra });

const ACTIVE = {
  match_id: 'bz-1', phase: 'ACTIVE', outcome: 'NONE', revision: 9, turn: 3, host: 'alice', closed: false,
  audience: 'PLAYER', player: 0, entrance: 0, exit: 2,
  seats: [{ player: 0, account: 'alice' }],
  meters: { objective: 1.5, objective_threshold: 8, forfeit: 0, forfeit_threshold: 8 },
  rooms: [
    room(0, 'ENTRY_HALL', [1, null, null, null, null, null], { depot: true, flags: ['ENTERED'] }),
    room(1, 'BURIAL_CHAMBER', [null, 2, 0, null, null, null], { lock: 'KEYED', traits: ['DUSTY'] }),
    room(2, 'CORRIDOR', [null, null, null, 1, null, null]),
  ],
  objects: [{ id: 0, kind: 'CHEST', room: 1, lock: 'BARRED' }, { id: 1, kind: 'STATUE', room: null, lock: 'NONE' }],
  pillagers: [{ id: 0, type: 'DIGGER', owner: 0, room: 0 }, { id: 1, type: 'PORTER', owner: null, room: 0 }],
  dropped: [{ room: 2, resource: 'CASH', amount: 3 }],
};

function stubMatch(views: unknown[], postStatus = 200) {
  let read = 0;
  const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/view-link')) {
      const account = new URL(url, 'http://test').searchParams.get('account');
      return new Response(JSON.stringify({ path: `/api/v1/belzoni/matches/bz-1/shared-view/${account}/abc` }), { status: 200 });
    }
    if (!init || init.method !== 'POST') {
      const view = views[Math.min(read, views.length - 1)];
      read += 1;
      return new Response(JSON.stringify(view), { status: 200 });
    }
    return new Response(JSON.stringify({ revision: 3 }), { status: postStatus });
  });
  vi.stubGlobal('fetch', fetchFn);
  return fetchFn;
}

function renderMatch(account: string) {
  localStorage.setItem('currentAccount', account);
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/bz/bz-1']}>
        <Routes>
          <Route path="/bz/:matchId" element={<BelzoniMatchPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('BelzoniMatchPage (milestone 54)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-546: a started match shows a table of its rooms, each room in its own box', async () => {
    const fetchFn = stubMatch([ACTIVE]);
    renderMatch('alice');
    const table = await screen.findByRole('table', { name: 'Rooms' });
    const cards = within(table).getAllByTestId('room-card');
    expect(cards.length).toBe(3);
    for (const card of cards) {
      expect(card.style.border).toBe('1px solid rgb(68, 68, 68)'); // #444
      expect(card.style.borderRadius).toBe('4px');
      expect(card.style.padding).toBe('0.75rem');
    }
    expect(Array.from(cards[0].children).map((line) => line.textContent)).toEqual([
      'Room 0: Entry Hall · entrance · depot', 'Exits: N 1',
      'Pillagers: P0 Digger (yours), P1 Porter']);
    expect(screen.getByText('Match bz-1 · Turn 3 · ACTIVE')).toBeTruthy();
    expect(screen.getByText('Objective 1.5 / 8 · Forfeit 0 / 8')).toBeTruthy();
    const reads = (fetchFn.mock.calls as unknown as Call[]).filter(([url]) => !url.includes('/auto-turn'));
    expect(reads[0][0]).toBe('/api/v1/belzoni/matches/bz-1?account=alice');
  });

  it('Milestone 56: no header links line; Belzoni matches and Main Menu are only in the Navigation list', async () => {
    stubMatch([ACTIVE]);
    renderMatch('alice');
    await screen.findByRole('table', { name: 'Rooms' });
    const nav = screen.getByRole('list', { name: 'Navigation' });
    for (const name of ['Belzoni matches', 'Main Menu']) {
      const links = screen.getAllByRole('link', { name });
      expect(links.length).toBe(1);
      expect(nav.contains(links[0])).toBe(true);
    }
  });

  it('FE-546: room lines name the lock, traits, objects in the room and dropped loot', () => {
    expect(roomLines(ACTIVE, ACTIVE.rooms[1])).toEqual([
      'Room 1: Burial Chamber', 'Exits: E 2, S 0', 'Lock: Keyed', 'Traits: Dusty', 'Objects: Chest (Barred)']);
    expect(roomLines(ACTIVE, ACTIVE.rooms[2])).toEqual([
      'Room 2: Corridor · exit', 'Exits: W 1', 'Dropped: 3 Cash']);
  });

  it('FE-547: a lobby lists its players, boxed, and the host can Start it', async () => {
    const fetchFn = stubMatch([LOBBY, ACTIVE]);
    renderMatch('alice');
    const players = await screen.findByRole('list', { name: 'Players' });
    const rows = within(players).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual(['Player 0: alice', 'Player 1: bob']);
    rows.forEach((r) => expect(r.style.borderRadius).toBe('4px'));
    screen.getByRole('button', { name: 'Start' }).click();
    expect(await screen.findByRole('table', { name: 'Rooms' })).toBeTruthy();
    const calls = (fetchFn.mock.calls as unknown as Call[]).filter(([url]) => !url.includes('/view-link') && !url.includes('/auto-turn'));
    expect(calls[1][0]).toBe('/api/v1/belzoni/matches/bz-1/start');
    expect(JSON.parse(String(calls[1][1]!.body))).toEqual({ account: 'alice', expected_revision: 2 });
  });

  it('FE-590: a seated player sees a view link to its shared view', async () => {
    const fetchFn = stubMatch([LOBBY]);
    renderMatch('bob');
    const link = await screen.findByRole('link', { name: 'view' });
    expect(link.getAttribute('href')).toBe('/api/v1/belzoni/matches/bz-1/shared-view/bob/abc');
    expect(link.getAttribute('target')).toBe('_blank');
    const calls = fetchFn.mock.calls as unknown as Call[];
    expect(calls.map(([url]) => url)).toContain('/api/v1/belzoni/matches/bz-1/view-link?account=bob');
  });

  it('FE-591: an account without a seat sees no view link and asks for none', async () => {
    const fetchFn = stubMatch([ACTIVE]);
    renderMatch('dave');
    expect(await screen.findByRole('table', { name: 'Rooms' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'view' })).toBeNull();
    const calls = fetchFn.mock.calls as unknown as Call[];
    expect(calls.some(([url]) => url.includes('/view-link'))).toBe(false);
  });

  it('FE-547: only the host sees Start; a closed match says so', async () => {
    stubMatch([LOBBY]);
    const first = renderMatch('bob');
    await screen.findByRole('list', { name: 'Players' });
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    first.unmount();
    stubMatch([{ ...LOBBY, closed: true }]);
    renderMatch('bob');
    expect(await screen.findByText('This match is closed.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Players' })).toBeNull());
  });
});

describe('BelzoniMatchPage stale revision (Belzoni milestone 28)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-2161: a STALE_REVISION refusal of Start re-reads the lobby and says to press Start again', async () => {
    const fetchFn = stubMatch([LOBBY, { ...LOBBY, revision: 3 }], 409);
    renderMatch('alice');
    (await screen.findByRole('button', { name: 'Start' })).click();
    expect(await screen.findByText('The lobby changed. The page is up to date now: press Start again.')).toBeTruthy();
    const reads = (fetchFn.mock.calls as unknown as Call[]).filter(([url, init]) =>
      url === '/api/v1/belzoni/matches/bz-1?account=alice' && (!init || init.method !== 'POST'));
    expect(reads.length).toBe(2);
  });
});
