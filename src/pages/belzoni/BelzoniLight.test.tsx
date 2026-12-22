// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import BelzoniMatchPage from './BelzoniMatchPage';
import BelzoniRoomPage from './BelzoniRoomPage';
import { actionReason, groupActions, lightOf } from '../../belzoni/actions';
import { ActionForm } from '../../belzoni/ActionForm';

// Belzoni milestone 30b: the torch and lamp orders of one action are one button,
// and its form has a Light dropdown.

const row = (name: string, title: string, light: string | null, work = 1) => ({
  name, title, min_workers: 1, max_workers: 1, work_units: work, costs: light ? [{ resource: light, amount: 1 }] : [],
});

const RULESET = {
  resources: [{ name: 'TORCH', class: 'SUPPLY' }, { name: 'LAMP', class: 'SUPPLY' }],
  object_kinds: [], work_groups: [],
  work_orders: [
    row('INVESTIGATE_EXITS', 'Investigate exits', null),
    row('INVESTIGATE_EXITS_TORCH', 'Investigate exits', 'TORCH'), row('INVESTIGATE_EXITS_LAMP', 'Investigate exits', 'LAMP'),
    row('INSPECT_LOCK_TORCH', 'Inspect lock', 'TORCH', 2), row('INSPECT_LOCK_LAMP', 'Inspect lock', 'LAMP', 2),
    row('PLACE_TORCH', 'Place light', 'TORCH'), row('PLACE_LAMP', 'Place light', 'LAMP'),
    row('TAKE_TORCH', 'Take torch', null), row('TAKE_LAMP', 'Take lamp', null),
    row('PRY_OPEN', 'Pry open', 'CROWBAR'),
  ],
};

const order = (name: string, blocked: string | null = null) => ({ work_order: name, group: null, free: { LABORER: 1 }, blocked });

const EXITS = [order('INVESTIGATE_EXITS_TORCH'), order('INVESTIGATE_EXITS_LAMP')];
const PLACE = [order('PLACE_TORCH'), order('PLACE_LAMP')];

const view = (orders: unknown[], room: Record<string, unknown> = {}) => ({
  match_id: 'bz-1', phase: 'ACTIVE', outcome: 'NONE', revision: 9, turn: 3, host: 'alice', closed: false,
  audience: 'PLAYER', player: 0, entrance: 0, exit: null, seats: [{ player: 0, account: 'alice' }],
  site: { biome: 'CAVE', conditions: [], daylight: true },
  meters: { objective: 1, objective_threshold: 8, forfeit: 0, forfeit_threshold: 8 },
  team: { owned: { TORCH: 6, LAMP: 1 }, available: { TORCH: 5, LAMP: 1 } },
  rooms: [{ id: 0, kind: 'LANDING', hidden: false, lock: 'NONE', flags: [], neighbors: [null, null, null, null, null, null],
    depot: true, traits: [], knowledge: [], offered: [], orders, ...room }],
  objects: [], pillagers: [{ id: 0, type: 'LABORER', owner: 0, room: 0, command: 'IDLE', event: null, carry: [], flags: [] }],
  dropped: [], events: [],
});

