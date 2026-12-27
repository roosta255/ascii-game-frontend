// Milestone 62: which navigation entries have news, for the asterisks in the
// match pages' navigation bars. What was seen is kept in localStorage, per
// storage key, as a list of items for each entry.

type Seen = Record<string, string[]>;

// What was seen under the key: empty on the first use, and when the value
// cannot be read. An entry that is not in it has not been used yet.
function loadSeen(storageKey: string): Seen {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    const readable = stored !== null && typeof stored === "object" && !Array.isArray(stored)
      && Object.values(stored).every(Array.isArray);
    return readable ? stored : {};
  } catch {
    return {};
  }
}

// The names of the entries that show an item the player has not seen.
// The first use of a key counts everything as seen, and so does an open entry
// for its own items. New items of other entries are not stored, so their
// asterisk stays until the entry is opened. Calling this again with the same
// input gives the same answer.
// Seen items stay seen when they go away, except in the entries named in
// forgetGone: there an item that comes back is new again.
export function computeAsterisks(
  storageKey: string,
  itemsByEntry: Record<string, string[]>,
  openEntry: string | null,
  options: { forgetGone?: string[] } = {}
): Set<string> {
  const before = loadSeen(storageKey);
  const after: Seen = { ...before };
  const news = new Set<string>();
  for (const [entry, items] of Object.entries(itemsByEntry)) {
    const firstUse = !(entry in before);
    let seen = before[entry] ?? [];
    if (firstUse || entry === openEntry) {
      seen = [...new Set([...seen, ...items])];
    } else if (items.some((item) => !seen.includes(item))) {
      news.add(entry);
    }
    after[entry] = options.forgetGone?.includes(entry) ? seen.filter((item) => items.includes(item)) : seen;
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(after));
  } catch {
    // Not saved: the page still works, without asterisks that last.
  }
  return news;
}
