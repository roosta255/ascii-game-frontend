// @vitest-environment jsdom
import { screen, within, fireEvent, waitFor } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

// Milestone 34b: the Intranet page shows what the view's `intranet` sends.
const INTRANET = {
  template: 'COMMERCE_CLOUD',
  metrics: [
    { name: 'REVENUE', value: 1, min: 1, max: 8 },
    { name: 'THROUGHPUT', value: 1, min: 1, max: 8 },
  ],
  // Server 1 serves both: ORDER_PROCESSING (2 pips) fits in its 4, so it is
  // ON; PAYMENT_GATEWAY (3 pips) does not fit in the 2 left, so it is OFF.
  functors: [
    { slot: 0, type: 'ORDER_PROCESSING', on: true, pips: 2, server_ids: [1],
      powered_by: [1], required_traits: ['COMPUTE'], restricted_traits: [],
      eligible_server_ids: [0, 1], feeds: ['REVENUE'] },
    { slot: 1, type: 'PAYMENT_GATEWAY', on: false, pips: 3, server_ids: [1],
      powered_by: [], required_traits: ['SECURE'], restricted_traits: ['PUBLIC_FACING'],
      eligible_server_ids: [], feeds: ['THROUGHPUT'] },
  ],
  business_states: ["Customer Crisis", "Rapid Expansion"] // Added for FE-450
};
// The views' servers are 0, 1 and 3.
const SERVER_INTRANET: Record<number, any> = {
  0: { type: 'GENERAL_PURPOSE', traits: [], pips: 3, pips_used: 0, functor_slots: [] },
  1: { type: 'DATABASE', traits: ['COMPUTE', 'FAST_DISK'], pips: 4, pips_used: 2, functor_slots: [0, 1] },
  3: { type: 'DATABASE', traits: ['COMPUTE'], pips: 4, pips_used: 0, functor_slots: [] },
};
const withTypes = (servers: any[]) => servers.map((s: any) => ({ ...s, ...SERVER_INTRANET[s.server_id] }));
const HIDER = { ...HIDER_VIEW, view_version: 14, intranet: INTRANET, servers: withTypes(HIDER_VIEW.servers) };
const PUBLIC = { ...PUBLIC_VIEW, view_version: 14, intranet: INTRANET, servers: withTypes(PUBLIC_VIEW.servers) };

// The card whose first line is exactly `firstLine`.
function cardOf(firstLine: string): HTMLElement {
  // Looking for a button with the text content within a functor card
  const buttons = screen.getAllByText((_, el) => el?.tagName === 'BUTTON' && el.textContent === firstLine);
  if (buttons.length === 0) {
    throw new Error(`no button found with text ${firstLine}`);
  }
  const button = buttons[0];
  // The card is the parent element of the button
  const card = button.parentElement;
  if (!card) throw new Error(`no card for ${firstLine}`);
  return card;
}

// Test fixtures with modifiers for FE-490 and FE-491
const MODIFIERS = [
  { 
    id: 0, 
    name: 'rush_hour', 
    title: 'Rush Hour', 
    enabled: true, 
    trigger: 'Every 5 times a tick passes.',
    interval: 5, progress: 3, activations: 1,
    effects: [{ text: 'Increase USERS by 5 per stack on every active server.', stacks: 1, value: 5 }] 
  },
  { 
    id: 1, 
    name: 'momentum', 
    title: 'Momentum', 
    enabled: false, 
    trigger: 'Every 3 times a hider plays an action on any server, counted per hider.',
    interval: 3, progress: null, activations: 2,
    effects: [{ text: 'Gain 1 action point per stack for the triggering hider.', stacks: 2, value: 2 }] 
  },
  { 
    id: 2, 
    name: 'corner_bakery', 
    title: 'Corner Bakery', 
    enabled: true, 
    trigger: 'When a server is powered by a functor that feeds Revenue.',
    interval: 1, progress: 0, activations: 0,
    effects: [{ text: 'Increase REVENUE by 2 per stack on the server.', stacks: 1, value: 2 }] 
  }
];

