import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { createBzClient } from "../../belzoni/bzApi";
import { roomLines } from "../../belzoni/roomRows";
import { knowledgeText, objectLines } from "../../belzoni/objectRows";
import { Action, actionEnabled, actionReason, groupActions, taskLines } from "../../belzoni/actions";
import { ActionForm } from "../../belzoni/ActionForm";
import { useAuth } from "../../AuthContext";
import { CARD_STYLE } from "../../hiderSeeker/cards";
import { BZ_REFRESH_MS } from "./BelzoniMatchPage";
import { BzMenuWithNews } from "../../belzoni/BzMenuWithNews";
import { finishedText } from "../../belzoni/site";

const client = createBzClient(API_BASE, (url, init) => fetch(url, init));

// /bz/<id>/rooms/<room> (milestone 6d): one room of a started match, its
// objects (each boxed) and the actions (work orders) the player may give for
// each object and for the room itself. Milestone 9d: each action is a button
// that opens a form (item, pillager counts); live tasks show on their target.
export default function BelzoniRoomPage() {
  const { matchId, roomId } = useParams<{ matchId: string; roomId: string }>();
  const { account } = useAuth();
  const [view, setView] = useState<any | null>(null);
  const [ruleset, setRuleset] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<{ kind: "ROOM" | "OBJECT"; id: number; key: string } | null>(null);

  const load = useCallback(async () => {
    const response = await client.getMatch(matchId!, account!);
    if (response.status === 200) {
      setView(response.body);
      setError(null);
    } else {
      setError(response.body?.message ?? `Could not load the match (${response.status})`);
    }
  }, [matchId, account]);

  useEffect(() => {
    load();
    const timer = setInterval(load, BZ_REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    client.getRuleset().then((response) => {
      if (response.status === 200) setRuleset(response.body);
    });
  }, []);

  // Milestone 56: no header links line; the Navigation bar below has them.
  if (!view) {
    return <div style={{ padding: 16 }}><p>{error ?? "Loading..."}</p><BzMenuWithNews matchId={matchId!} view={null} /></div>;
  }

  const room = (view.rooms ?? []).find((r: any) => String(r.id) === roomId);
  if (!room) {
    return <div style={{ padding: 16 }}><p>This room is not known yet.</p><BzMenuWithNews matchId={matchId!} view={null} /></div>;
  }

  const isPlayer = view.audience === "PLAYER";
  const objects = (view.objects ?? []).filter((o: any) => o.room === room.id);
  const submit = async (command: Record<string, unknown>) => {
    const response = await client.submitCommand(matchId!, account!, command, view.revision);
    if (response.status === 409) {
      await load();
    }
    return response;
  };
  
  const finished = finishedText(view);
  
  const actionList = (label: string, kind: "ROOM" | "OBJECT", id: number, subject: any) => {
    // BZ-2952: a finished match
    if (finished) return <p>No actions: the match is over.</p>;
    if (!isPlayer) return <div>Actions show for players in the match.</div>;
    const actions = groupActions(ruleset, subject.orders);
    if (actions.length === 0) return <div>No actions now.</div>;
    const open = form && form.kind === kind && form.id === id ? actions.find((a) => a.key === form.key) : undefined;
    return (
      <div>
        <ul aria-label={label} style={{ margin: 0, paddingLeft: "1.25rem" }}>
          {actions.map((action: Action) => {
            const reason = actionReason(ruleset, view, action);
            return (
              <li key={action.key}>
                <button type="button" disabled={!actionEnabled(action)} onClick={() => setForm({ kind, id, key: action.key })}>
                  {action.label}
                </button>
                {reason && <span> {reason}</span>}
              </li>
            );
          })}
        </ul>
        {open && (
          <ActionForm
            key={`${kind}-${id}-${open.key}`}
            ruleset={ruleset}
            view={view}
            action={open}
            targetKind={kind}
            targetId={id}
            submit={submit}
            onStarted={() => { setForm(null); load(); }}
            onClose={() => setForm(null)}
          />
        )}
      </div>
    );
  };
  const tasks = (kind: "ROOM" | "OBJECT", id: number) => {
    const lines = taskLines(ruleset, view, kind, id);
    return lines.length === 0 ? null : (
      <ul aria-label={`${kind === "ROOM" ? "Room" : "Object"} ${id} tasks`} style={{ margin: 0, paddingLeft: "1.25rem" }}>
        {lines.map((line, index) => <li key={index}>{line}</li>)}
      </ul>
    );
  };

  return (
    <div style={{ padding: 16 }}>
      {finished && <p>{finished}</p>}
      <div data-testid="room-summary" style={CARD_STYLE}>
        {roomLines(view, room).map((line, index) => <div key={index}>{line}</div>)}
        {(room.knowledge ?? []).map((entry: any) => <div key={entry.trait}>{knowledgeText(entry)}</div>)}
        {tasks("ROOM", room.id)}
        <div>Room actions:</div>
        {actionList(`Room ${room.id} actions`, "ROOM", room.id, room)}
      </div>
      <h3>Objects</h3>
      {room.hidden ? (
        <p>Objects show once the room is investigated.</p>
      ) : objects.length === 0 ? (
        <p>No objects in this room.</p>
      ) : (
        <table aria-label="Objects">
          <tbody>
            {objects.map((object: any) => (
              <tr key={object.id}>
                <td>
                  <div data-testid="object-card" style={CARD_STYLE}>
                    {objectLines(ruleset, object).map((line, index) => <div key={index}>{line}</div>)}
                    {tasks("OBJECT", object.id)}
                    <div>Actions:</div>
                    {actionList(`Object ${object.id} actions`, "OBJECT", object.id, object)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {error && <p style={{ color: "red" }}>{error}</p>}
      <BzMenuWithNews matchId={matchId!} view={view} />
    </div>
  );
}
