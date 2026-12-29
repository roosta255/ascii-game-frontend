// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../AuthContext";
import LobbyPage from "./LobbyPage";
import BelzoniLobbyPage from "./BelzoniLobbyPage";
import HiderSeekerLobbyPage from "./HiderSeekerLobbyPage";

// Mock fetch for testing
const mockFetch = vi.fn();

describe("test content opt-in", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const renderLobbyWithAuth = (lobbyComponent: React.ReactNode, showTestContent: boolean) => {
    return render(
      <AuthProvider mode="session" client={{ 
        me: async () => ({ status: 200, body: { name: "testuser", show_test_content: showTestContent } }),
        setTestContent: async (on: boolean) => ({ status: 200, body: { show_test_content: on } }),
        createAnonymous: async () => ({ status: 200, body: {} }),
        recoveryCode: async () => ({ status: 200, body: {} }),
        recover: async () => ({ status: 200, body: {} }),
        logout: async () => ({ status: 200, body: {} })
      } as any)}>
        <MemoryRouter initialEntries={["/pd"]}>
          {lobbyComponent}
        </MemoryRouter>
      </AuthProvider>
    );
  };

  it("with opt-in off, no request URL contains include_test", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes("/api/generators")) {
        return new Response(JSON.stringify({ generators: ["TUTORIAL"] }), { status: 200 });
      } else if (url.includes("/api/v1/belzoni/ruleset")) {
        return new Response(JSON.stringify({ biomes: [] }), { status: 200 });
      } else if (url.includes("/api/v1/intranets")) {
        return new Response(JSON.stringify({ intranets: [] }), { status: 200 });
      }
      return new Response("", { status: 404 });
    });

    renderLobbyWithAuth(<LobbyPage />, false);
    
    // Wait for the fetches to happen
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("/api/generators"));
      expect(mockFetch).not.toHaveBeenCalledWith(expect.stringContaining("include_test"));
    });
  });

  it("with opt-in on, the generators request ends with include_test=true", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes("/api/generators?include_test=true")) {
        return new Response(JSON.stringify({ generators: ["TUTORIAL"] }), { status: 200 });
      } else if (url.includes("/api/v1/belzoni/ruleset")) {
        return new Response(JSON.stringify({ biomes: [] }), { status: 200 });
      } else if (url.includes("/api/v1/intranets")) {
        return new Response(JSON.stringify({ intranets: [] }), { status: 200 });
      }
      return new Response("", { status: 404 });
    });

    renderLobbyWithAuth(<LobbyPage />, true);
    
    // Wait for the fetches to happen
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("/api/generators?include_test=true"));
    });
  });

  it("with opt-in on, the Belzoni ruleset request ends with include_test=true", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes("/api/generators")) {
        return new Response(JSON.stringify({ generators: ["TUTORIAL"] }), { status: 200 });
      } else if (url.includes("/api/v1/belzoni/ruleset?include_test=true")) {
        return new Response(JSON.stringify({ biomes: [] }), { status: 200 });
      } else if (url.includes("/api/v1/intranets")) {
        return new Response(JSON.stringify({ intranets: [] }), { status: 200 });
      }
      return new Response("", { status: 404 });
    });

    renderLobbyWithAuth(<BelzoniLobbyPage />, true);
    
    // Wait for the fetches to happen
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("/api/v1/belzoni/ruleset?include_test=true"));
    });
  });

  it("with opt-in on, the Hider-Seeker intranets request ends with include_test=true", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes("/api/generators")) {
        return new Response(JSON.stringify({ generators: ["TUTORIAL"] }), { status: 200 });
      } else if (url.includes("/api/v1/belzoni/ruleset")) {
        return new Response(JSON.stringify({ biomes: [] }), { status: 200 });
      } else if (url.includes("/api/v1/intranets?include_test=true")) {
        return new Response(JSON.stringify({ intranets: [] }), { status: 200 });
      }
      return new Response("", { status: 404 });
    });

    renderLobbyWithAuth(<HiderSeekerLobbyPage />, true);
    
    // Wait for the fetches to happen
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("/api/v1/intranets?include_test=true"));
    });
  });

  it("generators with test_generators shows (test) suffix", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes("/api/generators")) {
        return new Response(JSON.stringify({ 
          generators: ["TUTORIAL", "BORROWED_KEY"], 
          test_generators: ["BORROWED_KEY"] 
        }), { status: 200 });
      }
      return new Response("", { status: 404 });
    });

    renderLobbyWithAuth(<LobbyPage />, true);
    
    // Wait for the dropdown to be populated
    await waitFor(() => {
      expect(screen.getByText("TUTORIAL")).toBeInTheDocument();
      expect(screen.getByText("BORROWED_KEY (test)")).toBeInTheDocument();
    });
  });

  it("biomes with is_public false shows (test) suffix", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes("/api/generators")) {
        return new Response(JSON.stringify({ generators: ["TUTORIAL"] }), { status: 200 });
      } else if (url.includes("/api/v1/belzoni/ruleset")) {
        return new Response(JSON.stringify({ 
          biomes: [
            { name: "CAVE", title: "Pirate caves", is_public: true },
            { name: "REEF", title: "Reef", is_public: false }
          ] 
        }), { status: 200 });
      }
      return new Response("", { status: 404 });
    });

    renderLobbyWithAuth(<BelzoniLobbyPage />, true);
    
    // Wait for the dropdown to be populated
    await waitFor(() => {
      expect(screen.getByText("Pirate caves")).toBeInTheDocument();
      expect(screen.getByText("Reef (test)")).toBeInTheDocument();
    });
  });

  it("intranets with is_public false shows (test) suffix", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes("/api/generators")) {
        return new Response(JSON.stringify({ generators: ["TUTORIAL"] }), { status: 200 });
      } else if (url.includes("/api/v1/belzoni/ruleset")) {
        return new Response(JSON.stringify({ biomes: [] }), { status: 200 });
      } else if (url.includes("/api/v1/intranets")) {
        return new Response(JSON.stringify({ 
          intranets: [
            { name: "CORNER_BAKERY" },
            { name: "NEW_BANK", is_public: false }
          ] 
        }), { status: 200 });
      }
      return new Response("", { status: 404 });
    });

    renderLobbyWithAuth(<HiderSeekerLobbyPage />, true);
    
    // Wait for the dropdown to be populated
    await waitFor(() => {
      expect(screen.getByText("Corner Bakery")).toBeInTheDocument();
      expect(screen.getByText("New Bank (test)")).toBeInTheDocument();
    });
  });
});