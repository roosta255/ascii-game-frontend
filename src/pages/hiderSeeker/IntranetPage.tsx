import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { Link } from "react-router-dom";

// The match's intranet data, as the backend describes it (milestone 34b).
export function IntranetPage() {
  const { mode, view, publicView, matchId } = useHsMatch();
  const currentView = mode === "PLAY" ? view : publicView;
  
  if (!currentView) {
    return <p>Loading...</p>;
  }

  const intranet = currentView.intranet;
  
  if (intranet == null) {
    return <p>The match has no intranet.</p>;
  }

  return (
    <>
      <div>
        <h2>Template: {intranet.template}</h2>
      </div>
      
      <div>
        <h3>Business Metrics</h3>
        <table>
          <thead>
            <tr>
              <th>Metric</th>
              <th>Value</th>
              {/* Range column removed per FE-340 */}
            </tr>
          </thead>
          <tbody>
            {intranet.metrics.map((metric: any) => (
              <tr key={metric.name}>
                <td>{metric.name}</td>
                <td>{metric.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      <div>
        <h3>Functors</h3>
        <table>
          <thead>
            <tr>
              <th>Type</th>
              <th>State</th>
              <th>Pips</th>
              <th>Powering Servers</th>
              <th>Feeds</th>
              <th>Required Traits</th>
              <th>Restricted Traits</th>
              <th>Eligible Servers</th>
              {/* Demand, Supply, Service %, and Preferred Traits columns removed per FE-341 */}
            </tr>
          </thead>
          <tbody>
            {intranet.functors.map((functor: any) => {
              // FE-341: only the servers that power it (an OFF functor has none).
              const poweringServerIds: number[] = functor.powered_by ?? [];
              
              return (
                <tr key={functor.slot}>
                  <td>{functor.type}</td>
                  <td>{functor.on ? "ON" : "OFF"}</td>
                  <td>{functor.pips}</td>
                  <td>
                    {poweringServerIds.length > 0 ? (
                      poweringServerIds.map((id: number) => (
                        <div key={id}>
                          <Link to={`/hs/${matchId}/servers/${id}`}>{id}</Link>
                        </div>
                      ))
                    ) : (
                      "none"
                    )}
                  </td>
                  <td>
                    {functor.feeds && functor.feeds.length > 0 ? (
                      functor.feeds.map((feed: string) => (
                        <div key={feed}>{feed}</div>
                      ))
                    ) : (
                      "none"
                    )}
                  </td>
                  <td>
                    {functor.required_traits && functor.required_traits.length > 0 ? (
                      functor.required_traits.map((trait: string) => (
                        <div key={trait}>{trait}</div>
                      ))
                    ) : (
                      "none"
                    )}
                  </td>
                  <td>
                    {functor.restricted_traits && functor.restricted_traits.length > 0 ? (
                      functor.restricted_traits.map((trait: string) => (
                        <div key={trait}>{trait}</div>
                      ))
                    ) : (
                      "none"
                    )}
                  </td>
                  <td>
                    {functor.eligible_server_ids && functor.eligible_server_ids.length > 0 ? (
                      functor.eligible_server_ids.map((id: number) => (
                        <div key={id}>
                          <Link to={`/hs/${matchId}/servers/${id}`}>{id}</Link>
                        </div>
                      ))
                    ) : (
                      "none"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      
      <div>
        <h3>Active Servers</h3>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Type</th>
              <th>Traits</th>
              <th>Pips Used / Total</th>
              <th>Served Functors</th>
            </tr>
          </thead>
          <tbody>
            {(currentView.servers ?? []).map((server: any) => (
              <tr key={server.server_id}>
                <td>
                  <Link to={`/hs/${matchId}/servers/${server.server_id}`}>{server.server_id}</Link>
                </td>
                <td>{server.type}</td>
                <td>
                  {(server.traits ?? []).length > 0 ? (
                    server.traits.map((trait: string) => (
                      <div key={trait}>{trait}</div>
                    ))
                  ) : (
                    "none"
                  )}
                </td>
                <td>{`${server.pips_used}/${server.pips}`}</td>
                <td>
                  {/* FE-342: the functors this server serves (functor_slots), each ON or OFF */}
                  {(server.functor_slots ?? []).length > 0 ? (
                    server.functor_slots.map((slot: number) => {
                      const functor = intranet.functors.find((f: any) => f.slot === slot);
                      return functor ? (
                        <div key={slot}>{`${functor.on ? "ON" : "OFF"} ${functor.type}`}</div>
                      ) : null;
                    })
                  ) : (
                    "none"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}