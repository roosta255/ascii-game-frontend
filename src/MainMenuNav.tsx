import { Link } from "react-router-dom";

// Milestone 58: a match table page's only navigation: a "Navigation:" line
// and a list holding one item, Main Menu, at the bottom of the page.
export function MainMenuNav() {
  return (
    <>
      <p>Navigation:</p>
      <ul aria-label="Navigation">
        <li>
          <Link to="/">Main Menu</Link>
        </li>
      </ul>
    </>
  );
}
