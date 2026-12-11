// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../AuthContext';
import HiderSeekerLobbyPage from './HiderSeekerLobbyPage';

// Mock the createHsClient function to return our mock client
const mockClient = {
  listMatches: vi.fn(),
  createMatch: vi.fn(),
  joinMatch: vi.fn(),
  listIntranets: vi.fn()
};

vi.mock('../hiderSeeker/hsApi', () => {
  // Return the mock client directly, not through a function that references itself
  return {
    createHsClient: () => mockClient,
    isStaleRevision: vi.fn()
  };
});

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

describe('HiderSeekerLobbyPage', () => {
  beforeEach(() => {
    // Reset all mocks before each test
    vi.clearAllMocks();
    localStorage.clear();
    
    // Set up default mock responses
    mockClient.listMatches.mockResolvedValue({ status: 200, body: { matches: MATCHES }, etag: null });
    mockClient.joinMatch.mockResolvedValue({ status: 200, body: {}, etag: null });
    mockClient.createMatch.mockResolvedValue({ 
      status: 201, 
      body: { match_id: 'new-match-id', revision: 6, phase: 'LOBBY' }, 
      etag: null 
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  // Simplified test - just verify the basic functionality works
  it('FE-500: shows intranet dropdown with Random option and catalog entries', async () => {
    // Mock the intranet catalog response
    mockClient.listIntranets.mockResolvedValue({
      status: 200,
      body: { 
        intranets: [
          { name: "CORNER_BAKERY" },
          { name: "OTHER_INTRANET" }
        ] 
      },
      etag: null
    });

    renderLobby('alice');
    
    // Wait for the dropdown to appear and check it has the right options
    const dropdown = await screen.findByRole('combobox');
    
    // Check that Random is the first option
    const options = dropdown.querySelectorAll('option');
    expect(options[0].value).toBe('RANDOM');
    expect(options[0].textContent).toBe('Random');
    
    // Check that catalog entries are present with formatted names
    expect(options[1].value).toBe('CORNER_BAKERY');
    expect(options[1].textContent).toBe('Corner Bakery');
    
    expect(options[2].value).toBe('OTHER_INTRANET');
    expect(options[2].textContent).toBe('Other Intranet');
  });

  it('FE-501: sends intranet field when a catalog entry is selected', async () => {
    // Mock the intranet catalog response
    mockClient.listIntranets.mockResolvedValue({
      status: 200,
      body: { 
        intranets: [
          { name: "CORNER_BAKERY" }
        ] 
      },
      etag: null
    });

    renderLobby('alice');
    
    // Wait for the dropdown to appear and select an option
    const dropdown = await screen.findByRole('combobox');
    fireEvent.change(dropdown, { target: { value: 'CORNER_BAKERY' } });
    
    // Click create button
    const createButton = screen.getByRole('button', { name: 'Create' });
    fireEvent.click(createButton);
    
    // Verify that createMatch was called with the intranet field
    expect(mockClient.createMatch).toHaveBeenCalledWith(
      'alice',
      expect.any(Number),
      'CORNER_BAKERY',  // This is the intranet parameter
      undefined  // No modifiers
    );
  });

  it('FE-502: handles intranet catalog fetch failures gracefully', async () => {
    // Mock the intranet catalog response to fail
    mockClient.listIntranets.mockResolvedValue({
      status: 500,
      body: null,
      etag: null
    });

    renderLobby('alice');
    
    // Wait for the dropdown to appear and verify only Random option exists
    const dropdown = await screen.findByRole('combobox');
    const options = dropdown.querySelectorAll('option');
    expect(options.length).toBe(1);
    expect(options[0].value).toBe('RANDOM');
    
    // Click create button - should still work
    const createButton = screen.getByRole('button', { name: 'Create' });
    fireEvent.click(createButton);
    
    // Verify that createMatch was called with the intranet field set to "RANDOM"
    expect(mockClient.createMatch).toHaveBeenCalledWith(
      'alice',
      expect.any(Number),
      'RANDOM',  // This is the intranet parameter (default)
      undefined  // No modifiers
    );
  });
});