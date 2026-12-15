// @vitest-environment jsdom
import { render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../AuthContext';
import BelzoniLobbyPage from './BelzoniLobbyPage';

const row = (match_id: string, host: string, phase: string, players: number, open_slots: number, seated: boolean) =>
  ({ match_id, host, phase, players, open_slots, revision: 4, turn: 0, seated });

const MATCHES = [
  row('bz-mine-lobby', 'alice', 'LOBBY', 2, 6, true),
  row('bz-mine-active', 'bob', 'ACTIVE', 3, 0, true),
  row('bz-open', 'carol', 'LOBBY', 1, 7, false),
  row('bz-full', 'dave', 'LOBBY', 8, 0, false),
  row('bz-started', 'erin', 'ACTIVE', 2, 0, false),
];

type Call = [string, RequestInit | undefined];

// Answers the list request with each of lists in turn (the last one repeats)
// and every other request with { status: postStatus, body: postBody }.
function stubApi(lists: unknown[][], postStatus = 200, postBody: unknown = { revision: 5 }) {
  let listed = 0;
  const fetchFn = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.includes('/api/v1/belzoni/matches?')) {
      const matches = lists[Math.min(listed, lists.length - 1)];
      listed += 1;
      return new Response(JSON.stringify({ matches }), { status: 200 });
    }
    return new Response(JSON.stringify(postBody), { status: postStatus });
  });
  vi.stubGlobal('fetch', fetchFn);
  return fetchFn;
}

function renderLobby(account: string) {
  localStorage.setItem('currentAccount', account);
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/bz']}>
        <Routes>
          <Route path="/bz" element={<BelzoniLobbyPage />} />
          <Route path="/bz/:matchId" element={<p>Belzoni match page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

const cardOf = (matchId: string) => screen.getByText(matchId).closest('[data-testid="match-card"]') as HTMLElement;

describe('BelzoniLobbyPage (milestone 54)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-541: lists your matches first, then the open lobbies you may join; full, started and closed ones are left out', async () => {
    const fetchFn = stubApi([MATCHES]);
    renderLobby('alice');
    const yours = await screen.findByRole('table', { name: 'Your matches' });
    const joinable = screen.getByRole('table', { name: 'Matches you can join' });
    expect(within(yours).getAllByTestId('match-card').map((card) => card.firstChild!.textContent))
      .toEqual(['bz-mine-lobby', 'bz-mine-active']);
    expect(within(joinable).getAllByTestId('match-card').map((card) => card.firstChild!.textContent))
      .toEqual(['bz-open']);
    expect(screen.queryByText('bz-full')).toBeNull();
    expect(screen.queryByText('bz-started')).toBeNull();
    expect(yours.compareDocumentPosition(joinable) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(cardOf('bz-open').textContent).toBe('bz-openHost: carolPhase: LOBBYPlayers: 1Open seats: 7Join');
    expect((fetchFn.mock.calls as unknown as Call[])[0][0]).toBe('/api/v1/belzoni/matches?account=alice');
  });

  it('FE-542: each match is boxed like the hider-seeker match rows', async () => {
    stubApi([MATCHES]);
    renderLobby('alice');
    await screen.findByText('bz-open');
    for (const card of screen.getAllByTestId('match-card')) {
      expect(card.style.border).toBe('1px solid rgb(68, 68, 68)'); // #444
      expect(card.style.borderRadius).toBe('4px');
      expect(card.style.padding).toBe('0.75rem');
    }
  });

  it('FE-543: your matches have Open and Leave; Open goes to the match page', async () => {
    stubApi([MATCHES]);
    renderLobby('alice');
    await screen.findByText('bz-mine-lobby');
    const card = cardOf('bz-mine-lobby');
    expect(within(card).getAllByRole('button').map((b) => b.textContent)).toEqual(['Open', 'Leave']);
    within(card).getByRole('button', { name: 'Open' }).click();
    expect(await screen.findByText('Belzoni match page')).toBeTruthy();
  });

  it('FE-543: Leave posts to the leave endpoint and reloads the table', async () => {
    const after = MATCHES.filter((m) => m.match_id !== 'bz-mine-lobby');
    const fetchFn = stubApi([MATCHES, after]);
    renderLobby('alice');
    await screen.findByText('bz-mine-lobby');
    within(cardOf('bz-mine-lobby')).getByRole('button', { name: 'Leave' }).click();
    await waitFor(() => expect(screen.queryByText('bz-mine-lobby')).toBeNull());
    const calls = fetchFn.mock.calls as unknown as Call[];
    expect(calls[1][0]).toBe('/api/v1/belzoni/matches/bz-mine-lobby/leave');
    expect(JSON.parse(String(calls[1][1]!.body))).toEqual({ account: 'alice', expected_revision: 4 });
  });

  it('FE-544: matches you can join have Join, which seats you and reloads the table', async () => {
    const after = MATCHES.map((m) => (m.match_id === 'bz-open' ? { ...m, seated: true, players: 2 } : m));
    const fetchFn = stubApi([MATCHES, after]);
    renderLobby('alice');
    await screen.findByText('bz-open');
    const card = cardOf('bz-open');
    expect(within(card).getAllByRole('button').map((b) => b.textContent)).toEqual(['Join']);
    within(card).getByRole('button', { name: 'Join' }).click();
    await waitFor(() => expect(within(screen.getByRole('table', { name: 'Your matches' })).queryByText('bz-open')).toBeTruthy());
    const calls = fetchFn.mock.calls as unknown as Call[];
    expect(calls[1][0]).toBe('/api/v1/belzoni/matches/bz-open/join');
    expect(JSON.parse(String(calls[1][1]!.body))).toEqual({ account: 'alice', expected_revision: 4 });
  });

  it('FE-545: Create makes a match and opens it; the empty tables say so', async () => {
    const fetchFn = stubApi([[]], 201, { match_id: 'bz-new', player: 0, revision: 0 });
    renderLobby('alice');
    expect(await screen.findByText('You are in no matches.')).toBeTruthy();
    expect(screen.getByText('No matches to join.')).toBeTruthy();
    screen.getByRole('button', { name: 'Create' }).click();
    expect(await screen.findByText('Belzoni match page')).toBeTruthy();
    const calls = fetchFn.mock.calls as unknown as Call[];
    expect(calls[1][0]).toBe('/api/v1/belzoni/matches');
    expect(JSON.parse(String(calls[1][1]!.body))).toEqual({ account: 'alice' });
  });

  it('FE-545: a refused move shows the backend message', async () => {
    stubApi([MATCHES], 422, { error: 'MATCH_CLOSED', message: 'The match is closed' });
    renderLobby('alice');
    await screen.findByText('bz-open');
    within(cardOf('bz-open')).getByRole('button', { name: 'Join' }).click();
    expect(await screen.findByText('The match is closed')).toBeTruthy();
  });
});
