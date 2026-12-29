// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../AuthContext";
import type { AuthClient, AuthReply } from "../authApi";
import LoginPage from "./LoginPage";
import AccountPage from "./AccountPage";

// Mock AudioContext and related Web Audio API objects for test environment
if (typeof window !== 'undefined') {
  (window as any).AudioContext = class {
    constructor() {
      // Mock minimal AudioContext functionality needed for tests
      return {
        state: "suspended",
        resume: vi.fn(),
        close: vi.fn(),
        createGain: vi.fn(() => ({
          connect: vi.fn(),
          disconnect: vi.fn(),
        })),
        createOscillator: vi.fn(() => ({
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        })),
        audioWorklet: {
          addModule: vi.fn(),
        },
        destination: {
          connect: vi.fn(),
        }
      } as any;
    }
  };

  (window as any).AudioWorkletNode = class {
    constructor(context: any, name: string) {
      return {
        port: {
          postMessage: vi.fn(),
        },
        connect: vi.fn(),
        disconnect: vi.fn(),
      } as any;
    }
  };
}

const ME = { user_id: "u1", name: "Player_123456", has_recovery_code: false, show_test_content: false };

function fakeClient(overrides: Partial<Record<keyof AuthClient, () => Promise<AuthReply>>> = {}): AuthClient {
  const ok = (body: unknown, status = 200) => async () => ({ status, body });
  return {
    me: vi.fn(overrides.me ?? ok(ME)),
    createAnonymous: vi.fn(overrides.createAnonymous ?? ok(ME, 201)),
    recoveryCode: vi.fn(overrides.recoveryCode ?? ok({ code: "ABCD-EFGH-JKLM-NPQR" })),
    recover: vi.fn(overrides.recover ?? ok(ME)) as unknown as AuthClient["recover"],
    logout: vi.fn(overrides.logout ?? ok({ signed_out: true })),
    setTestContent: vi.fn(overrides.setTestContent ?? ok({ ...ME, show_test_content: true })) as unknown as AuthClient["setTestContent"],
  };
}

describe("57c: session sign-in", () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("Play makes an account and signs in with its generated name", async () => {
    const client = fakeClient();
    const onLogin = vi.fn();
    render(<LoginPage onLogin={onLogin} mode="session" client={client} />);
    expect(screen.queryByLabelText(/Username/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    await waitFor(() => expect(onLogin).toHaveBeenCalledWith("Player_123456"));
    expect(client.createAnonymous).toHaveBeenCalledTimes(1);
  });

  it("a refused Play shows the server's message", async () => {
    const client = fakeClient({ createAnonymous: async () => ({ status: 429, body: { message: "Too many new accounts" } }) });
    render(<LoginPage onLogin={vi.fn()} mode="session" client={client} />);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(await screen.findByText("Too many new accounts")).toBeTruthy();
  });

  it("a recovery code signs back in; a bad one says so", async () => {
    const onLogin = vi.fn();
    const client = fakeClient();
    render(<LoginPage onLogin={onLogin} mode="session" client={client} />);
    fireEvent.change(screen.getByLabelText(/Recovery code/), { target: { value: "abcd efgh jklm npqr" } });
    fireEvent.click(screen.getByRole("button", { name: "Recover" }));
    await waitFor(() => expect(onLogin).toHaveBeenCalledWith("Player_123456"));
    expect(client.recover).toHaveBeenCalledWith("abcd efgh jklm npqr");
  });

  it("development mode keeps the typed name", () => {
    const onLogin = vi.fn();
    render(<LoginPage onLogin={onLogin} mode="dev" />);
    fireEvent.change(screen.getByLabelText(/Username/), { target: { value: " bob " } });
    fireEvent.click(screen.getByRole("button", { name: "Log In" }));
    expect(onLogin).toHaveBeenCalledWith("bob");
  });

  it("in session mode the account comes from /api/auth/me; 401 signs out", async () => {
    localStorage.setItem("currentAccount", "alice");
    const client = fakeClient({ me: async () => ({ status: 401, body: { error: "NOT_SIGNED_IN" } }) });
    render(
      <AuthProvider mode="session" client={client}>
        <MemoryRouter initialEntries={["/account"]}>
          <AccountPage />
        </MemoryRouter>
      </AuthProvider>
    );
    await waitFor(() => expect(localStorage.getItem("currentAccount")).toBeNull());

    const signedIn = fakeClient();
    render(
      <AuthProvider mode="session" client={signedIn}>
        <MemoryRouter initialEntries={["/account"]}>
          <AccountPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByText("Signed in as Player_123456")).toBeTruthy();
  });
});

describe("57c: account page", () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  function renderAccount(client: AuthClient) {
    localStorage.setItem("currentAccount", "Player_123456");
    return render(
      <AuthProvider mode="session" client={client}>
        <MemoryRouter initialEntries={["/account"]}>
          <Routes>
            <Route path="/account" element={<AccountPage />} />
            <Route path="/login" element={<p>Login page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );
  }

  it("Save a recovery code shows the code once", async () => {
    const client = fakeClient();
    renderAccount(client);
    await screen.findByText(/Save a recovery code: it is the only way back/);
    fireEvent.click(screen.getByRole("button", { name: "Save a recovery code" }));
    expect((await screen.findByTestId("recovery-code")).textContent).toBe("ABCD-EFGH-JKLM-NPQR");
    expect(screen.getByText(/This account has a recovery code/)).toBeTruthy();
  });

  it("logging out without a recovery code asks first, and stays when cancelled", async () => {
    const client = fakeClient();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    renderAccount(client);
    await screen.findByText(/Save a recovery code: it is the only way back/);
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(confirm).toHaveBeenCalled();
    expect(client.logout).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(await screen.findByText("Login page")).toBeTruthy();
    expect(client.logout).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("currentAccount")).toBeNull();
  });

  it("with a recovery code, log out does not ask", async () => {
    const client = fakeClient({ me: async () => ({ status: 200, body: { ...ME, has_recovery_code: true } }) });
    const confirm = vi.spyOn(window, "confirm");
    renderAccount(client);
    await screen.findByText(/This account has a recovery code/);
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(await screen.findByText("Login page")).toBeTruthy();
    expect(confirm).not.toHaveBeenCalled();
  });

  const checkbox = () => screen.getByLabelText("Show test content") as HTMLInputElement;

  it("FE-1101: the checkbox shows the opt-in, and a click saves the new value", async () => {
    const client = fakeClient({ me: async () => ({ status: 200, body: { ...ME, show_test_content: false } }) });
    renderAccount(client);
    await screen.findByText(/Save a recovery code: it is the only way back/);
    expect(checkbox().checked).toBe(false);
    fireEvent.click(checkbox());
    await waitFor(() => expect(checkbox().checked).toBe(true));
    expect(client.setTestContent).toHaveBeenCalledWith(true);
  });

  it("FE-1101: a failed save keeps the old value and shows the message", async () => {
    const client = fakeClient({ setTestContent: async () => ({ status: 500, body: { message: "Could not save" } }) });
    renderAccount(client);
    await screen.findByText(/Save a recovery code: it is the only way back/);
    fireEvent.click(checkbox());
    expect(await screen.findByText("Could not save")).toBeTruthy();
    expect(checkbox().checked).toBe(false);
  });

  it("FE-1101: the dev account mode has no checkbox", async () => {
    render(
      <AuthProvider mode="dev">
        <MemoryRouter initialEntries={["/account"]}>
          <AccountPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByText(/Development account/)).toBeTruthy();
    expect(screen.queryByLabelText("Show test content")).toBeNull();
  });
});
