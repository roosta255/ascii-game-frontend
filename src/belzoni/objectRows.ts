import { formatEnumName } from "../functions/formatEnumName";
import { curseEffectText } from "./expeditionRows";

// Milestone 6d: the text of the Belzoni room page, from the match view and
// the ruleset (GET /api/v1/belzoni/ruleset).

const titleOf = (rows: any[] | undefined, name: string) =>
  rows?.find((row) => row.name === name)?.title || formatEnumName(name);

// What the player has learned about a hidden trait.
export function knowledgeText(entry: any): string {
  const trait = formatEnumName(entry.trait);
  if (entry.knowledge === "KNOWN") return `${trait}: ${entry.value ? "yes" : "no"}`;
  const lean = entry.lean === "PRESENT" ? "probably yes" : entry.lean === "ABSENT" ? "probably no" : "unsure";
  return `${trait}: ${lean} (${entry.present} for, ${entry.absent} against)`;
}

// One work order the player may give: its title, crew size, work and cost.
export function actionText(ruleset: any, name: string): string {
  const row = ruleset?.work_orders?.find((w: any) => w.name === name);
  if (!row) return formatEnumName(name);
  const crew = row.min_workers === row.max_workers ? `${row.min_workers}` : `${row.min_workers}-${row.max_workers}`;
  const costs = (row.costs ?? []).map((c: any) => `${c.amount} ${formatEnumName(c.resource)}`);
  return `${row.title || formatEnumName(name)}: ${crew} ${crew === "1" ? "worker" : "workers"}, ` +
    `${row.work_units} work${costs.length > 0 ? `, costs ${costs.join(", ")}` : ""}`;
}

// Milestone 15e: one of the object's active modifiers: its title, whether it
// applies now (it does while the object is worked on) and its effects.
// Milestone 16c: a discovery timer (modifier.timer) says when it fires
// instead: "fires on turn T", "ended" or "waiting".
export function modifierText(modifier: any): string {
  const effects = (modifier.effects ?? []).map(curseEffectText);
  const title = modifier.title || formatEnumName(modifier.modifier);
  const state = modifier.timer
    ? (modifier.ended ? "ended" : modifier.fires_turn != null ? `fires on turn ${modifier.fires_turn}` : "waiting")
    : (modifier.active ? "active" : "inactive");
  return `${modifier.timer ? "Timer" : "Modifier"}: ${title} (${state})` + (effects.length > 0 ? `: ${effects.join("; ")}` : "");
}

// The lines describing one object in the room (its actions are listed apart).
export function objectLines(ruleset: any, object: any): string[] {
  const lines = [`${titleOf(ruleset?.object_kinds, object.kind)} (#${object.id})`];
  if (object.lock && object.lock !== "NONE") lines.push(`Lock: ${formatEnumName(object.lock)}`);
  if (object.traits.length > 0) lines.push(`Traits: ${object.traits.map(formatEnumName).join(", ")}`);
  if (object.contents) {
    lines.push(`Contents: ${object.contents.length > 0
      ? object.contents.map((c: any) => `${c.amount} ${formatEnumName(c.resource)}`).join(", ")
      : "empty"}`);
  }
  for (const entry of object.knowledge ?? []) lines.push(knowledgeText(entry));
  for (const modifier of object.modifiers ?? []) lines.push(modifierText(modifier));
  return lines;
}
