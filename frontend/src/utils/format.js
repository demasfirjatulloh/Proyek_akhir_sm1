export const orderStatusLabels = {
  PENDING_PAYMENT: "Menunggu Pembayaran",
  PAID: "Sudah Dibayar",
  ACCEPTED: "Diterima",
  PREPARING: "Menyiapkan",
  READY: "Siap Ambil",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const orderStatusTones = {
  PENDING_PAYMENT: "amber",
  PAID: "blue",
  ACCEPTED: "purple",
  PREPARING: "amber",
  READY: "green",
  COMPLETED: "green",
  CANCELLED: "red",
};

export const paymentStatusLabels = {
  PENDING: "Menunggu",
  SUCCESS: "Berhasil",
  FAILED: "Gagal",
};

export const paymentStatusTones = {
  PENDING: "amber",
  SUCCESS: "green",
  FAILED: "red",
};

export const paymentMethodLabels = {
  QRIS: "QRIS",
  CASH: "Tunai",
};

export const orderTypeLabels = {
  INSTANT: "Sekarang",
  PRE_ORDER: "Pre-order",
};

export function formatRupiah(value) {
  const numeric = typeof value === "string" ? value.replace(/[^\d.-]/g, "") : value;
  const amount = Number(numeric);

  if (!Number.isFinite(amount)) return "Rp0";

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTime(value) {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function getInitials(nameOrEmail = "") {
  const source = String(nameOrEmail || "").trim();
  if (!source) return "?";

  if (source.includes("@")) {
    return source.charAt(0).toUpperCase();
  }

  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function statusTone(status) {
  return orderStatusTones[status] || "slate";
}

// Short explanatory copy shown under each order card. Kept next to the other
// status maps so every lifecycle state has exactly one message and the
// backend enum is never re-decided in the UI.
export const orderStatusNotes = {
  PENDING_PAYMENT: "Menunggu pembayaran sebelum diproses.",
  PAID: "Pembayaran terkonfirmasi. Menunggu penjual memproses pesanan.",
  ACCEPTED: "Penjual menerima pesanan dan sedang mempersiapkannya.",
  PREPARING: "Pesanan sedang disiapkan oleh penjual.",
  READY: "Pesanan siap diambil di tenant.",
  COMPLETED: "Pesanan selesai.",
  CANCELLED: "Pesanan dibatalkan.",
};

export function orderStatusNote(status) {
  return orderStatusNotes[status] || "Status pesanan dapat dipantau di halaman ini.";
}