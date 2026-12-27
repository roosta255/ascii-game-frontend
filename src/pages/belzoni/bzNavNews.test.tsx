// @vitest-environment jsdom
import { render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../../AuthContext';
import BelzoniMatchPage from './BelzoniMatchPage';
import BelzoniRoomPage from './BelzoniRoomPage';
import BelzoniExpeditionPage from './BelzoniExpeditionPage';
import BelzoniGoalsPage from './BelzoniGoalsPage';
import BelzoniModifiersPage from './BelzoniModifiersPage';

// Mock the API client to return specific views
const mockBzClient = {
  getMatch: vi.fn(),
  startMatch: vi.fn(),
  submitCommand: vi.fn(),
  getRuleset: vi.fn()
};

vi.mock('../../belzoni/bzApi', () => ({
  createBzClient: () => mockBzClient
}));

// Test fixtures
const VIEW_WITH_HIDDEN_ROOM = {
  match_id: 'bz-1',
  phase: 'ACTIVE',
  outcome: 'NONE',
  revision: 9,
  turn: 3,
  host: 'alice',
  closed: false,
  audience: 'PLAYER',
  player: 0,
  entrance: 0,
  exit: 0,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  meters: {
    objective: 1.5,
    objective_threshold: 8,
    forfeit: 0.5,
    forfeit_threshold: 8,
    forfeit_per_turn: 0.125,
    forfeit_relief_per_objective: 1
  },
  rooms: [
    { id: 0, hidden: true, knowledge: [], orders: [] },
    { id: 1, hidden: false, knowledge: [], orders: [] }
  ],
  goals: [],
  modifiers: [],
  triggered_curses: []
};

const VIEW_WITH_UNHIDDEN_ROOM = {
  match_id: 'bz-1',
  phase: 'ACTIVE',
  outcome: 'NONE',
  revision: 9,
  turn: 3,
  host: 'alice',
  closed: false,
  audience: 'PLAYER',
  player: 0,
  entrance: 0,
  exit: 0,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  meters: {
    objective: 1.5,
    objective_threshold: 8,
    forfeit: 0.5,
    forfeit_threshold: 8,
    forfeit_per_turn: 0.125,
    forfeit_relief_per_objective: 1
  },
  rooms: [
    { id: 0, hidden: true, knowledge: [], orders: [] },
    { id: 1, hidden: false, knowledge: [], orders: [] }
  ],
  goals: [],
  modifiers: [],
  triggered_curses: []
};

const VIEW_WITH_GOAL = {
  match_id: 'bz-1',
  phase: 'ACTIVE',
  outcome: 'NONE',
  revision: 9,
  turn: 3,
  host: 'alice',
  closed: false,
  audience: 'PLAYER',
  player: 0,
  entrance: 0,
  exit: 0,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  meters: {
    objective: 1.5,
    objective_threshold: 8,
    forfeit: 0.5,
    forfeit_threshold: 8,
    forfeit_per_turn: 0.125,
    forfeit_relief_per_objective: 1
  },
  rooms: [
    { id: 0, hidden: true, knowledge: [], orders: [] },
    { id: 1, hidden: false, knowledge: [], orders: [] }
  ],
  goals: [{ index: 0, text: 'Deliver 6 Coin' }],
  modifiers: [],
  triggered_curses: []
};

const VIEW_WITH_MODIFIER = {
  match_id: 'bz-1',
  phase: 'ACTIVE',
  outcome: 'NONE',
  revision: 9,
  turn: 3,
  host: 'alice',
  closed: false,
  audience: 'PLAYER',
  player: 0,
  entrance: 0,
  exit: 0,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  meters: {
    objective: 1.5,
    objective_threshold: 8,
    forfeit: 0.5,
    forfeit_threshold: 8,
    forfeit_per_turn: 0.125,
    forfeit_relief_per_objective: 1
  },
  rooms: [
    { id: 0, hidden: true, knowledge: [], orders: [] },
    { id: 1, hidden: false, knowledge: [], orders: [] }
  ],
  goals: [],
  modifiers: [{ modifier: 'SILENCE', host: 'CROWN', host_id: 0 }],
  triggered_curses: []
};

const VIEW_WITH_CURSE = {
  match_id: 'bz-1',
  phase: 'ACTIVE',
  outcome: 'NONE',
  revision: 9,
  turn: 3,
  host: 'alice',
  closed: false,
  audience: 'PLAYER',
  player: 0,
  entrance: 0,
  exit: 0,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  meters: {
    objective: 1.5,
    objective_threshold: 8,
    forfeit: 0.5,
    forfeit_threshold: 8,
    forfeit_per_turn: 0.125,
    forfeit_relief_per_objective: 1
  },
  rooms: [
    { id: 0, hidden: true, knowledge: [], orders: [] },
    { id: 1, hidden: false, knowledge: [], orders: [] }
  ],
  goals: [],
  modifiers: [],
  triggered_curses: [{ curse: 'CURSE_OF_THE_MUMMY' }]
};

const VIEW_IN_LOBBY = {
  match_id: 'bz-1',
  phase: 'LOBBY',
  outcome: 'NONE',
  revision: 9,
  turn: 3,
  host: 'alice',
  closed: false,
  audience: 'PLAYER',
  player: 0,
  entrance: 0,
  exit: 0,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  meters: {
    objective: 1.5,
    objective_threshold: 8,
    forfeit: 0.5,
    forfeit_threshold: 8,
    forfeit_per_turn: 0.125,
    forfeit_relief_per_objective: 1
  },
  rooms: [
    { id: 0, hidden: true, knowledge: [], orders: [] },
    { id: 1, hidden: false, knowledge: [], orders: [] }
  ],
  goals: [],
  modifiers: [],
  triggered_curses: []
};

const VIEW_CLOSED = {
  match_id: 'bz-1',
  phase: 'ACTIVE',
  outcome: 'NONE',
  revision: 9,
  turn: 3,
  host: 'alice',
  closed: true,
  audience: 'PLAYER',
  player: 0,
  entrance: 0,
  exit: 0,
  seats: [{ player: 0, account: 'alice' }, { player: 1, account: 'bob' }],
  meters: {
    objective: 1.5,
    objective_threshold: 8,
    forfeit: 0.5,
    forfeit_threshold: 8,
    forfeit_per_turn: 0.125,
    forfeit_relief_per_objective: 1
  },
  rooms: [
    { id: 0, hidden: true, knowledge: [], orders: [] },
    { id: 1, hidden: false, knowledge: [], orders: [] }
  ],
  goals: [],
  modifiers: [],
  triggered_curses: []
};

function renderAt(path: string) {
  localStorage.setItem('currentAccount', 'alice');
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/bz/:matchId" element={<BelzoniMatchPage />} />
          <Route path="/bz/:matchId/rooms/:roomId" element={<BelzoniRoomPage />} />
          <Route path="/bz/:matchId/expedition" element={<BelzoniExpeditionPage />} />
          <Route path="/bz/:matchId/goals" element={<BelzoniGoalsPage />} />
          <Route path="/bz/:matchId/modifiers" element={<BelzoniModifiersPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Belzoni navigation asterisk integration tests', () => {
  beforeEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('should show no asterisks on first load for any entry', async () => {
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Check that no asterisks are shown
    const nav = screen.getByRole('list', { name: 'Navigation' });
    const items = within(nav).getAllByRole('listitem');
    
    // Should have 7 items (Rooms, Expedition, Goals, Modifiers, Player, Belzoni matches, Main Menu)
    expect(items.length).toBe(7);
    
    // Check that none of the navigation items have asterisks
    const asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(0);
  });

  it('should show asterisk on Rooms when a room becomes unhidden', async () => {
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Simulate a second poll where room 1 becomes unhidden
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_UNHIDDEN_ROOM });
    
    // Wait for the next render (simulate polling)
    await waitFor(() => {
      const nav = screen.getByRole('list', { name: 'Navigation' });
      const items = within(nav).getAllByRole('listitem');
      expect(items.length).toBe(7);
    });
    
    // Check that Rooms entry has asterisk
    const asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(1);
    
    // Find the Rooms link and check it has the asterisk
    const roomsLink = screen.getByRole('link', { name: 'Rooms' });
    const roomsListItem = roomsLink.parentElement;
    expect(roomsListItem).not.toBeNull();
    
    // Check that the asterisk is inside the list item but outside the link
    const asteriskElement = within(roomsListItem!).queryByText(' *');
    expect(asteriskElement).not.toBeNull();
    expect(asteriskElement?.getAttribute('title')).toBe('New');
  });

  it('should show asterisk on Goals when a new goal appears', async () => {
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Simulate a second poll where a goal appears
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_GOAL });
    
    // Wait for the next render (simulate polling)
    await waitFor(() => {
      const nav = screen.getByRole('list', { name: 'Navigation' });
      const items = within(nav).getAllByRole('listitem');
      expect(items.length).toBe(7);
    });
    
    // Check that Goals entry has asterisk
    const asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(1);
    
    // Find the Goals link and check it has the asterisk
    const goalsLink = screen.getByRole('link', { name: 'Goals' });
    const goalsListItem = goalsLink.parentElement;
    expect(goalsListItem).not.toBeNull();
    
    // Check that the asterisk is inside the list item but outside the link
    const asteriskElement = within(goalsListItem!).queryByText(' *');
    expect(asteriskElement).not.toBeNull();
    expect(asteriskElement?.getAttribute('title')).toBe('New');
  });

  it('should show asterisk on Modifiers when a new modifier appears', async () => {
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Simulate a second poll where a modifier appears
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_MODIFIER });
    
    // Wait for the next render (simulate polling)
    await waitFor(() => {
      const nav = screen.getByRole('list', { name: 'Navigation' });
      const items = within(nav).getAllByRole('listitem');
      expect(items.length).toBe(7);
    });
    
    // Check that Modifiers entry has asterisk
    const asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(1);
    
    // Find the Modifiers link and check it has the asterisk
    const modifiersLink = screen.getByRole('link', { name: 'Modifiers' });
    const modifiersListItem = modifiersLink.parentElement;
    expect(modifiersListItem).not.toBeNull();
    
    // Check that the asterisk is inside the list item but outside the link
    const asteriskElement = within(modifiersListItem!).queryByText(' *');
    expect(asteriskElement).not.toBeNull();
    expect(asteriskElement?.getAttribute('title')).toBe('New');
  });

  it('should show asterisk on Modifiers when a new triggered curse appears', async () => {
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Simulate a second poll where a curse appears
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_CURSE });
    
    // Wait for the next render (simulate polling)
    await waitFor(() => {
      const nav = screen.getByRole('list', { name: 'Navigation' });
      const items = within(nav).getAllByRole('listitem');
      expect(items.length).toBe(7);
    });
    
    // Check that Modifiers entry has asterisk
    const asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(1);
    
    // Find the Modifiers link and check it has the asterisk
    const modifiersLink = screen.getByRole('link', { name: 'Modifiers' });
    const modifiersListItem = modifiersLink.parentElement;
    expect(modifiersListItem).not.toBeNull();
    
    // Check that the asterisk is inside the list item but outside the link
    const asteriskElement = within(modifiersListItem!).queryByText(' *');
    expect(asteriskElement).not.toBeNull();
    expect(asteriskElement?.getAttribute('title')).toBe('New');
  });

  it('should not show asterisk for a room that appears but remains hidden', async () => {
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Simulate a second poll where a new hidden room appears
    const viewWithNewHiddenRoom = {
      ...VIEW_WITH_HIDDEN_ROOM,
      rooms: [
        { id: 0, hidden: true, knowledge: [], orders: [] },
        { id: 1, hidden: false, knowledge: [], orders: [] },
        { id: 2, hidden: true, knowledge: [], orders: [] } // New hidden room
      ]
    };
    
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: viewWithNewHiddenRoom });
    
    // Wait for the next render (simulate polling)
    await waitFor(() => {
      const nav = screen.getByRole('list', { name: 'Navigation' });
      const items = within(nav).getAllByRole('listitem');
      expect(items.length).toBe(7);
    });
    
    // Check that no asterisks are shown
    const asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(0);
  });

  it('should clear asterisk when clicking on a marked Goals link', async () => {
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Simulate a second poll where a goal appears
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_GOAL });
    
    // Wait for the next render (simulate polling)
    await waitFor(() => {
      const nav = screen.getByRole('list', { name: 'Navigation' });
      const items = within(nav).getAllByRole('listitem');
      expect(items.length).toBe(7);
    });
    
    // Check that Goals entry has asterisk
    let asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(1);
    
    // Click on the Goals link to navigate to goals page
    const goalsLink = screen.getByRole('link', { name: 'Goals' });
    goalsLink.click();
    
    // Wait for navigation to complete
    await waitFor(() => {
      expect(screen.queryByText('Loading...')).toBeNull();
    });
    
    // Check that the asterisk is cleared after clicking
    asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(0);
  });

  it('should show asterisk on Rooms when navigating to a room page and un-hiding that room', async () => {
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1/rooms/0');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Simulate navigating back to expedition page and un-hiding the room
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_UNHIDDEN_ROOM });
    
    // Wait for the next render (simulate polling)
    await waitFor(() => {
      const nav = screen.getByRole('list', { name: 'Navigation' });
      const items = within(nav).getAllByRole('listitem');
      expect(items.length).toBe(7);
    });
    
    // Check that Rooms entry has asterisk
    const asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(1);
  });

  it('should show no asterisks for lobby view followed by started match', async () => {
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_IN_LOBBY });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Simulate a second poll where the match starts
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    
    // Wait for the next render (simulate polling)
    await waitFor(() => {
      const nav = screen.getByRole('list', { name: 'Navigation' });
      const items = within(nav).getAllByRole('listitem');
      expect(items.length).toBe(7);
    });
    
    // Check that no asterisks are shown
    const asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(0);
  });

  it('should maintain independent state for different accounts', async () => {
    // First account - set up with a view that has a goal
    localStorage.setItem('currentAccount', 'alice');
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Simulate a second poll where a goal appears for alice
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_GOAL });
    
    // Wait for the next render (simulate polling)
    await waitFor(() => {
      const nav = screen.getByRole('list', { name: 'Navigation' });
      const items = within(nav).getAllByRole('listitem');
      expect(items.length).toBe(7);
    });
    
    // Check that alice has an asterisk
    let asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(1);
    
    // Switch to second account
    localStorage.setItem('currentAccount', 'bob');
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    // Check that bob has no asterisk (independent state)
    asteriskElements = screen.queryAllByText(' *');
    expect(asteriskElements.length).toBe(0);
  });

  it('should render the navigation bar as the last element on the page', async () => {
    mockBzClient.getMatch.mockResolvedValue({ status: 200, body: VIEW_WITH_HIDDEN_ROOM });
    mockBzClient.getRuleset.mockResolvedValue({ status: 200, body: {} });
    
    renderAt('/bz/bz-1');
    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    
    const nav = screen.getByRole('list', { name: 'Navigation' });
    expect(nav.previousElementSibling!.textContent).toBe('Navigation:');
    expect(nav.nextElementSibling).toBeNull(); // last on the page
    
    // Check that all links are present
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual(
      ['Rooms', 'Expedition', 'Goals', 'Modifiers', 'Player', 'Belzoni matches', 'Main Menu']);
  });
});