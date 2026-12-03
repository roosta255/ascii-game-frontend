import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { parentPath } from "./parentPath";

// react-router keeps the position in the history stack in history.state.idx.
function historyIdx(): number | null {
  const idx = window.history.state?.idx;
  return typeof idx === "number" ? idx : null;
}

// Makes the browser Back button go to the parent screen (see parentPath)
// rather than the previous history entry. At the top (main menu or login)
// Back leaves the app.
//
// A Back is a POP to a lower history index. When one lands, this pushes the
// parent of the page that was showing before it. It runs as a layout effect,
// so the page of the popped entry is never painted.
export function useBackGoesUp() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const shown = useRef<{ pathname: string; idx: number | null } | null>(null);

  useLayoutEffect(() => {
    const idx = historyIdx();
    const before = shown.current;

    if (before === null) {
      // First render. Opened straight on an inner page (deep link, reload):
      // add one entry so the first Back stays in the app. The entry under it
      // gets its own key, or the router would see that Back as no change.
      if (idx === 0 && parentPath(location.pathname) !== null) {
        const state = window.history.state;
        window.history.replaceState({ ...state, key: "entry" }, "");
        window.history.pushState({ ...state, idx: 1 }, "");
        shown.current = { pathname: location.pathname, idx: 1 };
      } else {
        shown.current = { pathname: location.pathname, idx };
      }
      return;
    }

    shown.current = { pathname: location.pathname, idx };
    if (navigationType !== "POP") return;
    // Forward button, or an entry from before react-router tracked it.
    if (idx === null || before.idx === null || idx >= before.idx) return;

    const parent = parentPath(before.pathname);
    if (parent === null) {
      // Back from the main menu: step past every entry this app made.
      window.history.go(-(idx + 1));
      return;
    }
    navigate(parent);
  }, [location, navigationType, navigate]);
}
