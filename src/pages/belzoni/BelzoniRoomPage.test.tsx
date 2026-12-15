// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import BelzoniMatchPage from './BelzoniMatchPage';
import BelzoniRoomPage from './BelzoniRoomPage';
import { actionText, knowledgeText } from '../../belzoni/objectRows';

const RULESET = {
  object_kinds: [{ name: 'CHEST', title: 'Chest' }, { name: 'SARCOPHAGUS', title: 'Sarcophagus' }],
  work_orders: [
    { name: 'INSPECT_LOCK', title: 'Inspect lock', min_workers: 1, max_workers: 1, work_units: 2, costs: [] },
    { name: 'PRY_OPEN', title: 'Pry open', min_workers: 1, max_workers: 2, work_units: 4,
      costs: [{ resource: 'CASH', amount: 1 }] },
  ],
};

const VIEW = {
  match_id: 'bz-1', phase: 'ACTIVE', outcome: 'NONE', revision: 9, turn: 3, host: 'alice', closed: false,
  audience: 'PLAYER', player: 0, entrance: 0, exit: 2, seats: [{ player: 0, account: 'alice' }],
  meters: { objective: 0, objective_threshold: 8, forfeit: 0, forfeit_threshold: 8 },
  rooms: [
    { id: 0, kind: 'ENTRY_HALL', lock: 'NONE', flags: [], neighbors: [1, null, null, null, null, null],
      depot: false, traits: [], knowledge: [], offered: [] },
    { id: 1, kind: 'BURIAL_CHAMBER', lock: 'KEYED', flags: [], neighbors: [null, null, 0, null, null, null],
      depot: false, traits: [], knowledge: [], offered: ['INSPECT_LOCK'] },
  ],
  objects: [
    { id: 0, kind: 'CHEST', room: 1, lock: 'BARRED', traits: ['DUSTY'], offered: ['INSPECT_LOCK', 'PRY_OPEN'],
      knowledge: [{ trait: 'TRAPPED', knowledge: 'SUSPECTED', lean: 'PRESENT', present: 2, absent: 1 }] },
    { id: 1, kind: 'SARCOPHAGUS', room: 1, lock: 'NONE', traits: [], offered: [], knowledge: [],
      contents: [{ resource: 'CASH', amount: 3 }] },
    { id: 2, kind: 'CHEST', room: 0, lock: 'NONE', traits: [], offered: [], knowledge: [] },
  ],
  pillagers: [], dropped: [],
};

function stub(view: unknown) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    new Response(JSON.stringify(url.includes('/ruleset') ? RULESET : view), { status: 200 })));
}

function renderAt(account: string, path: string) {
  localStorage.setItem('currentAccount', account);
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/bz/:matchId" element={<BelzoniMatchPage />} />
          <Route path="/bz/:matchId/rooms/:roomId" element={<BelzoniRoomPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('BelzoniRoomPage (milestone 6d)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-548: each room of the room table links to its own page', async () => {
    stub(VIEW);
    renderAt('alice', '/bz/bz-1');
    const link = await screen.findByRole('link', { name: 'Room 1: Burial Chamber' });
    expect(link.getAttribute('href')).toBe('/bz/bz-1/rooms/1');
    expect(screen.getByRole('link', { name: 'Room 0: Entry Hall · entrance' }).getAttribute('href')).toBe('/bz/bz-1/rooms/0');
    link.click();
    expect(await screen.findByRole('table', { name: 'Objects' })).toBeTruthy();
  });

  it('Milestone 56: the room page has no header links line; its links are in the Navigation list', async () => {
    stub(VIEW);
    renderAt('alice', '/bz/bz-1/rooms/1');
    await screen.findByRole('table', { name: 'Objects' });
    expect(screen.queryByRole('link', { name: 'Match' })).toBeNull();
    const nav = screen.getByRole('list', { name: 'Navigation' });
    for (const name of ['Belzoni matches', 'Main Menu']) {
      const links = screen.getAllByRole('link', { name });
      expect(links.length).toBe(1);
      expect(nav.contains(links[0])).toBe(true);
    }
  });

  it('FE-549: the room page boxes each object in the room with its description and actions', async () => {
    stub(VIEW);
    renderAt('alice', '/bz/bz-1/rooms/1');
    const table = await screen.findByRole('table', { name: 'Objects' });
    await screen.findByText('Pry open: 1-2 workers, 4 work, costs 1 Cash');
    const cards = within(table).getAllByTestId('object-card');
    expect(cards.length).toBe(2);
    cards.forEach((card) => expect(card.style.borderRadius).toBe('4px'));
    expect(Array.from(cards[0].children).map((line) => line.textContent)).toEqual([
      'Chest (#0)', 'Lock: Barred', 'Traits: Dusty', 'Trapped: probably yes (2 for, 1 against)', 'Actions:',
      'Inspect lock: 1 worker, 2 workPry open: 1-2 workers, 4 work, costs 1 Cash']);
    expect(within(screen.getByRole('list', { name: 'Object 0 actions' })).getAllByRole('listitem').length).toBe(2);
    expect(Array.from(cards[1].children).map((line) => line.textContent)).toEqual([
      'Sarcophagus (#1)', 'Contents: 3 Cash', 'Actions:', 'No actions now.']);
    const summary = screen.getByTestId('room-summary');
    expect(summary.textContent).toContain('Room 1: Burial Chamber');
    expect(within(summary).getByRole('list', { name: 'Room 1 actions' }).textContent).toBe('Inspect lock: 1 worker, 2 work');
  });

  it('FE-549: a room with no objects, an unknown room, and a spectator', async () => {
    stub(VIEW);
    const first = renderAt('alice', '/bz/bz-1/rooms/0');
    expect(await screen.findByText('Chest (#2)')).toBeTruthy();
    first.unmount();
    stub({ ...VIEW, objects: [] });
    const second = renderAt('alice', '/bz/bz-1/rooms/0');
    expect(await screen.findByText('No objects in this room.')).toBeTruthy();
    second.unmount();
    stub(VIEW);
    const third = renderAt('alice', '/bz/bz-1/rooms/7');
    expect(await screen.findByText('This room is not known yet.')).toBeTruthy();
    third.unmount();
    stub({ ...VIEW, audience: 'SPECTATOR' });
    renderAt('zed', '/bz/bz-1/rooms/1');
    expect((await screen.findAllByText('Actions show for players in the match.')).length).toBe(3);
  });

  it('FE-549: knowledge and action texts', () => {
    expect(knowledgeText({ trait: 'TRAPPED', knowledge: 'KNOWN', value: false })).toBe('Trapped: no');
    expect(knowledgeText({ trait: 'CURSED', knowledge: 'SUSPECTED', lean: 'NONE', present: 1, absent: 1 }))
      .toBe('Cursed: unsure (1 for, 1 against)');
    expect(actionText(RULESET, 'INSPECT_LOCK')).toBe('Inspect lock: 1 worker, 2 work');
    expect(actionText(null, 'KEY_OPEN')).toBe('Key Open');
  });
});
