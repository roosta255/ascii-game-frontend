// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import HiderSeekerLobbyPage from '../HiderSeekerLobbyPage';
import { renderAt, stubFetch, MATCH, HIDER_VIEW } from './testSupport';

type Calls = [string, RequestInit | undefined][];

function renderLobbyPage(account: string) {
  localStorage.setItem('currentAccount', account);
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/hs']}>
        <Routes>
          <Route path="/hs" element={<HiderSeekerLobbyPage />} />
          <Route path="/hs/:matchId" element={<p>Match page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

const LIST_ROW = { match_id: 'hs-open', host: 'jo', phase: 'LOBBY', revision: 4, hider_count: 3, players: 1,
                   open_slots: 2, joined: false };

describe('match list and goal rewards', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('HSUI-313: the create form has no modifier picks; Create alone seats the creator (milestone 56)', async () => {
    const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return new Response(JSON.stringify({ match_id: 'hs-new', revision: 1, phase: 'LOBBY', hider_id: 0 }),
                            { status: 201 });
      }
      return new Response(JSON.stringify({ matches: [] }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchFn);
    renderLobbyPage('alice');

    await screen.findByText('No matches yet.');
    expect(screen.queryByText('Modifiers')).toBeNull();
    expect(screen.queryAllByRole('checkbox').length).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(await screen.findByText('Match page')).toBeTruthy();
    const calls = fetchFn.mock.calls as unknown as Calls;
    expect(calls.some(([url]) => url.includes('/api/v1/modifiers'))).toBe(false);
    const posts = calls.filter(([, init]) => init?.method === 'POST');
    expect(posts.length).toBe(1);
    expect(posts[0][0]).toContain('/api/v1/matches');
    const created = JSON.parse(String(posts[0][1]!.body));
    expect(created.account).toBe('alice');
    expect('modifiers' in created).toBe(false);
    expect('hider_count' in created).toBe(false);
  });

  it('Milestone 56: a refused create shows its message and stays on the list', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return new Response(JSON.stringify({ error: 'ALREADY_HOSTING',
                                             message: 'This account already hosts an open match' }), { status: 409 });
      }
      return new Response(JSON.stringify({ matches: [] }), { status: 200 });
    }));
    renderLobbyPage('alice');

    await screen.findByText('No matches yet.');
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByText('This account already hosts an open match')).toBeTruthy();
    expect(screen.queryByText('Match page')).toBeNull();
  });

  it('HSUI-314: each match is one tall entry in a single column', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ matches: [LIST_ROW] }), { status: 200 })));
    renderLobbyPage('alice');

    const link = await screen.findByRole('link', { name: 'hs-open' });
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(within(rows[0]).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Match']);
    expect(within(rows[1]).getAllByRole('cell').length).toBe(1);
    expect(rows[1].textContent).toBe('hs-openHost: joPhase: LOBBYPlayers: 1Intranet: RandomJoin');
    expect(link.getAttribute('href')).toBe('/hs/hs-open');
  });

  it('Milestone 52: each match entry is a bordered block like the puzzle-dungeon match cards', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ matches: [LIST_ROW] }), { status: 200 })));
    renderLobbyPage('alice');

    const link = await screen.findByRole('link', { name: 'hs-open' });
    const card = screen.getByTestId('match-card');
    expect(card.contains(link)).toBe(true);
    expect(card.textContent).toBe('hs-openHost: joPhase: LOBBYPlayers: 1Intranet: RandomJoin');
    expect(card.style.border).toBe('1px solid rgb(68, 68, 68)'); // #444
    expect(card.style.borderRadius).toBe('4px');
    expect(card.style.padding).toBe('0.75rem');
  });

  it('HSUI-315: a goal page names the modifier its completion turns on', async () => {
    const view = { ...HIDER_VIEW, goals: [
      { ...HIDER_VIEW.goals[0], reward_modifier: { id: 0, title: 'Overclocked' } },
      { ...HIDER_VIEW.goals[1], reward_modifier: null },
    ] };
    stubFetch({ '/views/hider/latest': view, '/matches/m1': MATCH });
    const first = renderAt('alice', '/hs/m1/goals/0');
    const modifierLink = await screen.findByRole('link', { name: 'Overclocked' });
    expect(modifierLink.getAttribute('href')).toBe('/hs/m1/modifiers');
    expect(screen.getByText(/Completing it turns on the modifier/)).toBeTruthy();
    first.unmount();

    renderAt('alice', '/hs/m1/goals/1');
    await screen.findByText('Goal ID: 1');
    await waitFor(() => expect(screen.queryByText(/Completing it turns on/)).toBeNull());
  });
});
