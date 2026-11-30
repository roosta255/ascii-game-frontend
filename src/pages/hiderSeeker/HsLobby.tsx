import { useHsMatch } from "../../hiderSeeker/HsMatchContext";

export function HsLobby() {
  const { match, account, client, act, error } = useHsMatch();
  
  if (!match) {
    return null;
  }
  
  const isJoined = match.hiders.some((hider: any) => hider.account === account);
  
  return (
    <div>
      <h2>Hider-Seeker</h2>
      <p>Match {match.match_id}, lobby</p>
      <ul>
        {match.hiders.map((hider: any, index: number) => (
          <li key={index}>Hider {hider.hider_id}: {hider.account ?? "open"}</li>
        ))}
      </ul>
      
      {!isJoined && (
        <button onClick={() => act(() => client.joinMatch(match.match_id, account, match.revision))}>
          Join
        </button>
      )}
      
      {match.host === account && (
        <button onClick={() => act(() => client.startMatch(match.match_id, account, match.revision))}>
          Start
        </button>
      )}
      
      {error && <p style={{ color: "red" }}>{error}</p>}
    </div>
  );
}