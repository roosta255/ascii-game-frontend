import { useState } from "react";
import { formatEnumName } from "../functions/formatEnumName";
import { Action, blockedText, itemText } from "./actions";

// Belzoni milestone 9d: the form behind an action button. The player picks
// the item (for a group such as Open) and how many free pillagers of each
// usable type take part; the game picks which ones (start_event with
// worker_counts).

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
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const order = action.orders.find((o) => o.work_order === chosen) ?? firstOpen;
  const row = ruleset?.work_orders?.find((w: any) => w.name === order.work_order);
  const min = row?.min_workers ?? 1;
  const max = row?.max_workers ?? 1;
  const types = Object.keys(order.free ?? {});
  const total = types.reduce((sum, t) => sum + (counts[t] ?? 0), 0);
  const canStart = !order.blocked && total >= min && total <= max && !sending;

  const choose = (name: string) => {
    setChosen(name);
    setCounts({});
    setError(null);
  };

  const start = async () => {
    setSending(true);
    setError(null);
    const workerCounts: Record<string, number> = {};
    for (const t of types) if ((counts[t] ?? 0) > 0) workerCounts[t] = counts[t];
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
        {types.map((t) => (
          <div key={t}>
            <label>
              {formatEnumName(t)} ({order.free[t]} free){" "}
              <input
                type="number"
                aria-label={formatEnumName(t)}
                min={0}
                max={order.free[t]}
                value={counts[t] ?? 0}
                onChange={(e) => {
                  const n = Math.max(0, Math.min(order.free[t], Math.floor(Number(e.target.value) || 0)));
                  setCounts({ ...counts, [t]: n });
                }}
              />
            </label>
          </div>
        ))}
        <div>Total: {total} (needs {min === max ? `${min}` : `${min}-${max}`})</div>
      </fieldset>
      {error && <p style={{ color: "red" }}>{error}</p>}
      <button type="submit" disabled={!canStart}>Start</button>{" "}
      <button type="button" onClick={onClose}>Close</button>
    </form>
  );
}
