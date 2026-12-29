// @vitest-environment jsdom
import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../AuthContext";
import type { AuthClient } from "../authApi";
import LobbyPage from "./LobbyPage";
import BelzoniLobbyPage from "./BelzoniLobbyPage";
import HiderSeekerLobbyPage from "./HiderSeekerLobbyPage";

const REFUSAL = 'This level is test content. Turn on "Show test content" on the Account page.';
const OPEN_MATCH = {
  filename: "m1", username: "bob", host: "bob", generator: "BORROWED_KEY", isCompleted: false, isStarted: false,
  isFull: false, isEmpty: false, turners: [], titan: { player: { account: "bob" } }, builders: [],
};

function stubApi(matches: string[] = []) {
  const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
    if (init?.method === "POST") return new Response(REFUSAL, { status: 403 });
    if (url.includes("/api/generators")) {
      return json({ generators: ["TUTORIAL", "BORROWED_KEY"], test_generators: ["BORROWED_KEY"] });
    }
    if (url.includes("/api/v1/belzoni/ruleset")) {
      return json({ biomes: [{ name: "CAVE", title: "Pirate caves", is_public: true }, { name: "REEF", title: "Reef", is_public: false }] });
    }
    if (url.includes("/api/v1/intranets")) {
      return json({ intranets: [{ name: "CORNER_BAKERY" }, { name: "NEW_BANK", is_public: false }] });
    }
    if (url.endsWith("/api/match/m1")) return json(JSON.stringify(OPEN_MATCH));
    return json({ matches });
  });
  vi.stubGlobal("fetch", fetchFn);
  return () => fetchFn.mock.calls.map(([url]) => url);
}

function renderLobby(lobby: ReactNode, optedIn: boolean) {
  localStorage.setItem("currentAccount", "alice");
  const me = { user_id: "u1", name: "alice", has_recovery_code: false, show_test_content: optedIn };
  const client = { me: vi.fn(async () => ({ status: 200, body: me })) } as unknown as AuthClient;
  render(
    <AuthProvider mode="session" client={client}>
      <MemoryRouter>{lobby}</MemoryRouter>
    </AuthProvider>
  );
}

const option = (name: string) => screen.findByRole("option", { name }) as Promise<HTMLOptionElement>;

describe("milestone 63b: test content in the lobbies", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it.each([
    ["Puzzle-Dungeon", <LobbyPage />, "/api/generators", "TUTORIAL"],
    ["Belzoni", <BelzoniLobbyPage />, "/api/v1/belzoni/ruleset", "Pirate caves"],
    ["Hider-Seeker", <HiderSeekerLobbyPage />, "/api/v1/intranets", "Corner Bakery"],
  ])("FE-1102: %s asks for test content only with the opt-in on", async (_game, lobby, route, shown) => {
    let urls = stubApi();
    renderLobby(lobby, false);
    await option(shown);
    expect(urls().some((url) => url.endsWith(route))).toBe(true);
    expect(urls().some((url) => url.includes("include_test"))).toBe(false);

    urls = stubApi();
    renderLobby(lobby, true);
    await waitFor(() => expect(urls().some((url) => url.endsWith(`${route}?include_test=true`))).toBe(true));
  });

  it("FE-1104: a test generator is marked, and keeps its plain value", async () => {
    stubApi();
    renderLobby(<LobbyPage />, true);
    expect((await option("BORROWED_KEY (test)")).value).toBe("BORROWED_KEY");
    expect((await option("TUTORIAL")).value).toBe("TUTORIAL");
  });

  it("FE-1104: a biome that is not public is marked", async () => {
    stubApi();
    renderLobby(<BelzoniLobbyPage />, true);
    expect((await option("Reef (test)")).value).toBe("REEF");
    await option("Pirate caves");
  });

  it("FE-1104: an intranet that is not public is marked; an absent is_public marks nothing", async () => {
    stubApi();
    renderLobby(<HiderSeekerLobbyPage />, true);
    expect((await option("New Bank (test)")).value).toBe("NEW_BANK");
    await option("Corner Bakery");
  });

  it("FE-1105: a refused create shows the server's message", async () => {
    stubApi();
    renderLobby(<LobbyPage />, true);
    await option("BORROWED_KEY (test)");
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: "try" } });
    fireEvent.change(screen.getByLabelText(/Generator/), { target: { value: "BORROWED_KEY" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Match" }));
    expect(await screen.findByText(REFUSAL)).toBeTruthy();
  });

  it("FE-1105: a refused join shows the server's message", async () => {
    stubApi(["m1"]);
    renderLobby(<LobbyPage />, true);
    fireEvent.click(await screen.findByRole("button", { name: /Join/ }));
    expect(await screen.findByText(REFUSAL)).toBeTruthy();
  });
});
