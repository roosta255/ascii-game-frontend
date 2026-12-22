import { formatEnumName } from "../functions/formatEnumName";

// Belzoni milestone 9d: the room page's actions, from each room's or object's
// `orders` (one entry per offered work order: {work_order, group, free,
// blocked}) and the ruleset.

export interface OrderEntry {
  work_order: string;
  group: string | null;
  free: Record<string, number>;
  blocked: string | null;
}

// One button: one offered order (milestone 25c: orders are no longer merged
// by group). `title` is the order's own title; `label` adds its costs.
export interface Action {
  key: string;
  title: string;
  label: string;
  orders: OrderEntry[];
}

const workOrderRow = (ruleset: any, name: string) => ruleset?.work_orders?.find((w: any) => w.name === name);

export function orderTitle(ruleset: any, name: string): string {
  return workOrderRow(ruleset, name)?.title || formatEnumName(name);
}

// Belzoni milestone 25c: "Pry open (Crowbar)"; the title alone when the order
// costs nothing.
export function orderLabel(ruleset: any, name: string): string {
  const title = orderTitle(ruleset, name);
  const items = itemText(ruleset, name);
  return items ? `${title} (${items})` : title;
}

// BZ-3010: lightOf returns "TORCH" for names ending with "_TORCH", "LAMP" for "_LAMP",
// and "" otherwise (including names starting with "TAKE_").
export function lightOf(name: string): string {
  // Return "" for names that start with "TAKE_" 
  if (name.startsWith("TAKE_")) return "";
  if (name.endsWith("_TORCH")) return "TORCH";
  if (name.endsWith("_LAMP")) return "LAMP";
  return "";
}

// Belzoni milestone 25c: every offered order is its own action, in order.
export function groupActions(ruleset: any, orders: OrderEntry[] | undefined): Action[] {
  const actions = (orders ?? []).filter((order) => order.blocked !== "TARGET_BUSY").map((order) => ({
    key: order.work_order,
    title: orderTitle(ruleset, order.work_order),
    label: orderLabel(ruleset, order.work_order),
    orders: [order],
  }));
  
  // BZ-3010: combine torch and lamp orders that share the same base name
  const result: Action[] = [];
  const seenKeys = new Set<string>();
  
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];
    if (seenKeys.has(action.key)) continue;
    
    const light = lightOf(action.key);
    if (light) {
      // Find the matching action with the other light
      const baseKey = action.key.substring(0, action.key.length - light.length - 1);
      const otherKey = `${baseKey}_${light === "TORCH" ? "LAMP" : "TORCH"}`;
      const otherActionIndex = actions.findIndex(a => a.key === otherKey);
      
      if (otherActionIndex !== -1) {
        // Combine the two actions
        const combinedKey = baseKey;
        const combinedTitle = action.title; // The title should be from one of the orders, not modified
        const combinedOrders = [action.orders[0], actions[otherActionIndex].orders[0]];
        
        result.push({
          key: combinedKey,
          title: combinedTitle,
          label: combinedTitle, // BZ-3010: label should be the title without item in it
          orders: combinedOrders
        });
        
        seenKeys.add(action.key);
        seenKeys.add(otherKey);
      } else {
        // No matching light order, keep as is
        result.push(action);
        seenKeys.add(action.key);
      }
    } else {
      // Not a light order, keep as is
      result.push(action);
      seenKeys.add(action.key);
    }
  }
  
  return result;
}

// The items an order uses, e.g. "Key" or "Incense + Seal"; "" when none.
export function itemText(ruleset: any, name: string): string {
  const costs = workOrderRow(ruleset, name)?.costs ?? [];
  return costs.map((c: any) => (c.amount > 1 ? `${c.amount} ` : "") + formatEnumName(c.resource)).join(" + ");
}

// Why an order can't start, as text; "" when it can.
export function blockedText(ruleset: any, view: any, order: OrderEntry): string {
  switch (order.blocked) {
    case null:
    case undefined:
      return "";
    case "TARGET_BUSY":
      return "already being worked";
    case "EVENT_CAPACITY":
      return "too many tasks";
    case "MISSING_ITEMS": {
      const costs = workOrderRow(ruleset, order.work_order)?.costs ?? [];
      const short = costs.filter((c: any) => (view?.team?.available?.[c.resource] ?? 0) < c.amount);
      const names = (short.length > 0 ? short : costs).map((c: any) => formatEnumName(c.resource).toLowerCase());
      return names.length > 0 ? `no ${names.join(" or ")}` : "missing items";
    }
    case "NO_FREE_WORKERS": {
      const types = Object.keys(order.free ?? {});
      // The server counts only pillagers that can reach the target's room. When
      // some of the usable types are idle anyway, the room is what's in the way.
      const idle = (view?.pillagers ?? []).some((p: any) =>
        types.includes(p.type) && p.event == null && (p.command === "IDLE" || p.command === "MOVE_TO_ROOM"));
      if (idle) {
        const names = types.map((t) => formatEnumName(t).toLowerCase()).join(" or ");
        return `no free ${names} can reach this room`;
      }
      const min = workOrderRow(ruleset, order.work_order)?.min_workers ?? 1;
      if (types.length === 1) return `needs a free ${formatEnumName(types[0]).toLowerCase()}`;
      return `needs ${min} free ${min === 1 ? "pillager" : "pillagers"}`;
    }
    default:
      return formatEnumName(order.blocked).toLowerCase();
  }
}

