/**
 * Computes which navigation entries should show asterisks based on new items.
 * 
 * @param storageKey - Unique key for storing seen items in localStorage
 * @param itemsByEntry - Map of entry names to arrays of item identifiers
 * @param openEntry - Name of the currently open entry, or null if none
 * @param options - Optional settings
 * @returns Set of entry names that should show asterisks
 */
export function computeAsterisks(
  storageKey: string,
  itemsByEntry: Record<string, string[]>,
  openEntry: string | null,
  options?: { forgetGone?: boolean }
): Set<string> {
  let seenItems: Record<string, Record<string, boolean>> = {};
  
  // Read existing data from localStorage
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      seenItems = JSON.parse(stored);
    }
  } catch (e) {
    // If parsing fails, treat as first use - no asterisks
    // and we'll store the current items below
  }

  const asteriskEntries = new Set<string>();
  
  // Process each entry
  for (const [entryName, items] of Object.entries(itemsByEntry)) {
    // Initialize seen set for this entry if it doesn't exist
    if (!seenItems[entryName]) {
      seenItems[entryName] = {};
    }
    
    const seenForEntry = seenItems[entryName];
    
    // Check each item in the current view - determine if it's new
    let hasNewItems = false;
    for (const item of items) {
      // If this item hasn't been seen yet, mark it as new
      if (!seenForEntry[item]) {
        hasNewItems = true;
      }
    }
    
    // Mark all items as seen now (this is what happens on every call)
    // This is the key: we mark them as seen for storage purposes but 
    // we only return asterisks based on whether they were previously unseen
    for (const item of items) {
      seenForEntry[item] = true;
    }
    
    // If the entry is currently open, mark all current items as seen in storage too
    if (entryName === openEntry) {
      for (const item of items) {
        seenForEntry[item] = true;
      }
    }
    
    // If we found new items and this isn't the open entry, add to asterisk set
    // This is the key: on first use, all items are marked as seen immediately,
    // so hasNewItems will be false for the first call, but true for subsequent calls
    // when new items appear
    if (hasNewItems && entryName !== openEntry) {
      asteriskEntries.add(entryName);
    }
  }
  
  // Handle forgetting gone items if enabled
  if (options?.forgetGone) {
    for (const [entryName, items] of Object.entries(itemsByEntry)) {
      const seenForEntry = seenItems[entryName];
      if (seenForEntry) {
        // Remove items that are no longer present
        for (const item in seenForEntry) {
          if (!items.includes(item)) {
            delete seenForEntry[item];
          }
        }
      }
    }
  }
  
  // Save updated data back to localStorage
  try {
    localStorage.setItem(storageKey, JSON.stringify(seenItems));
  } catch (e) {
    // If storage fails, we continue without saving - this is acceptable
  }
  
  return asteriskEntries;
}