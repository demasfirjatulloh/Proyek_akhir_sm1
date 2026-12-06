import { useState } from "react";
import { render, screen, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, afterEach } from "vitest";
import { Badge, Button, Modal, StatusBadge } from "./ui";

describe("Badge and StatusBadge", () => {
  it("maps the COMPLETED lifecycle state to its label and success tone", () => {
    render(<StatusBadge status="COMPLETED" />);
    const badge = screen.getByText("Selesai");
    expect(badge).toHaveClass("badge", "badge-green");
  });

  it("maps CANCELLED to a red tone and unknown statuses to neutral", () => {
    const { unmount } = render(<StatusBadge status="CANCELLED" />);
    expect(screen.getByText("Dibatalkan")).toHaveClass("badge-red");
    unmount();

    render(<StatusBadge status="SOMETHING_NEW" />);
    expect(screen.getByText("SOMETHING_NEW")).toHaveClass("badge-slate");
  });

  it("renders an explicit badge tone", () => {
    render(<Badge tone="amber">Menunggu</Badge>);
    expect(screen.getByText("Menunggu")).toHaveClass("badge-amber");
  });
});

describe("Button", () => {
  it("renders children and a click handler", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Simpan</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("disables the action while loading and shows a spinner", () => {
    render(<Button loading>Menyimpan...</Button>);
    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
    expect(button.querySelector(".spinner")).toBeInTheDocument();
  });
});

describe("Modal accessibility", () => {
  it("exposes an accessible name through aria-labelledby", () => {
    render(
      <Modal open onClose={() => {}} title="Batalkan pesanan?">
        <p>Isi dialog</p>
      </Modal>
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleName("Batalkan pesanan?");
    expect(within(dialog).getByText("Isi dialog")).toBeInTheDocument();
  });

  it("moves focus to the first focusable and closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Konfirmasi">
        <p>Isi</p>
      </Modal>
    );

    const dialog = screen.getByRole("dialog");
    const close = within(dialog).getByRole("button", { name: "Tutup dialog" });
    expect(close).toHaveFocus();
    expect(dialog).toContainElement(document.activeElement);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("cycles Tab between the first and last focusable element", () => {
    render(
      <Modal open onClose={() => {}} title="Tab">
        <button>Satu</button>
        <button>Dua</button>
      </Modal>
    );

    const dialog = screen.getByRole("dialog");
    const close = within(dialog).getByRole("button", { name: "Tutup dialog" });
    const last = within(dialog).getByRole("button", { name: "Dua" });

    last.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(close).toHaveFocus();

    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
  });

  it("restores focus to the trigger when the dialog closes", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Buka dialog</button>
          <Modal open={open} onClose={() => setOpen(false)} title="X">
            <p>isi</p>
          </Modal>
        </>
      );
    }

    const user = userEvent.setup();
    render(<Harness />);

    const trigger = screen.getByRole("button", { name: "Buka dialog" });
    await user.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

describe("Modal focus boundaries", () => {
  it("wraps Shift+Tab from the first focusable to the last", () => {
    render(
      <Modal open onClose={() => {}} title="Tab">
        <button>Satu</button>
        <button>Dua</button>
      </Modal>
    );

    const dialog = screen.getByRole("dialog");
    const close = within(dialog).getByRole("button", { name: "Tutup dialog" });
    const last = within(dialog).getByRole("button", { name: "Dua" });

    close.focus();
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
  });

  it("pulls focus back into the modal when focus starts outside", () => {
    render(
      <Modal open onClose={() => {}} title="Tab">
        <button>Satu</button>
        <button>Dua</button>
      </Modal>
    );

    const dialog = screen.getByRole("dialog");
    const close = within(dialog).getByRole("button", { name: "Tutup dialog" });
    const last = within(dialog).getByRole("button", { name: "Dua" });
    const outside = document.createElement("button");
    outside.textContent = "Di luar";
    document.body.appendChild(outside);
    outside.focus();

    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(close).toHaveFocus();

    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();

    outside.remove();
  });
});

describe("Modal scroll lock and cleanup", () => {
  afterEach(() => {
    document.body.style.overflow = "";
  });

  it("locks body scroll and restores the previous value on close", async () => {
    const user = userEvent.setup();

    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Buka dialog</button>
          <Modal open={open} onClose={() => setOpen(false)} title="X">
            <p>isi</p>
          </Modal>
        </>
      );
    }

    document.body.style.overflow = "scroll";
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Buka dialog" }));
    expect(document.body.style.overflow).toBe("hidden");

    await user.keyboard("{Escape}");
    expect(document.body.style.overflow).toBe("scroll");
  });

  it("cleans up listeners and scroll lock when unmounted while open", () => {
    const onClose = vi.fn();
    const { unmount } = render(
      <Modal open onClose={onClose} title="X">
        <p>isi</p>
      </Modal>
    );

    expect(document.body.style.overflow).toBe("hidden");
    unmount();

    expect(document.body.style.overflow).toBe("");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("Modal single-modal policy", () => {
  it("warns when a second modal is opened while one is open", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    render(
      <Modal open onClose={() => {}} title="Satu">
        <p>satu</p>
      </Modal>
    );
    render(
      <Modal open onClose={() => {}} title="Dua">
        <p>dua</p>
      </Modal>
    );

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("Single-modal policy")
    );
    warn.mockRestore();
  });
});