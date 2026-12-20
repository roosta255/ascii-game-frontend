// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import BelzoniMatchPage from './BelzoniMatchPage';
import BelzoniRoomPage from './BelzoniRoomPage';
import { actionText, knowledgeText, modifierText, objectLines } from '../../belzoni/objectRows';
import { groupActions, orderLabel } from '../../belzoni/actions';

const RULESET = {
  object_kinds: [{ name: 'CHEST', title: 'Chest' }, { name: 'SARCOPHAGUS', title: 'Sarcophagus' }],
  work_orders: [
    { name: 'INSPECT_LOCK', title: 'Inspect lock', min_workers: 1, max_workers: 1, work_units: 2, costs: [] },
    { name: 'PRY_OPEN', title: 'Pry open', group: 'OPEN', min_workers: 1, max_workers: 2, work_units: 4,
      costs: [{ resource: 'CROWBAR', amount: 1 }] },
    { name: 'KEY_OPEN', title: 'Open with key', group: 'OPEN', min_workers: 1, max_workers: 1, work_units: 1,
      costs: [{ resource: 'KEY', amount: 1 }] },
    { name: 'PICK_LOCK', title: 'Pick lock', group: 'OPEN', min_workers: 1, max_workers: 1, work_units: 3,
      costs: [{ resource: 'LOCKPICK', amount: 1 }] },
    { name: 'INVESTIGATE_EXITS', title: 'Investigate exits', min_workers: 1, max_workers: 1, work_units: 1, costs: [] },
  ],
  work_groups: [{ name: 'OPEN', title: 'Open' }],
};

const INSPECT = { work_order: 'INSPECT_LOCK', group: null, free: { ENGINEER: 1, THIEF: 0 }, blocked: null };
const PRY = { work_order: 'PRY_OPEN', group: 'OPEN', free: { LABORER: 2, ENGINEER: 1 }, blocked: null };
const KEY = { work_order: 'KEY_OPEN', group: 'OPEN', free: { LABORER: 2, ENGINEER: 1 }, blocked: null };
const PICK = { work_order: 'PICK_LOCK', group: 'OPEN', free: { ENGINEER: 1 }, blocked: 'MISSING_ITEMS' };

