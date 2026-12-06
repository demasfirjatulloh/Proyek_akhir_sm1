import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Field } from "./ui";

vi.mock("../api/client", () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  getErrorMessage: (_error, fallback) => fallback,
}));

import { CategoryModal } from "../pages/admin/CategoryModal";

describe("Field error association", () => {
  it("points the control at the error message and marks it invalid", () => {
    render(
      <Field label="Nama kategori" htmlFor="category-name" error="Nama wajib diisi.">
        <input id="category-name" />
      </Field>
    );

    const input = screen.getByLabelText("Nama kategori");
    const error = screen.getByText("Nama wajib diisi.");

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", error.id);
    expect(error).toHaveAttribute("id", "category-name-error");
  });

  it("points the control at the hint when there is no error", () => {
    render(
      <Field label="Email" htmlFor="email" hint="Kami akan mengirim konfirmasi.">
        <input id="email" type="email" />
      </Field>
    );

    const input = screen.getByLabelText("Email");
    const hint = screen.getByText("Kami akan mengirim konfirmasi.");

    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).toHaveAttribute("aria-describedby", hint.id);
  });

  it("adds no description reference when there is no hint or error", () => {
    render(
      <Field label="Nama" htmlFor="name">
        <input id="name" />
      </Field>
    );

    expect(screen.getByLabelText("Nama")).not.toHaveAttribute("aria-describedby");
  });

  it("does not drop a hint when an error replaces it", () => {
    render(
      <Field label="Nama" htmlFor="name" hint="Boleh berisi huruf dan angka." error="Nama wajib diisi.">
        <input id="name" />
      </Field>
    );

    const input = screen.getByLabelText("Nama");
    const describedBy = input.getAttribute("aria-describedby");

    expect(describedBy).not.toContain("hint");
    expect(screen.getByText("Nama wajib diisi.")).toBeInTheDocument();
    expect(screen.queryByText("Boleh berisi huruf dan angka.")).not.toBeInTheDocument();
  });
});

describe("CategoryModal form error association", () => {
  it("marks the name field invalid and describes it when submission is empty", async () => {
    const user = userEvent.setup();
    render(<CategoryModal open mode="create" onClose={() => {}} onSaved={() => {}} />);

    // Whitespace passes the HTML `required` check; the field-level trim check
    // must then report the associated error.
    await user.type(screen.getByLabelText("Nama kategori"), "   ");
    await user.click(screen.getByRole("button", { name: "Simpan" }));

    const input = screen.getByLabelText("Nama kategori");
    const error = screen.getByText("Nama kategori wajib diisi.");

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", error.id);
    expect(error).toHaveAttribute("id", "category-name-error");
  });

  it("keeps server errors as a form alert instead of wiring them to a field", async () => {
    const user = userEvent.setup();
    const { default: api } = await import("../api/client");
    api.post.mockRejectedValueOnce(new Error("Server down"));

    render(<CategoryModal open mode="create" onClose={() => {}} onSaved={() => {}} />);

    await user.type(screen.getByLabelText("Nama kategori"), "Minuman");
    await user.click(screen.getByRole("button", { name: "Simpan" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Gagal menyimpan kategori.");

    const input = screen.getByLabelText("Nama kategori");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby", alert.id);
  });
});