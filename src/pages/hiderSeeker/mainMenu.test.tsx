// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import { HsMatchRoutes } from './HsRoutes';
import { stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

// The app's two hider-seeker routes, with a stand-in for the /hs match list.
function renderWithList(account: string, path: string) {
  localStorage.setItem('currentAccount', account);
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/hs" element={<p>Match list</p>} />
          <Route path="/hs/:matchId/*" element={<HsMatchRoutes />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Main menu', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('HSUI-312: every in-match page has a Main menu button back to the /hs match list', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderWithList('alice', '/hs/m1/goals');
    await screen.findByText('Team reward 1 / 3');
    fireEvent.click(screen.getByRole('button', { name: 'Main menu' }));
    expect(await screen.findByText('Match list')).toBeTruthy();
  });

  it('HSUI-312: spectators and the match lobby have it too', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    const spectator = renderWithList('dave', '/hs/m1');
    expect(await screen.findByRole('button', { name: 'Main menu' })).toBeTruthy();
    spectator.unmount();

    const lobby = { match_id: 'm1', phase: 'LOBBY', revision: 2, host: 'alice',
      hiders: [{ hider_id: 0, account: 'alice' }, { hider_id: 1, account: null }] };
    stubFetch({ '/matches/m1': lobby });
    renderWithList('alice', '/hs/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Main menu' }));
    expect(await screen.findByText('Match list')).toBeTruthy();
  });
});
