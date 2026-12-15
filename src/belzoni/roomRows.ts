import { formatEnumName } from "../functions/formatEnumName";

// Milestone 54: the lines of one room's box on the Belzoni match page, from
// the match view (GET /api/v1/belzoni/matches/<id>?account=<a>).

const DIRECTIONS = ["N", "E", "S", "W", "Up", "Down"];

const names = (list: string[]) => list.map(formatEnumName).join(", ");

export function roomLines(view: any, room: any): string[] {
  const title = [`Room ${room.id}: ${formatEnumName(room.kind)}`];
  if (room.id === view.entrance) title.push("entrance");
  if (room.id === view.exit) title.push("exit");
  if (room.depot) title.push("depot");
  const lines = [title.join(" · ")];

  const exits = (room.neighbors as (number | null)[])
    .map((n, d) => (n === null ? null : `${DIRECTIONS[d]} ${n}`))
    .filter((text): text is string => text !== null);
  lines.push(`Exits: ${exits.length > 0 ? exits.join(", ") : "none"}`);
  if (room.lock && room.lock !== "NONE") lines.push(`Lock: ${formatEnumName(room.lock)}`);
  if (room.flags.length > 0) lines.push(`Flags: ${names(room.flags)}`);
  if (room.traits.length > 0) lines.push(`Traits: ${names(room.traits)}`);

  const objects = (view.objects ?? []).filter((o: any) => o.room === room.id);
  if (objects.length > 0) {
    lines.push(`Objects: ${objects.map((o: any) => formatEnumName(o.kind) + (o.lock && o.lock !== "NONE" ? ` (${formatEnumName(o.lock)})` : "")).join(", ")}`);
  }
  const pillagers = (view.pillagers ?? []).filter((p: any) => p.room === room.id);
  if (pillagers.length > 0) {
    lines.push(`Pillagers: ${pillagers.map((p: any) =>
      `P${p.id} ${formatEnumName(p.type)}${p.owner !== null && p.owner === view.player ? " (yours)" : ""}`).join(", ")}`);
  }
  const dropped = (view.dropped ?? []).filter((d: any) => d.room === room.id);
  if (dropped.length > 0) {
    lines.push(`Dropped: ${dropped.map((d: any) => `${d.amount} ${formatEnumName(d.resource)}`).join(", ")}`);
  }
  return lines;
}
