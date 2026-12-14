import { actionName, eventDescription } from "./viewText";

// Milestone 51: the header's event log. It always has this many lines, so a
// new event never changes the page's height.
export const EVENT_LOG_LINES = 5;

// The width of a phone screen in CSS pixels: every hider-seeker match page,
// the event log included, is this wide at most.
export const PHONE_WIDTH_PX = 360;

// One applied hider move from the hider view's team_moves.
export interface TeamMove {
  tick: number;
  revision: number;
  hider_id: number;
  move: string;
  server_id: number | null;
  goal_id: number | null;
}

// "T4 You: Connect S1", "T4 Hider 2: Pay goal #3", "T0 Hider 1: Add server".
export function teamMoveText(move: TeamMove, selfHiderId: number | null): string {
  const who = move.hider_id === selfHiderId ? "You" : `Hider ${move.hider_id}`;
  const server = move.server_id !== null && move.server_id !== undefined ? ` S${move.server_id}` : "";
  const goal = move.goal_id !== null && move.goal_id !== undefined ? ` #${move.goal_id}` : "";
  return `T${move.tick} ${who}: ${actionName(move.move)}${server}${goal}`;
}

// "T11 Seeker probed server 0, miss", "T0 Server added".
export function publicEventText(event: any): string {
  const text = eventDescription(event);
  return `T${event.tick} ${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

// The newest EVENT_LOG_LINES lines, newest first, from a view's events and
// (hider views only) team_moves. Within one revision the move comes before
// the events it caused, so the events show above it.
export function eventLogLines(view: any, selfHiderId: number | null): string[] {
  const items: Array<{ revision: number; rank: number; index: number; text: string }> = [];
  (view?.team_moves ?? []).forEach((move: TeamMove, index: number) => {
    items.push({ revision: move.revision, rank: 0, index, text: teamMoveText(move, selfHiderId) });
  });
  (view?.events ?? []).forEach((event: any, index: number) => {
    items.push({ revision: event.revision, rank: 1, index, text: publicEventText(event) });
  });
  items.sort((a, b) => a.revision - b.revision || a.rank - b.rank || a.index - b.index);
  return items.slice(-EVENT_LOG_LINES).reverse().map((item) => item.text);
}