const INTRANET_WITH_MODIFIERS = {
  template: 'COMMERCE_CLOUD',
  metrics: [
    { name: 'REVENUE', value: 1, min: 1, max: 8 },
    { name: 'THROUGHPUT', value: 1, min: 1, max: 8 },
  ],
  // Server 1 serves both: ORDER_PROCESSING (2 pips) fits in its 4, so it is
  // ON; PAYMENT_GATEWAY (3 pips) does not fit in the 2 left, so it is OFF.
  functors: [
    { 
      slot: 0, 
      type: 'ORDER_PROCESSING', 
      on: true, 
      pips: 2, 
      server_ids: [1],
      powered_by: [1], 
      required_traits: ['COMPUTE'], 
      restricted_traits: [],
      eligible_server_ids: [0, 1], 
      feeds: ['REVENUE'],
      modifier_ids: ['rush_hour'] // Added for FE-490
    },
    { 
      slot: 1, 
      type: 'PAYMENT_GATEWAY', 
      on: false, 
      pips: 3, 
      server_ids: [1],
      powered_by: [], 
      required_traits: ['SECURE'], 
      restricted_traits: ['PUBLIC_FACING'],
      eligible_server_ids: [], 
      feeds: ['THROUGHPUT'] 
    },
  ],
  business_states: ["Customer Crisis", "Rapid Expansion"], // Added for FE-450
  modifier_ids: ['corner_bakery'] // Added for FE-491
};

const HIDER_WITH_MODIFIERS = { 
  ...HIDER_VIEW, 
  view_version: 14, 
  intranet: INTRANET_WITH_MODIFIERS, 
  modifiers: MODIFIERS,
  servers: withTypes(HIDER_VIEW.servers) 
};

const PUBLIC_WITH_MODIFIERS = { 
  ...PUBLIC_VIEW, 
  view_version: 14, 
  intranet: INTRANET_WITH_MODIFIERS, 
  modifiers: MODIFIERS,
  servers: withTypes(PUBLIC_VIEW.servers) 
};

