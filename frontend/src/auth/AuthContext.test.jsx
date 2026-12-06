import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";

const { post } = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock("../api/client", () => ({
  default: { post },
}));

function makeToken(role) {
  const encode = (value) =>
    btoa(JSON.stringify(value))
      .replace(/=+$/, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");

  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({
    sub: "user@smartcanteen.com",
    role,
    exp: Math.floor(Date.now() / 1000) + 3600,
  });

  return `${header}.${payload}.signature`;
}

function Probe() {
  const { user, logout, login } = useAuth();
  return (
    <>
      <span>{user ? user.role : "anonymous"}</span>
      <button onClick={logout}>Keluar</button>
      <button onClick={() => login("admin@smartcanteen.com", "x")}>
        Ganti role
      </button>
    </>
  );
}

describe("AuthProvider role theme", () => {
  it("applies data-role on the document root from the session token", () => {
    localStorage.setItem("smart_canteen_token", makeToken("ADMIN"));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );

    expect(document.documentElement).toHaveAttribute("data-role", "admin");
    expect(screen.getByText("ADMIN")).toBeInTheDocument();
  });

  it("maps student and merchant roles to their tokens", () => {
    localStorage.setItem("smart_canteen_token", makeToken("MERCHANT"));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    expect(document.documentElement).toHaveAttribute("data-role", "merchant");
  });

  it("removes data-role on logout", async () => {
    const user = userEvent.setup();
    localStorage.setItem("smart_canteen_token", makeToken("STUDENT"));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    expect(document.documentElement).toHaveAttribute("data-role", "student");

    await user.click(screen.getByRole("button", { name: "Keluar" }));

    expect(document.documentElement).not.toHaveAttribute("data-role");
    expect(screen.getByText("anonymous")).toBeInTheDocument();
  });

  it("updates data-role when the session role changes", async () => {
    const user = userEvent.setup();
    post.mockResolvedValue({ data: { access_token: makeToken("ADMIN") } });
    localStorage.setItem("smart_canteen_token", makeToken("STUDENT"));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );
    expect(document.documentElement).toHaveAttribute("data-role", "student");

    await user.click(screen.getByRole("button", { name: "Ganti role" }));

    await waitFor(() =>
      expect(document.documentElement).toHaveAttribute("data-role", "admin")
    );
    expect(screen.getByText("ADMIN")).toBeInTheDocument();
  });
});