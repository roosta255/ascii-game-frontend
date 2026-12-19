// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import BelzoniPlayerPage from './BelzoniPlayerPage';
import { BZ_TURN_REPORT_MS, loadTurnOptions, turnOptionsKey } from '../../belzoni/turnOptions';

// Belzoni milestone 10b: the Player page and the auto-turn report.

const VIEW = {
  match_id: 'bz-1', phase: 'ACTIVE', outcome: 'NONE', revision: 9, turn: 3, host: 'alice', closed: false,
  audience: 'PLAYER', player: 0, seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  rooms: [], objects: [], pillagers: [], events: [], dropped: [],
};

type Call = [string, RequestInit | undefined];

function stub(view: unknown, answer: { status: number; body: unknown }) {
  const fetchFn = vi.fn(async (url: string) => {
    if (url.includes('/auto-turn')) return new Response(JSON.stringify(answer.body), { status: answer.status });
    return new Response(JSON.stringify(url.includes('/ruleset') ? {} : view), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchFn);
  return fetchFn;
}

const reports = (fetchFn: ReturnType<typeof vi.fn>) =>
  (fetchFn.mock.calls as unknown as Call[]).filter(([url]) => url.includes('/auto-turn'))
    .map(([url, init]) => ({ url, body: JSON.parse(String(init?.body)) }));

const ANSWER = { status: 200, body: { advanced: false, turn: 3, revision: 9, auto_players: ['alice'], veto_players: [] } };

function renderPlayer(account = 'alice') {
  localStorage.setItem('currentAccount', account);
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/bz/bz-1/player']}>
        <Routes>
          <Route path="/bz/:matchId/player" element={<BelzoniPlayerPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('BelzoniPlayerPage (milestone 10b)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-600: the page has both options, off by default, and the Navigation list has Player', async () => {
    stub(VIEW, ANSWER);
    renderPlayer();
    const auto = await screen.findByRole('checkbox', { name: 'Auto turn advance' }) as HTMLInputElement;
    const veto = screen.getByRole('checkbox', { name: 'Veto turn advance' }) as HTMLInputElement;
    expect(auto.checked).toBe(false);
    expect(veto.checked).toBe(false);
    expect(screen.getByRole('link', { name: 'Player' }).getAttribute('href')).toBe('/bz/bz-1/player');
  });

  it('FE-601: an option change is saved, reported at once, and restored on the next visit', async () => {
    const fetchFn = stub(VIEW, ANSWER);
    const first = renderPlayer();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Auto turn advance' }));
    expect(JSON.parse(localStorage.getItem(turnOptionsKey('bz-1', 'alice'))!)).toEqual(
      { auto: true, veto: false, skipAllIdle: false, skipAnyIdle: false });
    await waitFor(() => expect(reports(fetchFn).some((r) => r.body.auto === true)).toBe(true));
    first.unmount();
    renderPlayer();
    expect((await screen.findByRole('checkbox', { name: 'Auto turn advance' }) as HTMLInputElement).checked).toBe(true);
    expect(loadTurnOptions('bz-1', 'bob')).toEqual({ auto: false, veto: false, skipAllIdle: false, skipAnyIdle: false });
  });

  it('FE-602: the report body, sent at once and every 10 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.setItem(turnOptionsKey('bz-1', 'alice'), JSON.stringify({ auto: false, veto: true }));
    const fetchFn = stub(VIEW, ANSWER);
    renderPlayer();
    await screen.findByRole('checkbox', { name: 'Veto turn advance' });
    await waitFor(() => expect(reports(fetchFn).length).toBe(1));
    expect(reports(fetchFn)[0]).toEqual({ url: '/api/v1/belzoni/matches/bz-1/auto-turn',
      body: { account: 'alice', auto: false, veto: true, skip_all_idle: false, skip_any_idle: false } });
    await act(async () => { await vi.advanceTimersByTimeAsync(BZ_TURN_REPORT_MS); });
    expect(reports(fetchFn).length).toBe(2);
    await act(async () => { await vi.advanceTimersByTimeAsync(BZ_TURN_REPORT_MS); });
    expect(reports(fetchFn).length).toBe(3);
  });

  it('FE-603: the page shows who has each option on, from the last answer', async () => {
    stub(VIEW, { status: 200, body: { advanced: false, turn: 3, revision: 9, auto_players: ['alice', 'bob'], veto_players: ['bob'] } });
    renderPlayer();
    expect(await screen.findByText('Auto on: alice, bob')).toBeTruthy();
    expect(screen.getByText('Veto on: bob')).toBeTruthy();
  });

  it('FE-604: a spectator sees no options, and a refused report is not repeated', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetchFn = stub({ ...VIEW, audience: 'SPECTATOR' }, { status: 422, body: { error: 'NOT_IN_MATCH' } });
    renderPlayer('zed');
    expect(await screen.findByText('Options show for players in the match.')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    await waitFor(() => expect(reports(fetchFn).length).toBe(1));
    await act(async () => { await vi.advanceTimersByTimeAsync(BZ_TURN_REPORT_MS * 2); });
    expect(reports(fetchFn).length).toBe(1);
  });

  it('BZ-2610: two idle options, off by default, saved and sent in the report', async () => {
    const fetchFn = stub(VIEW, ANSWER);
    renderPlayer();
    const all = await screen.findByRole('checkbox', { name: 'Ignore auto turn when all pillagers are idle' }) as HTMLInputElement;
    const any = screen.getByRole('checkbox', { name: 'Ignore auto turn when any pillager is idle' }) as HTMLInputElement;
    expect(all.checked).toBe(false);
    expect(any.checked).toBe(false);
    fireEvent.click(all);
    expect(JSON.parse(localStorage.getItem(turnOptionsKey('bz-1', 'alice'))!)).toEqual(
      { auto: false, veto: false, skipAllIdle: true, skipAnyIdle: false });
    await waitFor(() => expect(reports(fetchFn).some((r) => r.body.skip_all_idle === true)).toBe(true));
    fireEvent.click(any);
    await waitFor(() => expect(reports(fetchFn).some((r) => r.body.skip_any_idle === true)).toBe(true));
    expect(loadTurnOptions('bz-1', 'alice')).toEqual({ auto: false, veto: false, skipAllIdle: true, skipAnyIdle: true });
  });

  it('BZ-2611: the page shows who is held and how many pillagers are idle', async () => {
    stub(VIEW, { status: 200, body: { advanced: false, turn: 3, revision: 9, auto_players: ['bob'], veto_players: [],
      held_players: ['alice'], all_idle: false, any_idle: true } });
    renderPlayer();
    expect(await screen.findByText('Auto held (pillagers idle): alice')).toBeTruthy();
    expect(screen.getByText('Idle pillagers: some')).toBeTruthy();
  });

  it('BZ-2611: an answer without the 26a fields shows no one held and no idle line', async () => {
    stub(VIEW, ANSWER);
    renderPlayer();
    expect(await screen.findByText('Auto held (pillagers idle): none')).toBeTruthy();
    expect(screen.queryByText(/^Idle pillagers:/)).toBeNull();
  });
});
