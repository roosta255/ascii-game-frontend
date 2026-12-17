import { useState } from "react";
import { formatEnumName } from "../functions/formatEnumName";
import { Action, blockedText, itemText } from "./actions";

// Belzoni milestone 9d: the form behind an action button. The player picks
// the item (for a group such as Open) and the pillagers that take part; the
// game picks which ones (start_event with worker_counts).
// Milestone 12a: one slot per pillager the order can take (max_workers). The
// player picks a pillager type for each slot from a list, so no keyboard is
// needed. The slots after min_workers are optional.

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
  const firstOpen = action.orders.find((o) => !o.blocked) ?? action.orders[0];
  const [chosen, setChosen] = useState<string>(firstOpen.work_order);
  const [slots, setSlots] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const order = action.orders.find((o) => o.work_order === chosen) ?? firstOpen;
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

  const choose = (name: string) => {
    setChosen(name);
    setSlots([]);
    setError(null);
  };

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
      setError(response.body?.message ?? response.body?.error ?? `Could not start (${response.status})`);
    }
  };

  const items = itemText(ruleset, order.work_order);
  return (
    <form aria-label={`${action.title} form`} onSubmit={(e) => { e.preventDefault(); if (canStart) start(); }}>
      <div>{action.title}</div>
      {action.orders.length > 1 ? (
        <fieldset>
          <legend>Item</legend>
          {action.orders.map((o) => {
            const reason = blockedText(ruleset, view, o);
            const label = itemText(ruleset, o.work_order) || formatEnumName(o.work_order);
            return (
              <div key={o.work_order}>
                <label>
                  <input
                    type="radio"
                    name="item"
                    value={o.work_order}
                    checked={o.work_order === order.work_order}
                    disabled={!!o.blocked}
                    onChange={() => choose(o.work_order)}
                  />
                  {label}
                </label>
                {reason && <span> ({reason})</span>}
              </div>
            );
          })}
        </fieldset>
      ) : (
        items && <div>Uses: {items}</div>
      )}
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
