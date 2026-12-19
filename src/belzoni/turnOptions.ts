import { useEffect, useState } from "react";
import { createBzClient } from "./bzApi";

// Belzoni milestone 10b: the Player page's two options (auto turn advance and
// veto turn advance), kept in localStorage per match and account, and the
// report every Belzoni match page sends with them every 10 seconds
// (POST .../auto-turn). The server counts a player who stops reporting as
// both options off.

const client = createBzClient(API_BASE, (url, init) => fetch(url, init));

export const BZ_TURN_REPORT_MS = 10000;

export interface TurnOptions {
  auto: boolean;
  veto: boolean;
  skipAllIdle: boolean;
  skipAnyIdle: boolean;
}

// The server's last answer: who has each option on.
export interface TurnAnswer {
  advanced: boolean;
  turn: number;
  revision: number;
  auto_players: string[];
  veto_players: string[];
  held_players?: string[];
  all_idle?: boolean;
  any_idle?: boolean;
}

const OPTIONS_EVENT = "bz-turn-options";
const ANSWER_EVENT = "bz-turn-answer";
const answers = new Map<string, TurnAnswer>();

export const turnOptionsKey = (matchId: string, account: string) => `bz-turn-options:${matchId}:${account}`;

export function loadTurnOptions(matchId: string, account: string): TurnOptions {
  try {
    const stored = JSON.parse(localStorage.getItem(turnOptionsKey(matchId, account)) ?? "null");
    return { 
      auto: stored?.auto === true, 
      veto: stored?.veto === true,
      skipAllIdle: stored?.skipAllIdle === true,
      skipAnyIdle: stored?.skipAnyIdle === true
    };
  } catch {
    return { auto: false, veto: false, skipAllIdle: false, skipAnyIdle: false };
  }
}

export function saveTurnOptions(matchId: string, account: string, options: TurnOptions) {
  localStorage.setItem(turnOptionsKey(matchId, account), JSON.stringify(options));
  window.dispatchEvent(new CustomEvent(OPTIONS_EVENT, { detail: { matchId, account } }));
}

// Sends the stored options now, every BZ_TURN_REPORT_MS, and at once when
// they change. A refused report (a spectator, a closed match) stops the
// repeats until the options change.
export function useTurnReport(matchId: string, account: string | null | undefined) {
  useEffect(() => {
    if (!account) return;
    let stopped = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const send = async () => {
      let response;
      try {
        response = await client.autoTurn(matchId, account, loadTurnOptions(matchId, account));
      } catch {
        return; // network error: the next interval tries again
      }
      if (stopped) return;
      if (response.status === 200) {
        answers.set(`${matchId}:${account}`, response.body);
        window.dispatchEvent(new CustomEvent(ANSWER_EVENT, { detail: { matchId, account } }));
      } else if (timer !== undefined) {
        clearInterval(timer);
        timer = undefined;
      }
    };
    const start = () => {
      if (timer !== undefined) clearInterval(timer);
      timer = setInterval(send, BZ_TURN_REPORT_MS);
      send();
    };
    const onOptions = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail?.matchId === matchId && detail?.account === account) start();
    };
    window.addEventListener(OPTIONS_EVENT, onOptions);
    start();
    return () => {
      stopped = true;
      if (timer !== undefined) clearInterval(timer);
      window.removeEventListener(OPTIONS_EVENT, onOptions);
    };
  }, [matchId, account]);
}

// The options and the server's last answer, for the Player page.
export function useTurnOptions(matchId: string, account: string) {
  const [options, setOptions] = useState<TurnOptions>(() => loadTurnOptions(matchId, account));
  const [answer, setAnswer] = useState<TurnAnswer | null>(() => answers.get(`${matchId}:${account}`) ?? null);
  useEffect(() => {
    const onAnswer = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail?.matchId === matchId && detail?.account === account) setAnswer(answers.get(`${matchId}:${account}`) ?? null);
    };
    window.addEventListener(ANSWER_EVENT, onAnswer);
    return () => window.removeEventListener(ANSWER_EVENT, onAnswer);
  }, [matchId, account]);
  const change = (next: TurnOptions) => {
    setOptions(next);
    saveTurnOptions(matchId, account, next);
  };
  return { options, answer, change };
}
