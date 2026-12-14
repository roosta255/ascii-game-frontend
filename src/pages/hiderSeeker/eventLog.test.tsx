// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';
import { eventLogLines } from '../../hiderSeeker/eventLog';

// Milestone 51: the header is a five-line event log, newest first.
const TEAM_MOVES = [
  { tick: 0, revision: 4, hider_id: 0, move: 'CONNECT', server_id: 1, goal_id: null },
  { tick: 0, revision: 5, hider_id: 1, move: 'CONNECT', server_id: 0, goal_id: null },
  { tick: 12, revision: 11, hider_id: 1, move: 'PAY_GOAL', server_id: null, goal_id: 1 },
];

function logLines(): string[] {
  const log = screen.getByRole('list', { name: 'Event log' });
  return Array.from(log.querySelectorAll('li')).map((li) => li.textContent ?? '');
}

describe('event log header', () => {
  it('a hider sees the newest five team moves and events, newest at the top', async () => {
    stubFetch({ '/views/hider/latest': { ...HIDER_VIEW, team_moves: TEAM_MOVES }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    await screen.findByText('T12 Hider 1: Pay goal #1');
    expect(logLines()).toEqual([
      'T12 Hider 1: Pay goal #1',
      'T11 Seeker probed server 0, miss',
      'T0 Hider 1: Connect S0',
      'T0 You: Connect S1',
      'T0 Server added',
    ]);
  });

  it('the old status lines are gone', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    await screen.findByRole('list', { name: 'Event log' });
    for (const text of [/^T17 — /, /^AP: /, /^Connections: /, /^LOA: /, /^Connected: /]) {
      expect(screen.queryByText(text)).toBeNull();
    }
  });

  it('always five lines, blank until there are enough events', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    await screen.findByText('T11 Seeker probed server 0, miss');
    expect(logLines()).toEqual(['T11 Seeker probed server 0, miss', 'T0 Server added', ' ', ' ', ' ']);
  });

  it('a spectator sees the public events, and no Watching line', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1');
    await screen.findByText('T11 Seeker probed server 0, miss');
    expect(logLines().slice(0, 2)).toEqual(['T11 Seeker probed server 0, miss', 'T0 Server added']);
    expect(screen.queryByText('Watching')).toBeNull();
  });

  it('has a fixed height of five one-line rows', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    const log = await screen.findByRole('list', { name: 'Event log' });
    expect(log.style.height).toBe('6.25em');
    expect(log.style.overflow).toBe('hidden');
    for (const li of Array.from(log.querySelectorAll('li'))) {
      expect(li.style.height).toBe('1.25em');
      expect(li.style.whiteSpace).toBe('nowrap');
    }
  });

  it('the page is at most a phone screen wide', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    const log = await screen.findByRole('list', { name: 'Event log' });
    const page = log.parentElement as HTMLElement;
    expect(page.style.maxWidth).toBe('360px');
    expect(log.style.width).toBe('100%');
  });
});

describe('eventLogLines', () => {
  it('keeps only the newest five, and puts a move below the events it caused', () => {
    const view = {
      events: [{ type: 'SERVER_ADDED', tick: 3, revision: 9 }],
      team_moves: [
        { tick: 1, revision: 6, hider_id: 2, move: 'CONNECT', server_id: 2, goal_id: null },
        { tick: 1, revision: 7, hider_id: 2, move: 'DISCONNECT', server_id: 2, goal_id: null },
        { tick: 2, revision: 8, hider_id: 0, move: 'BOOST_CPU', server_id: 1, goal_id: null },
        { tick: 3, revision: 9, hider_id: 0, move: 'ADD_SERVER', server_id: null, goal_id: null },
        { tick: 4, revision: 10, hider_id: 2, move: 'REMOVE_SERVER', server_id: 3, goal_id: null },
      ],
    };
    expect(eventLogLines(view, 0)).toEqual([
      'T4 Hider 2: Remove server S3',
      'T3 Server added',
      'T3 You: Add server',
      'T2 You: Boost CPU S1',
      'T1 Hider 2: Disconnect S2',
    ]);
  });

  it('a spectator has no You', () => {
    const view = { events: [], team_moves: [{ tick: 1, revision: 6, hider_id: 0, move: 'CONNECT', server_id: 2, goal_id: null }] };
    expect(eventLogLines(view, null)).toEqual(['T1 Hider 0: Connect S2']);
  });
});
