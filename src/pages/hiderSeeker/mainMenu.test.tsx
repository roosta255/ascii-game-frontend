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

  it('HSUI-312: every in-match page has a Main menu link back to the /hs match list', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderWithList('alice', '/hs/m1/goals');
    await screen.findByText('Team reward 1 / 3');
    // Now checking for a Link instead of a button
    const mainMenuLink = screen.getByRole('link', { name: 'Main Menu' });
    expect(mainMenuLink).toBeTruthy();
    expect(mainMenuLink.getAttribute('href')).toBe('/hs');
    
    // Click the link to navigate to match list
    fireEvent.click(mainMenuLink);
    expect(await screen.findByText('Match list')).toBeTruthy();
  });

  it('HSUI-312: spectators and the match lobby have it too', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    const spectator = renderWithList('dave', '/hs/m1');
    expect(await screen.findByRole('link', { name: 'Main Menu' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Main Menu' }).getAttribute('href')).toBe('/hs');
    spectator.unmount();

    const lobby = { match_id: 'm1', phase: 'LOBBY', revision: 2, host: 'alice',
      hiders: [{ hider_id: 0, account: 'alice' }, { hider_id: 1, account: null }] };
    stubFetch({ '/matches/m1': lobby });
    renderWithList('alice', '/hs/m1');
    await screen.findByText('Match m1, lobby');
    const mainMenuLink = await screen.findByRole('link', { name: 'Main Menu' });
    expect(mainMenuLink).toBeTruthy();
    expect(mainMenuLink.getAttribute('href')).toBe('/hs');
    // Milestone 56: in the lobby it is listed under "Navigation:".
    const nav = screen.getByRole('list', { name: 'Navigation' });
    expect(nav.contains(mainMenuLink)).toBe(true);
    expect(nav.previousElementSibling?.textContent).toBe('Navigation:');
    
    // Click the link to navigate to match list
    fireEvent.click(mainMenuLink);
    expect(await screen.findByText('Match list')).toBeTruthy();
  });

  it('HSUI-331: Main Menu is a navigation link (React Router <Link>) to `/hs`, placed last in the navigation list', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderWithList('alice', '/hs/m1/goals');
    
    // Check that Navigation heading exists
    expect(await screen.findByText('Navigation:')).toBeTruthy();
    
    // Check that Main Menu link is the last item in the list
    const ul = screen.getByText('Navigation:').nextElementSibling as HTMLElement; // the event log is a list too
    const listItems = ul.querySelectorAll('li');
    const lastItem = listItems[listItems.length - 1];
    expect(lastItem.textContent?.trim()).toBe('Main Menu');
    
    // Check that it's a Link with correct href
    const mainMenuLink = screen.getByRole('link', { name: 'Main Menu' });
    expect(mainMenuLink.getAttribute('href')).toBe('/hs');
  });
});
