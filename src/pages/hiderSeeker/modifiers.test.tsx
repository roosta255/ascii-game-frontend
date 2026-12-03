// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import HiderSeekerLobbyPage from '../HiderSeekerLobbyPage';
import { createHsClient } from '../../hiderSeeker/hsApi';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

type Calls = [string, RequestInit | undefined][];

const CATALOG = {
  max_modifiers: 32,
  modifiers: [
    { name: 'overclocked', title: 'Overclocked', trigger: 'Every 15 CPU gained on any server.',
      effects: ['Gain 1 action point per stack for the triggering hider.',
                'Increase HEAT by 5 per stack on the triggering server.'] },
    { name: 'rush_hour', title: 'Rush Hour', trigger: 'Every 5 times a tick passes.',
      effects: ['Increase USERS by 5 per stack on every active server.'] },
    { name: 'paperwork', title: 'Paperwork', trigger: 'Every 2 times a server is added.',
      effects: ['The team gains 1 LOA per stack.'] },
  ],
};

const MODIFIERS = [
  { id: 0, name: 'rush_hour', title: 'Rush Hour', enabled: true, trigger: 'Every 5 times a tick passes.',
    interval: 5, progress: 3, activations: 1,
    effects: [{ text: 'Increase USERS by 5 per stack on every active server.', stacks: 1, value: 5 }] },
  { id: 1, name: 'momentum', title: 'Momentum', enabled: false, trigger: 'Every 3 times a hider plays an action on any server, counted per hider.',
    interval: 3, progress: null, activations: 2,
    effects: [{ text: 'Gain 1 action point per stack for the triggering hider.', stacks: 2, value: 2 }] },
];

function renderLobby() {
  localStorage.setItem('currentAccount', 'alice');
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

describe('modifiers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('HSUI-300: the client fetches the catalog and sends picked modifiers only when there are some', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(CATALOG), { status: 200 }));
    const client = createHsClient('http://api', fetchFn, () => 'k');
    expect((await client.listModifierPresets()).body).toEqual(CATALOG);
    await client.createMatch('alice', 2, 7, ['rush_hour']);
    await client.createMatch('alice', 2, 7, []);
    await client.createMatch('alice', 2, 7);
    const calls = fetchFn.mock.calls as unknown as Calls;
    expect(calls[0][0]).toBe('http://api/api/v1/modifiers');
    expect(JSON.parse(String(calls[1][1]!.body))).toEqual({ account: 'alice', hider_count: 2, seed: 7, modifiers: ['rush_hour'] });
    expect(JSON.parse(String(calls[2][1]!.body))).toEqual({ account: 'alice', hider_count: 2, seed: 7 });
    expect(JSON.parse(String(calls[3][1]!.body))).toEqual({ account: 'alice', hider_count: 2, seed: 7 });
  });

  it('HSUI-301: the create form lists the presets; picked ones are sent in catalog order', async () => {
    const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/api/v1/modifiers')) {
        return new Response(JSON.stringify(CATALOG), { status: 200 });
      }
      if (init?.method === 'POST') {
        return new Response(JSON.stringify({ match_id: 'hs-new', revision: 0, phase: 'LOBBY' }), { status: 201 });
      }
      return new Response(JSON.stringify({ matches: [] }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchFn);
    renderLobby();

    const group = within((await screen.findByText('Modifiers')).closest('fieldset') as HTMLElement);
    await group.findByRole('checkbox', { name: 'Overclocked' });
    expect(group.getByText('Every 15 CPU gained on any server.')).toBeTruthy();
    expect(group.getByText('Increase HEAT by 5 per stack on the triggering server.')).toBeTruthy();
    expect(group.getAllByRole('checkbox').length).toBe(3);

    fireEvent.click(group.getByRole('checkbox', { name: 'Paperwork' }));
    fireEvent.click(group.getByRole('checkbox', { name: 'Overclocked' }));
    fireEvent.click(group.getByRole('checkbox', { name: 'Rush Hour' }));
    fireEvent.click(group.getByRole('checkbox', { name: 'Rush Hour' })); // unpicked again
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    await screen.findByText('Match page');
    const post = (fetchFn.mock.calls as unknown as Calls).find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(String(post[1]!.body)).modifiers).toEqual(['overclocked', 'paperwork']);
  });

  it('HSUI-302: the Modifiers page shows the backend text, stacks, progress and activations', async () => {
    stubFetch({ '/views/hider/latest': { ...HIDER_VIEW, modifiers: MODIFIERS, modifier_chain_overflows: 0 }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/modifiers');
    await screen.findByText('Rush Hour');
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.length).toBe(3);
    expect(within(rows[0]).getAllByRole('columnheader').length).toBe(1);
    expect(rows[1].textContent).toBe(
      'Rush HourEvery 5 times a tick passes.Increase USERS by 5 per stack on every active server. Now 5 (1 stack).' +
      'Progress 3 / 5. Activated 1 time.');
    expect(rows[2].textContent).toBe(
      'Momentum (off)Every 3 times a hider plays an action on any server, counted per hider.' +
      'Gain 1 action point per stack for the triggering hider. Now 2 (2 stacks).Activated 2 times.');
    expect(screen.queryByText(/cut short/)).toBeNull();
  });

  it('HSUI-303: no modifiers, chain overflows, spectators, and the menu link', async () => {
    stubFetch({ '/views/public/latest': { ...PUBLIC_VIEW, modifiers: [], modifier_chain_overflows: 2 }, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/modifiers');
    expect(await screen.findByText('No modifiers in this match.')).toBeTruthy();
    expect(screen.getByText('Modifier chains were cut short 2 times.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Modifiers' }).getAttribute('href')).toBe('/hs/m1/modifiers');
  });

  it('HSUI-304: a view from before modifiers still renders', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/modifiers');
    expect(await screen.findByText('No modifiers in this match.')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('link', { name: 'Modifiers' })).toBeTruthy());
  });
});
