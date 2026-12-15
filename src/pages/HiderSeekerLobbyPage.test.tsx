// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../AuthContext';
import HiderSeekerLobbyPage from './HiderSeekerLobbyPage';

const row = (match_id: string, host: string, phase: string, players: number, hider_count: number,
             open_slots: number, joined: boolean) =>
  ({ match_id, host, phase, revision: 4, hider_count, players, open_slots, joined });

// The order the backend sends: alice's matches, then open lobbies, then the rest.
const MATCHES = [
  row('hs-mine-lobby', 'hank', 'LOBBY', 1, 2, 1, true),
  row('hs-mine-active', 'ivy', 'ACTIVE', 2, 2, 0, true),
  row('hs-open', 'jo', 'LOBBY', 0, 3, 3, false),
  row('hs-full', 'kim', 'LOBBY', 1, 1, 0, false),
];

// Answers the list request with each of lists in turn (the last one repeats)
// and every other request with { status: postStatus, body: postBody }.
// catalog, when given, answers GET /api/v1/intranets: a body, or a status number for a failure.
function stubApi(lists: unknown[][], postStatus = 200, postBody: unknown = { revision: 5 },
                 catalog?: unknown) {
  let listed = 0;
  const fetchFn = vi.fn(async (url: string, _init?: RequestInit) => {
    if (catalog !== undefined && url.includes('/api/v1/intranets')) {
      return typeof catalog === 'number'
        ? new Response('{}', { status: catalog })
        : new Response(JSON.stringify(catalog), { status: 200 });
    }
    if (url.includes('/api/v1/matches?')) {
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
      <MemoryRouter initialEntries={['/hs']}>
        <Routes>
          <Route path="/hs" element={<HiderSeekerLobbyPage />} />
          <Route path="/hs/:matchId" element={<p>Match page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

const rowOf = (matchId: string) => screen.getByRole('link', { name: matchId }).closest('tr') as HTMLElement;

describe('HiderSeekerLobbyPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('HSUI-250: lists the matches in the order given, with host, phase and hiders', async () => {
    const fetchFn = stubApi([MATCHES]);
    renderLobby('alice');

    await screen.findByRole('link', { name: 'hs-mine-lobby' });
    expect(fetchFn.mock.calls[0][0]).toContain('/api/v1/matches?account=alice');
    const ids = screen.getAllByRole('row').slice(1).map((tr) => within(tr).getByRole('link').textContent);
    expect(ids).toEqual(['hs-mine-lobby', 'hs-mine-active', 'hs-open', 'hs-full']);
    expect(within(rowOf('hs-mine-lobby')).getByText('hank')).toBeTruthy();
    expect(within(rowOf('hs-mine-lobby')).getByText('LOBBY')).toBeTruthy();
    expect(within(rowOf('hs-mine-lobby')).getByText('1')).toBeTruthy();
    expect(within(rowOf('hs-mine-active')).getByText('ivy')).toBeTruthy();
    expect(within(rowOf('hs-mine-active')).getByText('ACTIVE')).toBeTruthy();
    expect(within(rowOf('hs-open')).getByText('0')).toBeTruthy();
    expect(screen.queryByLabelText(/Match ID/i)).toBeNull();
  });

  it('HSUI-251: Leave on your lobby matches, Join on open ones, neither otherwise', async () => {
    stubApi([MATCHES]);
    renderLobby('alice');
    await screen.findByRole('link', { name: 'hs-mine-lobby' });

    const buttons = (matchId: string) =>
      within(rowOf(matchId)).queryAllByRole('button').map((button) => button.textContent);
    expect(buttons('hs-mine-lobby')).toEqual(['Leave']);
    expect(buttons('hs-mine-active')).toEqual(['Leave']);
    expect(buttons('hs-open')).toEqual(['Join']);
    expect(buttons('hs-full')).toEqual([]);
  });

  it('HSUI-252: Join posts to the join endpoint, then reloads the table', async () => {
    const joined = [row('hs-open', 'jo', 'LOBBY', 1, 3, 2, true)];
    const fetchFn = stubApi([MATCHES, joined]);
    renderLobby('alice');
    await screen.findByRole('link', { name: 'hs-open' });

    fireEvent.click(within(rowOf('hs-open')).getByRole('button', { name: 'Join' }));

    await waitFor(() => expect(screen.queryByRole('link', { name: 'hs-full' })).toBeNull());
    // The first POST (the catalog GET may come before it).
    const [url, init] = fetchFn.mock.calls.find(([, call]) => call?.method === 'POST')!;
    expect(url).toContain('/api/v1/matches/hs-open/join');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toMatchObject({ account: 'alice', expected_revision: 4 });
    expect(within(rowOf('hs-open')).getByRole('button').textContent).toBe('Leave');
  });

  it('HSUI-253: Leave posts to the leave endpoint, then reloads the table', async () => {
    const left = [row('hs-mine-lobby', 'hank', 'LOBBY', 0, 2, 2, false)];
    const fetchFn = stubApi([MATCHES, left]);
    renderLobby('alice');
    await screen.findByRole('link', { name: 'hs-mine-lobby' });

    fireEvent.click(within(rowOf('hs-mine-lobby')).getByRole('button', { name: 'Leave' }));

    await waitFor(() => expect(screen.queryByRole('link', { name: 'hs-open' })).toBeNull());
    // The first POST (the catalog GET may come before it).
    const [url, init] = fetchFn.mock.calls.find(([, call]) => call?.method === 'POST')!;
    expect(url).toContain('/api/v1/matches/hs-mine-lobby/leave');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toMatchObject({ account: 'alice', expected_revision: 4 });
    expect(within(rowOf('hs-mine-lobby')).getByRole('button').textContent).toBe('Join');
  });

  it('HSUI-254: a refused join shows the server message', async () => {
    stubApi([MATCHES], 409, { error: 'MATCH_FULL', message: 'Every hider slot is taken' });
    renderLobby('alice');
    await screen.findByRole('link', { name: 'hs-open' });

    fireEvent.click(within(rowOf('hs-open')).getByRole('button', { name: 'Join' }));

    expect(await screen.findByText('Every hider slot is taken')).toBeTruthy();
  });

  it('HSUI-255: no matches shows "No matches yet."', async () => {
    stubApi([[]]);
    renderLobby('alice');
    expect(await screen.findByText('No matches yet.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('HSUI-256: a match id links to its match page', async () => {
    stubApi([MATCHES]);
    renderLobby('alice');
    fireEvent.click(await screen.findByRole('link', { name: 'hs-full' }));
    expect(await screen.findByText('Match page')).toBeTruthy();
  });

  it('FE-482: includes a Main Menu link back to /', async () => {
    stubApi([MATCHES]);
    renderLobby('alice');
    
    // Check that the Main Menu link exists (milestone 58: under Navigation, at the bottom)
    const mainMenuLink = await screen.findByRole('link', { name: 'Main Menu' });
    expect(mainMenuLink.getAttribute('href')).toBe('/');
    expect(screen.getByRole('list', { name: 'Navigation' }).contains(mainMenuLink)).toBe(true);
  });

  describe('FE-503: Intranet dropdown on the create form', () => {
    const CATALOG = { intranets: [{ name: 'COMMERCE_CLOUD' }, { name: 'CORNER_BAKERY' }] };
    const CREATED = { match_id: 'hs-new', revision: 0 };
    const createBody = (fetchFn: ReturnType<typeof stubApi>) => {
      const calls = fetchFn.mock.calls as unknown as [string, RequestInit | undefined][];
      const create = calls.find(([url, init]) => init?.method === 'POST' && /\/api\/v1\/matches$/.test(url));
      expect(create).toBeDefined();
      return JSON.parse(create![1]!.body as string);
    };

    it('lists Random first, then every catalog name', async () => {
      stubApi([MATCHES], 201, CREATED, CATALOG);
      renderLobby('alice');
      await screen.findByRole('option', { name: 'Corner Bakery' });
      const select = screen.getByLabelText('Intranet:') as HTMLSelectElement;
      expect(Array.from(select.options).map((o) => o.value)).toEqual(['RANDOM', 'COMMERCE_CLOUD', 'CORNER_BAKERY']);
      expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['Random', 'Commerce Cloud', 'Corner Bakery']);
      expect(select.value).toBe('RANDOM');
    });

    it('Create with Corner Bakery posts intranet: "CORNER_BAKERY"', async () => {
      const fetchFn = stubApi([MATCHES], 201, CREATED, CATALOG);
      renderLobby('alice');
      await screen.findByRole('option', { name: 'Corner Bakery' });
      fireEvent.change(screen.getByLabelText('Intranet:'), { target: { value: 'CORNER_BAKERY' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create' }));
      expect(await screen.findByText('Match page')).toBeTruthy();
      expect(createBody(fetchFn)).toMatchObject({ account: 'alice', intranet: 'CORNER_BAKERY' });
    });

    it('Create with Random posts no intranet field', async () => {
      const fetchFn = stubApi([MATCHES], 201, CREATED, CATALOG);
      renderLobby('alice');
      await screen.findByRole('option', { name: 'Corner Bakery' });
      fireEvent.click(screen.getByRole('button', { name: 'Create' }));
      expect(await screen.findByText('Match page')).toBeTruthy();
      expect(createBody(fetchFn)).not.toHaveProperty('intranet');
    });

    it('a failed catalog fetch leaves only Random, and Create still posts', async () => {
      const fetchFn = stubApi([MATCHES], 201, CREATED, 500);
      renderLobby('alice');
      await screen.findByRole('link', { name: 'hs-open' });
      await waitFor(() => expect(fetchFn.mock.calls.some(([url]) => String(url).includes('/api/v1/intranets'))).toBe(true));
      const select = screen.getByLabelText('Intranet:') as HTMLSelectElement;
      expect(Array.from(select.options).map((o) => o.value)).toEqual(['RANDOM']);
      fireEvent.click(screen.getByRole('button', { name: 'Create' }));
      expect(await screen.findByText('Match page')).toBeTruthy();
      expect(createBody(fetchFn)).not.toHaveProperty('intranet');
    });
  });
});
