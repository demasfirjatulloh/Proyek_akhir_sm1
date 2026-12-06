import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Login } from "./Login";

const { login } = vi.hoisted(() => ({ login: vi.fn() }));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({ user: null, login }),
}));

function renderLogin() {
  return render(
    <MemoryRouter>
      <Login />
    </MemoryRouter>
  );
}

describe("Login demo accounts", () => {
  beforeEach(() => {
    login.mockReset();
  });

  it("offers only the student and merchant quick logins", () => {
    renderLogin();
    expect(
      screen.getByRole("button", { name: /siswa/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /merchant/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /admin/i })).not.toBeInTheDocument();
  });

  it("never renders the admin account or its address", () => {
    renderLogin();
    expect(document.body.textContent).not.toContain("admin@smartcanteen.com");
  });

  it("keeps manual admin login available through the normal form", async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText("Email"), "admin@smartcanteen.com");
    await user.type(screen.getByLabelText("Password"), "PrivatePass!123");
    await user.click(screen.getByRole("button", { name: "Masuk" }));

    expect(login).toHaveBeenCalledWith("admin@smartcanteen.com", "PrivatePass!123");
  });

  it("fills student credentials from the quick login", async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole("button", { name: /siswa/i }));

    expect(screen.getByLabelText("Email")).toHaveValue(
      "student@smartcanteen.com"
    );
    expect(screen.getByLabelText("Password")).toHaveValue("Demo123!");
  });
});