// An action is enabled when any of its orders can start.
export function actionEnabled(action: Action): boolean {
  return action.orders.some((o) => !o.blocked);
}

// BZ-3011: For a disabled action, actionReason returns the reason of the first order
// that is not blocked by MISSING_ITEMS. If none and the action's orders have a light,
// for key "PLACE" return "no torch or lamp", for others return "too dark: needs a torch or a lamp".
export function actionReason(ruleset: any, view: any, action: Action): string {
  if (actionEnabled(action)) return "";
  
  // Find the first order that is not blocked by MISSING_ITEMS
  const nonMissingOrder = action.orders.find((order) => order.blocked !== "MISSING_ITEMS");
  
  if (nonMissingOrder) {
    return blockedText(ruleset, view, nonMissingOrder);
  }
  
  // If all orders are blocked by MISSING_ITEMS and the action has a light,
  // return appropriate message
  const hasLight = action.orders.some((order) => lightOf(order.work_order));
  if (hasLight) {
    if (action.key === "PLACE") {
      return "no torch or lamp";
    } else {
      return "too dark: needs a torch or a lamp";
    }
  }
  
  // Otherwise, return the first order's reason
  return blockedText(ruleset, view, action.orders[0]);
}

const STAGE_TEXT: Record<string, string> = {
  PROVISIONING: "fetching items",
  WORKING: "working",
  HAULING: "hauling",
};

// Belzoni milestone 19b: who started a task, from `owner` and the view's seats.
export function starterText(view: any, owner: number | null | undefined): string {
  if (owner == null) return "a player who left";
  const seat = (view?.seats ?? []).find((s: any) => s.player === owner);
  return seat?.account ?? `player ${owner}`;
}

// Belzoni milestone 19b: a task's target as text, and the room page it links
// to (null for a pillager, or an object that is not in a room).
export function taskTarget(view: any, event: any): { text: string; room: number | null } {
  if (event.target_kind === "ROOM") return { text: `room ${event.target_id}`, room: event.target_id };
  if (event.target_kind === "OBJECT") {
    const room = (view?.objects ?? []).find((o: any) => o.id === event.target_id)?.room;
    return { text: `object #${event.target_id}`, room: room ?? null };
  }
  return { text: `pillager #${event.target_id}`, room: null };
}

// Belzoni milestone 19b: the live task a pillager works on (same slot as its
// `event`), or null.
export function pillagerTask(view: any, pillager: any): any {
  if (pillager?.event == null) return null;
  return (view?.events ?? []).find((e: any) => e.slot === pillager.event) ?? null;
}

// Belzoni milestone 19b: "(working, 1.5/3)" for a task.
export function taskProgressText(event: any): string {
  const stage = STAGE_TEXT[event.stage] ?? formatEnumName(event.stage);
  return `(${stage}, ${event.progress}/${event.required})`;
}

// One line per live task on a target, from the view's `events`.
export function taskLines(ruleset: any, view: any, targetKind: "ROOM" | "OBJECT", targetId: number): string[] {
  return (view?.events ?? [])
    .filter((e: any) => e.target_kind === targetKind && e.target_id === targetId)
    .map((e: any) => {
      const workers = (e.workers ?? []).map((id: number) => {
        const type = (view.pillagers ?? []).find((p: any) => p.id === id)?.type;
        return type ? `#${id} ${formatEnumName(type)}` : `#${id}`;
      });
      const stage = STAGE_TEXT[e.stage] ?? formatEnumName(e.stage);
      return `${orderTitle(ruleset, e.work_order)} in progress: ${stage}, ${e.progress}/${e.required}` +
        (workers.length > 0 ? `, ${workers.join(", ")}` : "") +
        (e.started_turn != null ? `, started turn ${e.started_turn} by ${starterText(view, e.owner)}` : "");
    });
}
