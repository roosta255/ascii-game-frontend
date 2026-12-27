// Milestone 62: which navigation entries have news, for the asterisks in the
// match pages' navigation bars. What was seen is kept in localStorage, per
// storage key, as a list of items for each entry.

import { computeAsterisks } from "../navNews";

// Storage key for Hider-Seeker navigation news.
export function hsNavNewsKey(matchId: string, account: string): string {
  return `hs-nav-news:${matchId}:${account}`;
}

// Re-export the computeAsterisks function from the main navNews module
export { computeAsterisks };