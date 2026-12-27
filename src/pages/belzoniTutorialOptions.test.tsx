// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "../AuthContext";
import GameMenuPage from "./GameMenuPage";
import { loadTurnOptions, turnOptionsKey } from "../belzoni/turnOptions";

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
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

describe("belzoni tutorial options saving - core functionality", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    localStorage.setItem("currentAccount", "Player_1");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("FE-980: saves turn options for Belzoni tutorial and navigates to match page", async () => {
    function renderMenu() {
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

    const tutorials = stubApi(async () => new Response(JSON.stringify({ match_id: "m-1" }), { status: 201 }));
    renderMenu();
    fireEvent.click(button("Belzoni"));
    
    // Wait for navigation to happen
    await waitFor(() => {
      const whereElement = screen.getByTestId("where");
      expect(whereElement.textContent).toBe("/bz/m-1");
    });
    
    // Verify the turn options were saved
    expect(loadTurnOptions("m-1", "Player_1")).toEqual({
      auto: true,
      veto: false,
      skipAllIdle: true,
      skipAnyIdle: false
    });
  });

  it("FE-980: does not save turn options when tutorial returns 422", async () => {
    function renderMenu() {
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

    stubApi(async () => new Response(JSON.stringify({ message: "generation failed" }), { status: 422 }));
    renderMenu();
    fireEvent.click(button("Belzoni"));
    
    // Wait for error to be displayed
    await waitFor(() => expect(screen.getByText("generation failed")).toBeTruthy());
    
    // Verify no turn options were saved
    expect(localStorage.getItem(turnOptionsKey("m-1", "Player_1"))).toBeNull();
  });

  it("FE-982: navigates even when localStorage throws during save", async () => {
    function renderMenu() {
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

    // Mock localStorage.setItem to throw an error
    const originalSetItem = localStorage.setItem;
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error("localStorage error");
    });
    
    try {
      const tutorials = stubApi(async () => new Response(JSON.stringify({ match_id: "m-1" }), { status: 201 }));
      renderMenu();
      fireEvent.click(button("Belzoni"));
      
      // Wait for navigation to happen despite localStorage error
      await waitFor(() => {
        const whereElement = screen.getByTestId("where");
        expect(whereElement.textContent).toBe("/bz/m-1");
      });
    } finally {
      // Restore original implementation
      localStorage.setItem = originalSetItem;
    }
  });
});