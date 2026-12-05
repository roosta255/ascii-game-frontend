export function connectionCounts(view: {
  team_connections: number;
  team_connections_total: number;
  self: { server_id: number | null; connected_server_ids: number[] };
  team: Array<{ server_id: number | null; connected_server_ids: number[] }>;
}): { available: number; inUse: number; lost: number; total: number } {
  const available = view.team_connections;
  // Count connections in use as the sum of connected_server_ids.length for all hiders
  const inUse = [view.self, ...view.team].reduce((sum, hider) => sum + (hider.connected_server_ids ? hider.connected_server_ids.length : 0), 0);
  const total = view.team_connections_total;
  const lost = Math.max(0, total - available - inUse);
  
  return { available, inUse, lost, total };
}

export function hiderStatusLine(view: {
  phase: string;
  tick: number;
  self: { server_id: number | null; connected_server_ids: number[]; action_points: number; status: string; loa: number };
  rules: { ap_cap: number };
  team_connections: number;
  team_connections_total: number;
  team: Array<{ server_id: number | null; connected_server_ids: number[] }>;
}): string {
  const ap = view.self.action_points;
  const cap = view.rules.ap_cap;
  const loa = view.self.loa;
  
  const counts = connectionCounts(view);
  const available = counts.available;
  const inUse = counts.inUse;
  
  let status = 'OFF';
  const connectedServerIds = view.self.connected_server_ids || [];
  if (connectedServerIds.length > 0) {
    status = `ON ${connectedServerIds.map(id => `S${id}`).join(' ')}`;
  }
  
  return `T${view.tick} ${view.phase} │ AP ${ap}/${cap} │ CONN ${available} free · ${inUse} in use │ LOA ${loa} │ ${status}`;
}

export function spectatorStatusLine(view: {
  phase: string;
  tick: number;
}): string {
  const { phase, tick } = view;
  
  return `T${tick} ${phase} │ WATCHING`;
}

export function moveBlockedReason(view: {
  phase: string;
  self: { status: string } | null;
}): string | null {
  if (!view.self) {
    return null;
  }
  
  if (view.phase === "ACTIVE" && view.self.status === "ACTIVE") {
    return null;
  }
  
  if (view.phase === "COMPLETE") {
    return "No moves: the match is over.";
  }
  
  return `No moves: you are ${view.self.status}.`;
}