const VIEW = {
  match_id: 'bz-1', phase: 'ACTIVE', outcome: 'NONE', revision: 9, turn: 3, host: 'alice', closed: false,
  audience: 'PLAYER', player: 0, entrance: 0, exit: 2, seats: [{ player: 0, account: 'alice' }],
  meters: { objective: 0, objective_threshold: 8, forfeit: 0, forfeit_threshold: 8 },
  rooms: [
    { id: 0, kind: 'ENTRY_HALL', lock: 'NONE', flags: [], neighbors: [1, null, null, null, null, null],
      depot: false, traits: [], knowledge: [], offered: [] },
    { id: 1, kind: 'BURIAL_CHAMBER', lock: 'KEYED', flags: [], neighbors: [null, null, 0, null, null, null],
      depot: false, traits: [], knowledge: [], offered: ['INSPECT_LOCK'], orders: [INSPECT] },
  ],
  objects: [
    { id: 0, kind: 'CHEST', room: 1, lock: 'BARRED', traits: ['DUSTY'],
      offered: ['INSPECT_LOCK', 'KEY_OPEN', 'PRY_OPEN', 'PICK_LOCK'], orders: [INSPECT, KEY, PRY, PICK],
      knowledge: [{ trait: 'TRAPPED', knowledge: 'SUSPECTED', lean: 'PRESENT', present: 2, absent: 1 }] },
    { id: 1, kind: 'SARCOPHAGUS', room: 1, lock: 'NONE', traits: [], offered: [], knowledge: [],
      contents: [{ resource: 'CASH', amount: 3 }], orders: [] },
    { id: 2, kind: 'CHEST', room: 0, lock: 'NONE', traits: [], offered: [], knowledge: [], orders: [] },
  ],
  pillagers: [{ id: 0, type: 'LABORER' }, { id: 1, type: 'ENGINEER' }], dropped: [], events: [],
  team: { available: { KEY: 1, CROWBAR: 2, LOCKPICK: 0 }, owned: { KEY: 1, CROWBAR: 2, LOCKPICK: 0 } },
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
    await screen.findByRole('button', { name: 'Pry open (Crowbar)' });
    const cards = within(table).getAllByTestId('object-card');
    expect(cards.length).toBe(2);
    cards.forEach((card) => expect(card.style.borderRadius).toBe('4px'));
    expect(Array.from(cards[0].children).map((line) => line.textContent)).toEqual([
      'Chest (#0)', 'Lock: Barred', 'Traits: Dusty', 'Trapped: probably yes (2 for, 1 against)', 'Actions:',
      'Inspect lockOpen with key (Key)Pry open (Crowbar)Pick lock (Lockpick) no lockpick']);
    expect(within(screen.getByRole('list', { name: 'Object 0 actions' })).getAllByRole('listitem').length).toBe(4);
    expect(Array.from(cards[1].children).map((line) => line.textContent)).toEqual([
      'Sarcophagus (#1)', 'Contents: 3 Cash', 'Actions:', 'No actions now.']);
    const summary = screen.getByTestId('room-summary');
    expect(summary.textContent).toContain('Room 1: Burial Chamber');
    expect(within(summary).getByRole('list', { name: 'Room 1 actions' }).textContent).toBe('Inspect lock');
  });

  it('FE-609: the Objects table has no header row; "Objects" is followed by the object cards', async () => {
    stub(VIEW);
    renderAt('alice', '/bz/bz-1/rooms/1');
    const table = await screen.findByRole('table', { name: 'Objects' });
    expect(within(table).queryAllByRole('columnheader').length).toBe(0);
    expect(table.querySelector('thead')).toBeNull();
    expect(within(table).getAllByTestId('object-card').length).toBe(2);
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

  it('FE-1552: an object lists its active modifiers, active or not, with their effects unless hidden', () => {
    const bonus = { modifier: 'GOAL_BONUS', title: 'Goal bonus', active: false,
      effects: [{ kind: 'OBJECTIVE', scope: 'ALL_ROOMS_IN_MASK', subject: null, amount: 1, delay_turns: 0 },
                { kind: 'PILLAGER_FLAG', scope: 'HOST_WORKERS', subject: 'HUNGRY', amount: 0.125, delay_turns: 0 }] };
    expect(modifierText(bonus)).toBe('Modifier: Goal bonus (inactive): Objective +1; Hungry on the pillagers working it');
    expect(modifierText({ modifier: 'SECRET_DOOR', title: '', active: true, effects: null })).toBe('Modifier: Secret Door (active)');
    const object = { id: 2, kind: 'CHEST', lock: 'NONE', traits: [], modifiers: [bonus] };
    expect(objectLines(RULESET, object)).toEqual(['Chest (#2)', 'Modifier: Goal bonus (inactive): Objective +1; Hungry on the pillagers working it']);
  });

  it('FE-1650: an object lists its discovery timer with the turn it fires, or ended, or waiting', () => {
    const effects = [{ kind: 'OBJECTIVE', scope: 'ALL_ROOMS_IN_MASK', subject: null, amount: 1, delay_turns: 0 }];
    const timer = { modifier: 'TICKING', title: 'Ticking', active: true, timer: true, ended: false, fires_turn: 9, effects };
    expect(modifierText(timer)).toBe('Timer: Ticking (fires on turn 9): Objective +1');
    expect(modifierText({ ...timer, active: false, ended: true, fires_turn: null })).toBe('Timer: Ticking (ended): Objective +1');
    expect(modifierText({ ...timer, active: false, fires_turn: null, effects: null })).toBe('Timer: Ticking (waiting)');
    const object = { id: 2, kind: 'CHEST', lock: 'NONE', traits: [], modifiers: [timer] };
    expect(objectLines(RULESET, object)).toEqual(['Chest (#2)', 'Timer: Ticking (fires on turn 9): Objective +1']);
  });
});

