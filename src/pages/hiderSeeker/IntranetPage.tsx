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
  
  if (!intranet) {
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
              // Use powered_by if available, otherwise server_ids
              let poweringServerIds: number[] = [];
              if (functor.powered_by && functor.powered_by.length > 0) {
                poweringServerIds = [...functor.powered_by]; // Create a copy to avoid mutation issues
              } else if (functor.server_ids) {
                poweringServerIds = [...functor.server_ids]; // Create a copy to avoid mutation issues
              }
              
              // Ensure no duplicates by using Set
              const uniqueServerIds = [...new Set(poweringServerIds)];
              
              return (
                <tr key={functor.slot}>
                  <td>{functor.type}</td>
                  <td>{functor.on ? "ON" : "OFF"}</td>
                  <td>{functor.pips}</td>
                  <td>
                    {uniqueServerIds.length > 0 ? (
                      uniqueServerIds.map((id: number) => (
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
                <td>{server.pips_used}/{server.pips}</td>
                <td>
                  {intranet.functors
                    .filter((functor: any) => {
                      // Check if this server powers the functor (using powered_by or server_ids)
                      const poweringServerIds = functor.powered_by && functor.powered_by.length > 0 
                        ? [...functor.powered_by] 
                        : functor.server_ids || [];
                      return poweringServerIds.includes(server.server_id);
                    })
                    .map((functor: any) => (
                      <div key={functor.slot}>{functor.on ? "ON" : "OFF"} {functor.type}</div>
                    ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}