// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "../AuthContext";
import GameMenuPage from "./GameMenuPage";

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function renderMenu() {
  localStorage.setItem("currentAccount", "Player_1");
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/"]}>
        <Where />
        <Routes>
          <Route path="/" element={<GameMenuPage />} />
          <Route path="*" element={<p>match page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

// Answers tutorial requests with `answer`; other requests get 404.
function stubApi(answer: () => Promise<Response>) {
  const tutorials: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (!String(url).endsWith("/tutorial")) return new Response("{}", { status: 404 });
    tutorials.push({ url: String(url), init });
    return answer();
  }));
  return tutorials;
}

const button = (game: string) => screen.getByRole("button", { name: `${game} tutorial` }) as HTMLButtonElement;
const where = () => screen.getByTestId("where").textContent;

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("61c: tutorial buttons on the main menu", () => {
  it.each([
    ["Puzzle-Dungeon", "/api/tutorial", "/match/m-1"],
    ["Hider-Seeker", "/api/v1/tutorial", "/hs/m-1"],
    ["Belzoni", "/api/v1/belzoni/tutorial", "/bz/m-1"],
  ])("%s starts its tutorial and opens the match", async (game, route, page) => {
    const tutorials = stubApi(async () => new Response(JSON.stringify({ match_id: "m-1" }), { status: 201 }));
    renderMenu();
    expect(button(game).textContent).toBe("Tutorial");
    fireEvent.click(button(game));
    await waitFor(() => expect(where()).toBe(page));
    expect(tutorials).toHaveLength(1);
    expect(tutorials[0].url).toBe(`${API_BASE}${route}`);
    expect(tutorials[0].init?.method).toBe("POST");
    expect(JSON.parse(String(tutorials[0].init?.body))).toEqual({ account: "Player_1" });
  });

  it("sends one request for a double click", async () => {
    let finish: (response: Response) => void = () => {};
    const tutorials = stubApi(() => new Promise((resolve) => { finish = resolve; }));
    renderMenu();
    fireEvent.click(button("Belzoni"));
    await waitFor(() => expect(button("Belzoni").disabled).toBe(true));
    expect(button("Hider-Seeker").disabled).toBe(true);
    expect(button("Puzzle-Dungeon").disabled).toBe(true);
    fireEvent.click(button("Belzoni"));
    finish(new Response(JSON.stringify({ match_id: "m-1" }), { status: 201 }));
    await waitFor(() => expect(where()).toBe("/bz/m-1"));
    expect(tutorials).toHaveLength(1);
  });

  it("shows why a tutorial failed and lets the player try again", async () => {
    const answers = [
      async () => new Response(JSON.stringify({ message: "generation failed" }), { status: 422 }),
      async () => new Response("no", { status: 500 }),
      async (): Promise<Response> => { throw new Error("offline"); },
    ];
    stubApi(() => answers.shift()!());
    renderMenu();
    fireEvent.click(button("Belzoni"));
    expect(await screen.findByText("generation failed")).toBeTruthy();
    expect(where()).toBe("/");
    await waitFor(() => expect(button("Belzoni").disabled).toBe(false));
    fireEvent.click(button("Puzzle-Dungeon"));
    expect(await screen.findByText("Tutorial failed (500)")).toBeTruthy();
    expect(screen.queryByText("generation failed")).toBeNull();
    fireEvent.click(button("Hider-Seeker"));
    expect(await screen.findByText("Tutorial failed")).toBeTruthy();
  });

  it("leaves space below each game", () => {
    renderMenu();
    for (const game of ["Puzzle-Dungeon", "Hider-Seeker", "Belzoni"]) {
      expect(screen.getByRole("link", { name: game }).closest("li")!.style.marginBottom).toBe("1.5rem");
    }
  });
});
