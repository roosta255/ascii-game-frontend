import { effectText, SERVER_ACTION_ROWS } from './actions';
import { HIDER_VIEW } from '../pages/hiderSeeker/testSupport';
import { actionReason, groupActions, orderLabel } from '../belzoni/actions';

describe('actions', () => {
  it('HSUI-190: effectText', () => {
    expect(effectText(HIDER_VIEW, 'SUPPRESS_ERROR')).toBe('errors \u221210');
    expect(effectText(HIDER_VIEW, 'BOOST_CPU')).toBe('cpu +15');
    expect(effectText(HIDER_VIEW, 'CONFIGURE_SERVER')).toBe('No visible effect');
    expect(effectText(HIDER_VIEW, 'PAY_GOAL')).toBe('Completes goal 1');
    expect(effectText({ ...HIDER_VIEW, completable_goal_id: null }, 'PAY_GOAL'))
      .toBe('No goal is ready: nothing happens');
    expect(effectText(HIDER_VIEW, 'DISCONNECT')).toBe('Returns 1 connection to the team');
  });

  it('HSUI-190: no output mentions trace', () => {
    for (const type of Object.keys(HIDER_VIEW.rules.action_effects)) {
      expect(effectText(HIDER_VIEW, type).toLowerCase()).not.toContain('trace');
    }
  });

  it('HSUI-190: the row order', () => {
    expect(SERVER_ACTION_ROWS).toEqual(['CONFIGURE_SERVER', 'SUPPRESS_ERROR', 'BOOST_CPU', 'ROTATE_ROUTE', 'PAY_GOAL', 'DISCONNECT']);
  });

  // BZ-2552: a disabled button's rendered text contains both the label and the reason string
  it('BZ-2552: actionReason returns correct reason text for missing items', () => {
    const ruleset = {
      work_orders: [
        { name: 'PRY_OPEN', title: 'Pry open', costs: [{ resource: 'CROWBAR', amount: 1 }] },
        { name: 'OPEN', title: 'Open', costs: [] }
      ]
    };
    
    // Mock view with insufficient items
    const view = {
      team: {
        available: { CROWBAR: 0 }
      }
    };
    
    // Test the actionReason function directly - this is what gets rendered in UI
    const action = {
      key: 'PRY_OPEN',
      title: 'Pry open',
      label: 'Pry open (Crowbar)',
      orders: [{ work_order: 'PRY_OPEN', group: null, free: {}, blocked: 'MISSING_ITEMS' }]
    };
    
    const reason = actionReason(ruleset, view, action);
    expect(reason).toBe('no crowbar');
  });

  // BZ-2555: new test cases for per-order buttons and disabled reasons
  it('BZ-2555: each order has its own button', () => {
    const ruleset = {
      work_orders: [
        { name: 'INSPECT_LOCK', title: 'Inspect lock', costs: [] },
        { name: 'PRY_OPEN', title: 'Pry open', group: 'OPEN', costs: [{ resource: 'CROWBAR', amount: 1 }] },
        { name: 'KEY_OPEN', title: 'Open with key', group: 'OPEN', costs: [{ resource: 'KEY', amount: 1 }] },
        { name: 'PICK_LOCK', title: 'Pick lock', group: 'OPEN', costs: [{ resource: 'LOCKPICK', amount: 1 }] }
      ],
      work_groups: [{ name: 'OPEN', title: 'Open' }]
    };
    
    const orders = [
      { work_order: 'INSPECT_LOCK', group: null, free: {}, blocked: null },
      { work_order: 'PRY_OPEN', group: 'OPEN', free: {}, blocked: null },
      { work_order: 'KEY_OPEN', group: 'OPEN', free: {}, blocked: null },
      { work_order: 'PICK_LOCK', group: 'OPEN', free: {}, blocked: null }
    ];
    
    const actions = groupActions(ruleset, orders);
    
    // Should have one button per order, not grouped
    expect(actions.length).toBe(4);
    expect(actions.map(a => a.key)).toEqual(['INSPECT_LOCK', 'PRY_OPEN', 'KEY_OPEN', 'PICK_LOCK']);
  });

  it('BZ-2555: button labels follow title-and-cost format', () => {
    const ruleset = {
      work_orders: [
        { name: 'INSPECT_LOCK', title: 'Inspect lock', costs: [] },
        { name: 'PRY_OPEN', title: 'Pry open', costs: [{ resource: 'CROWBAR', amount: 1 }] },
        { name: 'KEY_OPEN', title: 'Open with key', costs: [{ resource: 'KEY', amount: 1 }] },
        { name: 'RELEASE_SEAL', title: 'Release seal', costs: [{ resource: 'INCENSE', amount: 1 }] },
        { name: 'BURN', title: 'Burn', costs: [{ resource: 'INCENSE', amount: 2 }, { resource: 'SEAL', amount: 1 }] }
      ]
    };
    
    expect(orderLabel(ruleset, 'INSPECT_LOCK')).toBe('Inspect lock');
    expect(orderLabel(ruleset, 'PRY_OPEN')).toBe('Pry open (Crowbar)');
    expect(orderLabel(ruleset, 'KEY_OPEN')).toBe('Open with key (Key)');
    expect(orderLabel(ruleset, 'RELEASE_SEAL')).toBe('Release seal (Incense)');
    expect(orderLabel(ruleset, 'BURN')).toBe('Burn (2 Incense + Seal)');
  });

  it('BZ-2555: disabled reasons are displayed', () => {
    const ruleset = {
      work_orders: [
        { name: 'PRY_OPEN', title: 'Pry open', costs: [{ resource: 'CROWBAR', amount: 1 }] },
        { name: 'OPEN', title: 'Open', costs: [] }
      ]
    };
    
    // Mock view with insufficient items
    const view = {
      team: {
        available: { CROWBAR: 0 }
      }
    };
    
    // Test that disabled actions show their reason text
    const action = {
      key: 'PRY_OPEN',
      title: 'Pry open',
      label: 'Pry open (Crowbar)',
      orders: [{ work_order: 'PRY_OPEN', group: null, free: {}, blocked: 'MISSING_ITEMS' }]
    };
    
    const reason = actionReason(ruleset, view, action);
    expect(reason).toBe('no crowbar');
  });
});