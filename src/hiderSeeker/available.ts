import { resourceLabel } from "./rewardText";

// Milestone 51: how much of a resource the player has right now, for the
// "(x ... available)" text on every button that spends one. Unknown
// resources count as 0.
export function availableAmount(view: any, resource: string): number {
  switch (resource) {
    case "ACTION_POINTS":
      return view.self.action_points;
    case "LOA":
      return view.self.loa;
    case "CONNECTIONS":
      return view.team_connections;
  }
  return view.self.resources_by_name?.[resource] ?? view.team_resources?.[resource] ?? 0;
}

// "6 AP available", or "6 AP, 2 Cash available" for several resources.
export function availableText(view: any, resources: string[]): string {
  const parts = resources.map((resource) => `${availableAmount(view, resource)} ${resourceLabel(resource)}`);
  return `${parts.join(", ")} available`;
}

// "4 connections available".
export function connectionsAvailableText(view: any): string {
  return `${view.team_connections} connections available`;
}