describe('BelzoniRoomPage actions (milestone 9d)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  function stubWithCommands(view: unknown, commandResponse: { status: number; body: unknown }) {
    const calls: { url: string; body: any }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/commands')) {
        calls.push({ url, body: JSON.parse(String(init?.body)) });
        return new Response(JSON.stringify(commandResponse.body), { status: commandResponse.status });
      }
      return new Response(JSON.stringify(url.includes('/ruleset') ? RULESET : view), { status: 200 });
    }));
    return calls;
  }

  it('FE-592: the Open orders are one Open button; a blocked action is disabled with its reason', async () => {
    const blocked = { ...INSPECT, free: { ENGINEER: 0, THIEF: 0 }, blocked: 'NO_FREE_WORKERS' };
    stub({ ...VIEW, rooms: [VIEW.rooms[0], { ...VIEW.rooms[1], orders: [{ ...INSPECT, blocked: 'TARGET_BUSY' }] }],
      objects: [{ ...VIEW.objects[0], orders: [blocked, KEY, PRY, PICK] }, VIEW.objects[1]] });
    renderAt('alice', '/bz/bz-1/rooms/1');
    const list = await screen.findByRole('list', { name: 'Object 0 actions' });
    const buttons = within(list).getAllByRole('button') as HTMLButtonElement[];
    expect(buttons.length).toBe(4);
    expect(buttons.map((b) => b.disabled)).toEqual([true, false, false, true]);
    const items = within(list).getAllByRole('listitem');
    expect(items[0].textContent).toBe('Inspect lock needs 1 free pillager');
    expect(items[1].textContent).toBe('Open with key (Key)');
    expect(items[3].textContent).toBe('Pick lock (Lockpick) no lockpick');
    // Milestone 26c: the room's only order is busy, so it shows no button.
    expect(screen.queryByRole('list', { name: 'Room 1 actions' })).toBeNull();
    expect(screen.getByTestId('room-summary').textContent).toContain('No actions now.');
  });

  it('BZ-2551: a label is the order title, plus its items in parentheses when it costs any', async () => {
    const ruleset = { ...RULESET, work_orders: [...RULESET.work_orders,
      { name: 'OPEN', title: 'Open', group: 'OPEN', min_workers: 1, max_workers: 1, work_units: 1, costs: [] },
      { name: 'RELEASE_SEAL', title: 'Release seal', min_workers: 1, max_workers: 1, work_units: 1,
        costs: [{ resource: 'INCENSE', amount: 1 }] },
      { name: 'BURN', title: 'Burn', min_workers: 1, max_workers: 1, work_units: 1,
        costs: [{ resource: 'INCENSE', amount: 2 }, { resource: 'SEAL', amount: 1 }] }] };
    expect(orderLabel(ruleset, 'PRY_OPEN')).toBe('Pry open (Crowbar)');
    expect(orderLabel(ruleset, 'RELEASE_SEAL')).toBe('Release seal (Incense)');
    expect(orderLabel(ruleset, 'OPEN')).toBe('Open');
    expect(orderLabel(ruleset, 'BURN')).toBe('Burn (2 Incense + Seal)');
    const orders = [INSPECT, { work_order: 'OPEN', group: 'OPEN', free: {}, blocked: null }, PRY];
    expect(groupActions(ruleset, orders).map((a) => [a.key, a.title, a.label])).toEqual([
      ['INSPECT_LOCK', 'Inspect lock', 'Inspect lock'],
      ['OPEN', 'Open', 'Open'],
      ['PRY_OPEN', 'Pry open', 'Pry open (Crowbar)'],
    ]);
  });

  it('a blocked action says when idle pillagers of a usable type cannot reach the room', async () => {
    const blocked = { ...INSPECT, free: { ENGINEER: 0, THIEF: 0 }, blocked: 'NO_FREE_WORKERS' };
    stub({ ...VIEW, pillagers: [{ id: 0, type: 'LABORER', command: 'IDLE', event: null }, { id: 1, type: 'ENGINEER', command: 'IDLE', event: null }],
      objects: [{ ...VIEW.objects[0], orders: [blocked, KEY, PRY, PICK] }, VIEW.objects[1]] });
    renderAt('alice', '/bz/bz-1/rooms/1');
    const list = await screen.findByRole('list', { name: 'Object 0 actions' });
    expect((within(list).getAllByRole('button')[0] as HTMLButtonElement).disabled).toBe(true);
    expect(list.textContent).toContain('no free engineer or thief can reach this room');
  });

  it('FE-593: the Open form offers one item per order and disables a blocked one with its reason', async () => {
    stub(VIEW);
    renderAt('alice', '/bz/bz-1/rooms/1');
    fireEvent.click(await screen.findByRole('button', { name: 'Open with key (Key)' }));
    const form = screen.getByRole('form', { name: 'Open with key form' });
    expect(within(form).queryAllByRole('radio').length).toBe(0);
    expect(form.textContent).toContain('Uses: Key');
  });

  it('FE-594: one slot per pillager the order takes; a type runs out once its free pillagers are picked', async () => {
    stub(VIEW);
    renderAt('alice', '/bz/bz-1/rooms/1');
    fireEvent.click(await screen.findByRole('button', { name: 'Open with key (Key)' }));
    expect(within(screen.getByRole('form', { name: 'Open with key form' })).getAllByRole('combobox').length).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Pry open (Crowbar)' }));
    const form = screen.getByRole('form', { name: 'Pry open form' });
    expect(within(form).queryAllByRole('spinbutton').length).toBe(0);
    const slots = within(form).getAllByRole('combobox') as HTMLSelectElement[];
    expect(slots.length).toBe(2);
    expect(form.textContent).toContain('Slot 1');
    expect(form.textContent).toContain('Slot 2 (optional)');
    expect(Array.from(slots[0].options).map((o) => o.textContent)).toEqual(['Empty', 'Laborer (2 free)', 'Engineer (1 free)']);
    const start = within(form).getByRole('button', { name: 'Start' }) as HTMLButtonElement;
    expect(form.textContent).toContain('Picked: 0 (needs 1-2)');
    expect(start.disabled).toBe(true);
    fireEvent.change(slots[0], { target: { value: 'ENGINEER' } });
    expect(form.textContent).toContain('Picked: 1 (needs 1-2)');
    expect(start.disabled).toBe(false);
    const second = within(form).getByRole('combobox', { name: 'Slot 2' }) as HTMLSelectElement;
    expect(Array.from(second.options).map((o) => o.textContent)).toEqual(['Empty', 'Laborer (2 free)', 'Engineer (0 free)']);
    expect(Array.from(second.options).map((o) => o.disabled)).toEqual([false, false, true]);
    fireEvent.change(second, { target: { value: 'LABORER' } });
    expect(form.textContent).toContain('Picked: 2 (needs 1-2)');
    fireEvent.change(within(form).getByRole('combobox', { name: 'Slot 1' }), { target: { value: '' } });
    expect(form.textContent).toContain('Picked: 1 (needs 1-2)');
  });

  it('FE-595: Start sends start_event with worker_counts and closes the form', async () => {
    const calls = stubWithCommands(VIEW, { status: 200, body: { outcome: 'ACCEPTED' } });
    renderAt('alice', '/bz/bz-1/rooms/1');
    fireEvent.click(await screen.findByRole('button', { name: 'Pry open (Crowbar)' }));
    const form = screen.getByRole('form', { name: 'Pry open form' });
    fireEvent.change(within(form).getByRole('combobox', { name: 'Slot 1' }), { target: { value: 'LABORER' } });
    fireEvent.change(within(form).getByRole('combobox', { name: 'Slot 2' }), { target: { value: 'LABORER' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Start' }));
    await vi.waitFor(() => expect(screen.queryByRole('form', { name: 'Pry open form' })).toBeNull());
    expect(calls.length).toBe(1);
    expect(calls[0].url).toContain('/api/v1/belzoni/matches/bz-1/commands');
    expect(calls[0].body).toEqual({
      account: 'alice', expected_revision: 9,
      command: { type: 'start_event', work_order: 'PRY_OPEN', target: { kind: 'OBJECT', id: 0 },
        worker_counts: { LABORER: 2 } },
    });
  });

  it('FE-596: a refusal keeps the form open with the message; Close closes it with no command', async () => {
    const calls = stubWithCommands(VIEW, { status: 422, body: { error: 'NOT_ENOUGH_WORKERS', message: 'Not enough free pillagers' } });
    renderAt('alice', '/bz/bz-1/rooms/1');
    const list = await screen.findByRole('list', { name: 'Object 0 actions' });
    fireEvent.click(within(list).getByRole('button', { name: 'Inspect lock' }));
    const form = screen.getByRole('form', { name: 'Inspect lock form' });
    expect(within(form).queryAllByRole('radio').length).toBe(0);
    fireEvent.change(within(form).getByRole('combobox', { name: 'Slot 1' }), { target: { value: 'ENGINEER' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Start' }));
    expect(await within(form).findByText('Not enough free pillagers')).toBeTruthy();
    fireEvent.click(within(form).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('form', { name: 'Inspect lock form' })).toBeNull();
    expect(calls.length).toBe(1);
  });

  it('FE-597: live tasks show on their target with stage, progress and workers', async () => {
    stub({ ...VIEW, events: [
      { slot: 0, serial: 1, work_order: 'PRY_OPEN', target_kind: 'OBJECT', target_id: 0, stage: 'PROVISIONING',
        workers: [0, 1], progress: 0, required: 4 },
      { slot: 1, serial: 2, work_order: 'INSPECT_LOCK', target_kind: 'ROOM', target_id: 1, stage: 'WORKING',
        workers: [1], progress: 1, required: 2 },
    ] });
    renderAt('alice', '/bz/bz-1/rooms/1');
    const objectTasks = await screen.findByRole('list', { name: 'Object 0 tasks' });
    expect(objectTasks.textContent).toBe('Pry open in progress: fetching items, 0/4, #0 Laborer, #1 Engineer');
    expect(screen.getByRole('list', { name: 'Room 1 tasks' }).textContent).toBe('Inspect lock in progress: working, 1/2, #1 Engineer');
    expect(screen.queryByRole('list', { name: 'Object 1 tasks' })).toBeNull();
  });

  it('FE-1951: a task line says which turn it started and who started it', async () => {
    stub({ ...VIEW, events: [
      { slot: 0, serial: 1, work_order: 'PRY_OPEN', target_kind: 'OBJECT', target_id: 0, stage: 'WORKING',
        owner: 0, workers: [0], progress: 1, required: 4, started_turn: 5 },
      { slot: 1, serial: 2, work_order: 'INSPECT_LOCK', target_kind: 'ROOM', target_id: 1, stage: 'WORKING',
        owner: null, workers: [1], progress: 1, required: 2, started_turn: 6 },
    ] });
    renderAt('alice', '/bz/bz-1/rooms/1');
    const objectTasks = await screen.findByRole('list', { name: 'Object 0 tasks' });
    expect(objectTasks.textContent).toBe('Pry open in progress: working, 1/4, #0 Laborer, started turn 5 by alice');
    expect(screen.getByRole('list', { name: 'Room 1 tasks' }).textContent)
      .toBe('Inspect lock in progress: working, 1/2, #1 Engineer, started turn 6 by a player who left');
  });
});

describe('Hidden rooms (Belzoni milestone 11d)', () => {
  afterEach(() => {
    cleanup();   // unmount (and stop the turn reporter) before fetch is unstubbed
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const INVESTIGATE = { work_order: 'INVESTIGATE', group: null, free: { LABORER: 2, ENGINEER: 1 }, blocked: null };
  const hiddenRoom = (orders: unknown[]) => ({
    id: 1, hidden: true, kind: null, lock: null, flags: [], neighbors: [0, null, null, null, null, null],
    depot: null, traits: [], knowledge: [], offered: orders.length > 0 ? ['INVESTIGATE'] : [], orders,
  });
  const hiddenView = (orders: unknown[]) => ({
    ...VIEW, exit: null,
    rooms: [{ ...VIEW.rooms[0], hidden: false, neighbors: [null, null, 1, null, null, null] }, hiddenRoom(orders)],
    objects: [VIEW.objects[2]],
  });

  function stubCommands(view: unknown) {
    const calls: { url: string; body: any }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/commands')) {
        calls.push({ url, body: JSON.parse(String(init?.body)) });
        return new Response(JSON.stringify({ outcome: 'ACCEPTED' }), { status: 200 });
      }
      return new Response(JSON.stringify(url.includes('/ruleset') ? RULESET : view), { status: 200 });
    }));
    return calls;
  }

  it('FE-605: a hidden room card shows only "Room <id>: Hidden" and its exits', async () => {
    stubCommands(hiddenView([INVESTIGATE]));
    renderAt('alice', '/bz/bz-1');
    const cards = await screen.findAllByTestId('room-card');
    expect(cards.length).toBe(2);
    expect(Array.from(cards[0].children).map((line) => line.textContent)).toEqual([
      'Room 0: Entry Hall · entrance', 'Exits: S 1', 'Objects: Chest']);
    expect(Array.from(cards[1].children).map((line) => line.textContent)).toEqual([
      'Room 1: Hidden', 'Exits: N 0', 'Investigate']);
  });

  it('FE-606: Investigate opens the action form and sends start_event INVESTIGATE on the room', async () => {
    const calls = stubCommands(hiddenView([INVESTIGATE]));
    renderAt('alice', '/bz/bz-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Investigate' }));
    const form = screen.getByRole('form', { name: 'Investigate form' });
    expect(form.textContent).toContain('Laborer (2 free)');
    expect(form.textContent).toContain('Picked: 0 (needs 1)');
    fireEvent.change(within(form).getByRole('combobox', { name: 'Slot 1' }), { target: { value: 'ENGINEER' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Start' }));
    await vi.waitFor(() => expect(screen.queryByRole('form', { name: 'Investigate form' })).toBeNull());
    expect(calls.length).toBe(1);
    expect(calls[0].body).toEqual({
      account: 'alice', expected_revision: 9,
      command: { type: 'start_event', work_order: 'INVESTIGATE', target: { kind: 'ROOM', id: 1 },
        worker_counts: { ENGINEER: 1 } },
    });
  });

  it('FE-607: no Investigate button without the order, or for a spectator; a blocked one is disabled', async () => {
    stubCommands(hiddenView([]));
    const first = renderAt('alice', '/bz/bz-1');
    await screen.findAllByTestId('room-card');
    expect(screen.queryByRole('button', { name: 'Investigate' })).toBeNull();
    first.unmount();
    vi.unstubAllGlobals();
    stubCommands({ ...hiddenView([INVESTIGATE]), audience: 'SPECTATOR' });
    const second = renderAt('carol', '/bz/bz-1');
    await screen.findAllByTestId('room-card');
    expect(screen.queryByRole('button', { name: 'Investigate' })).toBeNull();
    second.unmount();
    vi.unstubAllGlobals();
    stubCommands(hiddenView([{ ...INVESTIGATE, blocked: 'TARGET_BUSY' }]));
    renderAt('alice', '/bz/bz-1');
    // Milestone 26c: a room already being investigated shows no button, only the line.
    expect(await screen.findByText('Investigate in progress...')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Investigate' })).toBeNull();
  });

  it('FE-608: the room page of a hidden room shows its lines, the Investigate action and no objects', async () => {
    stubCommands(hiddenView([INVESTIGATE]));
    renderAt('alice', '/bz/bz-1/rooms/1');
    const summary = await screen.findByTestId('room-summary');
    expect(summary.textContent).toContain('Room 1: Hidden');
    expect(summary.textContent).toContain('Exits: N 0');
    const list = await screen.findByRole('list', { name: 'Room 1 actions' });
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual(['Investigate']);
    expect(screen.getByText('Objects show once the room is investigated.')).toBeTruthy();
    expect(screen.queryByRole('table', { name: 'Objects' })).toBeNull();
  });
});

describe('Investigate exits (Belzoni milestone 21)', () => {
  afterEach(() => {
    cleanup();   // unmount (and stop the turn reporter) before fetch is unstubbed
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const EXITS = { work_order: 'INVESTIGATE_EXITS', group: null, free: { LABORER: 2, ENGINEER: 1 }, blocked: null };
  const exitsView = (orders: unknown[]) => ({
    ...VIEW, exit: null,
    rooms: [{ ...VIEW.rooms[0], hidden: false, neighbors: [null, null, null, null, null, null],
      offered: orders.length > 0 ? ['INVESTIGATE_EXITS'] : [], orders }],
    objects: [VIEW.objects[2]],
  });

  function stubCommands(view: unknown) {
    const calls: { url: string; body: any }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/commands')) {
        calls.push({ url, body: JSON.parse(String(init?.body)) });
        return new Response(JSON.stringify({ outcome: 'ACCEPTED' }), { status: 200 });
      }
      return new Response(JSON.stringify(url.includes('/ruleset') ? RULESET : view), { status: 200 });
    }));
    return calls;
  }

  it('FE-2150: an unhidden room card with the order has an Investigate exits button that sends start_event', async () => {
    const calls = stubCommands(exitsView([EXITS]));
    renderAt('alice', '/bz/bz-1');
    const cards = await screen.findAllByTestId('room-card');
    expect(cards.length).toBe(1);
    expect(Array.from(cards[0].children).map((line) => line.textContent)).toEqual([
      'Room 0: Entry Hall · entrance', 'Exits: none', 'Objects: Chest', 'Investigate exits']);
    fireEvent.click(screen.getByRole('button', { name: 'Investigate exits' }));
    const form = screen.getByRole('form', { name: 'Investigate exits form' });
    fireEvent.change(within(form).getByRole('combobox', { name: 'Slot 1' }), { target: { value: 'LABORER' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Start' }));
    await vi.waitFor(() => expect(screen.queryByRole('form', { name: 'Investigate exits form' })).toBeNull());
    expect(calls.length).toBe(1);
    expect(calls[0].body).toEqual({
      account: 'alice', expected_revision: 9,
      command: { type: 'start_event', work_order: 'INVESTIGATE_EXITS', target: { kind: 'ROOM', id: 0 },
        worker_counts: { LABORER: 1 } },
    });
  });

  it('FE-2151: no Investigate exits button without the order, or for a spectator', async () => {
    stubCommands(exitsView([]));
    const first = renderAt('alice', '/bz/bz-1');
    await screen.findAllByTestId('room-card');
    expect(screen.queryByRole('button', { name: 'Investigate exits' })).toBeNull();
    first.unmount();
    vi.unstubAllGlobals();
    stubCommands({ ...exitsView([EXITS]), audience: 'SPECTATOR' });
    renderAt('carol', '/bz/bz-1');
    await screen.findAllByTestId('room-card');
    expect(screen.queryByRole('button', { name: 'Investigate exits' })).toBeNull();
  });

  it('FE-2152: the room page lists the Investigate exits action', async () => {
    stubCommands(exitsView([EXITS]));
    renderAt('alice', '/bz/bz-1/rooms/0');
    const list = await screen.findByRole('list', { name: 'Room 0 actions' });
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual(['Investigate exits']);
  });
});

describe('Busy actions and hidden flags (Belzoni milestone 26c)', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('BZ-2620: an order whose target is already being worked is not shown; other blocked orders are', async () => {
    stub({ ...VIEW, objects: [{ ...VIEW.objects[0], orders: [{ ...INSPECT, blocked: 'TARGET_BUSY' }, KEY, PICK] }, VIEW.objects[1]],
      events: [{ slot: 0, serial: 1, work_order: 'INSPECT_LOCK', target_kind: 'OBJECT', target_id: 0, stage: 'WORKING',
        workers: [1], progress: 1, required: 2 }] });
    renderAt('alice', '/bz/bz-1/rooms/1');
    const list = await screen.findByRole('list', { name: 'Object 0 actions' });
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual(['Open with key (Key)', 'Pick lock (Lockpick)']);
    expect(list.textContent).not.toContain('already being worked');
    expect(screen.getByRole('list', { name: 'Object 0 tasks' }).textContent).toBe('Inspect lock in progress: working, 1/2, #1 Engineer');
  });

  it('BZ-2621: groupActions leaves out TARGET_BUSY orders', () => {
    expect(groupActions(RULESET, [{ ...INSPECT, blocked: 'TARGET_BUSY' }, PRY]).map((a) => a.key)).toEqual(['PRY_OPEN']);
    expect(groupActions(RULESET, [{ ...INSPECT, blocked: 'TARGET_BUSY' }])).toEqual([]);
  });

  it('BZ-2622: the ENTERED and CHARTED flags are not shown; other flags are', async () => {
    stub({ ...VIEW, rooms: [VIEW.rooms[0], { ...VIEW.rooms[1], flags: ['ENTERED', 'CHARTED', 'HOT'] }] });
    renderAt('alice', '/bz/bz-1/rooms/1');
    const summary = await screen.findByTestId('room-summary');
    expect(summary.textContent).toContain('Flags: Hot');
    expect(summary.textContent).not.toContain('Entered');
    expect(summary.textContent).not.toContain('Charted');
  });

  it('BZ-2622: a room with only ENTERED and CHARTED has no Flags line', async () => {
    stub({ ...VIEW, rooms: [VIEW.rooms[0], { ...VIEW.rooms[1], flags: ['ENTERED', 'CHARTED'] }] });
    renderAt('alice', '/bz/bz-1/rooms/1');
    const summary = await screen.findByTestId('room-summary');
    expect(summary.textContent).not.toContain('Flags:');
  });
});

describe('BelzoniRoomPage stale revision (Belzoni milestone 28)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-2160: a STALE_REVISION refusal re-reads the match at once; the form stays open and the next Start sends the new revision', async () => {
    const posts: any[] = [];
    let reads = 0;
    let revision = 9;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/ruleset')) return new Response(JSON.stringify(RULESET), { status: 200 });
      if (url.includes('/commands')) {
        const body = JSON.parse(String(init?.body));
        posts.push(body);
        if (body.expected_revision !== 10) {
          revision = 10;
          return new Response(JSON.stringify({ error: 'STALE_REVISION', message: 'expected_revision is not the current revision', revision: 10 }), { status: 409 });
        }
        return new Response(JSON.stringify({ outcome: 'ACCEPTED' }), { status: 200 });
      }
      reads += 1;
      return new Response(JSON.stringify({ ...VIEW, revision }), { status: 200 });
    }));
    renderAt('alice', '/bz/bz-1/rooms/1');
    const list = await screen.findByRole('list', { name: 'Object 0 actions' });
    fireEvent.click(within(list).getByRole('button', { name: 'Inspect lock' }));
    const form = screen.getByRole('form', { name: 'Inspect lock form' });
    fireEvent.change(within(form).getByRole('combobox', { name: 'Slot 1' }), { target: { value: 'ENGINEER' } });
    const readsBefore = reads;
    fireEvent.click(within(form).getByRole('button', { name: 'Start' }));
    expect(await within(form).findByText('The turn moved on. The page is up to date now: press Start again.')).toBeTruthy();
    expect(reads).toBe(readsBefore + 1);
    expect(posts.map((p) => p.expected_revision)).toEqual([9]);
    fireEvent.click(within(screen.getByRole('form', { name: 'Inspect lock form' })).getByRole('button', { name: 'Start' }));
    await vi.waitFor(() => expect(screen.queryByRole('form', { name: 'Inspect lock form' })).toBeNull());
    expect(posts.map((p) => p.expected_revision)).toEqual([9, 10]);
  });
});
