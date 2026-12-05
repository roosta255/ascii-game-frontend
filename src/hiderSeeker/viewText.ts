// Text for the hider page, built from one hider view: display names for the
// move API's intent types, the metric column order, and one-line summaries
// of the match, the player and a teammate.

// Display name per intent type.
export const ACTION_NAMES: Record<string, string> = {
  CONNECT: "Connect",
  DISCONNECT: "Disconnect",
  ADD_SERVER: "Add server",
  REMOVE_SERVER: "Remove server",
  CONFIGURE_SERVER: "Configure server",
  SUPPRESS_ERROR: "Suppress errors",
  BOOST_CPU: "Boost CPU",
  ROTATE_ROUTE: "Rotate route",
  PAY_GOAL: "Pay goal",
};

// Server metric columns, in the design doc's order.
export const METRIC_ORDER = ["cpu", "memory", "disk", "network", "heat", "errors", "users"];

// The display name of an intent type; an unknown type shows as itself.
export function actionName(type: string): string {
  return ACTION_NAMES[type] ?? type;
}

// "on server 2", or "disconnected" for a null server_id.
export function serverText(serverId: number | null): string {
  return serverId === null ? 'disconnected' : `on server ${serverId}`;
}

// "<match_id>, <phase>, tick <tick>, revision <revision>"
export function matchSummary(view: any): string {
  return `${view.match_id}, ${view.phase}, tick ${view.tick}, revision ${view.revision}`;
}

// "Hider <id>, <status>, <AP> AP, <LOA> LOA, <server>"
export function selfSummary(view: any): string {
  const connectedServerIds = view.self.connected_server_ids || [];
  if (connectedServerIds.length > 0) {
    return `Hider ${view.self.hider_id}, ${view.self.status}, ${view.self.action_points} AP, ${view.self.loa} LOA, ${connectedServerIds.map((id: number) => `S${id}`).join(' ')}`;
  }
  // Fallback for legacy views - should not be needed in production but kept for compatibility
  return `Hider ${view.self.hider_id}, ${view.self.status}, ${view.self.action_points} AP, ${view.self.loa} LOA, ${serverText(view.self.server_id)}`;
}

// "Hider <id> (<account or open>), <status>, <server>"
export function teammateSummary(mate: any): string {
  const connectedServerIds = mate.connected_server_ids || [];
  if (connectedServerIds.length > 0) {
    return `Hider ${mate.hider_id} (${mate.account ?? "open"}), ${mate.status}, ${connectedServerIds.map((id: number) => `S${id}`).join(' ')}`;
  }
  // Fallback for legacy views - should not be needed in production but kept for compatibility
  return `Hider ${mate.hider_id} (${mate.account ?? "open"}), ${mate.status}, ${serverText(mate.server_id)}`;
}

// "Hider <id> (<account or open>), <status>", for one entry of a public view's hiders.
export function publicHiderSummary(hider: any): string {
  return `Hider ${hider.hider_id} (${hider.account ?? "open"}), ${hider.status}`;
}

// One public event as text: "Tick 3: server added", "Tick 3: server removed", "Tick 4: seeker probed server 2, hit"; any other type is "Tick <tick>: <type>".
export function eventText(event: any): string {
  return `Tick ${event.tick}: ${eventDescription(event)}`;
}

// Extract the description part of an event, stripping any leading "Tick N: " prefix.
export function eventDescription(event: any): string {
  if (event.type === "SERVER_ADDED") {
    return "server added";
  }
  if (event.type === "SERVER_REMOVED") {
    return "server removed";
  }
  if (event.type === "SERVER_PROBED") {
    return `seeker probed server ${event.server_id}, ${String(event.outcome).toLowerCase()}`;
  }
  return event.type;
}