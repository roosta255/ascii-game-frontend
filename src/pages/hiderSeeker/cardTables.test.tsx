// @vitest-environment jsdom
import { screen, cleanup } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, HIDER_VIEW_WITH_INTRANET } from './testSupport';

// Milestone 53: every hider-seeker table draws each row as the puzzle-dungeon
// lobby's match card: a 1px #444 border, 4px corners, 0.75rem padding.
const MODIFIER = { id: 0, title: 'Rush Hour', enabled: true, trigger: 'Every 5 times a tick passes.',
  effects: [{ text: 'Increase USERS by 5.', value: 5, stacks: 1 }], progress: 3, interval: 5, activations: 1 };

const LOBBY_MATCH = { ...MATCH, phase: 'LOBBY', intranet: 'RANDOM',
  hiders: [{ hider_id: 0, account: 'alice' }, { hider_id: 1, account: null }] };

const PAGES = ['/hs/m1/player', '/hs/m1/team', '/hs/m1/goals', '/hs/m1/goals/0', '/hs/m1/rack',
  '/hs/m1/servers/1', '/hs/m1/servers/1/actions', '/hs/m1/modifiers'];

function expectCard(element: HTMLElement) {
  expect(element.style.border).toBe('1px solid rgb(68, 68, 68)'); // #444
  expect(element.style.borderRadius).toBe('4px');
  expect(element.style.padding).toBe('0.75rem');
}

describe('Milestone 53: table rows are cards', () => {
  it.each(PAGES)('every row of the table on %s is a card', async (path) => {
    stubFetch({ '/views/hider/latest': { ...HIDER_VIEW, modifiers: [MODIFIER], modifier_chain_overflows: 0 }, '/matches/m1': MATCH });
    renderAt('alice', path);
    await screen.findByRole('list', { name: 'Event log' });
    const table = await screen.findByRole('table');
    expect(table.style.display).toBe('block');
    const bodyRows = Array.from(table.querySelectorAll('tbody > tr')) as HTMLElement[];
    expect(bodyRows.length).toBeGreaterThan(0);
    for (const row of bodyRows) {
      expectCard(row);
      for (const cell of Array.from(row.children) as HTMLElement[]) {
        expect(cell.style.display).toBe('block'); // one line per column, inside the card
      }
    }
    const headRows = Array.from(table.querySelectorAll('thead > tr')) as HTMLElement[];
    for (const row of headRows) {
      expect(row.style.border).toBe(''); // the column names are a plain line, not a card
    }
    cleanup();
  });

  it('the Intranet page functor cards are cards too (a selected one keeps its blue border)', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW_WITH_INTRANET, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/^Functors \(/);
    const cards = Array.from(document.querySelectorAll('[id^="functor-card-"]')) as HTMLElement[];
    expect(cards.length).toBeGreaterThan(0);
    cards.forEach(expectCard);
  });

  it('the Intranet page metric rows are cards too', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW_WITH_INTRANET, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText(/^Functors \(/);
    const metrics = (Array.from(document.querySelectorAll('button[aria-pressed]')) as HTMLElement[])
      .filter((button) => button.textContent!.includes('Fed by:'));
    expect(metrics.length).toBeGreaterThan(0);
    metrics.forEach(expectCard);
  });

  it('the match lobby hider rows are cards', async () => {
    stubFetch({ '/matches/m1': LOBBY_MATCH, '/intranets': { intranets: [] } });
    renderAt('alice', '/hs/m1');
    const row = await screen.findByText('Hider 0: alice');
    expect(row.tagName).toBe('LI');
    expectCard(row);
    const rows = Array.from(row.parentElement!.children) as HTMLElement[];
    expect(rows.length).toBe(2);
    rows.forEach(expectCard);
  });
});