function show(path: string, body: unknown) {
  const fetchFn = vi.fn(async (url: string, _init?: RequestInit) =>
    new Response(JSON.stringify(url.includes('/ruleset') ? RULESET : body), { status: 200 }));
  vi.stubGlobal('fetch', fetchFn);
  localStorage.setItem('currentAccount', 'alice');
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/bz/:matchId" element={<BelzoniMatchPage />} />
          <Route path="/bz/:matchId/rooms/:roomId" element={<BelzoniRoomPage />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
  return fetchFn;
}

const lightSelect = (form: HTMLElement) => within(form).getByRole('combobox', { name: 'Light' }) as HTMLSelectElement;
const optionsOf = (select: HTMLSelectElement) => Array.from(select.options).map((o) => [o.value, o.textContent, o.disabled]);

// Picks the laborer, presses Start and returns the work order that was sent.
async function sentOrder(form: HTMLElement, fetchFn: ReturnType<typeof show>) {
  fireEvent.change(within(form).getByRole('combobox', { name: 'Slot 1' }), { target: { value: 'LABORER' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Start' }));
  const post = await vi.waitFor(() => {
    const call = fetchFn.mock.calls.find(([url, init]) => init?.method === 'POST' && !url.includes('/auto-turn'));
    expect(call).toBeTruthy();
    return call!;
  });
  return JSON.parse(String(post[1]!.body)).command.work_order;
}

describe('Belzoni light dropdown (milestone 30b)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('BZ-3010: lightOf names the light an order carries; Take torch and Take lamp carry none', () => {
    expect(['INVESTIGATE_TORCH', 'INSPECT_LOCK_LAMP', 'PLACE_TORCH'].map(lightOf)).toEqual(['TORCH', 'LAMP', 'TORCH']);
    expect(['INVESTIGATE', 'TAKE_TORCH', 'TAKE_LAMP', 'PRY_OPEN'].map(lightOf)).toEqual(['', '', '', '']);
  });

  it('BZ-3010: groupActions makes one action of the torch and lamp orders, without the light in its label', () => {
    const actions = groupActions(RULESET, [...EXITS, ...PLACE, order('TAKE_TORCH'), order('PRY_OPEN')]);
    expect(actions.map((a) => [a.key, a.title, a.label, a.orders.length])).toEqual([
      ['INVESTIGATE_EXITS', 'Investigate exits', 'Investigate exits', 2],
      ['PLACE', 'Place light', 'Place light', 2],
      ['TAKE_TORCH', 'Take torch', 'Take torch', 1],
      ['PRY_OPEN', 'Pry open', 'Pry open (Crowbar)', 1],
    ]);
  });

  it('BZ-3011: actionReason says no light only when both are missing', () => {
    const reason = (orders: any[]) => actionReason(RULESET, view([]), groupActions(RULESET, orders)[0]);
    expect(reason([order('PLACE_TORCH', 'MISSING_ITEMS'), order('PLACE_LAMP')])).toBe('');
    expect(reason([order('PLACE_TORCH', 'MISSING_ITEMS'), order('PLACE_LAMP', 'MISSING_ITEMS')])).toBe('no torch or lamp');
    expect(reason([order('INSPECT_LOCK_TORCH', 'MISSING_ITEMS'), order('INSPECT_LOCK_LAMP', 'MISSING_ITEMS')]))
      .toBe('too dark: needs a torch or a lamp');
    expect(reason([order('PLACE_TORCH', 'MISSING_ITEMS'), order('PLACE_LAMP', 'EVENT_CAPACITY')])).toBe('too many tasks');
  });

  it('BZ-3012: the room page has one button per action, and the Light dropdown picks the order that is sent', async () => {
    const fetchFn = show('/bz/bz-1/rooms/0', view([...EXITS, ...PLACE]));
    const list = await screen.findByRole('list', { name: 'Room 0 actions' });
    await vi.waitFor(() =>
      expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual(['Investigate exits', 'Place light']));
    fireEvent.click(within(list).getByRole('button', { name: 'Place light' }));
    const form = screen.getByRole('form', { name: 'Place light form' });
    expect(optionsOf(lightSelect(form))).toEqual([['TORCH', 'Torch (5 free)', false], ['LAMP', 'Lamp (1 free)', false]]);
    expect(lightSelect(form).value).toBe('TORCH');
    expect(form.textContent).not.toContain('Uses:');
    fireEvent.change(lightSelect(form), { target: { value: 'LAMP' } });
    expect(await sentOrder(form, fetchFn)).toBe('PLACE_LAMP');
  });

  it('BZ-3012: the dropdown starts on the first light that can be used and disables the other', async () => {
    const fetchFn = show('/bz/bz-1/rooms/0', view([order('INVESTIGATE_EXITS_TORCH', 'MISSING_ITEMS'), order('INVESTIGATE_EXITS_LAMP')]));
    fireEvent.click(await screen.findByRole('button', { name: 'Investigate exits' }));
    const form = screen.getByRole('form', { name: 'Investigate exits form' });
    expect(lightSelect(form).value).toBe('LAMP');
    expect(optionsOf(lightSelect(form)).map((o) => o[2])).toEqual([true, false]);
    expect(await sentOrder(form, fetchFn)).toBe('INVESTIGATE_EXITS_LAMP');
  });

  it('BZ-3012: Inspect lock on an object in a dark room has the dropdown too', async () => {
    const dark = view([]);
    dark.objects = [{ id: 4, kind: 'CHEST', room: 0, location: 'IN_ROOM', traits: ['LOCKED'], knowledge: [], offered: [],
      orders: [order('INSPECT_LOCK_TORCH'), order('INSPECT_LOCK_LAMP')] }] as any;
    const fetchFn = show('/bz/bz-1/rooms/0', dark);
    fireEvent.click(await screen.findByRole('button', { name: 'Inspect lock' }));
    const form = screen.getByRole('form', { name: 'Inspect lock form' });
    expect(await sentOrder(form, fetchFn)).toBe('INSPECT_LOCK_TORCH');
  });

  it('BZ-3013: the match page has one Investigate exits button with the dropdown', async () => {
    const fetchFn = show('/bz/bz-1', view(EXITS));
    fireEvent.click(await screen.findByRole('button', { name: 'Investigate exits' }));
    const form = screen.getByRole('form', { name: 'Investigate exits form' });
    fireEvent.change(lightSelect(form), { target: { value: 'LAMP' } });
    expect(await sentOrder(form, fetchFn)).toBe('INVESTIGATE_EXITS_LAMP');
  });

  it('BZ-3013: a hidden dark room offers Investigate with the dropdown', async () => {
    show('/bz/bz-1', view([order('INVESTIGATE_TORCH'), order('INVESTIGATE_LAMP')], { hidden: true, kind: null, lock: null, depot: null }));
    fireEvent.click(await screen.findByRole('button', { name: 'Investigate' }));
    expect(lightSelect(screen.getByRole('form', { name: 'Investigate form' })).value).toBe('TORCH');
  });

  it('BZ-3013: a bright room has no Light dropdown', async () => {
    show('/bz/bz-1', view([order('INVESTIGATE_EXITS')]));
    fireEvent.click(await screen.findByRole('button', { name: 'Investigate exits' }));
    expect(within(screen.getByRole('form', { name: 'Investigate exits form' })).queryByRole('combobox', { name: 'Light' })).toBeNull();
  });

  // BZ-3020 tests
  it('BZ-3020: Light label is present when action has light order and wraps the select', async () => {
    const fetchFn = show('/bz/bz-1/rooms/0', view([...PLACE]));
    fireEvent.click(await screen.findByRole('button', { name: 'Place light' }));
    const form = screen.getByRole('form', { name: 'Place light form' });
    
    // Verify that a <label> with the exact text "Light" is present and wraps the <select>
    // Note: getByLabelText returns the input element, not the label itself
    const select = within(form).getByRole('combobox', { name: 'Light' });
    const parentLabel = select.parentElement;
    expect(parentLabel?.tagName).toBe('LABEL');
    expect(parentLabel?.textContent).toContain('Light');
  });

  it('BZ-3020: Light label is not present when action has no light order', async () => {
    show('/bz/bz-1/rooms/0', view([order('INVESTIGATE_EXITS')]));
    fireEvent.click(await screen.findByRole('button', { name: 'Investigate exits' }));
    const form = screen.getByRole('form', { name: 'Investigate exits form' });
    
    // Verify that the label is absent when no light order exists
    expect(within(form).queryByRole('combobox', { name: 'Light' })).toBeNull();
  });

  it('BZ-3021: Start button behavior with light orders', async () => {
    // Import ActionForm from '../../belzoni/ActionForm'
    // Render <ActionForm> by itself (ruleset RULESET, view view([]), targetKind "ROOM", targetId 0, onStarted and onClose vi.fn(), submit a vi.fn that resolves to { status: 200, body: {} }) with action groupActions(RULESET, PLACE)[0]
    // Then check, in this order: 
    // (1) Start is disabled while no pillager is picked;
    // (2) after 'Slot 1' is changed to LABORER, Start is enabled;
    // (3) after `rerender` of the same element with action groupActions(RULESET, [order('PLACE_TORCH', 'MISSING_ITEMS'), order('PLACE_LAMP')])[0], the Light select still has the value TORCH and Start is disabled;
    // (4) after the Light select is changed to LAMP, Start is enabled;
    // (5) after Start is clicked, submit was called once with an object whose work_order is 'PLACE_LAMP'
    
    const onStarted = vi.fn();
    const onClose = vi.fn();
    const submit = vi.fn().mockResolvedValue({ status: 200, body: {} });
    
    // Render ActionForm directly with the PLACE action
    const { rerender } = render(
      <MemoryRouter>
        <AuthProvider>
          <ActionForm 
            ruleset={RULESET}
            view={view([])}
            action={groupActions(RULESET, PLACE)[0]}
            targetKind="ROOM"
            targetId={0}
            submit={submit}
            onStarted={onStarted}
            onClose={onClose}
          />
        </AuthProvider>
      </MemoryRouter>
    );
    
    // (1) Start is disabled while no pillager is picked
    const startButton = screen.getByRole('button', { name: 'Start' }) as HTMLButtonElement;
    expect(startButton.disabled).toBe(true);
    
    // (2) after 'Slot 1' is changed to LABORER, Start is enabled
    fireEvent.change(screen.getByRole('combobox', { name: 'Slot 1' }), { target: { value: 'LABORER' } });
    expect(startButton.disabled).toBe(false);
    
    // (3) after `rerender` of the same element with action groupActions(RULESET, [order('PLACE_TORCH', 'MISSING_ITEMS'), order('PLACE_LAMP')])[0], 
    // the Light select still has the value TORCH and Start is disabled
    const newAction = groupActions(RULESET, [order('PLACE_TORCH', 'MISSING_ITEMS'), order('PLACE_LAMP')])[0];
    rerender(
      <MemoryRouter>
        <AuthProvider>
          <ActionForm 
            ruleset={RULESET}
            view={view([])}
            action={newAction}
            targetKind="ROOM"
            targetId={0}
            submit={submit}
            onStarted={onStarted}
            onClose={onClose}
          />
        </AuthProvider>
      </MemoryRouter>
    );
    
    const lightSelect = screen.getByRole('combobox', { name: 'Light' }) as HTMLSelectElement;
    expect(lightSelect.value).toBe('TORCH');
    expect(startButton.disabled).toBe(true);
    
    // (4) after the Light select is changed to LAMP, Start is enabled
    fireEvent.change(lightSelect, { target: { value: 'LAMP' } });
    expect(startButton.disabled).toBe(false);
    
    // (5) after Start is clicked, submit was called once with an object whose work_order is 'PLACE_LAMP'
    fireEvent.click(startButton);
    await vi.waitFor(() => {
      expect(submit).toHaveBeenCalledTimes(1);
      const call = submit.mock.calls[0];
      expect(call[0]).toMatchObject({ 
        type: "start_event",
        work_order: "PLACE_LAMP",
        target: { kind: "ROOM", id: 0 },
        worker_counts: { LABORER: 1 }
      });
    });
  });
});
