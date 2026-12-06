import { describe, expect, it } from "vitest";
import {
  orderStatusLabels,
  orderStatusNote,
  orderStatusNotes,
} from "./format";

const STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "COMPLETED",
  "CANCELLED",
];

const FALLBACK = "Status pesanan dapat dipantau di halaman ini.";

describe("orderStatusNote", () => {
  it("covers every lifecycle status with no gaps", () => {
    expect(Object.keys(orderStatusNotes).sort()).toEqual([...STATUSES].sort());
    expect(Object.keys(orderStatusLabels).sort()).toEqual([...STATUSES].sort());
  });

  it("returns the mapped message for each status", () => {
    for (const status of STATUSES) {
      expect(orderStatusNote(status)).toBe(orderStatusNotes[status]);
      expect(orderStatusNote(status).length).toBeGreaterThan(10);
    }
  });

  it("gives every status a distinct message", () => {
    const messages = STATUSES.map((status) => orderStatusNote(status));
    expect(new Set(messages).size).toBe(STATUSES.length);
  });

  it("describes completed and cancelled orders as finished, not active", () => {
    expect(orderStatusNote("COMPLETED")).toBe("Pesanan selesai.");
    expect(orderStatusNote("CANCELLED")).toBe("Pesanan dibatalkan.");

    for (const status of ["COMPLETED", "CANCELLED"]) {
      expect(orderStatusNote(status)).not.toMatch(/aktif|dipantau|monitoring/i);
    }
  });

  it("keeps pending and paid messaging accurate", () => {
    expect(orderStatusNote("PENDING_PAYMENT")).toBe(
      "Menunggu pembayaran sebelum diproses."
    );
    expect(orderStatusNote("PAID")).toMatch(/Pembayaran terkonfirmasi/);
  });

  it("falls back to a neutral message instead of claiming an active order", () => {
    expect(orderStatusNote("SOMETHING_NEW")).toBe(FALLBACK);
    expect(orderStatusNote(undefined)).toBe(FALLBACK);
    expect(orderStatusNote(null)).toBe(FALLBACK);
    expect(orderStatusNote("")).toBe(FALLBACK);
    expect(FALLBACK).not.toMatch(/aktif/i);
  });
});