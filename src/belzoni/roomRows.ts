import { formatEnumName } from "../functions/formatEnumName";

// Milestone 54: the lines of one room's box on the Belzoni match page, from
// the match view (GET /api/v1/belzoni/matches/<id>?account=<a>).

const DIRECTIONS = ["N", "E", "S", "W", "Up", "Down"];

const names = (list: string[]) => list.map(formatEnumName).join(", ");

export function roomLines(view: any, room: any): string[] {
  const exits = (room.neighbors as (number | null)[])
    .map((n, d) => (n === null ? null : `${DIRECTIONS[d]} ${n}`))
    .filter((text): text is string => text !== null);
  const exitLine = `Exits: ${exits.length > 0 ? exits.join(", ") : "none"}`;
  // Belzoni milestone 11: a hidden room shows only its id and exits.
  if (room.hidden) return [`Room ${room.id}: Hidden`, exitLine];

  const title = [`Room ${room.id}: ${formatEnumName(room.kind)}`];
  if (room.id === view.entrance) title.push("entrance");
  if (view.exit !== null && view.exit !== undefined && room.id === view.exit) title.push("exit");
  if (room.depot) title.push("depot");
  const lines = [title.join(" · "), exitLine];
  if (room.lock && room.lock !== "NONE") lines.push(`Lock: ${formatEnumName(room.lock)}`);
  
  // Filter out ENTERED and CHARTED flags
  const filteredFlags = room.flags.filter((flag: string) => flag !== 'ENTERED' && flag !== 'CHARTED');
  if (filteredFlags.length > 0) lines.push(`Flags: ${names(filteredFlags)}`);
  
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