describe('IntranetPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('FE-413/FE-414: readable names, sections in order, no table', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    expect(screen.queryByRole('table')).toBeNull();
    const headings = screen.getAllByRole('heading').map(h => h.textContent);
    expect(headings).toEqual(['Template: Commerce Cloud', 'Business Metrics', 'Functors (2)']);
    expect(screen.queryByText(/_/)).toBeNull();
  });

  it('FE-415: one line per metric, name left and value/max right with visual indicator', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    const revenue = (await screen.findByText('Revenue')).parentElement as HTMLElement;
    expect(within(revenue).getByText('1 / 8')).toBeTruthy();
    expect(revenue.style.display).toBe('flex');
    expect(revenue.style.justifyContent).toBe('space-between');
    // Check that the visual indicator is present
    const indicator = revenue.nextElementSibling?.textContent;
    expect(indicator).toContain("●");
    expect(indicator).toContain("○");
    
    const throughput = screen.getByText('Throughput').parentElement as HTMLElement;
    expect(within(throughput).getByText('1 / 8')).toBeTruthy();
  });

  it('FE-416: functor cards, ON and OFF, with their details', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');

    const on = cardOf('ORDER PROCESSING [ON]');
    expect(on.children[1].textContent).toBe('2 PIPS · S1 · Revenue');
    expect(within(on.children[1] as HTMLElement).getByRole('link', { name: 'S1' }).getAttribute('href')).toBe('/hs/m1/servers/1');
    const onDetails = on.querySelector('details') as HTMLElement;
    expect(within(onDetails).getByText('Show details')).toBeTruthy();
    expect(onDetails.textContent).toContain('Requires: Compute');
    expect(onDetails.textContent).toContain('Restricted: None');
    expect(onDetails.textContent).toContain('Eligible: S0, S1');

    const off = cardOf('PAYMENT GATEWAY [OFF]');
    expect(off.children[1].textContent).toBe('3 PIPS · no server · Throughput');
    const offDetails = off.querySelector('details') as HTMLElement;
    expect(offDetails.textContent).toContain('Requires: Secure');
    expect(offDetails.textContent).toContain('Restricted: Public Facing');
    expect(offDetails.textContent).toContain('Eligible: None');
  });

  it('FE-416: 1 PIP and feeds nothing', async () => {
    const one = { ...INTRANET, functors: [{ ...INTRANET.functors[0], pips: 1, feeds: [] }] };
    stubFetch({ '/views/hider/latest': { ...HIDER, intranet: one }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    expect(cardOf('ORDER PROCESSING [ON]').children[1].textContent).toBe('1 PIP · S1 · feeds nothing');
  });

  it('FE-418: functor cards wrap long names and set no width or no-wrap', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    for (const first of ['ORDER PROCESSING [ON]', 'PAYMENT GATEWAY [OFF]']) {
      const style = cardOf(first).style;
      expect(style.overflowWrap).toBe('anywhere');
      expect(style.whiteSpace).toBe('');
      expect(style.width).toBe('');
      expect(style.fontSize).toBe('');
    }
  });

  it('HSUI-323: no intranet', async () => {
    stubFetch({ '/views/hider/latest': { ...HIDER, intranet: null }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    expect(await screen.findByText('The match has no intranet.')).toBeTruthy();
  });

  it('HSUI-324: a spectator sees the same intranet from the public view, and both menus link it', async () => {
    const fetchFn = stubFetch({ '/views/public/latest': PUBLIC, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/intranet');
    expect(await screen.findByText('Template: Commerce Cloud')).toBeTruthy();
    expect(cardOf('ORDER PROCESSING [ON]')).toBeTruthy();
    expect(screen.getByText('Navigation:')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Intranet' }).getAttribute('href')).toBe('/hs/m1/intranet');
    expect(fetchFn.mock.calls.some(([url]) => String(url).includes('/views/public/latest'))).toBe(true);
  });

  it('HSUI-325: the hider menu links the Intranet page', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    expect(screen.getByText('Navigation:')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Intranet' }).getAttribute('href')).toBe('/hs/m1/intranet');
  });

  // FE-450: Test business state line
  it('FE-450: Company state line displays correct values', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Check that the business states are displayed correctly
    expect(screen.getByText('Company state: Customer Crisis, Rapid Expansion')).toBeTruthy();
  });

  it('FE-450: Company state line displays "Normal" when empty', async () => {
    const emptyStates = { ...INTRANET, business_states: [] };
    stubFetch({ '/views/hider/latest': { ...HIDER, intranet: emptyStates }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Check that "Normal" is displayed when the array is empty
    expect(screen.getByText('Company state: Normal')).toBeTruthy();
  });

  it('FE-450: Company state line displays "Normal" when missing', async () => {
    const noStates = { ...INTRANET };
    // Create a new object without the business_states property
    const { business_states, ...intranetWithoutStates } = noStates;
    stubFetch({ '/views/hider/latest': { ...HIDER, intranet: intranetWithoutStates }, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Check that "Normal" is displayed when the field is missing
    expect(screen.getByText('Company state: Normal')).toBeTruthy();
  });

  // FE-451: Test metric selection and related functor highlighting
  it('FE-451: Metric block selection behavior', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Find the Revenue metric button by its content
    const revenueButton = screen.getByRole('button', { name: /Revenue.*1 \/ 8/ });
    
    // Click on the Revenue metric to select it
    fireEvent.click(revenueButton);
    
    // Check that the Revenue button is selected (has aria-pressed=true)
    expect(revenueButton.getAttribute('aria-pressed')).toBe('true');
    
    // Check that the related functor card is marked with data-related="true"
    const onCard = cardOf('ORDER PROCESSING [ON]');
    expect(onCard.getAttribute('data-related')).toBe('true');
    
    // Check that the other functor card is NOT marked
    const offCard = cardOf('PAYMENT GATEWAY [OFF]');
    expect(offCard.getAttribute('data-related')).not.toBe('true');
  });

  it('FE-451: Selecting a different metric switches selection', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Click on Revenue metric to select it
    const revenueButton = screen.getByRole('button', { name: /Revenue.*1 \/ 8/ });
    fireEvent.click(revenueButton);
    
    // Check that Revenue is selected
    expect(revenueButton.getAttribute('aria-pressed')).toBe('true');
    
    // Click on Throughput metric to switch selection
    const throughputButton = screen.getByRole('button', { name: /Throughput.*1 \/ 8/ });
    fireEvent.click(throughputButton);
    
    // Check that Throughput is now selected
    expect(throughputButton.getAttribute('aria-pressed')).toBe('true');
    
    // Check that Revenue is no longer selected
    expect(revenueButton.getAttribute('aria-pressed')).toBe('false');
  });

  it('FE-451: Selecting the same metric again clears selection', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Click on Revenue metric to select it
    const revenueButton = screen.getByRole('button', { name: /Revenue.*1 \/ 8/ });
    fireEvent.click(revenueButton);
    
    // Check that Revenue is selected
    expect(revenueButton.getAttribute('aria-pressed')).toBe('true');
    
    // Click on Revenue again to deselect it
    fireEvent.click(revenueButton);
    
    // Check that Revenue is no longer selected
    expect(revenueButton.getAttribute('aria-pressed')).toBe('false');
  });

  // FE-452: Test functor selection and related metric highlighting
  it('FE-452: Functor title selection behavior', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Find the ORDER PROCESSING functor button
    const processingButton = screen.getByRole('button', { name: /ORDER PROCESSING \[ON\]/ });
    
    // Click on the functor to select it
    fireEvent.click(processingButton);
    
    // Check that the functor button is selected (has aria-pressed=true)
    expect(processingButton.getAttribute('aria-pressed')).toBe('true');
    
    // Check that the related metric block is marked with data-related="true"
    const revenueBlock = screen.getByRole('button', { name: /Revenue.*1 \/ 8/ });
    expect(revenueBlock.getAttribute('data-related')).toBe('true');
    
    // Check that the details are open
    const details = processingButton.parentElement?.querySelector('details') as HTMLElement;
    expect(details.hasAttribute('open')).toBe(true);
  });

  it('FE-452: Selecting a different functor switches selection', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Click on ORDER PROCESSING functor to select it
    const processingButton = screen.getByRole('button', { name: /ORDER PROCESSING \[ON\]/ });
    fireEvent.click(processingButton);
    
    // Check that the functor is selected
    expect(processingButton.getAttribute('aria-pressed')).toBe('true');
    
    // Click on PAYMENT GATEWAY functor to switch selection
    const paymentButton = screen.getByRole('button', { name: /PAYMENT GATEWAY \[OFF\]/ });
    fireEvent.click(paymentButton);
    
    // Check that the payment gateway is now selected
    expect(paymentButton.getAttribute('aria-pressed')).toBe('true');
    
    // Check that ORDER PROCESSING is no longer selected
    expect(processingButton.getAttribute('aria-pressed')).toBe('false');
  });

  it('FE-452: Selecting the same functor again clears selection', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Click on ORDER PROCESSING functor to select it
    const processingButton = screen.getByRole('button', { name: /ORDER PROCESSING \[ON\]/ });
    fireEvent.click(processingButton);
    
    // Check that the functor is selected
    expect(processingButton.getAttribute('aria-pressed')).toBe('true');
    
    // Click on ORDER PROCESSING again to deselect it
    fireEvent.click(processingButton);
    
    // Check that the functor is no longer selected
    expect(processingButton.getAttribute('aria-pressed')).toBe('false');
  });

  // FE-453: Test deep linking via query parameter
  it('FE-453: Deep linking with functor query parameter', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet?functor=0');
    await screen.findByText('Template: Commerce Cloud');
    
    // The selection is applied by an effect after the intranet loads, so wait for it.
    await waitFor(() => {
      const processingButton = screen.getByRole('button', { name: /ORDER PROCESSING \[ON\]/ });
      expect(processingButton.getAttribute('aria-pressed')).toBe('true');
    });
  });

  it('FE-453: Deep linking with unknown functor slot does not select anything', async () => {
    stubFetch({ '/views/hider/latest': HIDER, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet?functor=99');
    await screen.findByText('Template: Commerce Cloud');
    
    // Check that no functor is selected
    const processingButton = screen.getByRole('button', { name: 'ORDER PROCESSING [ON]' });
    expect(processingButton.getAttribute('aria-pressed')).toBe('false');
  });

  // Tests for FE-490, FE-491 and FE-492
  it('FE-490: functor modifiers are displayed correctly', async () => {
    stubFetch({ '/views/hider/latest': HIDER_WITH_MODIFIERS, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Check that the Rush Hour modifier is displayed for the ORDER_PROCESSING functor
    const functorCard = cardOf('ORDER PROCESSING [ON]');
    
    // Find the modifier section by looking for the text content within the functor card
    const modifierSection = Array.from(functorCard.children).find(child => 
      child.textContent?.includes('Rush Hour')
    );
    
    expect(modifierSection).toBeTruthy();
    expect(screen.getByText('Rush Hour')).toBeTruthy();
    expect(screen.getByText('Every 5 times a tick passes.')).toBeTruthy();
    expect(screen.getByText('Increase USERS by 5 per stack on every active server.')).toBeTruthy();
    
    // Check that the link navigates to the modifiers page
    const modifierLink = screen.getByRole('link', { name: 'Rush Hour' });
    expect(modifierLink.getAttribute('href')).toContain('/hs/m1/modifiers?focus=rush_hour');
  });

  it('FE-491: intranet modifiers section is displayed correctly', async () => {
    stubFetch({ '/views/hider/latest': HIDER_WITH_MODIFIERS, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Check that the "Intranet modifiers" heading is displayed
    expect(screen.getByRole('heading', { name: 'Intranet modifiers' })).toBeTruthy();
    
    // Check that the Corner Bakery modifier is displayed
    expect(screen.getByText('Corner Bakery')).toBeTruthy();
    expect(screen.getByText('When a server is powered by a functor that feeds Revenue.')).toBeTruthy();
    expect(screen.getByText('Increase REVENUE by 2 per stack on the server.')).toBeTruthy();
    
    // Check that the link navigates to the modifiers page
    const modifierLink = screen.getByRole('link', { name: 'Corner Bakery' });
    expect(modifierLink.getAttribute('href')).toContain('/hs/m1/modifiers?focus=corner_bakery');
  });

  it('FE-490: functor with no modifier_ids shows no extra information', async () => {
    const intranetNoModifiers = { ...INTRANET_WITH_MODIFIERS };
    // Remove modifier_ids from the second functor
    intranetNoModifiers.functors[1].modifier_ids = undefined;
    
    stubFetch({ 
      '/views/hider/latest': { ...HIDER_WITH_MODIFIERS, intranet: intranetNoModifiers }, 
      '/matches/m1': MATCH 
    });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Check that the second functor card has no modifier section
    const offCard = cardOf('PAYMENT GATEWAY [OFF]');
    
    // Look for any content that might be a modifier section (should not exist)
    const hasModifierSection = Array.from(offCard.children).some(child => 
      child.textContent?.includes('Momentum')
    );
    
    expect(hasModifierSection).toBe(false);
  });

  it('FE-491: intranet modifiers section is omitted when empty', async () => {
    const intranetNoIntranetModifiers = { ...INTRANET_WITH_MODIFIERS };
    // Remove intranet modifier_ids
    intranetNoIntranetModifiers.modifier_ids = [];
    
    stubFetch({ 
      '/views/hider/latest': { ...HIDER_WITH_MODIFIERS, intranet: intranetNoIntranetModifiers }, 
      '/matches/m1': MATCH 
    });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Check that the "Intranet modifiers" heading is NOT displayed
    expect(screen.queryByRole('heading', { name: 'Intranet modifiers' })).toBeNull();
  });

  it('FE-492: missing modifier_ids field renders without error', async () => {
    const intranetMissingModifierIds = { ...INTRANET_WITH_MODIFIERS };
    // Remove modifier_ids from the functor entirely
    delete (intranetMissingModifierIds.functors[0] as any).modifier_ids;
    // Remove modifier_ids from intranet entirely
    delete (intranetMissingModifierIds as any).modifier_ids;
    
    stubFetch({ 
      '/views/hider/latest': { ...HIDER_WITH_MODIFIERS, intranet: intranetMissingModifierIds }, 
      '/matches/m1': MATCH 
    });
    renderAt('alice', '/hs/m1/intranet');
    await screen.findByText('Template: Commerce Cloud');
    
    // Should not throw errors and should render normally
    expect(screen.getByText('Template: Commerce Cloud')).toBeTruthy();
    
    // Check that the functor card still renders without modifier section
    const functorCard = cardOf('ORDER PROCESSING [ON]');
    
    // Look for any content that might be a modifier section (should not exist)
    const hasModifierSection = Array.from(functorCard.children).some(child => 
      child.textContent?.includes('Rush Hour')
    );
    
    expect(hasModifierSection).toBe(false);
  });
});