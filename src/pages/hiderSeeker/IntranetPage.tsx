import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { Link } from "react-router-dom";

// The match's intranet data, as the backend describes it (milestone 32).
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
              <th>Range</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(intranet.business).map(([name, metric]: [string, any]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{metric.value}</td>
                <td>{metric.min}-{metric.max}</td>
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
              <th>Demand</th>
              <th>Supply</th>
              <th>Service %</th>
              <th>Servers</th>
              <th>Required Traits</th>
              <th>Restricted Traits</th>
              <th>Preferred Traits</th>
              <th>Eligible Servers</th>
            </tr>
          </thead>
          <tbody>
            {intranet.functors.map((functor: any) => (
              <tr key={functor.slot}>
                <td>{functor.type}</td>
                <td>{functor.state}</td>
                <td>{functor.demand}</td>
                <td>{functor.supply}</td>
                <td>{functor.service_percent}</td>
                <td>
                  {functor.server_ids.length > 0 ? (
                    functor.server_ids.map((id: number) => (
                      <div key={id}>
                        <Link to={`/hs/${matchId}/servers/${id}`}>{id}</Link>
                      </div>
                    ))
                  ) : (
                    "none"
                  )}
                </td>
                <td>
                  {functor.required_traits.length > 0 ? (
                    functor.required_traits.map((trait: string) => (
                      <div key={trait}>{trait}</div>
                    ))
                  ) : (
                    "none"
                  )}
                </td>
                <td>
                  {functor.restricted_traits.length > 0 ? (
                    functor.restricted_traits.map((trait: string) => (
                      <div key={trait}>{trait}</div>
                    ))
                  ) : (
                    "none"
                  )}
                </td>
                <td>
                  {functor.preferred_traits.length > 0 ? (
                    functor.preferred_traits.map((trait: string) => (
                      <div key={trait}>{trait}</div>
                    ))
                  ) : (
                    "none"
                  )}
                </td>
                <td>
                  {functor.eligible_server_ids.length > 0 ? (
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
            ))}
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
                <td>
                  {intranet.functors
                    .filter((functor: any) => functor.server_ids.includes(server.server_id))
                    .map((functor: any) => (
                      <div key={functor.slot}>{functor.type}</div>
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