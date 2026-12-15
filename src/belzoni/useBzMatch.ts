import { useState, useEffect, useCallback } from "react";
import { createBzClient } from "./bzApi";

const client = createBzClient(API_BASE, (url, init) => fetch(url, init));

// Milestone 6f: the match view (re-read every 5 seconds) and the ruleset,
// shared by the Expedition, Goals and Modifiers pages.
export const BZ_PAGE_REFRESH_MS = 5000;

export function useBzMatch(matchId: string, account: string) {
  const [view, setView] = useState<any | null>(null);
  const [ruleset, setRuleset] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await client.getMatch(matchId, account);
    if (response.status === 200) {
      setView(response.body);
      setError(null);
    } else {
      setError(response.body?.message ?? `Could not load the match (${response.status})`);
    }
  }, [matchId, account]);

  useEffect(() => {
    load();
    const timer = setInterval(load, BZ_PAGE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    client.getRuleset().then((response) => {
      if (response.status === 200) setRuleset(response.body);
    });
  }, []);

  return { view, ruleset, error };
}
