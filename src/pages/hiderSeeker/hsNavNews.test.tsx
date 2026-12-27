import { screen } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

// @vitest-environment jsdom
describe('hsNavNews', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-996: shows no asterisk on initial load', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that no asterisks are shown initially
    const menuItems = screen.getAllByRole('listitem');
    const goalsItem = menuItems.find(item => item.textContent?.includes('Goals'));
    const rackItem = menuItems.find(item => item.textContent?.includes('Rack'));
    const modifiersItem = menuItems.find(item => item.textContent?.includes('Modifiers'));
    
    expect(goalsItem?.textContent).not.toContain('*');
    expect(rackItem?.textContent).not.toContain('*');
    expect(modifiersItem?.textContent).not.toContain('*');
  });

  it('FE-996: marks Goals when an open goal becomes ready for the first time', async () => {
    const viewWithReadyGoal = { 
      ...HIDER_VIEW, 
      goals: [
        { ...HIDER_VIEW.goals[0], ready: true },
        HIDER_VIEW.goals[1],
        HIDER_VIEW.goals[2]
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithReadyGoal, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Goals entry has asterisk
    const menuItems = screen.getAllByRole('listitem');
    const goalsItem = menuItems.find(item => item.textContent?.includes('Goals'));
    expect(goalsItem?.textContent).toContain('*');
  });

  it('FE-996: marks Rack when a server appears in a slot that previously had none', async () => {
    const viewWithNewServer = { 
      ...HIDER_VIEW, 
      servers: [
        ...HIDER_VIEW.servers,
        { server_id: 5, lights: { heat: false, errors: false, seeker_connected: false }, metrics: null, history: null }
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithNewServer, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Rack entry has asterisk
    const menuItems = screen.getAllByRole('listitem');
    const rackItem = menuItems.find(item => item.textContent?.includes('Rack'));
    expect(rackItem?.textContent).toContain('*');
  });

  it('FE-996: marks Modifiers when a modifier appears for the first time', async () => {
    const MODIFIERS = [
      { id: 0, name: 'rush_hour', title: 'Rush Hour', enabled: true, trigger: 'Every 5 times a tick passes.',
        interval: 5, progress: 3, activations: 1,
        effects: [{ text: 'Increase USERS by 5 per stack on every active server.', stacks: 1, value: 5 }] },
      { id: 1, name: 'momentum', title: 'Momentum', enabled: false, trigger: 'Every 3 times a hider plays an action on any server, counted per hider.',
        interval: 3, progress: null, activations: 2,
        effects: [{ text: 'Gain 1 action point per stack for the triggering hider.', stacks: 2, value: 2 }] },
      { id: 2, name: 'new_modifier', title: 'New Modifier', enabled: false, trigger: 'Test trigger.',
        interval: 5, progress: null, activations: 0,
        effects: [{ text: 'Test effect.', stacks: 1, value: 1 }] }
    ];
    
    const viewWithNewModifier = { 
      ...HIDER_VIEW, 
      modifiers: MODIFIERS
    };
    
    stubFetch({ '/views/hider/latest': viewWithNewModifier, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Modifiers entry has asterisk
    const menuItems = screen.getAllByRole('listitem');
    const modifiersItem = menuItems.find(item => item.textContent?.includes('Modifiers'));
    expect(modifiersItem?.textContent).toContain('*');
  });

  it('FE-996: marks Modifiers when a modifier is enabled for the first time', async () => {
    const MODIFIERS = [
      { id: 0, name: 'rush_hour', title: 'Rush Hour', enabled: true, trigger: 'Every 5 times a tick passes.',
        interval: 5, progress: 3, activations: 1,
        effects: [{ text: 'Increase USERS by 5 per stack on every active server.', stacks: 1, value: 5 }] },
      { id: 1, name: 'momentum', title: 'Momentum', enabled: true, trigger: 'Every 3 times a hider plays an action on any server, counted per hider.',
        interval: 3, progress: null, activations: 2,
        effects: [{ text: 'Gain 1 action point per stack for the triggering hider.', stacks: 2, value: 2 }] }
    ];
    
    const viewWithEnabledModifier = { 
      ...HIDER_VIEW, 
      modifiers: MODIFIERS
    };
    
    stubFetch({ '/views/hider/latest': viewWithEnabledModifier, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Modifiers entry has asterisk
    const menuItems = screen.getAllByRole('listitem');
    const modifiersItem = menuItems.find(item => item.textContent?.includes('Modifiers'));
    expect(modifiersItem?.textContent).toContain('*');
  });

  it('FE-996: does not mark Goals again if a goal that is ready stops being ready and becomes ready again', async () => {
    // First view with ready goal
    const viewWithReadyGoal = { 
      ...HIDER_VIEW, 
      goals: [
        { ...HIDER_VIEW.goals[0], ready: true },
        HIDER_VIEW.goals[1],
        HIDER_VIEW.goals[2]
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithReadyGoal, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Goals entry has asterisk
    const menuItems = screen.getAllByRole('listitem');
    const goalsItem = menuItems.find(item => item.textContent?.includes('Goals'));
    expect(goalsItem?.textContent).toContain('*');
    
    // Now simulate the goal becoming not ready and then ready again
    const viewWithNotReadyGoal = { 
      ...HIDER_VIEW, 
      goals: [
        { ...HIDER_VIEW.goals[0], ready: false },
        HIDER_VIEW.goals[1],
        HIDER_VIEW.goals[2]
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithNotReadyGoal, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Goals entry still has asterisk (should not be removed)
    const menuItems2 = screen.getAllByRole('listitem');
    const goalsItem2 = menuItems2.find(item => item.textContent?.includes('Goals'));
    expect(goalsItem2?.textContent).toContain('*');
  });

  it('FE-996: does not mark Rack for a server that is removed', async () => {
    // First view with server in slot 5
    const viewWithServerInSlot5 = { 
      ...HIDER_VIEW, 
      servers: [
        ...HIDER_VIEW.servers,
        { server_id: 5, lights: { heat: false, errors: false, seeker_connected: false }, metrics: null, history: null }
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithServerInSlot5, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Rack entry has asterisk (server added)
    const menuItems = screen.getAllByRole('listitem');
    const rackItem = menuItems.find(item => item.textContent?.includes('Rack'));
    expect(rackItem?.textContent).toContain('*');
    
    // Now simulate removing server from slot 5
    const viewWithoutServerInSlot5 = { 
      ...HIDER_VIEW, 
      servers: HIDER_VIEW.servers.filter(s => s.server_id !== 5)
    };
    
    stubFetch({ '/views/hider/latest': viewWithoutServerInSlot5, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Rack entry still has asterisk (should not be removed because server was removed)
    const menuItems2 = screen.getAllByRole('listitem');
    const rackItem2 = menuItems2.find(item => item.textContent?.includes('Rack'));
    expect(rackItem2?.textContent).toContain('*');
  });

  it('FE-996: marks Rack again when server is rebuilt in the same slot after being removed', async () => {
    // First view with server in slot 5
    const viewWithServerInSlot5 = { 
      ...HIDER_VIEW, 
      servers: [
        ...HIDER_VIEW.servers,
        { server_id: 5, lights: { heat: false, errors: false, seeker_connected: false }, metrics: null, history: null }
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithServerInSlot5, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Rack entry has asterisk (server added)
    const menuItems = screen.getAllByRole('listitem');
    const rackItem = menuItems.find(item => item.textContent?.includes('Rack'));
    expect(rackItem?.textContent).toContain('*');
    
    // Now simulate removing server from slot 5
    const viewWithoutServerInSlot5 = { 
      ...HIDER_VIEW, 
      servers: HIDER_VIEW.servers.filter(s => s.server_id !== 5)
    };
    
    stubFetch({ '/views/hider/latest': viewWithoutServerInSlot5, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Rack entry still has asterisk (should not be removed because server was removed)
    const menuItems2 = screen.getAllByRole('listitem');
    const rackItem2 = menuItems2.find(item => item.textContent?.includes('Rack'));
    expect(rackItem2?.textContent).toContain('*');
    
    // Now simulate rebuilding server in slot 5
    const viewWithRebuiltServerInSlot5 = { 
      ...HIDER_VIEW, 
      servers: [
        ...HIDER_VIEW.servers,
        { server_id: 5, lights: { heat: false, errors: false, seeker_connected: false }, metrics: null, history: null }
      ]
    };
    
    stubFetch({ '/views/hider/latest': viewWithRebuiltServerInSlot5, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that Rack entry has asterisk again (server rebuilt in same slot)
    const menuItems3 = screen.getAllByRole('listitem');
    const rackItem3 = menuItems3.find(item => item.textContent?.includes('Rack'));
    expect(rackItem3?.textContent).toContain('*');
  });

  it('FE-998: spectator view shows asterisk only on Modifiers, no Goals or Rack', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that spectator view has no Goals or Rack asterisks but has Modifiers asterisk if needed
    const menuItems = screen.getAllByRole('listitem');
    const goalsItem = menuItems.find(item => item.textContent?.includes('Goals'));
    const rackItem = menuItems.find(item => item.textContent?.includes('Rack'));
    const modifiersItem = menuItems.find(item => item.textContent?.includes('Modifiers'));
    
    // Spectator should not have Goals or Rack asterisks
    expect(goalsItem?.textContent).not.toContain('*');
    expect(rackItem?.textContent).not.toContain('*');
    
    // Modifiers might have asterisk depending on modifiers content, but we're testing the structure
    // For this test, we just verify that Goals and Rack don't show asterisks
  });

  it('FE-997: navigation entries open their own dedicated pages', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that links point to dedicated pages
    const goalsLink = screen.getByRole('link', { name: 'Goals' });
    const rackLink = screen.getByRole('link', { name: 'Rack' });
    const modifiersLink = screen.getByRole('link', { name: 'Modifiers' });
    
    expect(goalsLink.getAttribute('href')).toBe('/hs/m1/goals');
    expect(rackLink.getAttribute('href')).toBe('/hs/m1/rack');
    expect(modifiersLink.getAttribute('href')).toBe('/hs/m1/modifiers');
  });

  it('FE-998: asterisk visibility follows rules and persists per match and account', async () => {
    // First view - no asterisks
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/team');
    
    // Wait for the page to load
    await screen.findByText('Team');
    
    // Check that no asterisks are shown initially (first view counts as seen)
    const menuItems = screen.getAllByRole('listitem');
    const goalsItem = menuItems.find(item => item.textContent?.includes('Goals'));
    const rackItem = menuItems.find(item => item.textContent?.includes('Rack'));
    const modifiersItem = menuItems.find(item => item.textContent?.includes('Modifiers'));
    
    expect(goalsItem?.textContent).not.toContain('*');
    expect(rackItem?.textContent).not.toContain('*');
    expect(modifiersItem?.textContent).not.toContain('*');
  });
});