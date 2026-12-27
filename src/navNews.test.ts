import { describe, it, expect, beforeEach, vi } from 'vitest';
import { computeAsterisks } from './navNews';

describe('computeAsterisks', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  it('should return no asterisks on first use and store all current items as seen', () => {
    const storageKey = 'test-key';
    const itemsByEntry = {
      Rooms: ['room1', 'room2'],
      Goals: ['goal1', 'goal2'],
      Modifiers: ['modifier1', 'modifier2']
    };
    
    // Mock localStorage to return null on first call (first use)
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(null),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    const result = computeAsterisks(storageKey, itemsByEntry, null);
    
    expect(result).toEqual(new Set());
    
    // Check that all items were stored
    expect(localStorage.setItem).toHaveBeenCalledWith(
      storageKey,
      JSON.stringify({
        Rooms: { room1: true, room2: true },
        Goals: { goal1: true, goal2: true },
        Modifiers: { modifier1: true, modifier2: true }
      })
    );
  });

  it('should return asterisk for entry with new unseen items', () => {
    const storageKey = 'test-key';
    const itemsByEntry = {
      Rooms: ['room1', 'room2'],
      Goals: ['goal1', 'goal2'],
      Modifiers: ['modifier1', 'modifier2']
    };
    
    // Mock localStorage to return null on first call (first use)
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(null),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // First call - stores all items
    computeAsterisks(storageKey, itemsByEntry, null);
    
    // Mock localStorage to return stored data on second call
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(JSON.stringify({
        Rooms: { room1: true, room2: true },
        Goals: { goal1: true, goal2: true },
        Modifiers: { modifier1: true, modifier2: true }
      })),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // Second call with new item
    const newItemsByEntry = {
      Rooms: ['room1', 'room2', 'room3'], // room3 is new
      Goals: ['goal1', 'goal2'],
      Modifiers: ['modifier1', 'modifier2']
    };
    
    const result = computeAsterisks(storageKey, newItemsByEntry, null);
    
    expect(result).toEqual(new Set(['Rooms']));
  });

  it('should clear asterisk when entry is opened and all items are marked as seen', () => {
    const storageKey = 'test-key';
    const itemsByEntry = {
      Rooms: ['room1', 'room2'],
      Goals: ['goal1', 'goal2'],
      Modifiers: ['modifier1', 'modifier2']
    };
    
    // Mock localStorage to return null on first call (first use)
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(null),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // First call - stores all items
    computeAsterisks(storageKey, itemsByEntry, null);
    
    // Mock localStorage to return stored data on second call
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(JSON.stringify({
        Rooms: { room1: true, room2: true },
        Goals: { goal1: true, goal2: true },
        Modifiers: { modifier1: true, modifier2: true }
      })),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // Second call with new item
    const newItemsByEntry = {
      Rooms: ['room1', 'room2', 'room3'], // room3 is new
      Goals: ['goal1', 'goal2'],
      Modifiers: ['modifier1', 'modifier2']
    };
    
    computeAsterisks(storageKey, newItemsByEntry, null);
    
    // Mock localStorage to return stored data on third call (after opening)
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(JSON.stringify({
        Rooms: { room1: true, room2: true, room3: true }, // room3 is now marked as seen
        Goals: { goal1: true, goal2: true },
        Modifiers: { modifier1: true, modifier2: true }
      })),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // Now open the Rooms entry - should clear the asterisk
    const result = computeAsterisks(storageKey, newItemsByEntry, 'Rooms');
    
    expect(result).toEqual(new Set());
  });

  it('should handle items that disappear and reappear without causing new asterisk (forgetGone=false)', () => {
    const storageKey = 'test-key';
    const itemsByEntry = {
      Rooms: ['room1', 'room2'],
      Goals: ['goal1', 'goal2'],
      Modifiers: ['modifier1', 'modifier2']
    };
    
    // Mock localStorage to return null on first call (first use)
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(null),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // First call - stores all items
    computeAsterisks(storageKey, itemsByEntry, null);
    
    // Mock localStorage to return stored data on second call (with one item removed)
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(JSON.stringify({
        Rooms: { room1: true, room2: true },
        Goals: { goal1: true, goal2: true },
        Modifiers: { modifier1: true, modifier2: true }
      })),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // Remove an item and call again
    const newItemsByEntry = {
      Rooms: ['room1'], // room2 disappeared
      Goals: ['goal1', 'goal2'],
      Modifiers: ['modifier1', 'modifier2']
    };
    
    computeAsterisks(storageKey, newItemsByEntry, null);
    
    // Mock localStorage to return stored data on third call (with item reappeared)
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(JSON.stringify({
        Rooms: { room1: true, room2: true }, // room2 is still marked as seen
        Goals: { goal1: true, goal2: true },
        Modifiers: { modifier1: true, modifier2: true }
      })),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // Now bring back the item - should not cause asterisk since it was seen before
    const finalItemsByEntry = {
      Rooms: ['room1', 'room2'], // room2 reappeared
      Goals: ['goal1', 'goal2'],
      Modifiers: ['modifier1', 'modifier2']
    };
    
    const result = computeAsterisks(storageKey, finalItemsByEntry, null);
    
    expect(result).toEqual(new Set());
  });

  it('should maintain independent state for different storage keys', () => {
    const key1 = 'test-key-1';
    const key2 = 'test-key-2';
    const itemsByEntry = {
      Rooms: ['room1'],
      Goals: ['goal1'],
      Modifiers: ['modifier1']
    };
    
    // Mock localStorage to return null on first call (first use)
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(null),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // First call for key1
    computeAsterisks(key1, itemsByEntry, null);
    
    // Mock localStorage to return stored data on second call (for key2)
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(null),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // Call for key2 with same items - should not affect key1
    computeAsterisks(key2, itemsByEntry, null);
    
    // Mock localStorage to return stored data on third call (for key1 with new item)
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(JSON.stringify({
        Rooms: { room1: true },
        Goals: { goal1: true },
        Modifiers: { modifier1: true }
      })),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    // Now add a new item to key1
    const newItemsByEntry = {
      Rooms: ['room1', 'room2'], // room2 is new
      Goals: ['goal1'],
      Modifiers: ['modifier1']
    };
    
    const result1 = computeAsterisks(key1, newItemsByEntry, null);
    const result2 = computeAsterisks(key2, newItemsByEntry, null);
    
    expect(result1).toEqual(new Set(['Rooms']));
    expect(result2).toEqual(new Set());
  });

  it('should treat unreadable localStorage value as first use', () => {
    const storageKey = 'test-key';
    
    // Mock localStorage to return invalid JSON
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue('{"invalid": json}'),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    const itemsByEntry = {
      Rooms: ['room1'],
      Goals: ['goal1'],
      Modifiers: ['modifier1']
    };
    
    const result = computeAsterisks(storageKey, itemsByEntry, null);
    
    expect(result).toEqual(new Set());
  });

  it('should handle localStorage throwing exceptions gracefully', () => {
    const storageKey = 'test-key';
    
    // Mock localStorage to throw
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => { throw new Error('Storage error'); }),
      setItem: vi.fn(),
      clear: vi.fn()
    });
    
    const itemsByEntry = {
      Rooms: ['room1'],
      Goals: ['goal1'],
      Modifiers: ['modifier1']
    };
    
    const result = computeAsterisks(storageKey, itemsByEntry, null);
    
    expect(result).toEqual(new Set());
  });
});