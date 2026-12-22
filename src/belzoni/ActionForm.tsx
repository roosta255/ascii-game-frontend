import { useState, useEffect } from "react";
import { formatEnumName } from "../functions/formatEnumName";
import { Action, itemText, lightOf } from "./actions";

// Belzoni milestone 9d: the form behind an action button. The player picks
// the item (for a group such as Open) and the pillagers that take part; the
// game picks which ones (start_event with worker_counts).
// Milestone 12a: one slot per pillager the order can take (max_workers). The
// player picks a pillager type for each slot from a list, so no keyboard is
// needed. The slots after min_workers are optional.

export const STALE_REVISION_TEXT = "The turn moved on. The page is up to date now: press Start again.";

interface Props {
  ruleset: any;
  view: any;
  action: Action;
  targetKind: "ROOM" | "OBJECT";
  targetId: number;
  submit: (command: Record<string, unknown>) => Promise<{ status: number; body: any }>;
  onStarted: () => void;
  onClose: () => void;
}

export function ActionForm({ ruleset, view, action, targetKind, targetId, submit, onStarted, onClose }: Props) {
  const [slots, setSlots] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [selectedLight, setSelectedLight] = useState<string>("");

  // Belzoni milestone 25c: an action is one order.
  const row = ruleset?.work_orders?.find((w: any) => w.name === action.orders[0].work_order);
  const min = row?.min_workers ?? 1;
  const max = row?.max_workers ?? 1;
  const types = Object.keys(action.orders[0].free ?? {});
  const picked = Array.from({ length: max }, (_, i) => slots[i] ?? "");
  const filled = picked.filter((t) => t !== "").length;
  
  // Check if any order in the action can start (for light actions, we need to check if at least one order is not blocked)
  // For actions with lights, the Start button should only be enabled when the selected light's order is not blocked
  const hasLight = action.orders.some((order) => lightOf(order.work_order));
  let canStart = filled >= min && filled <= max && !sending;
  
  if (hasLight) {
    // If there's a light, check if the currently selected light's order is blocked
    const selectedOrder = action.orders.find((order) => lightOf(order.work_order) === selectedLight);
    if (selectedOrder) {
      canStart = canStart && !selectedOrder.blocked;
    } else {
      // If no order matches the selected light, default to checking if any order is not blocked
      canStart = action.orders.some((o) => !o.blocked) && canStart;
    }
  } else {
    // For actions without lights, use the original logic
    canStart = action.orders.some((o) => !o.blocked) && canStart;
  }

  // Free pillagers of a type that the other slots have not taken.
  const left = (type: string, slot: number) =>
    (action.orders[0].free[type] ?? 0) - picked.filter((t, i) => i !== slot && t === type).length;

  const pick = (slot: number, type: string) => {
    const next = [...picked];
    next[slot] = type;
    setSlots(next);
  };

  const start = async () => {
    setSending(true);
    setError(null);
    const workerCounts: Record<string, number> = {};
    for (const t of picked) if (t !== "") workerCounts[t] = (workerCounts[t] ?? 0) + 1;
    
    // Determine the work order to submit based on whether we have a light
    let workOrder = action.orders[0].work_order;
    if (action.orders.some((order) => lightOf(order.work_order))) {
      // If this action has lights, use the selected light to construct the proper work order
      if (selectedLight) {
        workOrder = `${action.key}_${selectedLight}`;
      }
    }
    
    const response = await submit({
      type: "start_event",
      work_order: workOrder,
      target: { kind: targetKind, id: targetId },
      worker_counts: workerCounts,
    });
    setSending(false);
    if (response.status === 200) {
      onStarted();
    } else {
      if (response.body?.error === "STALE_REVISION") {
        setError(STALE_REVISION_TEXT);
      } else {
        setError(response.body?.message ?? response.body?.error ?? `Could not start (${response.status})`);
      }
    }
  };

  // Find the first order that can start to set initial selection
  useEffect(() => {
    if (hasLight && !selectedLight) {
      let initialSelectedLight = "";
      const firstUsableOrder = action.orders.find((order) => !order.blocked);
      if (firstUsableOrder) {
        initialSelectedLight = lightOf(firstUsableOrder.work_order);
      } else {
        // If none can start, default to the first order
        initialSelectedLight = lightOf(action.orders[0].work_order);
      }
      setSelectedLight(initialSelectedLight);
    }
  }, [hasLight, selectedLight, action]);

  const items = itemText(ruleset, action.orders[0].work_order);
  return (
    <form aria-label={`${action.title} form`} onSubmit={(e) => { e.preventDefault(); if (canStart) start(); }}>
      <div>{action.title}</div>
      {hasLight ? (
        <label>
          Light
          <select 
            aria-label="Light" 
            value={selectedLight} 
            onChange={(e) => setSelectedLight(e.target.value)}
          >
            {action.orders.map((order) => {
              const light = lightOf(order.work_order);
              const count = view?.team?.available?.[light] ?? 0;
              return (
                <option 
                  key={order.work_order} 
                  value={light} 
                  disabled={!!order.blocked}
                >
                  {`${formatEnumName(light)} (${count} free)`}
                </option>
              );
            })}
          </select>
        </label>
      ) : items && <div>Uses: {items}</div>}
      <fieldset>
        <legend>Pillagers</legend>
        {picked.map((type, slot) => (
          <div key={slot}>
            <label>
              {`Slot ${slot + 1}${slot >= min ? " (optional)" : ""}`}{" "}
              <select aria-label={`Slot ${slot + 1}`} value={type} onChange={(e) => pick(slot, e.target.value)}>
                <option value="">Empty</option>
                {types.map((t) => (
                  <option key={t} value={t} disabled={t !== type && left(t, slot) <= 0}>
                    {`${formatEnumName(t)} (${left(t, slot)} free)`}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ))}
        <div>{`Picked: ${filled} (needs ${min === max ? `${min}` : `${min}-${max}`})`}</div>
      </fieldset>
      {error && <p style={{ color: "red" }}>{error}</p>}
      <button type="submit" disabled={!canStart}>Start</button>{" "}
      <button type="button" onClick={onClose}>Close</button>
    </form>
  );
}
