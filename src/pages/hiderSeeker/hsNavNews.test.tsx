// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { HIDER_VIEW, MATCH, PUBLIC_VIEW, renderAt, stubFetch } from './testSupport';

const modifier = (id: number, enabled: boolean) => ({ id, name: `m${id}`, title: `Modifier ${id}`, enabled,
  trigger: 'Every 5 times a tick passes.', interval: 5, progress: 0, activations: 0, effects: [] });
const VIEW = { ...HIDER_VIEW, modifiers: [modifier(0, true), modifier(1, false)] };
const SPECTATED = { ...PUBLIC_VIEW, modifiers: VIEW.modifiers };
const server = (id: number) => ({ ...HIDER_VIEW.servers[2], server_id: id });
const goal0 = (change: object) => ({ goals: VIEW.goals.map((g) => (g.goal_id === 0 ? { ...g, ...change } : g)) });
const NEW_SERVER = { servers: [...VIEW.servers, server(5)] };
const NEW_MODIFIER = { modifiers: [...VIEW.modifiers, modifier(2, false)] };
const NO_SERVER_3 = { servers: VIEW.servers.filter((s) => s.server_id !== 3) };

const serve = (view: object) =>
  stubFetch({ '/views/hider/latest': view, '/views/public/latest': view, '/matches/': MATCH });
const link = (name: string) => screen.getByRole('link', { name });
const menuLoaded = () => screen.findByRole('link', { name: 'Modifiers' });
const marked = () => Array.from(link('Modifiers').closest('ul')!.children)
  .map((item) => item.textContent!).filter((text) => text.includes('*'));

// Opens the page with the view the server gives now, and says what is marked.
async function open(path: string, view: object, account = 'alice') {
  cleanup();
  serve(view);
  renderAt(account, path);
  await menuLoaded();
  return marked();
}

describe('Hider-Seeker navigation asterisks (milestone 62c)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-998: the first load has no asterisk', async () => {
    expect(await open('/hs/m1/team', VIEW)).toEqual([]);
  });

  it.each([
    ['a server in an empty slot', NEW_SERVER, ['Rack *']],
    ['a goal that is ready', goal0({ ready: true }), ['Goals *']],
    ['a new open goal', { goals: [...VIEW.goals, { ...VIEW.goals[0], goal_id: 3 }] }, ['Goals *']],
    ['a new modifier', NEW_MODIFIER, ['Modifiers *']],
    ['a modifier that is enabled', { modifiers: [modifier(0, true), modifier(1, true)] }, ['Modifiers *']],
    ['a completed goal', goal0({ status: 'COMPLETED' }), []],
    ['a removed server', NO_SERVER_3, []],
  ])('FE-996: %s marks its entry only', async (_what, change, expected) => {
    await open('/hs/m1/team', VIEW);
    expect(await open('/hs/m1/team', { ...VIEW, ...change })).toEqual(expected);
  });

  it('FE-996: the asterisk comes with a poll and stays over the next one', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await open('/hs/m1/team', VIEW);
    serve({ ...VIEW, ...NEW_SERVER });
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(marked()).toEqual(['Rack *']);
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(marked()).toEqual(['Rack *']);
  });

  it('FE-996: the asterisk is outside the link and has the title New', async () => {
    await open('/hs/m1/team', VIEW);
    await open('/hs/m1/team', { ...VIEW, ...NEW_SERVER });
    expect(link('Rack').textContent).toBe('Rack');
    const asterisk = screen.getByTitle('New');
    expect(asterisk.textContent).toBe(' *');
    expect(link('Rack').nextElementSibling).toBe(asterisk);
  });

  it('FE-996: a goal that is ready again is not new again', async () => {
    await open('/hs/m1/team', VIEW);
    await open('/hs/m1/goals', { ...VIEW, ...goal0({ ready: true }) });
    expect(await open('/hs/m1/team', { ...VIEW, ...goal0({ ready: false }) })).toEqual([]);
    expect(await open('/hs/m1/team', { ...VIEW, ...goal0({ ready: true }) })).toEqual([]);
  });

  it('FE-996: a server built again in the slot of a removed one is new', async () => {
    await open('/hs/m1/team', VIEW);
    expect(await open('/hs/m1/team', { ...VIEW, ...NO_SERVER_3 })).toEqual([]);
    expect(await open('/hs/m1/team', VIEW)).toEqual(['Rack *']);
  });

  it('FE-996: a spectator gets an asterisk on Modifiers and has no Goals or Rack', async () => {
    await open('/hs/m1/team', SPECTATED, 'dave');
    expect(await open('/hs/m1/team', { ...SPECTATED, ...NEW_SERVER, ...NEW_MODIFIER }, 'dave')).toEqual(['Modifiers *']);
    expect(screen.queryByRole('link', { name: 'Goals' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Rack' })).toBeNull();
  });

  it.each([
    ['Goals', goal0({ ready: true })],
    ['Rack', NEW_SERVER],
    ['Modifiers', NEW_MODIFIER],
  ])('FE-997: opening %s removes its asterisk for good', async (name, change) => {
    await open('/hs/m1/team', VIEW);
    expect(await open('/hs/m1/team', { ...VIEW, ...change })).toEqual([`${name} *`]);
    fireEvent.click(link(name));
    await waitFor(() => expect(marked()).toEqual([]));
    fireEvent.click(link('Team'));
    await menuLoaded();
    expect(marked()).toEqual([]);
  });

  it.each([
    ['/hs/m1/goals/0', goal0({ ready: true }), ['Goals *']],
    ['/hs/m1/servers/5', NEW_SERVER, ['Rack *']],
  ])('FE-997: %s does not open its entry', async (path, change, expected) => {
    await open('/hs/m1/team', VIEW);
    expect(await open(path, { ...VIEW, ...change })).toEqual(expected);
  });

  it('FE-998: each account and match has its own state', async () => {
    const later = { ...VIEW, ...NEW_SERVER };
    await open('/hs/m1/team', VIEW);
    expect(await open('/hs/m1/team', later, 'bob')).toEqual([]);
    expect(await open('/hs/m2/team', later)).toEqual([]);
    expect(await open('/hs/m1/team', later)).toEqual(['Rack *']);
  });
});
