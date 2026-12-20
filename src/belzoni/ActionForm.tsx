import { useState } from "react";
import { formatEnumName } from "../functions/formatEnumName";
import { Action, itemText } from "./actions";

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

  // Belzoni milestone 25c: an action is one order.
  const order = action.orders[0];
  const row = ruleset?.work_orders?.find((w: any) => w.name === order.work_order);
  const min = row?.min_workers ?? 1;
  const max = row?.max_workers ?? 1;
  const types = Object.keys(order.free ?? {});
  const picked = Array.from({ length: max }, (_, i) => slots[i] ?? "");
  const filled = picked.filter((t) => t !== "").length;
  const canStart = !order.blocked && filled >= min && filled <= max && !sending;

  // Free pillagers of a type that the other slots have not taken.
  const left = (type: string, slot: number) =>
    (order.free[type] ?? 0) - picked.filter((t, i) => i !== slot && t === type).length;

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
    const response = await submit({
      type: "start_event",
      work_order: order.work_order,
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

  const items = itemText(ruleset, order.work_order);
  return (
    <form aria-label={`${action.title} form`} onSubmit={(e) => { e.preventDefault(); if (canStart) start(); }}>
      <div>{action.title}</div>
      {items && <div>Uses: {items}</div>}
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
