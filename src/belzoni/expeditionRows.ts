import { formatEnumName } from "../functions/formatEnumName";

// Milestone 6f: the text of the Expedition, Goals and Modifiers pages.

export const resourceRow = (ruleset: any, name: string) =>
  ruleset?.resources?.find((r: any) => r.name === name);

// Who a pillager works for: you, another seat's account, or the team.
export function ownerText(view: any, owner: number | null): string {
  if (owner === null) return "the team";
  if (view.audience === "PLAYER" && owner === view.player) return "you";
  return view.seats?.find((s: any) => s.player === owner)?.account ?? `player ${owner}`;
}

export function pillagerLines(view: any, pillager: any): string[] {
  const lines = [`P${pillager.id} ${formatEnumName(pillager.type)} (${ownerText(view, pillager.owner)})`];
  lines.push(`Command: ${formatEnumName(pillager.command)}`);
  const carry = (pillager.carry ?? []).map((c: any) =>
    c.kind === "OBJECT" ? `object #${c.id}` : `${c.amount} ${formatEnumName(c.id)}`);
  lines.push(`Carrying: ${carry.length > 0 ? carry.join(", ") : "nothing"}`);
  if (pillager.flags.length > 0) lines.push(`Flags: ${pillager.flags.map(formatEnumName).join(", ")}`);
  if (pillager.assessed_stats) {
    const stats = Object.entries(pillager.assessed_stats).map(([stat, value]) => `${formatEnumName(stat)} ${value}`);
    lines.push(`Stats (turn ${pillager.assessed_turn}): ${stats.join(", ")}`);
  }
  return lines;
}

// One depot resource: what the team owns, what is free to spend, and its
// objective value when it is loot.
export function depotLine(ruleset: any, name: string, owned: number, available: number): string {
  const row = resourceRow(ruleset, name);
  const worth = row && row.objective_value > 0 ? ` · worth ${row.objective_value} objective each` : "";
  return `${formatEnumName(name)}: ${owned} (${available} free)${worth}`;
}

const SCOPES: Record<string, string> = {
  TRIGGERING_PILLAGER: "the pillager who set it off",
  ROOM_PILLAGERS: "every pillager in its rooms",
  ALL_ROOMS_IN_MASK: "its rooms",
  HOST_WORKERS: "the pillagers working it",
};

export function curseEffectText(effect: any): string {
  const subject = effect.subject ? formatEnumName(effect.subject) : "a hidden trait";
  const delay = effect.delay_turns > 0 ? ` after ${effect.delay_turns} ${effect.delay_turns === 1 ? "turn" : "turns"}` : "";
  const scope = SCOPES[effect.scope] ?? formatEnumName(effect.scope);
  switch (effect.kind) {
    case "PILLAGER_FLAG": return `${subject} on ${scope}${delay}`;
    case "PILLAGER_STAT": return `${subject} ${effect.amount > 0 ? "+" : ""}${effect.amount} for ${scope}${delay}`;
    case "ROOM_FLAG": return `${subject} in ${scope}${delay}`;
    case "OBJECT_TRAIT": return `${subject} on objects in ${scope}${delay}`;
    case "FORFEIT": return `Forfeit +${effect.amount}${delay}`;
    case "OBJECTIVE": return `Objective +${effect.amount}${delay}`;
    case "CALCULATED_RESOURCE": return `${subject} ${effect.amount > 0 ? "+" : ""}${effect.amount} per stack while active`;   // milestone 17d
    default: return `A delayed effect${delay}`;
  }
}

// Milestone 15e: one modifier in play (view.modifiers): its title, its host,
// when it became active and its effects (none when the view hides them).
// Milestone 16c: a discovery timer's host is "Timer on <Kind> #id", and it
// says the turn it fires next.
export function modifierLines(ruleset: any, view: any, modifier: any): string[] {
  const object = (view.objects ?? []).find((o: any) => o.id === modifier.host_id);
  const kind = object ? ruleset?.object_kinds?.find((k: any) => k.name === object.kind)?.title || formatEnumName(object.kind) : "Object";
  const host = modifier.host === "GOAL_REWARD" ? `Reward of goal ${modifier.host_id}`
    : modifier.host === "OBJECT_TIMER" ? `Timer on ${kind} #${modifier.host_id}` : `On ${kind} #${modifier.host_id}`;
  const lines = [modifier.title || formatEnumName(modifier.modifier), host, `Active since turn ${modifier.activated_turn}`];
  if (modifier.fires_turn != null) lines.push(`Fires on turn ${modifier.fires_turn}`);
  for (const effect of modifier.effects ?? []) lines.push(curseEffectText(effect));
  return lines;
}

export function curseLines(curse: any): string[] {
  const lines = [`${formatEnumName(curse.curse)}: ${formatEnumName(curse.status)}`];
  lines.push(`Rooms: ${curse.rooms.length > 0 ? curse.rooms.join(", ") : "none seen"}`);
  lines.push(`Last triggered on turn ${curse.triggered_turn}`);
  lines.push(`Charges left: ${curse.charge === null ? "unlimited" : curse.charge}`);
  for (const effect of curse.effects) lines.push(curseEffectText(effect));
  return lines;
}
