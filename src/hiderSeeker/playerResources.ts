import { connectionCounts } from "./statusLine";

export function resourceRows(view: {
  self: { action_points: number; loa: number; server_id: number | null; connected_server_ids: number[]; resources_by_name?: Record<string, number> };
  team_connections: number;
  team_connections_total: number;
  rules: { ap_cap: number; ap_regen_per_tick: number };
  team: Array<{ server_id: number | null; connected_server_ids: number[] }>;
  team_reward: number;
  reward_target: number;
}): Array<{ name: string; value: string; limit: string; spentBy: string }> {
  const counts = connectionCounts(view);
  
  // Action points
  const ap = view.self.action_points;
  const apCap = view.rules.ap_cap;
  const apRegen = view.rules.ap_regen_per_tick;
  
  // Connections available, in use, lost, total
  const available = counts.available;
  const inUse = counts.inUse;
  const lost = counts.lost;
  const total = counts.total;
  
  // Team reward
  const teamReward = `${view.team_reward} / ${view.reward_target}`;
  
  // Build the basic rows
  let rows = [
    {
      name: "Action points",
      value: ap.toString(),
      limit: `+${apRegen}/tick up to ${apCap}`,
      spentBy: "server actions"
    },
    {
      name: "LOA",
      value: view.self.loa.toString(),
      limit: "shared by team, starts at 4, never regenerates",
      spentBy: "adding or removing a server"
    },
    {
      name: "Connections available",
      value: available.toString(),
      limit: "shared by team",
      spentBy: "connect takes 1, disconnect gives 1 back"
    },
    {
      name: "Connections in use",
      value: inUse.toString(),
      limit: "number of hiders with a server",
      spentBy: "connecting to a server"
    },
    {
      name: "Connections lost",
      value: lost.toString(),
      limit: "never below 0",
      spentBy: "seeker probe hits a server and kicks everyone on it"
    },
    {
      name: "Connections total",
      value: total.toString(),
      limit: "starting pool (3 per hider)",
      spentBy: "team_connections_total"
    },
    {
      name: "Team reward",
      value: teamReward,
      limit: "completed goals add their reward",
      spentBy: "goal completion"
    }
  ];
  
  // Add Cash row if it exists
  if (view.self.resources_by_name && view.self.resources_by_name.CASH !== undefined) {
    rows.push({
      name: "Cash",
      value: view.self.resources_by_name.CASH.toString(),
      limit: "earned from goals and other sources",
      spentBy: "spending on actions"
    });
  }
  
  return rows;
}