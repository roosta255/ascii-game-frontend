// @vitest-environment jsdom
import type { JSX } from "react";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../AuthContext";
import LobbyPage from "./LobbyPage";
import HiderSeekerLobbyPage from "./HiderSeekerLobbyPage";
import BelzoniLobbyPage from "./BelzoniLobbyPage";

// Milestone 58: each game's match table page has no Main Menu link at the
// top; it is the one item of a "Navigation" list at the bottom.
describe("match table pages: Main Menu under Navigation at the bottom", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const pages: [string, () => JSX.Element][] = [
    ["Puzzle-Dungeon", () => <LobbyPage />],
    ["Hider-Seeker", () => <HiderSeekerLobbyPage />],
    ["Belzoni", () => <BelzoniLobbyPage />],
  ];

  for (const [game, page] of pages) {
    it(`${game}: the only Main Menu link is the last thing on the page`, async () => {
      vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ matches: [] }), { status: 200 })));
      localStorage.setItem("currentAccount", "alice");
      const { container } = render(
        <AuthProvider>
          <MemoryRouter>{page()}</MemoryRouter>
        </AuthProvider>
      );
      const nav = await screen.findByRole("list", { name: "Navigation" });
      const items = within(nav).getAllByRole("listitem");
      expect(items.length).toBe(1);
      const link = within(items[0]).getByRole("link");
      expect(link.textContent).toBe("Main Menu");
      expect(link.getAttribute("href")).toBe("/");
      expect(screen.getAllByRole("link", { name: "Main Menu" })).toEqual([link]);
      expect(nav.previousElementSibling?.textContent).toBe("Navigation:");
      const pageRoot = container.firstElementChild as HTMLElement;
      expect(pageRoot.lastElementChild).toBe(nav);
    });
  }
});
